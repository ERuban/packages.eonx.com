import assert from 'node:assert/strict';
import { eachTextLine, rewriteLinks } from './markdown-lines.mjs';

const page = [
  'See [usage](docs/usage.md) and [the reference][ref].',
  '',
  '[ref]: <docs/ref.md> "Reference"',
  '',
  '> ```bash',
  "> echo '[README](../readme.md)'",
  '> ```',
  '',
  "    echo '[README](docs/usage.md)'",
  '',
  '<div>',
  '[x](docs/usage.md)',
  '</div>',
  '',
  '- ```bash',
  "  echo '[README](docs/usage.md)'",
  '  ```',
  '',
  '```bash',
  "echo '[README](docs/usage.md)'",
  '```',
  '> Back to [the intro](../readme.md), not `[a](b.md)`.',
];
const lines = [...page];
rewriteLinks(lines, (href) => `/site/${href}`);
const changed = {
  0: 'See [usage](/site/docs/usage.md) and [the reference][ref].',
  2: '[ref]: </site/docs/ref.md> "Reference"',
  21: '> Back to [the intro](/site/../readme.md), not `[a](b.md)`.',
};
assert.deepEqual(lines, page.map((line, i) => changed[i] ?? line));

const visited = [];
eachTextLine(['# A', '', '    # not a heading', '', '<div id="x">', '</div>', '', '```', '# in a fence', '```', '# B'], (_, i) => visited.push(i));
assert.deepEqual(visited, [0, 1, 3, 4, 5, 6, 10]);
console.log(`markdown lines: ${page.length + 1} checks passed`);
