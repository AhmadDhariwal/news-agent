import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { buildWorkflow, TEMPLATES } from '../../scripts/lib/workflow-build.js';

const names = (await readdir(TEMPLATES)).filter((name) => name.endsWith('.json'));
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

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

test('GitHub Actions workflow runs npm test with read-only permissions and no secrets', async () => {
  const ci = await readFile(new URL('../../.github/workflows/test.yml', import.meta.url), 'utf8');
  assert.match(ci, /^permissions:\s*\n\s+contents:\s*read\s*$/m);
  assert.doesNotMatch(ci, /:\s*write\b/i);
  assert.doesNotMatch(ci, /secrets\./i);
  assert.match(ci, /persist-credentials:\s*false/);
  assert.match(ci, /run:\s*npm test/);
});
