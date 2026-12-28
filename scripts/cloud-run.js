// Runs once inside the cloud container: prepare, import, execute, check, exit.
// Options (used by the smoke test): --workflows=<folder> --id=<workflow id>
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { connect } from './lib/database.js';
import { redact, requireVariables, ROOT, SECRET_NAMES } from './lib/env.js';
import { applyMigrations } from './lib/migrations.js';
import { buildCredentials, createTemporaryN8n } from './lib/n8n.js';
import { syncConfig } from './lib/sync-config.js';

const EXECUTION_LIMIT_MS = 10 * 60 * 1000;
const { values: options } = parseArgs({
  options: {
    workflows: { type: 'string', default: path.join(ROOT, 'workflows', 'dist') },
    id: { type: 'string', default: 'newsMain00000001' },
  },
});

const env = /** @type {Record<string, string>} */ (process.env);
const started = Date.now();
const log = (/** @type {string} */ text) => console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s] ${redact(text, env)}`);

/** @param {string} step @param {{ code: number | null, timedOut: boolean, output: string }} result */
function assertSuccess(step, { code, timedOut, output }) {
  if (code === 0 && !timedOut) return;
  log(output.slice(-6000));
  throw new Error(`${step} ${timedOut ? 'took too long and was stopped' : `failed with exit code ${code}`}`);
}

async function main() {
  requireVariables(env, SECRET_NAMES);
  const runKey = randomUUID();
  const db = await connect(env.DATABASE_URL);
  const n8n = await createTemporaryN8n(env.N8N_TEMPLATE);
  try {
    const applied = await applyMigrations(db, path.join(ROOT, 'database', 'migrations'));
    await syncConfig(db, path.join(ROOT, 'config'));
    log(`Database ready. New migrations: ${applied.length}`);
    await db.query(
      `INSERT INTO settings (key, value) VALUES ('run_request', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [JSON.stringify({ runKey, mode: 'scheduled' })],
    );

    assertSuccess('Importing credentials', await n8n.importCredentials(buildCredentials(env)));
    assertSuccess('Importing workflows', await n8n.run(['import:workflow', '--separate', `--input=${options.workflows}`], 120000));
    log('n8n ready. Running the workflow.');
    const result = await n8n.run(['execute', `--id=${options.id}`], EXECUTION_LIMIT_MS);
    log(`n8n finished with exit code ${result.code}`);

    const { rows } = await db.query('SELECT status, details FROM run_log WHERE run_key = $1', [runKey]);
    if (rows[0]?.status !== 'success') {
      log(result.output.slice(-6000));
      throw new Error(`run_log says: ${rows[0]?.status ?? 'nothing was recorded'}`);
    }
    assertSuccess('The workflow', result);
    log(`Success: ${JSON.stringify(rows[0].details)}`);
  } finally {
    await n8n.dispose();
    await db.close();
  }
}

main().catch((error) => {
  log(`FAILED: ${error.message}`);
  process.exitCode = 1;
});
