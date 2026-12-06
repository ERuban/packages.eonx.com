import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const site = path.join(root, 'site');
const base = `/${(process.env.SITE_BASE ?? '').replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
const data = (role) => JSON.parse(fs.readFileSync(path.join(root, '.generated', `${role}.json`), 'utf8'));
const latest = data('latest');
const previous = data('previous');

fs.rmSync(site, { recursive: true, force: true });
fs.cpSync(path.join(root, 'dist', 'latest'), site, { recursive: true });
fs.cpSync(path.join(root, 'dist', 'previous'), path.join(site, previous.version), { recursive: true });

const redirects = JSON.parse(fs.readFileSync(path.join(root, 'redirects.json'), 'utf8'));
const sitePath = /^(?!\/)(?!(?:.*\/)?\.{1,2}(?:\/|$))[\w./-]+$/;
for (const [from, to] of Object.entries(redirects)) {
  if (!sitePath.test(from) || !sitePath.test(to)) {
    throw new Error(`redirects.json: "${from}" -> "${to}": use paths inside the site, without a leading "/" and without "." or ".." parts.`);
  }
  const file = path.join(site, from);
  if (fs.existsSync(file)) {
    console.log(`::warning title=Redirect skipped::${from} is a page again; remove it from redirects.json.`);
    continue;
  }
  const exists = (page) => fs.existsSync(path.join(site, page.endsWith('/') || !page ? `${page}index.html` : page));
  let target = to;
  if (!exists(to)) {
    const pkg = to.match(/^(?:\d+\.x\/)?(packages\/[^/]+\/)/)?.[1];
    target = pkg && exists(pkg) ? pkg : '';
    console.log(`::warning title=Redirect target missing::${from} -> ${to}: the target page does not exist, so it redirects to /${target}.`);
  }
  const url = `${base}${target}`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    `<!doctype html>
<meta charset="utf-8">
<title>Moved</title>
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${url}">
<script>location.replace(${JSON.stringify(url)} + location.hash)</script>
<p>This page moved to <a href="${url}">${url}</a>.</p>
`,
  );
}

const build = {
  latest: { version: latest.version, release: latest.release, ref: latest.ref, sha: latest.sha },
  previous: { version: previous.version, release: previous.release, ref: previous.ref, sha: previous.sha },
  site: process.env.GITHUB_SHA ?? execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  builtAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(site, 'build.json'), `${JSON.stringify(build, null, 2)}\n`);
console.log(`site/: ${Object.keys(redirects).length} redirects, ${latest.release} at /, ${previous.release} at /${previous.version}/`);
