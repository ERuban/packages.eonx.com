<script setup lang="ts">
import { computed } from 'vue';
import { useData } from 'vitepress';
import { openKeepingHash, pageInVersion, useDocs, versionRoot } from './docs';

const docs = useDocs();
const { page } = useData();
const version = computed(() => docs.value.versions.find((v) => v.key === docs.value.version));
const latestPage = computed(() => pageInVersion(docs.value, docs.value.latest, page.value.relativePath));
</script>

<template>
  <div v-if="docs.version !== docs.latest" class="old-version-banner">
    <span class="long">
      You are reading the docs for <strong>{{ docs.version }}</strong> ({{ version?.release }}). The latest version is
      <strong>{{ docs.latest }}</strong>.
    </span>
    <span class="short"><strong>{{ docs.version }}</strong> docs.</span>
    <a :href="latestPage" target="_self" @click="openKeepingHash($event, latestPage)">Open this page in {{ docs.latest }}</a>
    <template v-if="docs.guide">
      <span aria-hidden="true">·</span>
      <a :href="`${versionRoot(docs, docs.latest)}${docs.guide.route}.html`" target="_self">Upgrade guide</a>
    </template>
  </div>
</template>

<style scoped>
.old-version-banner {
  position: fixed;
  inset: 0 0 auto;
  z-index: var(--vp-z-index-layout-top);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: var(--vp-layout-top-height);
  padding: 0 16px;
  border-bottom: 1px solid #fde68a;
  background: #fffbeb;
  color: #78350f;
  font-size: 13.5px;
  white-space: nowrap;
}
.dark .old-version-banner {
  border-bottom-color: rgb(253 230 138 / 0.22);
  background: #1f1608;
  color: #fde68a;
}
.old-version-banner a {
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.old-version-banner .short {
  display: none;
}


@media (max-width: 640px) {
  .old-version-banner .long {
    display: none;
  }
  .old-version-banner .short {
    display: inline;
  }
}
</style>
