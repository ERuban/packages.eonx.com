# packages.eonx.com

The docs site of the PHP packages in [eonx-com/easy-monorepo](https://github.com/eonx-com/easy-monorepo). The site uses
[VitePress](https://vitepress.dev).

The site shows released versions only:

- `/` shows the newest release of the latest major version (now 7.x).
- `/<N>.x/` shows the newest release of the previous major version (now `/6.x/`).

When the next major version is released (for example, `8.0.0`), the site shows 8.x at `/` and 7.x at `/7.x/`, and
6.x is no longer published. No change in this repo is necessary. Changes in the monorepo that are not released yet
are not on the site.

The pages come from `readme.md` and `docs/` of each package, and from the upgrade guide of the latest major version
(`UPGRADE-7.0.md` now). To change a page, edit the docs in the monorepo. The change shows on the site after the next
release.

The site shows the docs as text, the same as GitHub: Vue syntax such as `{{ }}` is not run, file includes (`<<<`,
`<!--@include:-->`) are off, images load only from `https:` URLs, and raw HTML can use only the tags `br`, `p`, `div`,
`h1`, `details` and `summary`, with the attributes `align` and `style` (`display` and `text-align` only). Other HTML
shows as text. If the raw HTML of a page is not balanced (for example, a `<p>` without `</p>`), all the HTML of that
page shows as text and the build prints a warning, so one page cannot stop the deploy.

## How the site updates

The `Deploy` workflow builds the site and deploys it to GitHub Pages:

- after a push to `master`;
- when you start it manually (Actions → Deploy → Run workflow);
- every 8 hours, if the monorepo has a new release or this repo changed since the last deploy. A scheduled job
  compares the release tags and the commit of this repo with `build.json` of the live site and starts the workflow
  when they differ.

To update the site right after a release, a workflow of the monorepo can start the `Deploy` workflow with
`gh workflow run deploy.yml --repo eonx-com/packages.eonx.com`. It needs a token with the "Actions: write" permission
on this repo: the `GITHUB_TOKEN` of the monorepo cannot start workflows in other repos.

For a pull request, the workflow only builds the site.

GitHub disables the schedule of a public repo after 60 days without activity. To prevent this, the workflow enables
itself once a week. GitHub does not document that this keeps the schedule on. If GitHub disables the schedule, Actions
shows it on the `Deploy` workflow: click "Enable workflow" (or run
`gh workflow enable deploy.yml --repo eonx-com/packages.eonx.com`), then run the workflow once.

## Build locally

You need Node 26 (see `.nvmrc`) and a clone of the monorepo with full history. The dates of the pages come from git.

```bash
git clone https://github.com/eonx-com/easy-monorepo.git monorepo
npm ci
npm test
npm run build
npm run preview
```

The preview is at http://localhost:4173/.

Options:

- `MONOREPO=/path/to/clone npm run build` uses a different clone.
- `REF_LATEST` and `REF_PREVIOUS` build other refs instead of the releases, for example the branch of a docs pull
  request: `REF_LATEST=origin/my-docs-fix npm run build`.
- `npm run collect && npm run dev` starts the dev server for the latest version.
- `SITE_BASE=/packages.eonx.com npm run build` builds the site for a sub-path, as on the GitHub Pages of a fork. The
  workflow sets it from the Pages settings.

## Files

- `scripts/collect.mjs` reads the monorepo and writes the pages and the data for VitePress to `.generated/`. Problems
  in the docs are warnings, and the build continues: broken links, pages without the `---eonx_docs---` block,
  packages without a category.
- `scripts/install-command.mjs` fixes the `composer require` commands in the shell code of the docs when VitePress
  renders a page (code blocks in a shell language or without one, inline code outside headings): the vendor is always
  `eonx-com/`, and on the pages of the previous version a package without a version gets `^<N-1>.0`. `npm test`
  (`scripts/install-command.test.mjs`) checks it.
- `scripts/markdown-lines.mjs` finds the lines of a page that are not code, with the Markdown parser of VitePress, so
  that `collect.mjs` changes links and headings only in the text. `npm test` (`scripts/markdown-lines.test.mjs`)
  checks it.
- `scripts/assemble.mjs` puts the two versions into `site/` and adds `build.json` and redirects for old URLs
  (`redirects.json`). A redirect whose target is gone (a page of a version that is no longer published) goes to the
  package page instead.
- `categories.json` sets the categories on the home page. If a new package has no category, it shows in "Other" and
  the build prints a warning. Add the package to one of the lists.
- `.vitepress/` contains the VitePress config and the theme. `.vitepress/safe-markdown.ts` makes sure that the docs
  stay text (see above); `npm test` (`scripts/safe-markdown.test.mjs`) checks it with crafted docs.
- The actions in the workflow are pinned to commit SHAs. Dependabot updates them and the npm packages every week,
  7 days after a release at the earliest.
