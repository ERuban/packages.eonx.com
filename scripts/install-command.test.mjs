import assert from 'node:assert/strict';
import { createMarkdownRenderer } from 'vitepress';
import { safeMarkdownOptions } from '../.vitepress/safe-markdown.ts';
import { installCommands, rewriteTokens } from './install-command.mjs';

const md = await createMarkdownRenderer(process.cwd(), { component: false, ...safeMarkdownOptions }, '/', console);
const leaves = (tokens) => tokens.flatMap((t) => (t.children ? t.children.map((c) => `${c.type}:${c.content}`) : [`${t.type}:${t.content}`]));
const check = (markdown, latest, previous) => {
  for (const [constraint, expected] of [['', latest], ['^6.0', previous]]) {
    const tokens = md.parse(markdown, {});
    rewriteTokens(tokens, constraint);
    assert.deepEqual(leaves(tokens), leaves(md.parse(expected, {})), `${JSON.stringify(markdown)} on ${constraint || 'latest'}`);
  }
};
const bash = (code) => `\`\`\`bash\n${code}\n\`\`\``;

const shell = [
  ['composer require eonx-com/easy-foo', 'composer require eonx-com/easy-foo', 'composer require "eonx-com/easy-foo:^6.0"'],
  ['composer require "eonx-com/easy-foo"', 'composer require "eonx-com/easy-foo"', 'composer require "eonx-com/easy-foo:^6.0"'],
  ["composer require 'eonx/easy-foo'", "composer require 'eonx-com/easy-foo'", 'composer require "eonx-com/easy-foo:^6.0"'],
  ["composer require e'onx/easy-foo'", "composer require e'onx-com/easy-foo'", 'composer require "eonx-com/easy-foo:^6.0"'],
  ['composer require --dev eonx-com/easy-foo', 'composer require --dev eonx-com/easy-foo', 'composer require --dev "eonx-com/easy-foo:^6.0"'],
  ['composer require --dev\teonx/easy-foo', 'composer require --dev\teonx-com/easy-foo', 'composer require --dev\t"eonx-com/easy-foo:^6.0"'],
  ['composer require eonx-com/easy-foo eonx/easy-bar', 'composer require eonx-com/easy-foo eonx-com/easy-bar', 'composer require "eonx-com/easy-foo:^6.0" "eonx-com/easy-bar:^6.0"'],
  ['composer require eonx/easy-foo:^6.5', 'composer require eonx-com/easy-foo:^6.5'],
  ['composer require eonx/easy-foo=^6.2', 'composer require eonx-com/easy-foo=^6.2'],
  ['composer require "eonx/easy-foo=^6.2"', 'composer require "eonx-com/easy-foo=^6.2"'],
  ['composer require "eonx/easy-foo ^6.2"', 'composer require "eonx-com/easy-foo ^6.2"'],
  ['composer require "eonx/easy-foo:^6.0 || ^7.0"', 'composer require "eonx-com/easy-foo:^6.0 || ^7.0"'],
  ["composer require eonx/easy-foo:'>=6.2'", "composer require eonx-com/easy-foo:'>=6.2'"],
  ['composer require eonx/easy-foo:"$VERSION"', 'composer require eonx-com/easy-foo:"$VERSION"'],
  ['composer require "eonx/easy-foo:\\$V"', 'composer require "eonx-com/easy-foo:\\$V"'],
  ['composer require "eonx/easy-foo:${V:-^6.0}"', 'composer require "eonx-com/easy-foo:${V:-^6.0}"'],
  ['composer require eonx/easy-foo:`cat version`', 'composer require eonx-com/easy-foo:`cat version`'],
  ['composer require eonx/easy-foo ^6.2', 'composer require eonx-com/easy-foo ^6.2'],
  ['composer require eonx-com/easy-foo 6.2.*', 'composer require eonx-com/easy-foo 6.2.*'],
  ['composer require eonx-com/easy-foo --dev dev-master', 'composer require eonx-com/easy-foo --dev dev-master'],
  ['composer require eonx/easy-foo $(cat version)', 'composer require eonx-com/easy-foo $(cat version)'],
  ['composer require eonx-com/easy-foo php', 'composer require eonx-com/easy-foo php', 'composer require "eonx-com/easy-foo:^6.0" php'],
  ['composer require eonx-com/easy-foo easy-*', 'composer require eonx-com/easy-foo easy-*', 'composer require "eonx-com/easy-foo:^6.0" easy-*'],
  ['composer require $(cat list) eonx/easy-foo', 'composer require $(cat list) eonx-com/easy-foo', 'composer require $(cat list) "eonx-com/easy-foo:^6.0"'],
  ['composer require $(echo ")") eonx/easy-foo', 'composer require $(echo ")") eonx-com/easy-foo', 'composer require $(echo ")") "eonx-com/easy-foo:^6.0"'],
  ['composer require "x\\"y" eonx/easy-foo', 'composer require "x\\"y" eonx-com/easy-foo', 'composer require "x\\"y" "eonx-com/easy-foo:^6.0"'],
  ['composer require symfony/monolog-bundle eonx-com/easy-foo/sub', 'composer require symfony/monolog-bundle eonx-com/easy-foo/sub'],
  ['composer require eonx/- eonx/easy-', 'composer require eonx/- eonx/easy-'],
  ['composer require eonx/easy_foo.bar--baz', 'composer require eonx-com/easy_foo.bar--baz', 'composer require "eonx-com/easy_foo.bar--baz:^6.0"'],
  ['composer require-dev eonx/easy-foo', 'composer require-dev eonx/easy-foo'],
  ['composer require composer require eonx/easy-foo', 'composer require composer require eonx-com/easy-foo', 'composer require composer require "eonx-com/easy-foo:^6.0"'],
  ['composer r eonx/easy-foo', 'composer r eonx-com/easy-foo', 'composer r "eonx-com/easy-foo:^6.0"'],
  ['composer global require eonx/easy-foo', 'composer global require eonx-com/easy-foo', 'composer global require "eonx-com/easy-foo:^6.0"'],
  ['php composer.phar require eonx/easy-foo', 'php composer.phar require eonx-com/easy-foo', 'php composer.phar require "eonx-com/easy-foo:^6.0"'],
  ['echo composer require eonx/example', 'echo composer require eonx/example'],
  ['docker run --rm composer require eonx/example', 'docker run --rm composer require eonx/example'],
  ['sudo -u www composer require eonx/example', 'sudo -u www composer require eonx/example'],
  ['"A"=1 composer require eonx/example', '"A"=1 composer require eonx/example'],
  ['"if" composer require eonx/example', '"if" composer require eonx/example'],
  [
    '$ COMPOSER_MEMORY_LIMIT=-1 sudo env A=1 composer require eonx/easy-foo',
    '$ COMPOSER_MEMORY_LIMIT=-1 sudo env A=1 composer require eonx-com/easy-foo',
    '$ COMPOSER_MEMORY_LIMIT=-1 sudo env A=1 composer require "eonx-com/easy-foo:^6.0"',
  ],
  [
    'if ! composer require eonx/easy-foo; then exit 1; fi',
    'if ! composer require eonx-com/easy-foo; then exit 1; fi',
    'if ! composer require "eonx-com/easy-foo:^6.0"; then exit 1; fi',
  ],
  [
    'composer require --working-dir eonx/project eonx/easy-foo',
    'composer require --working-dir eonx/project eonx-com/easy-foo',
    'composer require --working-dir eonx/project "eonx-com/easy-foo:^6.0"',
  ],
  [
    'composer require --working-dir=eonx/project eonx/easy-foo',
    'composer require --working-dir=eonx/project eonx-com/easy-foo',
    'composer require --working-dir=eonx/project "eonx-com/easy-foo:^6.0"',
  ],
  ['composer require -nd eonx/project eonx/easy-foo', 'composer require -nd eonx/project eonx-com/easy-foo', 'composer require -nd eonx/project "eonx-com/easy-foo:^6.0"'],
  ['composer require -deonx/project eonx/easy-foo', 'composer require -deonx/project eonx-com/easy-foo', 'composer require -deonx/project "eonx-com/easy-foo:^6.0"'],
  ['composer -d eonx/project require eonx/easy-foo', 'composer -d eonx/project require eonx-com/easy-foo', 'composer -d eonx/project require "eonx-com/easy-foo:^6.0"'],
  ['composer require eonx/easy-foo --prefer-install dist', 'composer require eonx-com/easy-foo --prefer-install dist', 'composer require "eonx-com/easy-foo:^6.0" --prefer-install dist'],
  ['composer require --working-dir -n eonx/easy-foo', 'composer require --working-dir -n eonx-com/easy-foo', 'composer require --working-dir -n "eonx-com/easy-foo:^6.0"'],
  ['composer require -- eonx/easy-foo', 'composer require -- eonx-com/easy-foo', 'composer require -- "eonx-com/easy-foo:^6.0"'],
  ['composer require --unknown eonx/project eonx/easy-foo', 'composer require --unknown eonx/project eonx/easy-foo'],
  ['composer require -x eonx/easy-foo', 'composer require -x eonx/easy-foo'],
  ['composer require eonx-com/easy-foo 6.2 2>/dev/null', 'composer require eonx-com/easy-foo 6.2 2>/dev/null'],
  ['composer require eonx/easy-foo:^6.2>install.log', 'composer require eonx-com/easy-foo:^6.2>install.log'],
  ['composer require eonx/easy-foo:^6.2 > eonx/install-log', 'composer require eonx-com/easy-foo:^6.2 > eonx/install-log'],
  ['composer require eonx/easy-foo:^6.2|tee eonx/log', 'composer require eonx-com/easy-foo:^6.2|tee eonx/log'],
  ['composer require eonx/easy-foo>install.log', 'composer require eonx-com/easy-foo>install.log', 'composer require "eonx-com/easy-foo:^6.0">install.log'],
  ['composer require eonx-com/easy-foo >=6.1', 'composer require eonx-com/easy-foo >=6.1', 'composer require "eonx-com/easy-foo:^6.0" >=6.1'],
  ['composer require eonx-com/easy-foo 2>&1', 'composer require eonx-com/easy-foo 2>&1', 'composer require "eonx-com/easy-foo:^6.0" 2>&1'],
  ['composer require eonx/easy-foo;ls eonx/x', 'composer require eonx-com/easy-foo;ls eonx/x', 'composer require "eonx-com/easy-foo:^6.0";ls eonx/x'],
  ['(composer require eonx/easy-foo)', '(composer require eonx-com/easy-foo)', '(composer require "eonx-com/easy-foo:^6.0")'],
  [
    'composer require eonx/easy-foo && composer require eonx/easy-bar ^6.2',
    'composer require eonx-com/easy-foo && composer require eonx-com/easy-bar ^6.2',
    'composer require "eonx-com/easy-foo:^6.0" && composer require eonx-com/easy-bar ^6.2',
  ],
  ['composer require eonx-com/easy-foo --dev && ls', 'composer require eonx-com/easy-foo --dev && ls', 'composer require "eonx-com/easy-foo:^6.0" --dev && ls'],
  ['composer require eonx/easy-foo\n^6.2', 'composer require eonx-com/easy-foo\n^6.2', 'composer require "eonx-com/easy-foo:^6.0"\n^6.2'],
  [
    'composer require eonx/easy-foo # composer require eonx/example',
    'composer require eonx-com/easy-foo # composer require eonx/example',
    'composer require "eonx-com/easy-foo:^6.0" # composer require eonx/example',
  ],
  ['# composer require eonx/example', '# composer require eonx/example'],
  [
    'cat <<EOF\ncomposer require eonx/example\nEOF\ncomposer require eonx/easy-foo',
    'cat <<EOF\ncomposer require eonx/example\nEOF\ncomposer require eonx-com/easy-foo',
    'cat <<EOF\ncomposer require eonx/example\nEOF\ncomposer require "eonx-com/easy-foo:^6.0"',
  ],
  [
    "cat <<-'END' >out; cat <<A\n\tcomposer require eonx/a\n\tEND\ncomposer require eonx/b\nA\ncomposer require eonx/easy-foo",
    "cat <<-'END' >out; cat <<A\n\tcomposer require eonx/a\n\tEND\ncomposer require eonx/b\nA\ncomposer require eonx-com/easy-foo",
    "cat <<-'END' >out; cat <<A\n\tcomposer require eonx/a\n\tEND\ncomposer require eonx/b\nA\ncomposer require \"eonx-com/easy-foo:^6.0\"",
  ],
  ['cat <<EOF\ncomposer require eonx/example', 'cat <<EOF\ncomposer require eonx/example'],
  [
    'cat <<<"composer require eonx/example"\ncomposer require eonx/easy-foo',
    'cat <<<"composer require eonx/example"\ncomposer require eonx-com/easy-foo',
    'cat <<<"composer require eonx/example"\ncomposer require "eonx-com/easy-foo:^6.0"',
  ],
  ["echo 'a\ncomposer require eonx/example\nb'", "echo 'a\ncomposer require eonx/example\nb'"],
  [
    'composer require eonx/easy-foo "x\n" eonx/easy-bar',
    'composer require eonx-com/easy-foo "x\n" eonx-com/easy-bar',
    'composer require eonx-com/easy-foo "x\n" "eonx-com/easy-bar:^6.0"',
  ],
  ['composer require "eonx/easy-foo', 'composer require "eonx/easy-foo'],
  ['composer require eonx/easy\\-foo', 'composer require eonx-com/easy\\-foo', 'composer require "eonx-com/easy-foo:^6.0"'],
  ['composer require "eonx/easy\\-foo"', 'composer require "eonx/easy\\-foo"'],
  ['composer require "eonx/easy-\\\nfoo"', 'composer require "eonx-com/easy-\\\nfoo"', 'composer require "eonx-com/easy-foo:^6.0"'],
  [
    'composer require eonx/easy-foo \\\n    eonx/easy-bar',
    'composer require eonx-com/easy-foo \\\n    eonx-com/easy-bar',
    'composer require "eonx-com/easy-foo:^6.0" \\\n    "eonx-com/easy-bar:^6.0"',
  ],
  ['composer require eonx/easy-foo\\\n  ^6.2', 'composer require eonx-com/easy-foo\\\n  ^6.2'],
  ['composer require eonx/easy-foo\\', 'composer require eonx-com/easy-foo\\', 'composer require "eonx-com/easy-foo:^6.0"\\'],
  ["composer require 'eonx/easy-foo", "composer require 'eonx/easy-foo"],
  ['composer require --working-dir -x eonx/easy-foo', 'composer require --working-dir -x eonx/easy-foo'],
  ['composer require eonx/easy-foo -', 'composer require eonx-com/easy-foo -'],
  ['composer require " eonx/easy-foo"', 'composer require " eonx-com/easy-foo"', 'composer require "eonx-com/easy-foo:^6.0"'],
  ['composer require "$(echo " eonx/x ")" eonx/easy-foo', 'composer require "$(echo " eonx/x ")" eonx-com/easy-foo', 'composer require "$(echo " eonx/x ")" "eonx-com/easy-foo:^6.0"'],
  ["composer require $'it\\'s' eonx/easy-foo", "composer require $'it\\'s' eonx-com/easy-foo", "composer require $'it\\'s' \"eonx-com/easy-foo:^6.0\""],
  ['composer require `echo \\` eonx/x` eonx/easy-foo', 'composer require `echo \\` eonx/x` eonx-com/easy-foo', 'composer require `echo \\` eonx/x` "eonx-com/easy-foo:^6.0"'],
  [
    'cat <<EOF\nx \\\nEOF\ncomposer require eonx/example\nEOF\ncomposer require eonx/easy-foo',
    'cat <<EOF\nx \\\nEOF\ncomposer require eonx/example\nEOF\ncomposer require eonx-com/easy-foo',
    'cat <<EOF\nx \\\nEOF\ncomposer require eonx/example\nEOF\ncomposer require "eonx-com/easy-foo:^6.0"',
  ],
  [
    "cat <<'EOF'\nx \\\nEOF\ncomposer require eonx/easy-foo",
    "cat <<'EOF'\nx \\\nEOF\ncomposer require eonx-com/easy-foo",
    "cat <<'EOF'\nx \\\nEOF\ncomposer require \"eonx-com/easy-foo:^6.0\"",
  ],
  [
    'cat <<EOF\nx \\\\\nEOF\ncomposer require eonx/easy-foo',
    'cat <<EOF\nx \\\\\nEOF\ncomposer require eonx-com/easy-foo',
    'cat <<EOF\nx \\\\\nEOF\ncomposer require "eonx-com/easy-foo:^6.0"',
  ],
  [
    'cat <<EO\\\nF\ncomposer require eonx/example \\\nEOF\ncomposer require eonx/example\nEOF\ncomposer require eonx/easy-foo',
    'cat <<EO\\\nF\ncomposer require eonx/example \\\nEOF\ncomposer require eonx/example\nEOF\ncomposer require eonx-com/easy-foo',
    'cat <<EO\\\nF\ncomposer require eonx/example \\\nEOF\ncomposer require eonx/example\nEOF\ncomposer require "eonx-com/easy-foo:^6.0"',
  ],
  ['args=(composer require eonx/example)', 'args=(composer require eonx/example)'],
  ['declare -a args=(composer require eonx/example)', 'declare -a args=(composer require eonx/example)'],
  ['args=(composer require eonx/example', 'args=(composer require eonx/example'],
  ['args=(x; composer require eonx/example)', 'args=(x; composer require eonx/example)'],
  ['ar\\\ngs=(composer require eonx/example)', 'ar\\\ngs=(composer require eonx/example)'],
  ['A\\\n=1 composer require eonx/easy-foo', 'A\\\n=1 composer require eonx-com/easy-foo', 'A\\\n=1 composer require "eonx-com/easy-foo:^6.0"'],
  [
    'i\\\nf composer require eonx/easy-foo; then :; fi',
    'i\\\nf composer require eonx-com/easy-foo; then :; fi',
    'i\\\nf composer require "eonx-com/easy-foo:^6.0"; then :; fi',
  ],
  [
    'out=$(cat <<EOF\n)\ncomposer require eonx/example\nEOF\n)\ncomposer require eonx/easy-foo',
    'out=$(cat <<EOF\n)\ncomposer require eonx/example\nEOF\n)\ncomposer require eonx-com/easy-foo',
    'out=$(cat <<EOF\n)\ncomposer require eonx/example\nEOF\n)\ncomposer require "eonx-com/easy-foo:^6.0"',
  ],
  ['x=$(echo a # )\ncomposer require eonx/example\n)', 'x=$(echo a # )\ncomposer require eonx/example\n)'],
  ['echo $(( 1<<2\n)); composer require eonx/easy-foo', 'echo $(( 1<<2\n)); composer require eonx-com/easy-foo', 'echo $(( 1<<2\n)); composer require "eonx-com/easy-foo:^6.0"'],
  ["echo ${x:-'}'} && composer require eonx/easy-foo", "echo ${x:-'}'} && composer require eonx-com/easy-foo", "echo ${x:-'}'} && composer require \"eonx-com/easy-foo:^6.0\""],
  [
    'x=$( (echo a); composer require eonx/example ); composer require eonx/easy-foo',
    'x=$( (echo a); composer require eonx/example ); composer require eonx-com/easy-foo',
    'x=$( (echo a); composer require eonx/example ); composer require "eonx-com/easy-foo:^6.0"',
  ],
  [
    'x=$( (echo ")") ); composer require eonx/easy-foo',
    'x=$( (echo ")") ); composer require eonx-com/easy-foo',
    'x=$( (echo ")") ); composer require "eonx-com/easy-foo:^6.0"',
  ],
  [
    'args=(x \\\n  composer require eonx/example)\ncomposer require eonx/easy-foo',
    'args=(x \\\n  composer require eonx/example)\ncomposer require eonx-com/easy-foo',
    'args=(x \\\n  composer require eonx/example)\ncomposer require "eonx-com/easy-foo:^6.0"',
  ],
  [
    'args=(\n  # composer require (old)\n  composer require eonx/example\n)\ncomposer require eonx/easy-foo',
    'args=(\n  # composer require (old)\n  composer require eonx/example\n)\ncomposer require eonx-com/easy-foo',
    'args=(\n  # composer require (old)\n  composer require eonx/example\n)\ncomposer require "eonx-com/easy-foo:^6.0"',
  ],
  ['PATH+=:/x composer require eonx/easy-foo', 'PATH+=:/x composer require eonx-com/easy-foo', 'PATH+=:/x composer require "eonx-com/easy-foo:^6.0"'],
  [
    'args+=(composer require eonx/example); composer require eonx/easy-foo',
    'args+=(composer require eonx/example); composer require eonx-com/easy-foo',
    'args+=(composer require eonx/example); composer require "eonx-com/easy-foo:^6.0"',
  ],
  [
    'args=(\n  # composer\n  composer require eonx/example\n)\ncomposer require eonx/easy-foo',
    'args=(\n  # composer\n  composer require eonx/example\n)\ncomposer require eonx-com/easy-foo',
    'args=(\n  # composer\n  composer require eonx/example\n)\ncomposer require "eonx-com/easy-foo:^6.0"',
  ],
  [
    'args=("$(composer require eonx/example)") && composer require eonx/easy-foo',
    'args=("$(composer require eonx/example)") && composer require eonx-com/easy-foo',
    'args=("$(composer require eonx/example)") && composer require "eonx-com/easy-foo:^6.0"',
  ],
  ['composer require eonx/easy-foo\\\n&& ls', 'composer require eonx-com/easy-foo\\\n&& ls', 'composer require "eonx-com/easy-foo:^6.0"\\\n&& ls'],
];

