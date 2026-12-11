const shellLanguage = /^(?:|sh|bash|zsh|ksh|shell|shellscript|shellsession|shell-session|console|terminal)$/;
const metacharacter = /[ \t\n;&|()<>]/;
const redirection = /\d*(?:<<-|<<|>>|>&|<&|<>|>\||[<>])|&>>?/y;
const heredoc = /<<-?$/;
const lineContinuation = /(?:^|[^\\])(?:\\\\)*\\$/;
const assignment = /^[A-Za-z_][A-Za-z0-9_]*\+?=/;
const arrayAssignment = /^[A-Za-z_][A-Za-z0-9_]*\+?=$/;
const reservedWords = new Set(['!', '{', 'if', 'then', 'else', 'elif', 'do', 'while', 'until']);
const wrappers = new Set(['sudo', 'env', 'command', 'exec', 'nohup', 'time', 'php']);
const program = /(?:^|\/)composer(?:\.phar)?$/;
const valueOptions = new Set(['working-dir', 'prefer-install', 'audit-format', 'ignore-platform-req', 'apcu-autoloader-prefix']);
const flagOptions = new Set([
  'help', 'quiet', 'verbose', 'version', 'ansi', 'no-ansi', 'no-interaction', 'profile', 'no-plugins', 'no-scripts', 'no-cache',
  'dev', 'dry-run', 'prefer-source', 'prefer-dist', 'fixed', 'no-suggest', 'no-progress', 'no-update', 'no-install', 'no-audit',
  'no-security-blocking', 'no-blocking', 'no-cooldown', 'update-no-dev', 'update-with-dependencies', 'update-with-all-dependencies',
  'with-dependencies', 'with-all-dependencies', 'ignore-platform-reqs', 'prefer-stable', 'prefer-lowest', 'minimal-changes',
  'sort-packages', 'optimize-autoloader', 'classmap-authoritative', 'apcu-autoloader',
]);
const flagShortcuts = 'hqvVnwWmoa';
const platformPackage = /^(?:php(?:-64bit|-ipv6|-zts|-debug)?|hhvm|(?:ext|lib)-[a-z0-9](?:[_.-]?[a-z0-9]+)*|composer(?:-(?:plugin|runtime)-api)?)$/i;
const eonxPackage = /^eonx(?:-com)?\/([a-z0-9](?:(?:[_.]|-{1,2})?[a-z0-9]+)*)(?:[=: ]([\s\S]*))?$/;

const joined = (raw = '') => raw.replace(/\\\n/g, '');

const opensSubstitution = (code, pos) => code[pos] === '`' || (code[pos] === '$' && (code[pos + 1] === '(' || code[pos + 1] === '{'));

const substitutionEnd = (code, pos) => {
  if (code[pos] === '`') {
    for (let i = pos + 1; i < code.length; i += code[i] === '\\' ? 2 : 1) if (code[i] === '`') return i + 1;
    return -1;
  }
  if (code[pos + 1] === '(' && code[pos + 2] !== '(') return lex(code, pos + 2, true).end;
  const [open, close] = code[pos + 1] === '(' ? '()' : '{}';
  let depth = 0;
  for (let i = pos + 1; i < code.length; i++) {
    if (code[i] === '\\') {
      i++;
    } else if (code[i] === "'" || code[i] === '"') {
      const quote = code[i];
      for (i++; i < code.length && code[i] !== quote; i++) if (quote === '"' && code[i] === '\\') i++;
      if (i >= code.length) return -1;
    } else if (code[i] === open) {
      depth++;
    } else if (code[i] === close && --depth === 0) {
      return i + 1;
    }
  }
  return -1;
};

