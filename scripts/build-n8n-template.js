// Runs only while the Docker image is built: creates the n8n database, imports the workflows and
// publishes them.
// n8n runs a sub-workflow from the command line only when it is published.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { buildCredentials, n8nEnvironment } from './lib/n8n.js';

const home = process.env.N8N_TEMPLATE ?? '';
const folder = 'workflows/dist';
const key = randomBytes(24).toString('hex');
mkdirSync(home, { recursive: true });

/**
 * @param {string[]} args
 * @param {RegExp} expected n8n reports some errors with exit code 0, so the text is checked too.
 */
function n8n(args, expected) {
  const { status, stdout, stderr } = spawnSync('n8n', args, {
    encoding: 'utf8',
    env: n8nEnvironment(home, key),
  });
  if (status === 0 && expected.test(stdout + stderr)) return;
  throw new Error(`n8n ${args.join(' ')} failed (${status}):\n${(stdout + stderr).slice(-3000)}`);
}

const workflows = readdirSync(folder).map((name) =>
  JSON.parse(readFileSync(path.join(folder, name), 'utf8')),
);
// n8n publishes only workflows whose credentials exist. These are empty placeholders with the real
// IDs.
// Every run replaces them with the real credentials.
const placeholders = path.join(home, 'placeholders.json');
writeFileSync(
  placeholders,
  JSON.stringify(
    buildCredentials({
      DATABASE_URL: 'postgresql://none:none@none.invalid/none',
      GEMINI_API_KEY: 'none',
      GMAIL_USER: 'none',
      GMAIL_APP_PASSWORD: 'none',
    }),
  ),
);
n8n(['import:credentials', `--input=${placeholders}`], /Successfully imported 3 credentials/);
rmSync(placeholders);
n8n(
  ['import:workflow', '--separate', `--input=${folder}`],
  new RegExp(`Successfully imported ${workflows.length} workflows`),
);
// Workflows that call others come first in the folder, so publish in the opposite order.
// Main starts with a manual trigger: it cannot be published, and "n8n execute" does not need it.
const callable = workflows.filter(({ nodes }) =>
  nodes.some((/** @type {any} */ node) => node.type.endsWith('.executeWorkflowTrigger')),
);
for (const { id, name } of callable.reverse()) {
  n8n(['publish:workflow', `--id=${id}`], /applies this change|to apply this change/);
  console.log(`Published ${name}`);
}
// n8n saved the throwaway key of this build here.
rmSync(path.join(home, '.n8n', 'config'), { force: true });
