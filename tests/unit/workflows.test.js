import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { buildWorkflow, bundleCode, TEMPLATES } from '../../scripts/lib/workflow-build.js';

const names = (await readdir(TEMPLATES)).filter((name) => name.endsWith('.json'));
const codeDir = path.join(TEMPLATES, 'code');
const codeFiles = (await readdir(codeDir)).filter((name) => name.endsWith('.js')).sort();
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

const REGEX_KEYWORDS = new Set([
  'return',
  'case',
  'throw',
  'in',
  'of',
  'typeof',
  'void',
  'delete',
  'new',
  'else',
  'do',
  'yield',
  'await',
]);

// Tokenizes JavaScript enough to track brace depth and find every top-level declaration name,
// including duplicate function or var declarations that AsyncFunction allows silently.
function tokenize(source) {
  const tokens = [];
  let i = 0;
  const templateDepths = [];
  let braceDepth = 0;

  const canStartRegex = () => {
    const prev = tokens[tokens.length - 1];
    if (!prev) return true;
    if (prev.type === 'word') return REGEX_KEYWORDS.has(prev.value);
    if (prev.type === 'literal' || prev.value === ']' || prev.value === ')') return false;
    return true;
  };

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i += 1;
      while (i < source.length && source[i] !== quote) {
        i += source[i] === '\\' ? 2 : 1;
      }
      i += 1;
      tokens.push({ type: 'literal', value: quote });
      continue;
    }
    if (ch === '`') {
      i += 1;
      while (i < source.length && source[i] !== '`') {
        if (source[i] === '\\') {
          i += 2;
        } else if (source[i] === '$' && source[i + 1] === '{') {
          templateDepths.push(braceDepth);
          braceDepth += 1;
          tokens.push({ type: 'punct', value: '${' });
          i += 2;
          break;
        } else {
          i += 1;
        }
      }
      if (source[i] === '`') {
        i += 1;
        tokens.push({ type: 'literal', value: '`' });
      }
      continue;
    }
    if (
      ch === '}' &&
      templateDepths.length > 0 &&
      braceDepth - 1 === templateDepths[templateDepths.length - 1]
    ) {
      templateDepths.pop();
      braceDepth -= 1;
      tokens.push({ type: 'punct', value: '}' });
      i += 1;
      while (i < source.length && source[i] !== '`') {
        if (source[i] === '\\') {
          i += 2;
        } else if (source[i] === '$' && source[i + 1] === '{') {
          templateDepths.push(braceDepth);
          braceDepth += 1;
          tokens.push({ type: 'punct', value: '${' });
          i += 2;
          break;
        } else {
          i += 1;
        }
      }
      if (source[i] === '`') {
        i += 1;
        tokens.push({ type: 'literal', value: '`' });
      }
      continue;
    }
    if (ch === '/' && canStartRegex()) {
      i += 1;
      let inClass = false;
      while (i < source.length && (inClass || source[i] !== '/')) {
        if (source[i] === '\\') {
          i += 2;
          continue;
        }
        if (source[i] === '[') inClass = true;
        else if (source[i] === ']') inClass = false;
        i += 1;
      }
      i += 1;
      while (i < source.length && /[a-z]/i.test(source[i])) i += 1;
      tokens.push({ type: 'literal', value: '/' });
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let end = i + 1;
      while (end < source.length && /[\w$]/.test(source[end])) end += 1;
      tokens.push({ type: 'word', value: source.slice(i, end) });
      i = end;
      continue;
    }
    if (/\d/.test(ch)) {
      let end = i + 1;
      while (end < source.length && /[\d.eExXa-fA-F_]/.test(source[end])) end += 1;
      tokens.push({ type: 'literal', value: source.slice(i, end) });
      i = end;
      continue;
    }
    if (ch === '{') braceDepth += 1;
    else if (ch === '}') braceDepth -= 1;
    tokens.push({ type: 'punct', value: ch });
    i += 1;
  }
  return { tokens, braceDepth };
}