const markdown = [
  ['Run `composer require eonx/easy-foo` first.', 'Run `composer require eonx-com/easy-foo` first.', 'Run `composer require "eonx-com/easy-foo:^6.0"` first.'],
  ['Run ``composer require eonx/easy-foo`` first.', 'Run ``composer require eonx-com/easy-foo`` first.', 'Run ``composer require "eonx-com/easy-foo:^6.0"`` first.'],
  ['Run `composer require\neonx/easy-foo` first.', 'Run `composer require\neonx-com/easy-foo` first.', 'Run `composer require\n"eonx-com/easy-foo:^6.0"` first.'],
  ['```composer require eonx/easy-foo```', '```composer require eonx-com/easy-foo```', '```composer require "eonx-com/easy-foo:^6.0"```'],
  ['Run composer require eonx/easy-foo first.', 'Run composer require eonx/easy-foo first.'],
  ['\\`composer require eonx/easy-foo\\`', '\\`composer require eonx/easy-foo\\`'],
  ['\\`x` composer require eonx/easy-foo `y`', '\\`x` composer require eonx-com/easy-foo `y`', '\\`x` composer require "eonx-com/easy-foo:^6.0" `y`'],
  ['Run ``composer require `x` eonx/easy-foo`` first.', 'Run ``composer require `x` eonx-com/easy-foo`` first.', 'Run ``composer require `x` "eonx-com/easy-foo:^6.0"`` first.'],
  ['```bash\n~~~\ncomposer require eonx/easy-foo\n```', '```bash\n~~~\ncomposer require eonx-com/easy-foo\n```', '```bash\n~~~\ncomposer require "eonx-com/easy-foo:^6.0"\n```'],
  ['`composer require\n\neonx/easy-foo`', '`composer require\n\neonx/easy-foo`'],
  ['```php\n// composer require eonx/easy-foo\n```', '```php\n// composer require eonx/easy-foo\n```'],
  ['```php\ncomposer require eonx/example\n```', '```php\ncomposer require eonx/example\n```'],
  ['Run `composer\n```bash\nls\n```\nrequire eonx/example` now.', 'Run `composer\n```bash\nls\n```\nrequire eonx/example` now.'],
  ['```\ncomposer require eonx/easy-foo\n```', '```\ncomposer require eonx-com/easy-foo\n```', '```\ncomposer require "eonx-com/easy-foo:^6.0"\n```'],
  ['~~~console\n$ composer require eonx/easy-foo\n~~~', '~~~console\n$ composer require eonx-com/easy-foo\n~~~', '~~~console\n$ composer require "eonx-com/easy-foo:^6.0"\n~~~'],
  [
    '```SH:line-numbers {1}\ncomposer require eonx/easy-foo\n```',
    '```SH:line-numbers {1}\ncomposer require eonx-com/easy-foo\n```',
    '```SH:line-numbers {1}\ncomposer require "eonx-com/easy-foo:^6.0"\n```',
  ],
  [
    '````bash\ncomposer require eonx/easy-foo\n```\n````',
    '````bash\ncomposer require eonx-com/easy-foo\n```\n````',
    '````bash\ncomposer require "eonx-com/easy-foo:^6.0"\n```\n````',
  ],
  ['```bash\ncomposer require eonx/easy-foo', '```bash\ncomposer require eonx-com/easy-foo', '```bash\ncomposer require "eonx-com/easy-foo:^6.0"'],
  [
    '1. Install:\n\n    ```bash\n    $ composer require eonx/easy-foo\n    ```',
    '1. Install:\n\n    ```bash\n    $ composer require eonx-com/easy-foo\n    ```',
    '1. Install:\n\n    ```bash\n    $ composer require "eonx-com/easy-foo:^6.0"\n    ```',
  ],
  ['````bash\n```\n````\ncomposer require eonx/easy-foo', '````bash\n```\n````\ncomposer require eonx/easy-foo'],
  ['~~~bash\n~~~sh x\ncomposer require eonx/easy-foo\n~~~', '~~~bash\n~~~sh x\ncomposer require eonx-com/easy-foo\n~~~', '~~~bash\n~~~sh x\ncomposer require "eonx-com/easy-foo:^6.0"\n~~~'],
  [
    'Run `composer require eonx/easy-foo`:\n```bash\nls\n```',
    'Run `composer require eonx-com/easy-foo`:\n```bash\nls\n```',
    'Run `composer require "eonx-com/easy-foo:^6.0"`:\n```bash\nls\n```',
  ],
  ['> ```bash\n> composer require eonx/easy-foo\n> ```', '> ```bash\n> composer require eonx-com/easy-foo\n> ```', '> ```bash\n> composer require "eonx-com/easy-foo:^6.0"\n> ```'],
  ['> > ```sh\n> > composer require eonx/easy-foo\n> > ```', '> > ```sh\n> > composer require eonx-com/easy-foo\n> > ```', '> > ```sh\n> > composer require "eonx-com/easy-foo:^6.0"\n> > ```'],
  [
    '> ```bash\n> composer require eonx/easy-foo\n\ncomposer require eonx/example',
    '> ```bash\n> composer require eonx-com/easy-foo\n\ncomposer require eonx/example',
    '> ```bash\n> composer require "eonx-com/easy-foo:^6.0"\n\ncomposer require eonx/example',
  ],
  [
    '> ```bash\n> composer require eonx/easy-foo\\\n> && ls\n> ```',
    '> ```bash\n> composer require eonx-com/easy-foo\\\n> && ls\n> ```',
    '> ```bash\n> composer require "eonx-com/easy-foo:^6.0"\\\n> && ls\n> ```',
  ],
  [
    '> ```bash\n> composer require eonx/easy-\\\n> foo\n> ```',
    '> ```bash\n> composer require eonx-com/easy-\\\n> foo\n> ```',
    '> ```bash\n> composer require "eonx-com/easy-foo:^6.0"\n> ```',
  ],
  ['```bash\n> composer require eonx/example\n```', '```bash\n> composer require eonx/example\n```'],
  [
    '```bash\n> out.txt\ncomposer require eonx/easy-foo\n```',
    '```bash\n> out.txt\ncomposer require eonx-com/easy-foo\n```',
    '```bash\n> out.txt\ncomposer require "eonx-com/easy-foo:^6.0"\n```',
  ],
  ['- ```bash\n  composer require eonx/easy-foo\n  ```', '- ```bash\n  composer require eonx-com/easy-foo\n  ```', '- ```bash\n  composer require "eonx-com/easy-foo:^6.0"\n  ```'],
  ['> Run `composer require\n> eonx/easy-foo` first.', '> Run `composer require\n> eonx-com/easy-foo` first.', '> Run `composer require\n> "eonx-com/easy-foo:^6.0"` first.'],
  ['Run `composer require eonx/easy-foo\\`.', 'Run `composer require eonx/easy-foo\\`.'],
  [
    '- > ~~~bash\n  > composer require eonx/easy-foo\n  > ~~~',
    '- > ~~~bash\n  > composer require eonx-com/easy-foo\n  > ~~~',
    '- > ~~~bash\n  > composer require "eonx-com/easy-foo:^6.0"\n  > ~~~',
  ],
  [
    '- ```bash\n  cat <<EOF\n  composer require eonx/example\n  EOF\n  composer require eonx/easy-foo\n  ```',
    '- ```bash\n  cat <<EOF\n  composer require eonx/example\n  EOF\n  composer require eonx-com/easy-foo\n  ```',
    '- ```bash\n  cat <<EOF\n  composer require eonx/example\n  EOF\n  composer require "eonx-com/easy-foo:^6.0"\n  ```',
  ],
  [
    '```bash [install]\ncomposer require eonx/easy-foo\n```',
    '```bash [install]\ncomposer require eonx-com/easy-foo\n```',
    '```bash [install]\ncomposer require "eonx-com/easy-foo:^6.0"\n```',
  ],
  ['## Install `composer require eonx/example`', '## Install `composer require eonx/example`'],
  ['Install `composer require eonx/example`\n---', 'Install `composer require eonx/example`\n---'],
  ['Run `composer require eonx/easy-foo`\n\n---', 'Run `composer require eonx-com/easy-foo`\n\n---', 'Run `composer require "eonx-com/easy-foo:^6.0"`\n\n---'],
  [
    '| Install |\n|---|\n| `composer require eonx/easy-foo` |',
    '| Install |\n|---|\n| `composer require eonx-com/easy-foo` |',
    '| Install |\n|---|\n| `composer require "eonx-com/easy-foo:^6.0"` |',
  ],
  ['<div>\n`composer require eonx/example`\n</div>', '<div>\n`composer require eonx/example`\n</div>'],
  ['    composer require eonx/example', '    composer require eonx/example'],
];

for (const [code, latest, previous = latest] of shell) check(bash(code), bash(latest), bash(previous));
for (const [text, latest, previous = latest] of markdown) check(text, latest, previous);

let rule;
installCommands({ core: { ruler: { push: (name, fn) => (rule = fn) } } }, '^6.0');
const state = { tokens: md.parse('```sh\ncomposer require eonx/easy-foo\n```', {}) };
rule(state);
assert.equal(state.tokens[0].content, 'composer require "eonx-com/easy-foo:^6.0"\n');

console.log(`install commands: ${(shell.length + markdown.length) * 2 + 1} checks passed`);
