// Builds the cloud container and runs it once on this computer, with the memory and CPU of the cloud plan.
// --database=local|cloud-test: the live database cannot be chosen. cloud-test is a separate Neon branch and gets smaller limits,
// so that the live editions keep enough Gemini requests.
// --mode=scheduled|test  --no-email: a local mail server records the email instead of sending it.
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { connectReadOnly } from './lib/database.js';
import { compose, docker, IMAGE, runCloudContainer } from './lib/docker.js';
import { cloudTestDatabaseUrl, localDatabaseUrl, readEnvFile, redact, requireVariables, ROOT, SECRET_NAMES } from './lib/env.js';
import { startMailServer } from './lib/mail-server.js';

const { values: options } = parseArgs({
  options: { database: { type: 'string', default: 'local' }, mode: { type: 'string', default: 'scheduled' }, 'no-email': { type: 'boolean', default: false } },
});
if (!['local', 'cloud-test'].includes(options.database)) throw new Error('--database must be local or cloud-test');
const CLOUD_TEST_LIMITS = { max_candidates: 50, max_written: 16, max_stories: 16 };
const CLOUD_TEST_REQUESTS = 15;

const env = readEnvFile('.env');
requireVariables(env, SECRET_NAMES);
/** @type {Record<string, string>} */
const secrets = Object.fromEntries(SECRET_NAMES.map((name) => [name, env[name]]));
secrets.DATABASE_URL = options.database === 'local' ? localDatabaseUrl().replace('127.0.0.1:5433', 'postgres:5432') : cloudTestDatabaseUrl(env);

/** A copy of config/ with smaller limits. The daily cap counts the requests that the test database already knows. */
async function createSmallConfig() {
  const db = connectReadOnly(secrets.DATABASE_URL);
  try {
    const { rows: [{ used }] } = await db.query(`SELECT count(*)::int AS used FROM ai_usage WHERE usage_date = (now() AT TIME ZONE 'America/Los_Angeles')::date`);
    const dir = await mkdtemp(path.join(tmpdir(), 'news-agent-cloud-test-'));
    await cp(path.join(ROOT, 'config'), dir, { recursive: true });
    const settings = JSON.parse(await readFile(path.join(dir, 'settings.json'), 'utf8'));
    await writeFile(path.join(dir, 'settings.json'), JSON.stringify({ ...settings, ...CLOUD_TEST_LIMITS, ai_daily_cap: used + CLOUD_TEST_REQUESTS }));
    return dir;
  } catch (error) {
    throw new Error(`The test database cannot be read: ${redact(/** @type {Error} */ (error).message, env)}`);
  } finally {
    await db.close();
  }
}
const smallConfig = options.database === 'cloud-test' ? await createSmallConfig() : null;

const database = await compose(['up', '-d', '--wait', 'postgres']);
if (database.code !== 0) throw new Error(`The local database did not start:\n${database.output}`);
console.log('Building the container. The first time takes a few minutes.');
const build = await docker(['build', '-t', IMAGE, '.']);
if (build.code !== 0) throw new Error(`The build failed:\n${build.output.slice(-3000)}`);

const mail = options['no-email'] ? await startMailServer() : null;
if (mail) secrets.TEST_SMTP_URL = mail.url;
console.log(`Running with the ${options.database} database, ${options.mode} mode${mail ? ', email recorded only' : ''}.`);
const started = Date.now();
const { code } = await runCloudContainer({
  secrets,
  args: [`--mode=${options.mode}`, ...(smallConfig ? ['--config=/small-config'] : [])],
  mounts: smallConfig ? [`${smallConfig}:/small-config:ro`] : [],
  cpus: 1,
  show: true,
});
if (smallConfig) await rm(smallConfig, { recursive: true, force: true });
console.log(`Exit code ${code} after ${Math.round((Date.now() - started) / 1000)} seconds.`);
if (mail) {
  mail.close();
  await mkdir(path.join(ROOT, 'tmp'), { recursive: true });
  for (const [index, { subject, html, text }] of mail.mails.entries()) {
    await writeFile(path.join(ROOT, 'tmp', `email-${index + 1}.html`), html || text);
    console.log(`Recorded email, saved as tmp/email-${index + 1}.html: ${subject}`);
  }
}
process.exitCode = code ?? 1;