// Reads binding identifiers from a destructuring or plain declaration pattern starting at index.
function readBinding(tokens, start, namesOut) {
  let i = start;
  const tok = tokens[i];
  if (!tok) return i;
  if (tok.type === 'word') {
    namesOut.push(tok.value);
    return i + 1;
  }
  if (tok.value === '{' || tok.value === '[') {
    const close = tok.value === '{' ? '}' : ']';
    i += 1;
    while (i < tokens.length && tokens[i].value !== close) {
      if (tokens[i].value === ',' || tokens[i].value === '.') {
        i += 1;
        continue;
      }
      if (tok.value === '{' && tokens[i + 1]?.value === ':') {
        i = readBinding(tokens, i + 2, namesOut);
      } else {
        i = readBinding(tokens, i, namesOut);
      }
      if (tokens[i]?.value === '=') {
        i += 1;
        let nested = 0;
        while (i < tokens.length) {
          const val = tokens[i].value;
          if (val === '{' || val === '[' || val === '(' || val === '${') nested += 1;
          else if (val === '}' || val === ']' || val === ')') {
            if (nested === 0) break;
            nested -= 1;
          } else if (val === ',' && nested === 0) {
            break;
          }
          i += 1;
        }
      }
    }
    return i + 1;
  }
  return i;
}

// Collects top-level declared identifier names in a bundled Code node.
function topLevelDeclarations(source) {
  const { tokens, braceDepth } = tokenize(source);
  assert.equal(braceDepth, 0, 'unbalanced braces while scanning bundled code');
  const declared = [];
  let depth = 0;
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok.value === '{' || tok.value === '(' || tok.value === '[' || tok.value === '${') {
      depth += 1;
      i += 1;
      continue;
    }
    if (tok.value === '}' || tok.value === ')' || tok.value === ']') {
      depth -= 1;
      i += 1;
      continue;
    }
    if (depth === 0 && tok.type === 'word') {
      if (tok.value === 'function' || tok.value === 'class') {
        let next = tokens[i + 1];
        if (next?.value === '*') next = tokens[i + 2];
        if (next?.type === 'word') declared.push(next.value);
      } else if (tok.value === 'const' || tok.value === 'let' || tok.value === 'var') {
        i += 1;
        while (i < tokens.length) {
          i = readBinding(tokens, i, declared);
          let nested = 0;
          while (i < tokens.length) {
            const val = tokens[i].value;
            if (val === '{' || val === '[' || val === '(' || val === '${') nested += 1;
            else if (val === '}' || val === ']' || val === ')') nested -= 1;
            else if (nested === 0 && (val === ',' || val === ';')) break;
            i += 1;
          }
          if (tokens[i]?.value === ',') {
            i += 1;
            continue;
          }
          break;
        }
      }
    }
    i += 1;
  }
  return declared;
}

test('workflows/dist is up to date (otherwise run: npm run build)', async () => {
  for (const name of names) {
    const dist = JSON.parse(
      await readFile(new URL(`../../workflows/dist/${name}`, import.meta.url), 'utf8'),
    );
    assert.deepEqual(dist, await buildWorkflow(name), name);
  }
});

