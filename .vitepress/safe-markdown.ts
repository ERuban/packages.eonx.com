import type { MarkdownOptions, MarkdownRenderer } from 'vitepress';
import { compileTemplate } from 'vue/compiler-sfc';

const allowedTags = new Set(['br', 'p', 'div', 'h1', 'details', 'summary']);
const allowedAttr = (name: string, value: string) =>
  name === 'align'
    ? /^(left|center|right|justify)$/.test(value)
    : value.split(';').every((rule) => /^\s*((display|text-align)\s*:\s*[a-z-]+\s*)?$/.test(rule));
const warned = new Set<string>();
const escapeBraces = (html: string) => html.replace(/[{}]/g, (c) => (c === '{' ? '&#123;' : '&#125;'));
// For the search index, which is not compiled as a Vue template.
export const restoreBraces = (html: string) => html.replace(/&#12[35];/g, (e) => (e === '&#123;' ? '{' : '}'));

// VitePress compiles a page as a Vue template. The docs come from the monorepo, so they must stay text, as on GitHub.
function safeMarkdown(md: MarkdownRenderer) {
  const escape = md.utils.escapeHtml;
  const allowedTag = (tag: string) => {
    const m = tag.match(/^<(\/?)([A-Za-z][\w-]*)([^>]*)>$/);
    const name = m?.[2].toLowerCase();
    if (!m || !name || !allowedTags.has(name)) return undefined;
    if (m[1]) return `</${name}>`;
    const attrs = [...m[3].matchAll(/\s(align|style)\s*=\s*"([^"]*)"/gi)]
      .filter((a) => allowedAttr(a[1].toLowerCase(), a[2]))
      .map((a) => ` ${a[1].toLowerCase()}="${a[2]}"`);
    return `<${name}${attrs.join('')}>`;
  };
  const sanitize = (html: string) =>
    html.replace(/<!--[\s\S]*?-->|<[^>]*>?|[^<]+/g, (part) =>
      part.startsWith('<!--') ? '' : (part.startsWith('<') && allowedTag(part)) || escape(part),
    );

  md.core.ruler.push('safe_docs', (state) => {
    const clean = state.env.htmlAsText ? escape : sanitize;
    for (const token of state.tokens) {
      if (token.type === 'html_block' && !(state.env.relativePath === 'index.md' && token.content.trim() === '<HomePage />')) {
        token.content = clean(token.content);
      }
      if (token.type === 'fence') token.info = escape(token.info);
      if (token.type === 'github_alert_open') token.meta.title = escape(token.meta.title);
      for (const child of token.children ?? []) {
        if (child.type === 'html_inline' && !child.meta?.isPermalinkSymbol) child.content = clean(child.content);
        if (child.type === 'image' && !/^https:\/\//i.test(child.attrGet('src') ?? '')) child.attrSet('src', '');
      }
    }
  });

  // VitePress renders a fence as a Vue template when the language it gets (after its plugins edit the info) ends with `-vue`.
  const highlight = md.options.highlight;
  if (highlight) {
    md.options.highlight = (code: string, lang: string, attrs: string) => {
      while (/-vue/i.test(lang)) lang = lang.replace(/-vue/gi, '');
      return highlight(code, lang, attrs);
    };
  }

  // Vue rejects unbalanced raw HTML (an unclosed <p>), and one such page would stop the deploy, so its HTML is shown as text.
  // renderAsync goes through md.render, so the check is there only.
  const compiles = (html: string, env: any) => {
    const errors = compileTemplate({ source: html, filename: 'page.md', id: 'page' }).errors;
    if (!errors.length) return true;
    if (!warned.has(env.relativePath)) {
      warned.add(env.relativePath);
      console.log(`::warning title=HTML shown as text::${env.relativePath}: ${String((errors[0] as any).message ?? errors[0])}`);
    }
    env.htmlAsText = true;
    return false;
  };
  const render = md.render.bind(md);
  const renderAsync = md.renderAsync.bind(md);
  md.render = (src, env = {}) => {
    const html = escapeBraces(render(src, env));
    return compiles(html, env) ? html : escapeBraces(render(src, env));
  };
  md.renderAsync = async (src, env) => escapeBraces(await renderAsync(src, env));
}

export const safeMarkdownOptions: MarkdownOptions = {
  attrs: false,
  snippet: false,
  include: false,
  eagerFrontmatterInterpolation: false,
  config: safeMarkdown,
};
