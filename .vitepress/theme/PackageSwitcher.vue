<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useData, withBase } from 'vitepress';
import { useDocs } from './docs';

const docs = useDocs();
const { page } = useData();
const open = ref(false);
const root = ref<HTMLElement>();

const current = computed(() => {
  const slug = page.value.relativePath.match(/^packages\/([^/]+)\//)?.[1];
  return docs.value.packages.find((p) => p.slug === slug);
});
const groups = computed(() => {
  const list = [...docs.value.categories, { key: 'other', title: 'Other' }];
  return list
    .map((c) => ({ ...c, packages: docs.value.packages.filter((p) => p.category === c.key) }))
    .filter((c) => c.packages.length);
});

watch(() => page.value.relativePath, () => (open.value = false));

function close(event: Event) {
  if (event instanceof KeyboardEvent ? event.key === 'Escape' : !root.value?.contains(event.target as Node)) open.value = false;
}

onMounted(() => {
  document.addEventListener('click', close);
  document.addEventListener('keydown', close);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', close);
  document.removeEventListener('keydown', close);
});
</script>

<template>
  <div v-if="current" ref="root" class="package-switcher">
    <a class="back" :href="withBase('/')">← All packages</a>
    <button class="switcher-button" type="button" aria-haspopup="menu" :aria-expanded="open" @click="open = !open">
      <span class="category-dot" :class="`category-${current.category}`" />
      <span class="main">
        <span class="name">{{ current.dir }}</span>
        <span class="slug">{{ current.name }}</span>
      </span>
      <span class="vpi-chevron-down" aria-hidden="true" />
    </button>
    <div v-if="open" class="dropdown" role="menu">
      <template v-for="c in groups" :key="c.key">
        <div class="dropdown-title"><span class="category-dot" :class="`category-${c.key}`" />{{ c.title }}</div>
        <a
          v-for="p in c.packages"
          :key="p.slug"
          class="dropdown-item"
          :class="{ current: p.slug === current.slug }"
          role="menuitem"
          :href="withBase(`/packages/${p.slug}/`)"
          :title="p.dir"
        >
          {{ p.dir }}
        </a>
      </template>
    </div>
  </div>
</template>

<style scoped>
.package-switcher {
  padding: 20px 0 8px;
}
.package-switcher .back {
  display: inline-block;
  margin-bottom: 12px;
  color: var(--vp-c-text-3);
  font-size: 13px;
  font-weight: 500;
}
.package-switcher .back:hover {
  color: var(--vp-c-text-1);
}
.switcher-button {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--radius);
  background: var(--vp-c-bg);
  text-align: left;
}
.switcher-button:hover {
  border-color: var(--vp-c-border);
}
.package-switcher .main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.package-switcher .name {
  color: var(--vp-c-text-1);
  font-size: 14px;
  font-weight: 600;
}
.package-switcher .slug {
  overflow: hidden;
  color: var(--vp-c-text-3);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dropdown {
  position: static;
  min-width: 0;
  max-height: 420px;
  margin-top: 6px;
  overflow: auto;
  box-shadow: none;
}
.dropdown-item {
  display: block;
  padding: 4px 10px 4px 26px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