test('nodes are connected by existing names, code is valid, and SQL has no expressions inside', async () => {
  for (const name of names) {
    const { nodes, connections } = await buildWorkflow(name);
    const known = new Set(nodes.map((node) => node.name));
    assert.equal(known.size, nodes.length);
    for (const [from, { main }] of Object.entries(connections)) {
      for (const target of [from, ...main.flat().map((link) => link.node)])
        assert.ok(known.has(target), `${name}: ${target}`);
    }
    for (const { name: node, parameters } of nodes) {
      if (parameters.jsCode)
        assert.doesNotThrow(
          () => new AsyncFunction('$input', '$', '$runIndex', 'require', parameters.jsCode),
          `${name}: ${node}`,
        );
      if (parameters.query) assert.ok(!parameters.query.includes('{{'), `${name}: ${node}`);
      for (const [, used] of JSON.stringify(parameters).matchAll(/\$\('([^']+)'\)/g))
        assert.ok(known.has(used), `${name}: ${node} uses ${used}`);
    }
  }
});

test('every bundled Code node is valid JavaScript without duplicate top-level names', async () => {
  assert.ok(codeFiles.length > 0, 'expected Code node files');
  for (const file of codeFiles) {
    const code = await bundleCode(path.join(codeDir, file));
    assert.doesNotThrow(
      () => new AsyncFunction('$input', '$', '$runIndex', 'require', code),
      `${file}: bundled JavaScript is invalid`,
    );
    const seen = new Set();
    const duplicates = [];
    for (const name of topLevelDeclarations(code)) {
      if (seen.has(name)) duplicates.push(name);
      else seen.add(name);
    }
    assert.deepEqual(
      duplicates,
      [],
      `${file}: top-level names declared more than once: ${duplicates.join(', ')}`,
    );
  }
  const sample = 'function same() {} function same() {} const { a, b } = x; const b = 1;';
  const seenSample = new Set();
  const sampleDuplicates = [];
  for (const name of topLevelDeclarations(sample)) {
    if (seenSample.has(name)) sampleDuplicates.push(name);
    else seenSample.add(name);
  }
  assert.deepEqual(sampleDuplicates, ['same', 'b']);
});

test('GitHub Actions workflow runs news and website checks with read-only permissions and no secrets', async () => {
  const ci = await readFile(new URL('../../.github/workflows/test.yml', import.meta.url), 'utf8');
  assert.match(ci, /^permissions:\s*\n\s+contents:\s*read\s*$/m);
  assert.doesNotMatch(ci, /:\s*write\b/i);
  assert.doesNotMatch(ci, /secrets\./i);
  assert.equal((ci.match(/persist-credentials:\s*false/g) ?? []).length, 2);
  assert.match(ci, /^ {2}news:/m);
  assert.match(ci, /^ {2}website:/m);
  assert.match(ci, /working-directory:\s*web/);
  assert.match(ci, /run:\s*npm run format:check/);
  assert.match(ci, /run:\s*npm test/);
  assert.match(ci, /run:\s*node --test dev\/api\.test\.js dev\/structure\.test\.js/);
  assert.match(ci, /run:\s*npm run build/);
  // The Worker tests need the built website, so they come after the build.
  assert.match(ci, /run:\s*npm run build\s*\n(?:\s*#.*\n)*\s*- run:\s*npm run test:cloud\s*$/m);
});

test('website cards run after the email is published and cannot stop or delay it', async () => {
  const { nodes, connections } = await buildWorkflow('00-main.json');
  const byName = new Map(nodes.map((node) => [node.name, node]));
  const cardNodes = ['Load the card headlines', 'Check the website cards', 'Save the card checks'];
  for (const name of cardNodes) {
    assert.equal(
      byName.get(name)?.onError,
      'continueRegularOutput',
      `${name} must continue on error`,
    );
  }
  // Walk all paths from Start up to Publish the edition; none may pass through any card node.
  const reachableBeforePublish = new Set();
  const queue = ['Start'];
  while (queue.length > 0) {
    const current = queue.shift();
    if (reachableBeforePublish.has(current)) continue;
    reachableBeforePublish.add(current);
    if (current === 'Publish the edition') continue;
    const outs = connections[current]?.main ?? [];
    for (const branch of outs) {
      for (const link of branch) {
        if (current === 'Is an edition due?' && link.node === 'Load the card headlines') continue;
        queue.push(link.node);
      }
    }
  }
  assert.ok(reachableBeforePublish.has('Publish the edition'));
  for (const name of cardNodes) {
    assert.ok(!reachableBeforePublish.has(name), `${name} must not run before Publish the edition`);
  }
  const afterPublish = (connections['Publish the edition']?.main ?? [])
    .flat()
    .map((link) => link.node);
  assert.deepEqual(afterPublish, ['Load the card headlines']);
});
