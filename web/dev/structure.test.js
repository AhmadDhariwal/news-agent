import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const APP_DIR = fileURLToPath(new URL('../src/app/', import.meta.url));

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const allFiles = walk(APP_DIR);
const tsFiles = allFiles.filter((file) => file.endsWith('.ts'));
const rel = (file) => path.relative(APP_DIR, file).replace(/\\/g, '/');

test('every component has its own folder with .html, .scss, .spec.ts, and .ts', () => {
  const componentFiles = tsFiles.filter((file) => file.endsWith('.component.ts'));
  assert.ok(componentFiles.length > 0, 'Expected at least one component');

  const byDir = new Map();
  for (const file of componentFiles) {
    const dir = path.dirname(file);
    const list = byDir.get(dir) ?? [];
    list.push(file);
    byDir.set(dir, list);

    const base = file.slice(0, -'.ts'.length);
    for (const ext of ['.html', '.scss', '.spec.ts']) {
      assert.ok(
        fs.existsSync(base + ext),
        `Component ${rel(file)} is missing required file ${rel(base + ext)}`,
      );
    }

    // Check no sibling component subdirectories exist outside components/ (except root app/).
    if (dir !== path.resolve(APP_DIR)) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name === 'components') continue;
        const nested = walk(path.join(dir, entry.name)).filter((f) => f.endsWith('.component.ts'));
        assert.equal(
          nested.length,
          0,
          `Component folder ${rel(dir)} contains nested component(s) outside components/: ${nested.map(rel).join(', ')}`,
        );
      }
    }
  }

  for (const [dir, list] of byDir) {
    assert.equal(
      list.length,
      1,
      `Folder ${rel(dir)} contains multiple components: ${list.map(rel).join(', ')}`,
    );
  }
});

test('no .ts file contains inline template: or styles:', () => {
  for (const file of tsFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      /\btemplate\s*:/.test(content),
      false,
      `${rel(file)} contains inline template: — move HTML to a .component.html file`,
    );
    assert.equal(
      /\bstyles\s*:/.test(content),
      false,
      `${rel(file)} contains inline styles: — move styles to a .component.scss file`,
    );
  }
});

test('shared/ never uses ApiService and features never import each other', () => {
  for (const file of tsFiles) {
    const relative = rel(file);
    const content = fs.readFileSync(file, 'utf8');
    const imports = [...content.matchAll(/(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g)].map(
      (match) => match[1],
    );

    if (relative.startsWith('shared/')) {
      assert.equal(
        /\bApiService\b/.test(content) || imports.some((spec) => spec.includes('api.service')),
        false,
        `Shared file ${relative} must not use ApiService (shared components never load data)`,
      );
    }

    if (relative.startsWith('features/')) {
      const ownFeature = relative.split('/')[1];
      for (const spec of imports) {
        if (spec.startsWith('@features/')) {
          const targetFeature = spec.slice('@features/'.length).split('/')[0];
          assert.equal(
            targetFeature,
            ownFeature,
            `Feature ${relative} must not import another feature (${spec})`,
          );
        } else if (spec.startsWith('.')) {
          const resolved = path.resolve(path.dirname(file), spec);
          const resolvedRel = rel(resolved);
          if (resolvedRel.startsWith('features/')) {
            const targetFeature = resolvedRel.split('/')[1];
            assert.equal(
              targetFeature,
              ownFeature,
              `Feature ${relative} must not import another feature (${spec})`,
            );
          }
        }
      }
    }
  }
});

test('no barrel index.ts files and no ../../../ relative imports', () => {
  for (const file of tsFiles) {
    const relative = rel(file);
    assert.notEqual(path.basename(file), 'index.ts', `Barrel file ${relative} is not allowed`);
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      /from\s+['"]\.\.\/\.\.\/\.\.\//.test(content),
      false,
      `${relative} uses ../../../ — use @core/*, @layout/*, @features/*, or @shared/* instead`,
    );
  }
});
