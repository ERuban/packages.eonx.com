import type { Theme } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import { h } from 'vue';
import HomePage from './HomePage.vue';
import OldVersionBanner from './OldVersionBanner.vue';
import PackageSwitcher from './PackageSwitcher.vue';
import VersionSwitcher from './VersionSwitcher.vue';
import './style.css';

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'layout-top': () => h(OldVersionBanner),
      'nav-bar-content-after': () => h(VersionSwitcher),
      'sidebar-nav-before': () => h(PackageSwitcher),
    }),
  enhanceApp({ app }) {
    app.component('HomePage', HomePage);
  },
} satisfies Theme;
