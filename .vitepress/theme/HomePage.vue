<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter, withBase } from 'vitepress';
import { formatDate, type PackageData, useDocs, versionRoot } from './docs';

const docs = useDocs();
const router = useRouter();
const query = ref('');
const category = ref('all');
const frameworks = ref<string[]>([]);
const copied = ref('');

const packages = computed(() => docs.value.packages);
const pagesCount = computed(() => packages.value.reduce((n, p) => n + p.pages, 0));
const example = computed(() => packages.value.find((p) => p.dir === 'EasyErrorHandler') ?? packages.value[0]);
const categories = computed(() => {
  const list = [...docs.value.categories];
  if (packages.value.some((p) => p.category === 'other')) list.push({ key: 'other', title: 'Other' });
  return list.map((c) => ({ ...c, count: packages.value.filter((p) => p.category === c.key).length }));
});
const visible = computed(() => {
  const q = query.value.trim().toLowerCase();
  return packages.value.filter(
    (p) =>
      (category.value === 'all' || p.category === category.value) &&
      frameworks.value.every((f) => p.frameworks.includes(f)) &&
      (!q || `${p.dir} ${p.name} ${p.description}`.toLowerCase().includes(q)),
  );
});
const isLatest = computed(() => docs.value.version === docs.value.latest);
const guideUrl = computed(() => `${versionRoot(docs.value, docs.value.latest)}${docs.value.guide?.route}.html`);

const categoryTitle = (key: string) => categories.value.find((c) => c.key === key)?.title ?? key;
const packageUrl = (p: PackageData) => withBase(`/packages/${p.slug}/`);

function toggleFramework(name: string) {
  frameworks.value = frameworks.value.includes(name) ? frameworks.value.filter((f) => f !== name) : [...frameworks.value, name];
}

function reset() {
  query.value = '';
  category.value = 'all';
  frameworks.value = [];
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text);
  copied.value = text;
  setTimeout(() => {
    if (copied.value === text) copied.value = '';
  }, 1500);
}

function openSearch(text: string) {
  sessionStorage.setItem('vitepress:local-search-filter', text);
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true }));
}
</script>

