import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { eachTextLine, rewriteLinks } from './markdown-lines.mjs';
import { githubSlug } from './slug.mjs';

const root = path.resolve(import.meta.dirname, '..');
const monorepo = path.resolve(root, process.env.MONOREPO ?? 'monorepo');
const outDir = path.join(root, '.generated');
const repoUrl = 'https://github.com/eonx-com/easy-monorepo';
const categories = JSON.parse(fs.readFileSync(path.join(root, 'categories.json'), 'utf8'));
const categoryOf = new Map(categories.flatMap((c) => c.packages.map((dir) => [dir, c.key])));
const redirects = JSON.parse(fs.readFileSync(path.join(root, 'redirects.json'), 'utf8'));
const fileLabels = { install: 'Installation', config: 'Configuration', usage: 'Usage' };
const metaKeys = ['title', 'weight', 'is_section', 'section_icon', 'ignore'];
const metaBlock = /^\s*---eonx_docs---\s*([\s\S]*?)\s*---eonx_docs---[ \t]*(?:\r?\n|$)/;
const siteLink = /^https?:\/\/packages\.eonx\.com(\/[^#?]*)?(#.*)?$/;

const git = (...args) => execFileSync('git', ['-C', monorepo, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
const releases = git('tag', '--list', '--sort=-v:refname').split('\n').filter((tag) => /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag));
const major = Number.parseInt(releases[0], 10);
const previousRelease = releases.find((tag) => tag.startsWith(`${major - 1}.`));
if (!previousRelease) throw new Error('The clone of easy-monorepo needs the release tags of two major versions.');
const versions = [
  { role: 'latest', key: `${major}.x`, release: releases[0], ref: process.env.REF_LATEST ?? releases[0], branch: 'master', constraint: '' },
  { role: 'previous', key: `${major - 1}.x`, release: previousRelease, ref: process.env.REF_PREVIOUS ?? previousRelease, branch: `${major - 1}.x`, constraint: `^${major - 1}.0` },
];
const upgradeFile = `UPGRADE-${major}.0.md`;
const decode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const humanize = (s) => s.replace(/[_-]+/g, ' ').trim().replace(/^\w/, (c) => c.toUpperCase());
const stemLabel = (pagePath) => {
  const stem = pagePath.split('/').pop();
  return fileLabels[stem] ?? humanize(stem);
};
const annotation = (s) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const property = (s) => annotation(s).replace(/:/g, '%3A').replace(/,/g, '%2C');

let warnings = 0;
function warn(version, file, title, message) {
  warnings += 1;
  console.log(`::warning file=${property(file)},title=${property(`[${version}] ${title}`)}::${annotation(message)}`);
}

function parseMeta(block) {
  const meta = {};
  for (const key of metaKeys) {
    const m = block.match(new RegExp(`\\b${key}:[ \\t]*(.+?)(?=[ \\t]+\\b(?:${metaKeys.join('|')}):|\\n|$)`));
    if (m) meta[key] = m[1].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return meta;
}

function headingText(raw) {
  return raw
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[`*]/g, '')
    .replace(/\\(.)/g, '$1');
}

function anchorsOf(lines) {
  const slugs = new Set();
  const seen = new Map();
  eachTextLine(lines, (line) => {
    const heading = line.match(/^#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*$/);
    if (heading) {
      const slug = githubSlug(headingText(heading[1]));
      const n = seen.get(slug) ?? 0;
      seen.set(slug, n + 1);
      slugs.add(n ? `${slug}-${n}` : slug);
    }
    for (const m of line.matchAll(/\b(?:id|name)=["']([^"']+)["']/g)) slugs.add(m[1]);
  });
  return slugs;
}

// The page H1 counts only on the first line; old docs use `#` for sections, so those move one level down.
function shapeHeadings(body) {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  const first = lines.findIndex((l) => l.trim() !== '');
  const own = first >= 0 ? lines[first].match(/^#[ \t]+(.+?)[ \t]*#*[ \t]*$/) : null;
  if (own) lines.splice(first, 1);
  let sectionH1 = false;
  eachTextLine(lines, (line) => {
    if (/^#[ \t]/.test(line)) sectionH1 = true;
  });
  if (sectionH1) {
    eachTextLine(lines, (line, i) => {
      if (/^#{1,5}[ \t]/.test(line)) lines[i] = `#${line}`;
    });
  }
  while (lines.length && !lines[0].trim()) lines.shift();
  return { h1: own ? own[1] : null, lines };
}

function lastChangeDates(ref) {
  const log = git('log', '-z', '--format=%x01%cs', '--name-only', ref, '--', ':(glob)packages/*/readme.md', ':(glob)packages/*/docs/**/*.md', upgradeFile);
  const dates = new Map();
  let date = null;
  for (const entry of log.split('\0')) {
    const item = entry.replace(/^\n/, '');
    if (item.startsWith('\x01')) date = item.slice(1);
    else if (item && !dates.has(item)) dates.set(item, date);
  }
  return dates;
}

function frontMatter(fields) {
  const lines = Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}: ${typeof value === 'string' && key !== 'lastUpdated' ? JSON.stringify(value) : value}`);
  return ['---', ...lines, '---', ''].join('\n');
}

function collect(version) {
  const { role, key, release, ref, branch, constraint } = version;
  const sha = git('rev-parse', `${ref}^{commit}`).trim();
  const tree = ref.replace(/^origin\//, '');
  const files = git('ls-tree', '-r', '-z', '--name-only', ref).split('\0').filter(Boolean);
  const fileSet = new Set(files);
  const dirSet = new Set(files.flatMap((f) => f.split('/').slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join('/'))));
  const dates = lastChangeDates(ref);
  const show = (file) => git('show', `${ref}:${file}`);
  const srcRoot = path.join(outDir, role);
  fs.rmSync(srcRoot, { recursive: true, force: true });
  fs.mkdirSync(srcRoot, { recursive: true });
  fs.cpSync(path.join(root, 'public'), path.join(srcRoot, 'public'), { recursive: true });

  const pages = [];
  const ignored = new Set();
  const packages = [];
  const dirs = files.filter((f) => /^packages\/[^/]+\/composer\.json$/.test(f)).map((f) => f.split('/')[1]);

  for (const dir of dirs) {
    const composer = JSON.parse(show(`packages/${dir}/composer.json`));
    if (![undefined, null, false, 0, 'false', '0'].includes(composer.extra?.eonx_docs?.ignore)) continue;
    if (!/^eonx-com\/[a-z0-9]+(-[a-z0-9]+)*$/.test(composer.name ?? '')) {
      warn(key, `packages/${dir}/composer.json`, 'Invalid package name', `"${composer.name}" is not an eonx-com package name, so the site skips the package.`);
      continue;
    }
    const slug = composer.name.split('/')[1];
    const own = files.filter((f) => f.startsWith(`packages/${dir}/`));
    const bundleDir = `packages/${dir}/bundle/`;
    const frameworks = [];
    if (own.some((f) => f.startsWith(bundleDir) && /^[^/]+Bundle\.php$/.test(f.slice(bundleDir.length)))) frameworks.push('Symfony');
    if (own.some((f) => f.startsWith(`packages/${dir}/laravel/`))) frameworks.push('Laravel');
    const category = categoryOf.get(dir) ?? 'other';
    if (category === 'other') {
      warn(key, `packages/${dir}/composer.json`, 'Package without a category', `Add ${dir} to categories.json of the site repo; it is listed under "Other" for now.`);
    }
    const pkg = {
      dir,
      name: composer.name,
      slug,
      description: (composer.description ?? '').trim(),
      php: composer.require?.php ?? '',
      frameworks,
      category,
      install: `composer require ${constraint ? `"${composer.name}:${constraint}"` : composer.name}`,
      pages: [],
    };
    const readme = `packages/${dir}/readme.md`;
    const sources = own
      .filter((f) => f === readme || (f.startsWith(`packages/${dir}/docs/`) && f.endsWith('.md')))
      .sort((a, b) => (b === readme) - (a === readme));
    for (const source of sources) {
      const raw = show(source);
      const m = raw.match(metaBlock);
      const meta = m ? parseMeta(m[1]) : {};
      if (meta.ignore === 'true') {
        ignored.add(source);
        continue;
      }
      if (!m) warn(key, source, 'No ---eonx_docs--- block', 'The page has no title and weight block; the menu uses its H1 or file name.');
      const pagePath = source === readme ? '' : source.slice(`packages/${dir}/docs/`.length, -3);
      const file = `packages/${slug}/${pagePath || 'index'}`;
      if (pkg.pages.some((p) => p.file === file)) {
        warn(key, source, 'Duplicate page', `Another file of ${dir} is published as ${file}.html, so the site skips this one.`);
        continue;
      }
      const { h1, lines } = shapeHeadings(m ? raw.slice(m[0].length) : raw);
      const title = meta.title || h1 || (pagePath ? stemLabel(pagePath) : 'Introduction');
      const page = {
        pkg,
        source,
        path: pagePath,
        title,
        h1,
        weight: Number.parseInt(meta.weight ?? '0', 10) || 0,
        group: pagePath.includes('/') ? pagePath.split('/')[0] : '',
        isSection: meta.is_section === 'true',
        route: `packages/${slug}/${pagePath}`,
        file,
        lines,
        anchors: anchorsOf([`# ${h1 ?? title}`, ...lines]),
      };
      pkg.pages.push(page);
    }
    if (!pkg.pages.some((p) => p.path === '')) {
      warn(key, `packages/${dir}/composer.json`, 'Package without readme.md', 'The site links to a package by its readme.md page. This package does not publish one, so the site skips the package.');
      continue;
    }
    orderPages(key, pkg);
    packages.push(pkg);
    pages.push(...pkg.pages);
  }

  const guides = [];
  if (role === 'latest' && fileSet.has(upgradeFile)) {
    const { h1, lines } = shapeHeadings(show(upgradeFile));
    const route = `guides/upgrade-${major}.0`;
    const page = { pkg: null, source: upgradeFile, path: '', title: h1 ?? `Upgrade from ${major - 1}.x to ${major}.0`, h1, route, file: route, lines };
    page.anchors = anchorsOf([`# ${page.title}`, ...lines]);
    guides.push(page);
  }

  const bySource = new Map([...pages, ...guides].map((p) => [p.source, p]));
  const byFile = new Map([...pages, ...guides].map((p) => [p.file, p]));

  function rewriterFor(page) {
    const fail = (href, why) => warn(key, page.source, 'Broken link', `${href}: ${why}`);
    const internal = (target, hash, href) => {
      if (hash && !target.anchors.has(decode(hash))) fail(href, `no heading #${hash} on ${target.source}`);
      return `/${target.file}.md${hash ? `#${hash}` : ''}`;
    };
    return (href) => {
      const site = href.match(siteLink);
      if (site) {
        const pageFile = (sitePath) => sitePath.replace(/^\//, '').replace(/\/$|^$/, (s) => `${s}index`).replace(/\.html$/, '');
        const file = pageFile(site[1] ?? '/');
        if (file === 'index') return '/';
        const moved = redirects[`${file}.html`];
        const target = byFile.get(file) ?? byFile.get(`${file}/index`) ?? (moved && byFile.get(pageFile(moved)));
        if (!target && moved) return href;
        if (!target) {
          fail(href, 'no such page on the site');
          return href;
        }
        return internal(target, site[2]?.slice(1), href);
      }
      if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(href)) return href;
      const [pathPart, hash] = href.split(/#(.*)/s);
      if (!pathPart) {
        if (hash && !page.anchors.has(decode(hash))) fail(href, 'no such heading on this page');
        return href;
      }
      if (pathPart.startsWith('/')) return href;
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(page.source), decode(pathPart))).replace(/\/$/, '');
      const legacy = resolved.match(/^packages\/([^/]+)\/(?!docs\/)(.+\.md)$/);
      const target = bySource.get(resolved) ?? (legacy ? bySource.get(`packages/${legacy[1]}/docs/${legacy[2]}`) : undefined);
      if (target) return internal(target, hash, href);
      if (ignored.has(resolved)) fail(href, 'the target page is marked ignore: true, so the site does not publish it');
      if (fileSet.has(resolved) || ignored.has(resolved)) return `${repoUrl}/blob/${tree}/${resolved}${hash ? `#${hash}` : ''}`;
      if (dirSet.has(resolved)) return `${repoUrl}/tree/${tree}/${resolved}`;
      fail(href, `${resolved} does not exist`);
      return href;
    };
  }

  for (const page of [...pages, ...guides]) {
    rewriteLinks(page.lines, rewriterFor(page));
    const date = dates.get(page.source) ?? git('log', '-1', '--format=%cs', ref).trim();
    const fields = {
      title: page.pkg ? (page.path ? `${page.title} · ${page.pkg.dir}` : page.pkg.dir) : page.title,
      package: page.pkg?.dir,
      description: page.pkg && !page.path ? page.pkg.description || undefined : undefined,
      lastUpdated: date,
      editUrl: `${repoUrl}/edit/${branch}/${page.source}`,
      sidebar: page.pkg ? undefined : false,
    };
    const target = path.join(srcRoot, `${page.file}.md`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, `${frontMatter(fields)}\n# ${page.h1 ?? page.title}\n\n${page.lines.join('\n').replace(/\s*$/, '\n')}`);
    if (page.pkg && !(page.pkg.updated > date)) page.pkg.updated = date;
  }

  fs.writeFileSync(path.join(srcRoot, 'index.md'), `${frontMatter({ layout: 'page', title: 'EonX Packages', titleTemplate: false, sidebar: false, aside: false, editLink: false, lastUpdated: false })}\n<HomePage />\n`);

  const sidebar = Object.fromEntries(packages.map((pkg) => [`/packages/${pkg.slug}/`, sidebarOf(pkg)]));
  const data = {
    version: key,
    constraint,
    guide: guides.length ? { route: guides[0].route, from: `${major - 1}.x`, to: `${major}.0` } : null,
    ref: tree,
    branch,
    sha,
    release,
    released: git('log', '-1', '--format=%cs', release).trim(),
    packages: packages.map(({ pages: list, groups, ...pkg }) => ({ ...pkg, pages: list.length })),
    pages: ['index.html', ...[...pages, ...guides].map((p) => `${p.file}.html`)],
    sidebar,
  };
  fs.writeFileSync(path.join(outDir, `${role}.json`), `${JSON.stringify(data, null, 1)}\n`);
  return { key, packages: packages.length, pages: pages.length + guides.length };
}

function orderPages(version, pkg) {
  const groups = new Map();
  for (const page of pkg.pages.filter((p) => p.group)) {
    const group = groups.get(page.group) ?? { title: humanize(page.group), weight: page.weight, members: [] };
    group.weight = Math.min(group.weight, page.weight);
    if (page.isSection) group.title = page.title;
    group.members.push(page);
    groups.set(page.group, group);
  }
  const rank = (p) => (p.group ? groups.get(p.group).weight : p.weight);
  pkg.pages.sort((a, b) => rank(a) - rank(b) || a.group.localeCompare(b.group) || a.weight - b.weight || a.path.localeCompare(b.path));
  for (const page of pkg.pages) page.label = page.title;
  for (const [key, group] of groups) {
    if (group.members.length === 1) {
      group.members[0].label = group.title;
      group.members[0].solo = true;
    } else {
      for (const page of group.members.filter((p) => p.isSection)) page.label = page.h1 || stemLabel(page.path);
    }
    group.key = key;
  }
  pkg.groups = groups;
  const levels = new Map();
  for (const page of pkg.pages) {
    const level = page.group && !page.solo ? page.group : '';
    const labels = levels.get(level) ?? new Map();
    labels.set(page.label, [...(labels.get(page.label) ?? []), page.source]);
    levels.set(level, labels);
  }
  for (const labels of levels.values()) {
    for (const [label, sources] of labels) {
      if (sources.length > 1) {
        warn(version, sources[1], 'Duplicate menu item', `"${label}" is the menu title of ${sources.join(', ')}. Set a unique title in the ---eonx_docs--- block.`);
      }
    }
  }
}

function sidebarOf(pkg) {
  const sections = [];
  for (const page of pkg.pages) {
    const key = page.group && !page.solo ? page.group : '';
    const item = { text: escapeHtml(page.label), link: `/${page.route}` };
    const last = sections.at(-1);
    if (last && last.key === key) last.items.push(item);
    else sections.push({ key, items: [item] });
  }
  return sections.map(({ key, items }) => (key ? { text: escapeHtml(pkg.groups.get(key).title), items } : { items }));
}

fs.mkdirSync(outDir, { recursive: true });
for (const version of versions) {
  const result = collect(version);
  console.log(`${result.key}: ${result.packages} packages, ${result.pages} pages`);
}
console.log(`${warnings} warning(s)`);
