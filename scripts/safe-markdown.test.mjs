import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMarkdownRenderer } from 'vitepress';
import { compileTemplate } from 'vue/compiler-sfc';
import { safeMarkdownOptions } from '../.vitepress/safe-markdown.ts';

const canary = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'safe-markdown-')), 'canary.md');
fs.writeFileSync(canary, 'CANARY-FILE-CONTENT');
const md = await createMarkdownRenderer(process.cwd(), { component: false, ...safeMarkdownOptions }, '/', console);
const render = (src, relativePath = 'packages/x/index.md') => md.renderAsync(src, { relativePath });
const compiles = (html) => compileTemplate({ source: html, filename: 'x.md', id: 'x' }).errors.length === 0;

const payloads = [
  'P {{ 1 + 1 }} `{{ 2 }}` [{{ 3 }}](https://example.com)\n\n| a |\n|---|\n| {{ 4 }} |',
  '# H {{ 5 }}\n\n    {{ 6 }}',
  '<script setup>\nconsole.log(1)\n</script>\n\n<script>alert(1)</script>',
  'X <img src=x onerror=alert(1)> <a href="javascript:alert(2)">x</a> <b v-html="1">y</b> <i :title="1" @click="2">z</i>',
  '## Heading {onclick="alert(3)"}\n\nText {onmouseover="alert(4)"}',
  '> [!WARNING] <img src=x onerror=alert(5)> {{ 7 }}\n> body',
  '::: tip <img src=x onerror=alert(6)> {{ 8 }}\nx\n:::',
  '::: code-group\n\n```php [<img src=x onerror=alert(7)>]\necho 1;\n```\n\n:::',
  "```html-vue\n{{ '<img src=x onerror=alert(8)>' }}\n```",
  "```JS-VUE:line-numbers {1}\n{{ '<div v-html=1>' }}\n```",
  "```html\\-vue\n{{ '<img src=x onerror=alert(9)>' }}\n```\n\n```html-[x]vue\n{{ '<img src=x onerror=alert(10)>' }}\n```\n\n```html&#45;vue\n{{ '<img src=x onerror=alert(11)>' }}\n```\n\n```html--vuevue\n{{ '<img src=x onerror=alert(12)>' }}\n```",
  `<<< ${canary}\n\n<!--@include: ${canary}-->`,
  '![local](../../../x.png) <HomePage />',
  '<HomePage />',
];
for (const src of payloads) {
  const html = await render(src);
  assert.ok(compiles(html), `not a Vue template: ${html}`);
  assert.doesNotMatch(html, /[{}]/, `braces left in: ${html}`);
  assert.doesNotMatch(html.replace(/"[^"]*"/g, '""'), /<[a-z][^>]*\s(on\w+|v-(?!pre\b)[\w-]+|:[\w-]+|@[\w-]+)\s*=/i, `active attribute in: ${html}`);
  assert.doesNotMatch(html, /<script|<HomePage|href="\s*javascript:|CANARY-FILE-CONTENT/i, html);
  for (const pre of html.match(/<pre class="shiki[^>]*>/g) ?? []) assert.match(pre, /\sv-pre\b/, html);
}
assert.match(await render('![local](../x.png) ![remote](https://example.com/x.png)'), /<img src="" alt="local"> <img src="https:\/\/example\.com\/x\.png" alt="remote">/);
const allowed = '<div align="center" onclick="x()">\n\n<p style="display: none">a</p>\n\n</div>\n\n<details><summary>b</summary>c<br>d</details>';
assert.equal(
  (await render(allowed)).replace(/\s+/g, ''),
  '<divalign="center"><pstyle="display:none">a</p></div><details><summary>b</summary>c<br>d</details>',
);
assert.equal((await render('<HomePage />\n', 'index.md')).trim(), '<HomePage />');
const unbalanced = ['<p>a', 'x <p>y', '<div>\n\nb\n\n</div>\n\n</div>', '<details><summary>a</summary>\n\n- b\n', '<p>a\n\n```bash\necho {{ b }}\n```\n'];
for (const src of unbalanced) {
  const html = await render(src);
  assert.ok(compiles(html), html);
  assert.match(html, /&lt;(p|div|details)&gt;/, html);
  assert.doesNotMatch(html, /markdown-it-async/, html);
}
assert.match(await render(unbalanced.at(-1)), /<pre class="shiki[^>]*\sv-pre\b/);
console.log(`safe markdown: ${payloads.length + 4 + unbalanced.length} checks passed`);