<template>
  <div class="packages-home">
    <section class="home-hero">
      <div class="home-intro">
        <h1>EonX Packages</h1>
        <p>
          {{ packages.length }} PHP packages from easy-monorepo for Symfony and Laravel apps: error handling, logging, async
          jobs, webhooks, API Platform helpers and more.
        </p>
        <label class="home-filter">
          <span class="vpi-search" aria-hidden="true" />
          <input v-model="query" type="search" placeholder="Filter packages by name or description" aria-label="Filter packages" />
        </label>
        <div class="home-hint">
          Looking inside the docs?
          <button class="linkish" type="button" @click="openSearch(query)">Search all {{ pagesCount }} pages</button>
          <kbd>⌘K</kbd>
        </div>
      </div>
      <div class="start-box">
        <h3>Install a package</h3>
        <p>
          Every package is a separate Composer package. Symfony Flex registers the bundle; in Laravel, register the service
          provider.
        </p>
        <div v-if="example" class="install-row">
          <span class="prompt">$</span>
          <code>{{ example.install }}</code>
          <button class="icon-button" type="button" :title="`Copy: ${example.install}`" @click="copy(example.install)">
            <svg v-if="copied === example.install" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
            <svg v-else viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
          </button>
        </div>
        <div class="links">
          <a v-if="docs.guide" class="home-button secondary" :href="guideUrl" :target="isLatest ? undefined : '_self'">Upgrade {{ docs.guide.from }} → {{ docs.guide.to }}</a>
          <a class="home-button ghost" href="https://github.com/eonx-com/easy-monorepo" target="_blank" rel="noreferrer">
            <svg class="github" viewBox="0 0 24 24"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.8 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .5Z" /></svg>
            easy-monorepo
          </a>
        </div>
      </div>
    </section>

    <div class="home-toolbar">
      <div class="tabs" role="group" aria-label="Category">
        <button class="tab" :class="{ active: category === 'all' }" type="button" @click="category = 'all'">
          All <span class="count">{{ packages.length }}</span>
        </button>
        <button
          v-for="c in categories"
          :key="c.key"
          class="tab"
          :class="{ active: category === c.key }"
          type="button"
          @click="category = c.key"
        >
          <span class="category-dot" :class="`category-${c.key}`" />{{ c.title }} <span class="count">{{ c.count }}</span>
        </button>
      </div>
      <div class="chips" role="group" aria-label="Framework">
        <button
          v-for="f in ['Symfony', 'Laravel']"
          :key="f"
          class="chip"
          :class="{ on: frameworks.includes(f) }"
          type="button"
          :aria-pressed="frameworks.includes(f)"
          @click="toggleFramework(f)"
        >
          {{ f }}
        </button>
      </div>
    </div>

    <table class="packages">
      <thead>
        <tr>
          <th>Package</th>
          <th class="col-desc">Description</th>
          <th class="hide-sm">Category</th>
          <th class="hide-sm">Frameworks</th>
          <th class="hide-sm">PHP</th>
          <th class="hide-sm">Docs updated</th>
          <th><span class="visually-hidden">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="p in visible" :key="p.dir" @click="router.go(packageUrl(p))">
          <td>
            <a class="pkg" :href="packageUrl(p)" @click.stop>
              <span class="name">{{ p.dir }}</span><span class="slug">{{ p.name }}</span>
            </a>
          </td>
          <td class="col-desc">
            <div class="desc">{{ p.description }}</div>
          </td>
          <td class="hide-sm">
            <span class="category"><span class="category-dot" :class="`category-${p.category}`" />{{ categoryTitle(p.category) }}</span>
          </td>
          <td class="hide-sm">
            <div class="badges">
              <span v-for="f in p.frameworks" :key="f" class="badge">{{ f }}</span>
              <span v-if="!p.frameworks.length" class="muted">—</span>
            </div>
          </td>
          <td class="hide-sm"><span class="badge mono">{{ p.php }}</span></td>
          <td class="hide-sm muted nowrap">{{ formatDate(p.updated) }}</td>
          <td>
            <div class="actions">
              <button class="icon-button" type="button" :title="`Copy: ${p.install}`" @click.stop="copy(p.install)">
                <svg v-if="copied === p.install" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
                <svg v-else viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
              </button>
              <a
                class="icon-button"
                :href="`https://github.com/${p.name}`"
                target="_blank"
                rel="noreferrer"
                title="Read-only repository"
                @click.stop
              >
                <svg class="github" viewBox="0 0 24 24"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.8 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .5Z" /></svg>
              </a>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    <div v-if="!visible.length" class="empty">
      <strong>No packages match.</strong>
      Try another word, <button class="linkish" type="button" @click="reset">reset the filters</button> or
      <button class="linkish" type="button" @click="openSearch(query)">search all {{ pagesCount }} pages</button>.
    </div>
  </div>
</template>

<style scoped>
.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  color: var(--vp-c-text-2);
}
.icon-button:hover {
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
}
.icon-button svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.icon-button svg.github,
.home-button svg.github {
  fill: currentColor;
  stroke: none;
}

.packages-home {
  max-width: 1152px;
  margin: 0 auto;
  padding: 40px 24px 64px;
}
.home-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 40px;
  align-items: center;
  padding-bottom: 32px;
}
.home-hero h1 {
  margin: 0 0 12px;
  font-size: 40px;
  font-weight: 650;
  line-height: 46px;
  letter-spacing: -0.035em;
}
.home-intro p {
  max-width: 560px;
  margin: 0 0 20px;
  color: var(--vp-c-text-2);
  font-size: 16px;
  line-height: 26px;
}
.home-filter {
  position: relative;
  display: flex;
  align-items: center;
  max-width: 560px;
}
.home-filter .vpi-search {
  position: absolute;
  left: 14px;
  color: var(--vp-c-text-3);
}
.home-filter input {
  width: 100%;
  height: 44px;
  padding: 0 14px 0 40px;
  border: 1px solid var(--vp-c-border);
  border-radius: 12px;
  background: var(--vp-c-bg);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.04), 0 4px 16px rgb(0 0 0 / 0.04);
  font-size: 15px;
}
.home-filter input:focus {
  border-color: var(--vp-c-text-3);
  outline: none;
}
.home-hint {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 10px 0 0;
  color: var(--vp-c-text-3);
  font-size: 13px;
}
.linkish {
  color: var(--vp-c-text-2);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.linkish:hover {
  color: var(--vp-c-text-1);
}
kbd {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 5px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 5px;
  background: var(--vp-c-bg-alt);
  color: var(--vp-c-text-3);
  font-family: var(--vp-font-family-base);
  font-size: 11px;
  font-weight: 500;
}
.start-box {
  padding: 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background: var(--vp-c-bg-alt);
}
.start-box h3 {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
}
.start-box p {
  margin: 0 0 12px;
  color: var(--vp-c-text-2);
  font-size: 13.5px;
  line-height: 21px;
}
.install-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 4px 4px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--radius);
  background: var(--vp-c-bg);
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
}
.install-row .prompt {
  color: var(--vp-c-text-3);
  user-select: none;
}
.install-row code {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.start-box .links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}
.home-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 500;
}
.home-button.secondary {
  border-color: var(--vp-c-divider);
  background: var(--vp-c-bg);
}
.home-button.secondary:hover,
.home-button.ghost:hover {
  background: var(--vp-c-bg-soft);
}
.home-button.ghost {
  color: var(--vp-c-text-2);
}
.home-button svg {
  width: 15px;
  height: 15px;
}

