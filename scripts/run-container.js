// Builds the cloud container and runs it once on this computer, with the memory and CPU of the
// cloud plan.
// --database=local|cloud-test: the live database cannot be chosen. cloud-test is a separate Neon
// branch and gets smaller limits,
// so that the live editions keep enough Gemini requests.
// --mode=scheduled|test  --no-email: a local mail server records the email instead of sending it.
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { compose, docker, IMAGE, runCloudContainer } from './lib/docker.js';
import {
  cloudTestDatabaseUrl,
  localDatabaseUrl,
  readEnvFile,
  requireVariables,
  ROOT,
  SECRET_NAMES,
} from './lib/env.js';
import { startMailServer } from './lib/mail-server.js';

const { values: options } = parseArgs({
  options: {
    database: { type: 'string', default: 'local' },
    mode: { type: 'string', default: 'scheduled' },
    'no-email': { type: 'boolean', default: false },
  },
});
if (!['local', 'cloud-test'].includes(options.database))
  throw new Error('--database must be local or cloud-test');
const CLOUD_TEST_LIMITS = {
  max_candidates: 50,
  max_written: 16,
  max_stories: 16,
  ai_edition_cap: 15,
};

const env = readEnvFile('.env');
requireVariables(env, SECRET_NAMES);
const secrets = Object.fromEntries(SECRET_NAMES.map((name) => [name, env[name]]));
if (options.database === 'local') {
  secrets.DATABASE_URL = localDatabaseUrl().replace('127.0.0.1:5433', 'postgres:5432');
} else {
  secrets.DATABASE_URL = cloudTestDatabaseUrl(env);
}

// A copy of config/ with smaller limits.
async function createSmallConfig() {
  const dir = await mkdtemp(path.join(tmpdir(), 'news-agent-cloud-test-'));
  await cp(path.join(ROOT, 'config'), dir, { recursive: true });
  const settings = JSON.parse(await readFile(path.join(dir, 'settings.json'), 'utf8'));
  await writeFile(
    path.join(dir, 'settings.json'),
    JSON.stringify({ ...settings, ...CLOUD_TEST_LIMITS }),
  );
  return dir;
}
let smallConfig = null;
if (options.database === 'cloud-test') smallConfig = await createSmallConfig();

const database = await compose(['up', '-d', '--wait', 'postgres']);
if (database.code !== 0) throw new Error(`The local database did not start:\n${database.output}`);
console.log('Building the container. The first time takes a few minutes.');
const build = await docker(['build', '-t', IMAGE, '.']);
if (build.code !== 0) throw new Error(`The build failed:\n${build.output.slice(-3000)}`);

let mail = null;
let mailNote = '';
if (options['no-email']) {
  mail = await startMailServer();
  secrets.TEST_SMTP_URL = mail.url;
  mailNote = ', email recorded only';
}
console.log(`Running with the ${options.database} database, ${options.mode} mode${mailNote}.`);
const started = Date.now();
const args = [`--mode=${options.mode}`];
const mounts = [];
if (smallConfig) {
  args.push('--config=/small-config');
  mounts.push(`${smallConfig}:/small-config:ro`);
}
const { code } = await runCloudContainer({
  secrets,
  args,
  mounts,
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
