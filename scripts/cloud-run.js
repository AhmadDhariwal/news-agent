// Runs once inside the cloud container: prepare, import credentials, execute, check, exit.
// The workflows are already in the image, see scripts/build-n8n-template.js.
// --mode=test makes a labelled test email and marks nothing as sent. --config=<folder> is used by
// the tests.
// --check-feeds (or CHECK_FEEDS_ONLY=1) runs the one-time Render candidate feed check without
// touching Neon, Gemini or Gmail.
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { connect } from './lib/database.js';
import { redact, requireVariables, ROOT, SECRET_NAMES } from './lib/env.js';
import { candidateTable, checkSourcesReport, selectRenderCandidates } from './lib/feed-check.js';
import { applyMigrations } from './lib/migrations.js';
import { buildCredentials, createTemporaryN8n } from './lib/n8n.js';
import { saveSetting, syncConfig } from './lib/sync-config.js';

const MAIN_WORKFLOW = 'newsMain00000001';
const EXECUTION_LIMIT_MS = 10 * 60 * 1000;
const { values: options } = parseArgs({
  options: {
    mode: { type: 'string', default: 'scheduled' },
    config: { type: 'string', default: path.join(ROOT, 'config') },
    'check-feeds': { type: 'boolean', default: false },
  },
});

const env = /** @type {Record<string, string>} */ (process.env);
const started = Date.now();
const log = (/** @type {string} */ text) =>
  console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s] ${redact(text, env)}`);

/**
 * @param {string} step
 * @param {{ code: number | null, timedOut: boolean, output: string }} result
 */
function assertSuccess(step, { code, timedOut, output }) {
  if (code === 0 && !timedOut) return;
  log(output.slice(-6000));
  throw new Error(
    `${step} ${timedOut ? 'took too long and was stopped' : `failed with exit code ${code}`}`,
  );
}

/** The highest memory use of the whole container, when Linux reports it. */
async function logPeakMemory() {
  const bytes = await readFile('/sys/fs/cgroup/memory.peak', 'utf8').catch(() => null);
  if (bytes) log(`Peak memory: ${Math.round(Number(bytes) / 1048576)} MiB`);
}

/**
 * Opens the database only for a short task. A connection that waits while n8n works can be closed
 * by the cloud database.
 * @template T
 * @param {(db: Awaited<ReturnType<typeof connect>>) => Promise<T>} task
 */
async function withDatabase(task) {
  const db = await connect(env.DATABASE_URL);
  try {
    return await task(db);
  } finally {
    await db.close();
  }
}

async function runRenderFeedCheck() {
  const sources = JSON.parse(await readFile(path.join(options.config, 'sources.json'), 'utf8'));
  const candidates = selectRenderCandidates(sources);
  log(
    `Checking ${candidates.length} feeds and their robots.txt, and one article page ` +
      'where pages are read (no database, AI or email touched).',
  );
  const { results } = await checkSourcesReport(candidates, Date.now(), { withPages: true });
  for (const line of candidateTable(results)) console.log(line);
  const working = results.filter((r) => r.ok).length;
  log(
    `Render feed check done: ${working} of ${results.length} passed. Keep sources off until terms are verified.`,
  );
  if (working === 0) process.exitCode = 1;
}

async function main() {
  if (options['check-feeds'] || env.CHECK_FEEDS_ONLY === '1') {
    await runRenderFeedCheck();
    return;
  }
  requireVariables(env, SECRET_NAMES);
  if (!['scheduled', 'test'].includes(options.mode))
    throw new Error('--mode must be scheduled or test');
  const runKey = randomUUID();
  const n8n = await createTemporaryN8n(env.N8N_TEMPLATE);
  try {
    await withDatabase(async (db) => {
      const applied = await applyMigrations(db, path.join(ROOT, 'database', 'migrations'));
      await syncConfig(db, options.config);
      await saveSetting(db, 'mail', { from: env.GMAIL_USER, to: env.MAIL_TO });
      await saveSetting(db, 'run_request', { runKey, mode: options.mode });
      log(`Database ready. New migrations: ${applied.length}`);
    });

    assertSuccess('Importing credentials', await n8n.importCredentials(buildCredentials(env)));
    log('n8n ready. Running the workflow.');
    const result = await n8n.run(['execute', `--id=${MAIN_WORKFLOW}`], EXECUTION_LIMIT_MS);
    log(`n8n finished with exit code ${result.code}`);

    const run = await withDatabase(
      async (db) =>
        (await db.query('SELECT status, details FROM run_log WHERE run_key = $1', [runKey]))
          .rows[0],
    );
    if (run?.status !== 'success') {
      log(run ? JSON.stringify(run.details) : result.output.slice(-6000));
      throw new Error(`run_log says: ${run?.status ?? 'nothing was recorded'}`);
    }
    assertSuccess('The workflow', result);
    log(`Success: ${JSON.stringify(run.details)}`);
  } finally {
    await n8n.dispose();
    await logPeakMemory();
  }
}

main().catch((error) => {
  log(`FAILED: ${error.message}`);
  process.exitCode = 1;
});