.home-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.tabs {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius);
  background: var(--vp-c-bg-soft);
}
.tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border-radius: 8px;
  color: var(--vp-c-text-2);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
}
.tab:hover {
  color: var(--vp-c-text-1);
}
.tab.active {
  background: var(--vp-c-bg);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.06), 0 0 0 1px var(--vp-c-divider);
  color: var(--vp-c-text-1);
}
.tab .count {
  color: var(--vp-c-text-3);
  font-variant-numeric: tabular-nums;
}
.chips {
  display: flex;
  gap: 6px;
}
.chip {
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  color: var(--vp-c-text-2);
  font-size: 13px;
  font-weight: 500;
}
.chip:hover {
  border-color: var(--vp-c-border);
  color: var(--vp-c-text-1);
}
.chip.on {
  border-color: var(--vp-c-brand-3);
  background: var(--vp-c-brand-3);
  color: var(--vp-button-brand-text);
}

.packages {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  text-align: left;
}
.packages thead {
  border-block: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-3);
  font-size: 13px;
}
.packages th {
  padding: 8px;
  font-weight: 500;
  white-space: nowrap;
}
.packages tbody tr {
  border-bottom: 1px solid var(--vp-c-divider);
  cursor: pointer;
}
.packages tbody tr:hover {
  background: var(--vp-c-bg-alt);
}
.packages td {
  padding: 10px 8px;
  vertical-align: middle;
}
.packages .pkg {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.packages .name {
  color: var(--vp-c-text-1);
  font-weight: 500;
}
.packages .slug {
  color: var(--vp-c-text-3);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
}
.packages .desc {
  max-width: 420px;
  color: var(--vp-c-text-2);
}
.packages .category {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--vp-c-text-2);
  white-space: nowrap;
}
.badges {
  display: flex;
  gap: 4px;
}
.badge {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 7px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  color: var(--vp-c-text-2);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
.badge.mono {
  font-family: var(--vp-font-family-mono);
  font-size: 11.5px;
  font-weight: 400;
}
.muted {
  color: var(--vp-c-text-3);
}
.nowrap {
  white-space: nowrap;
}
.packages .actions {
  display: flex;
  justify-content: flex-end;
  gap: 2px;
  opacity: 0.4;
  transition: opacity 0.15s;
}
.packages tr:hover .actions,
.packages .actions:focus-within {
  opacity: 1;
}
.empty {
  padding: 48px 16px;
  color: var(--vp-c-text-3);
  text-align: center;
}
.empty strong {
  display: block;
  margin-bottom: 4px;
  color: var(--vp-c-text-1);
}

@media (max-width: 860px) {
  .packages-home {
    padding-top: 24px;
  }
  .home-hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
  .home-hero h1 {
    font-size: 32px;
    line-height: 38px;
  }
  .packages .col-desc,
  .packages .hide-sm {
    display: none;
  }
  .packages .slug {
    overflow-wrap: anywhere;
  }
  .packages .actions {
    opacity: 1;
  }
}
</style>