const readWord = (code, pos) => {
  const word = { start: pos, end: pos, raw: '', value: '', offsets: [] };
  const add = (from, to = from + 1) => {
    for (let i = from; i < to; i++) {
      word.value += code[i];
      word.offsets.push(i);
    }
  };
  while (pos < code.length && !metacharacter.test(code[pos])) {
    if (code[pos] === "'") {
      const close = code.indexOf("'", pos + 1);
      if (close < 0) return null;
      add(pos + 1, close);
      pos = close + 1;
    } else if (code[pos] === '"') {
      for (pos++; code[pos] !== '"'; ) {
        if (pos >= code.length) return null;
        if (code[pos] === '\\' && pos + 1 < code.length && '$`"\\\n'.includes(code[pos + 1])) {
          if (code[pos + 1] !== '\n') add(pos + 1);
          pos += 2;
        } else if (opensSubstitution(code, pos)) {
          const end = substitutionEnd(code, pos);
          if (end < 0) return null;
          add(pos, end);
          pos = end;
        } else {
          add(pos++);
        }
      }
      pos++;
    } else if (code[pos] === '\\' && pos + 1 < code.length) {
      if (code[pos + 1] === '\n' && (pos + 2 === code.length || metacharacter.test(code[pos + 2]))) break;
      if (code[pos + 1] !== '\n') add(pos + 1);
      pos += 2;
    } else if (code[pos] === '$' && code[pos + 1] === "'") {
      let close = pos + 2;
      while (close < code.length && code[close] !== "'") close += code[close] === '\\' ? 2 : 1;
      if (close >= code.length) return null;
      add(pos, close + 1);
      pos = close + 1;
    } else if (opensSubstitution(code, pos)) {
      const end = substitutionEnd(code, pos);
      if (end < 0) return null;
      add(pos, end);
      pos = end;
    } else {
      add(pos++);
    }
  }
  word.end = pos;
  word.raw = code.slice(word.start, pos);
  return word;
};

const arrayEnd = (code, pos) => {
  for (pos++; pos < code.length; ) {
    if (code[pos] === ')') return pos + 1;
    if (code[pos] === ' ' || code[pos] === '\t' || code[pos] === '\n') {
      pos++;
    } else if (code.startsWith('\\\n', pos)) {
      pos += 2;
    } else if (code[pos] === '#') {
      pos = code.includes('\n', pos) ? code.indexOf('\n', pos) : code.length;
    } else {
      const word = readWord(code, pos);
      if (!word || word.end === pos) return -1;
      pos = word.end;
    }
  }
  return -1;
};

