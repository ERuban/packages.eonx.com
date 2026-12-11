import fs from 'node:fs';
import path from 'node:path';
import { type DefaultTheme, defineConfigWithTheme } from 'vitepress';
import { installCommands } from '../scripts/install-command.mjs';
import { githubSlug } from '../scripts/slug.mjs';
import { restoreBraces, safeMarkdownOptions } from './safe-markdown';
import type { DocsData } from './theme/docs';

const role = process.env.DOCS_VERSION === 'previous' ? 'previous' : 'latest';
const siteBase = `/${(process.env.SITE_BASE ?? '').replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
const readJson = (file: string) => JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
const data = { latest: readJson('.generated/latest.json'), previous: readJson('.generated/previous.json') };
const current = data[role];
const version: string = current.version;
const base = role === 'latest' ? siteBase : `${siteBase}${version}/`;
const guide = data.latest.guide;
const repo = 'https://github.com/eonx-com/easy-monorepo';
const builtAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const docs: DocsData = {
  version,
  latest: data.latest.version,
  siteBase,
  guide,
  categories: readJson('categories.json').map(({ key, title }: { key: string; title: string }) => ({ key, title })),
  packages: current.packages,
  versions: Object.values(data).map((v) => ({
    key: v.version,
    branch: v.branch,
    release: v.release,
    released: v.released,
    pages: v.pages,
  })),
};

export default defineConfigWithTheme<DefaultTheme.Config & { docs: DocsData }>({
  lang: 'en-US',
  title: 'EonX Packages',
  description: 'Docs of the PHP packages from eonx-com/easy-monorepo for Symfony and Laravel apps.',
  srcDir: `.generated/${role}`,
  outDir: `dist/${role}`,
  cacheDir: `.vitepress/cache/${role}`,
  base,
  cleanUrls: false,
  lastUpdated: true,
  ignoreDeadLinks: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${siteBase}logo.svg` }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { property: 'og:image', content: 'https://packages.eonx.com/social-preview.png' }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { property: 'og:image:alt', content: 'EonX Packages — PHP packages for Symfony and Laravel' }],
  ],
  transformHead({ title, description, pageData }) {
    const route = pageData.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '.html');
    const url = `https://packages.eonx.com/${role === 'previous' ? `${version}/` : ''}${route}`;
    return [
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:url', content: url }],
    ];
  },
  markdown: {
    anchor: { slugify: githubSlug },
    // GitHub markdown: `<status code>` in a paragraph is text, not a Vue component.
    component: false,
    ...safeMarkdownOptions,
    // Not preConfig: alpha.21 awaits it in the middle of the renderer setup, and two parallel setups then share their plugins.
    config: (md) => {
      installCommands(md, current.constraint);
      return safeMarkdownOptions.config?.(md);
    },
  },
  themeConfig: {
    logo: '/logo.svg',
    siteTitle: 'EonX Packages',
    nav: [
      { text: 'Packages', link: '/', activeMatch: '^/($|packages/)' },
      ...(!guide
        ? []
        : role === 'latest'
          ? [{ text: `Upgrade to ${guide.to}`, link: `/${guide.route}` }]
          : // The guide is only in the latest version, a separate VitePress app: from the previous one it needs a full page load.
            [{ text: `Upgrade to ${guide.to}`, link: `/../${guide.route}.html`, target: '_self' }]),
      { text: 'Releases', link: `${repo}/releases` },
    ],
    sidebar: current.sidebar,
    search: {
      provider: 'local',
      options: {
        async _render(src, env, md) {
          const html = restoreBraces(await md.renderAsync(src, env));
          if (env.frontmatter?.search === false) return '';
          const pkg = env.frontmatter?.package;
          return pkg ? html.replace(/<h1([^>]*)>/, (_, attrs) => `<h1${attrs}>${md.utils.escapeHtml(pkg)} › `) : html;
        },
      },
    },
    editLink: {
      pattern: ({ frontmatter }) => frontmatter.editUrl,
      text: 'Edit this page on GitHub',
    },
    lastUpdated: { text: 'Updated', formatOptions: { dateStyle: 'medium', timeZone: 'UTC', forceLocale: true } },
    outline: { level: [2, 3] },
    socialLinks: [{ icon: 'github', link: repo }],
    footer: {
      message: `Built from easy-monorepo <a href="${repo}/tree/${escapeHtml(current.ref)}">${escapeHtml(current.ref)}</a> @ <a href="${repo}/commit/${current.sha}">${current.sha.slice(0, 9)}</a> · ${builtAt} UTC`,
    },
    docs,
  },
});
