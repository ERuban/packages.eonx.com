<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useData } from 'vitepress';
import { formatDate, openKeepingHash, pageInVersion, useDocs } from './docs';

const docs = useDocs();
const { page } = useData();
const open = ref(false);
const root = ref<HTMLElement>();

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
  <div ref="root" class="version-switcher">
    <button class="version-button" type="button" aria-haspopup="menu" :aria-expanded="open" @click="open = !open">
      {{ docs.version }}<span class="vpi-chevron-down" aria-hidden="true" />
    </button>
    <div v-if="open" class="dropdown" role="menu">
      <a
        v-for="v in docs.versions"
        :key="v.key"
        class="dropdown-item"
        :class="{ current: v.key === docs.version }"
        role="menuitem"
        :href="pageInVersion(docs, v.key, page.relativePath)"
        target="_self"
        @click="openKeepingHash($event, pageInVersion(docs, v.key, page.relativePath))"
      >
        <span class="title">
          {{ v.key }}<span v-if="v.key === docs.latest" class="pill">latest</span>
        </span>
        <span class="sub">{{ v.release }} · {{ formatDate(v.released) }} · <code>{{ v.branch }}</code></span>
      </a>
      <div class="dropdown-separator" />
      <a class="dropdown-item" role="menuitem" href="https://github.com/eonx-com/easy-monorepo/releases" target="_blank" rel="noreferrer">
        <span class="title">All releases ↗</span>
      </a>
    </div>
  </div>
</template>

<style scoped>
.version-switcher {
  position: relative;
  display: flex;
  align-items: center;
  margin-left: 8px;
}
.version-button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--radius);
  color: var(--vp-c-text-1);
  font-size: 14px;
  font-weight: 500;
}
.version-button:hover {
  border-color: var(--vp-c-border);
}
.dropdown {
  top: 40px;
  right: 0;
}
.version-switcher .title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
}
.version-switcher .sub {
  color: var(--vp-c-text-3);
  font-size: 12px;
}
.version-switcher code {
  font-size: 11.5px;
}
.pill {
  padding: 0 6px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  color: var(--vp-c-text-2);
  font-size: 11px;
  font-weight: 500;
  line-height: 18px;
}


@media (max-width: 640px) {
  .version-switcher {
    margin-left: 4px;
  }
}
</style>