const lex = (code, start, nested) => {
  const result = [];
  const heredocs = [];
  let words = [];
  let redirect = '';
  let depth = 0;
  const finish = () => {
    if (words.length) result.push(words);
    words = [];
    redirect = '';
  };
  for (let pos = start; pos < code.length; ) {
    redirection.lastIndex = pos;
    if (code[pos] === '\n') {
      finish();
      pos++;
      for (const { delimiter, tabs, quoted } of heredocs.splice(0)) {
        let line = '';
        while (pos < code.length) {
          const eol = code.includes('\n', pos) ? code.indexOf('\n', pos) : code.length;
          line += code.slice(pos, eol);
          pos = eol + 1;
          if (!quoted && lineContinuation.test(line)) {
            line = line.slice(0, -1);
          } else if ((tabs ? line.replace(/^\t+/, '') : line) === delimiter) {
            break;
          } else {
            line = '';
          }
        }
      }
    } else if (code[pos] === ' ' || code[pos] === '\t') {
      pos++;
    } else if (code.startsWith('\\\n', pos)) {
      pos += 2;
    } else if (code[pos] === '#') {
      pos = code.includes('\n', pos) ? code.indexOf('\n', pos) : code.length;
    } else if (redirection.test(code)) {
      redirect = code.slice(pos, redirection.lastIndex);
      pos = redirection.lastIndex;
    } else if (';&|()'.includes(code[pos])) {
      if (nested && code[pos] === ')' && depth-- === 0) return { result, end: pos + 1 };
      if (code[pos] === '(') depth++;
      finish();
      pos++;
    } else {
      const word = readWord(code, pos);
      if (!word) return { result, end: -1 };
      pos = word.end;
      if (!redirect && arrayAssignment.test(joined(word.raw)) && code[pos] === '(') {
        pos = arrayEnd(code, pos);
        if (pos < 0) return { result, end: -1 };
      }
      if (!redirect) words.push(word);
      else if (heredoc.test(redirect)) heredocs.push({ delimiter: word.value, tabs: redirect.endsWith('-'), quoted: /['"\\]/.test(joined(word.raw)) });
      redirect = '';
    }
  }
  finish();
  return { result, end: nested ? -1 : code.length };
};

const commands = (code) => lex(code, 0, false).result;

const executable = (words) => {
  let i = words[0]?.raw === '$' ? 1 : 0;
  while (reservedWords.has(joined(words[i]?.raw))) i++;
  while (assignment.test(joined(words[i]?.raw)) || wrappers.has(words[i]?.value)) i++;
  return i;
};

const takesNextValue = (option) => {
  if (option.startsWith('--')) {
    const name = option.slice(2).split('=')[0];
    if (valueOptions.has(name)) return !option.includes('=');
    return flagOptions.has(name) ? false : null;
  }
  for (let i = 1; i < option.length; i++) {
    if (option[i] === 'd') return i === option.length - 1;
    if (!flagShortcuts.includes(option[i])) return null;
  }
  return false;
};

const positionalArguments = (words) => {
  const result = [];
  let options = true;
  for (let i = 0; i < words.length; i++) {
    const token = words[i].value;
    if (!options || token === '-' || token[0] !== '-') {
      result.push(words[i]);
    } else if (token === '--') {
      options = false;
    } else {
      const takesNext = takesNextValue(token);
      if (takesNext === null) return null;
      if (takesNext && i + 1 < words.length && words[i + 1].value[0] !== '-') i++;
    }
  }
  return result;
};

// Composer takes the next argument as the version of a package without one (VersionParser::parseNameVersionPairs).
const isVersion = (arg) =>
  arg !== undefined && !arg.value.includes('/') && !/(?<=[a-z0-9_/-])\*|\*(?=[a-z0-9_/-])/i.test(arg.value) && !platformPackage.test(arg.value);

const rewrite = (words, constraint) => {
  const at = executable(words);
  if (!program.test(words[at]?.value ?? '')) return [];
  const args = positionalArguments(words.slice(at + 1));
  const first = args?.[0]?.value === 'global' ? 1 : 0;
  if (args?.[first]?.value !== 'require' && args?.[first]?.value !== 'r') return [];
  const packages = args.slice(first + 1);
  return packages.flatMap((arg, i) => {
    const value = arg.value.trim();
    const pkg = eonxPackage.exec(value);
    if (!pkg) return [];
    if (constraint && pkg[2] === undefined && !isVersion(packages[i + 1])) {
      return [{ start: arg.start, end: arg.end, text: `"eonx-com/${pkg[1]}:${constraint}"` }];
    }
    if (value.startsWith('eonx-com/')) return [];
    const vendorEnd = arg.offsets[arg.value.indexOf(value) + 'eonx'.length - 1] + 1;
    return [{ start: vendorEnd, end: vendorEnd, text: '-com' }];
  });
};

const rewriteShell = (code, constraint) =>
  commands(code)
    .flatMap((words) => rewrite(words, constraint))
    .reduceRight((out, edit) => out.slice(0, edit.start) + edit.text + out.slice(edit.end), code);

export const rewriteTokens = (tokens, constraint) => {
  tokens.forEach((token, i) => {
    if (token.type === 'fence' && shellLanguage.test(/^[\w-]*/.exec(token.info.trim())[0].toLowerCase())) {
      token.content = rewriteShell(token.content, constraint);
    } else if (token.type === 'inline' && tokens[i - 1]?.type !== 'heading_open') {
      for (const child of token.children ?? []) if (child.type === 'code_inline') child.content = rewriteShell(child.content, constraint);
    }
  });
};

export const installCommands = (md, constraint) => {
  md.core.ruler.push('install_commands', (state) => rewriteTokens(state.tokens, constraint));
};
