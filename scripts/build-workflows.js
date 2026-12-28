// Builds workflows/dist/ from workflows/templates/. Run it with: npm run build
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from './lib/env.js';
import { buildWorkflow, TEMPLATES } from './lib/workflow-build.js';

const target = path.join(ROOT, 'workflows', 'dist');
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
const names = (await readdir(TEMPLATES)).filter((name) => name.endsWith('.json')).sort();
for (const name of names) {
  const workflow = await buildWorkflow(name);
  await writeFile(path.join(target, name), `${JSON.stringify(workflow, null, 2)}\n`);
  console.log(`Built ${name}: ${workflow.nodes.length} nodes`);
}
