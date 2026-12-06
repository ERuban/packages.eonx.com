import path from 'node:path';
import { createMarkdownRenderer } from 'vitepress';
import { safeMarkdownOptions } from '../.vitepress/safe-markdown.ts';

const markdown = await createMarkdownRenderer(path.resolve(import.meta.dirname, '..'), { component: false, ...safeMarkdownOptions }, '/', console);

export function eachTextLine(lines, fn, skip = ['fence', 'code_block']) {
  const code = new Set();
  // The leading newline stops the front matter plugin from taking a first --- block, which would shift the line map.
  for (const token of markdown.parse(`\n${lines.join('\n')}`, {})) {
    if (token.map && skip.includes(token.type)) for (let i = token.map[0] - 1; i < token.map[1] - 1; i++) code.add(i);
  }
  lines.forEach((line, i) => {
    if (!code.has(i)) fn(line, i);
  });
}

export function rewriteLinks(lines, rewrite) {
  const destination = (href) => (/^<.*>$/.test(href) ? `<${rewrite(href.slice(1, -1))}>` : rewrite(href));
  eachTextLine(lines, (line, i) => {
    const definition = line.match(/^(\s{0,3}\[[^\]]+\]:[ \t]*)(<[^>]*>|\S+)(.*)$/);
    if (definition) {
      lines[i] = definition[1] + destination(definition[2]) + definition[3];
      return;
    }
    lines[i] = line
      .split(/(`+[^`]*`+)/)
      .map((part, k) => (k % 2 ? part : part.replace(/(\]\()(<[^>]*>|[^)\s]+)/g, (_, open, href) => open + destination(href))))
      .join('');
  }, ['fence', 'code_block', 'html_block']);
}
