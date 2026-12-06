import { computed } from 'vue';
import { useData } from 'vitepress';

export interface PackageData {
  dir: string;
  name: string;
  slug: string;
  description: string;
  php: string;
  frameworks: string[];
  category: string;
  install: string;
  updated: string;
  pages: number;
}

export interface VersionData {
  key: string;
  branch: string;
  release: string;
  released: string;
  pages: string[];
}

export interface DocsData {
  version: string;
  latest: string;
  siteBase: string;
  guide: { route: string; from: string; to: string } | null;
  categories: { key: string; title: string }[];
  packages: PackageData[];
  versions: VersionData[];
}

export function useDocs() {
  const { theme } = useData();
  return computed(() => theme.value.docs as DocsData);
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  const [year, month, day] = iso.split('-').map(Number);
  return `${months[month - 1]} ${day}, ${year}`;
}

export function openKeepingHash(event: MouseEvent, href: string): void {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.location.href = href + window.location.hash;
}

export function versionRoot(docs: DocsData, version: string): string {
  return version === docs.latest ? docs.siteBase : `${docs.siteBase}${version}/`;
}

export function pageInVersion(docs: DocsData, version: string, relativePath: string): string {
  const pages = docs.versions.find((v) => v.key === version)?.pages ?? [];
  const page = relativePath.replace(/\.md$/, '.html');
  const pkg = page.match(/^packages\/[^/]+\//)?.[0];
  const target = pages.includes(page) ? page : pkg && pages.includes(`${pkg}index.html`) ? `${pkg}index.html` : '';
  return versionRoot(docs, version) + target.replace(/(^|\/)index\.html$/, '$1');
}
