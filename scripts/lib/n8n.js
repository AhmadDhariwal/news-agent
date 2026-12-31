import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Workflows refer to credentials by these IDs, so they must never change.
export const CREDENTIAL_IDS = {
  postgres: 'newsPostgres0001',
  gemini: 'newsGemini000001',
  smtp: 'newsGmailSmtp001',
};

/** @param {Record<string, string>} env */
export function buildCredentials(env) {
  const url = new URL(env.DATABASE_URL);
  // The tests replace Gmail with a local mail server that only records the email.
  const mail = new URL(env.TEST_SMTP_URL || 'smtps://smtp.gmail.com:465');
  const usesSsl = ['require', 'verify-ca', 'verify-full'].includes(
    url.searchParams.get('sslmode') ?? '',
  );
  return [
    {
      id: CREDENTIAL_IDS.postgres,
      name: 'News database',
      type: 'postgres',
      data: {
        host: url.hostname,
        port: Number(url.port || 5432),
        database: decodeURIComponent(url.pathname.slice(1)),
        user: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
        maxConnections: 5,
        allowUnauthorizedCerts: false,
        ssl: usesSsl ? 'require' : 'disable',
      },
    },
    {
      id: CREDENTIAL_IDS.gemini,
      name: 'Gemini API key',
      type: 'httpHeaderAuth',
      data: { name: 'x-goog-api-key', value: env.GEMINI_API_KEY },
    },
    {
      id: CREDENTIAL_IDS.smtp,
      name: 'Gmail SMTP',
      type: 'smtp',
      data: {
        user: env.GMAIL_USER,
        password: env.GMAIL_APP_PASSWORD.replace(/\s/g, ''),
        host: mail.hostname,
        port: Number(mail.port),
        secure: mail.protocol === 'smtps:',
        disableStartTls: mail.protocol !== 'smtps:',
      },
    },
  ];
}

/**
 * The settings for n8n commands in the container. The project secrets are not passed on.
 * @param {string} home @param {string} key The encryption key.
 */
export function n8nEnvironment(home, key) {
  return {
    PATH: process.env.PATH,
    HOME: home,
    NODE_ENV: 'production',
    NODE_OPTIONS: '--max-old-space-size=1024',
    N8N_USER_FOLDER: home,
    N8N_ENCRYPTION_KEY: key,
    // Only "n8n start" creates a rotating key. This database lives for one run, so the key above is
    // used directly.
    N8N_ENV_FEAT_ENCRYPTION_KEY_ROTATION: 'false',
    // Otherwise a workflow counts as published only after a running n8n server has processed it.
    N8N_USE_WORKFLOW_PUBLICATION_SERVICE: 'false',
    DB_TYPE: 'sqlite',
    N8N_RUNNERS_MODE: 'internal',
    N8N_RUNNERS_TASK_TIMEOUT: '120',
    // The article reader needs the network modules. It checks every address itself, see
    // src/article-reader.js.
    NODE_FUNCTION_ALLOW_BUILTIN: 'url,http,https,dns',
    // Texts of articles must not stay in the execution history.
    EXECUTIONS_DATA_SAVE_ON_SUCCESS: 'none',
    EXECUTIONS_DATA_SAVE_ON_ERROR: 'none',
    EXECUTIONS_DATA_SAVE_MANUAL_EXECUTIONS: 'false',
    N8N_BLOCK_ENV_ACCESS_IN_NODE: 'true',
    N8N_DIAGNOSTICS_ENABLED: 'false',
    N8N_VERSION_NOTIFICATIONS_ENABLED: 'false',
    GENERIC_TIMEZONE: 'Asia/Karachi',
  };
}

/**
 * Starts a private n8n home folder that is deleted by dispose().
 * @param {string} [template] A folder with an n8n database with the workflows, made by
 *   scripts/build-n8n-template.js.
 */
export async function createTemporaryN8n(template) {
  const home = await mkdtemp(path.join(tmpdir(), 'n8n-'));
  if (template) await cp(template, home, { recursive: true });
  const env = n8nEnvironment(home, randomBytes(24).toString('hex'));

  /**
   * Runs one n8n command and returns its exit code and the end of its output.
   * @param {string[]} args
   * @param {number} timeoutMs
   * @returns {Promise<{ code: number | null, timedOut: boolean, output: string }>}
   */
  const run = (args, timeoutMs) =>
    new Promise((resolve, reject) => {
      // A process group of its own, so a timeout also stops the task runner.
      const child = spawn('n8n', args, { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
      let output = '';
      let timedOut = false;
      const keep = (/** @type {Buffer} */ chunk) => {
        output = (output + chunk).slice(-20000);
      };
      child.stdout.on('data', keep);
      child.stderr.on('data', keep);
      const timer = setTimeout(() => {
        timedOut = true;
        if (child.pid) process.kill(-child.pid, 'SIGKILL');
      }, timeoutMs);
      child.on('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        resolve({ code, timedOut, output });
      });
    });

  return {
    run,
    dispose: () => rm(home, { recursive: true, force: true }),
    /** @param {ReturnType<typeof buildCredentials>} credentials */
    async importCredentials(credentials) {
      const file = path.join(home, 'import.json');
      try {
        await writeFile(file, JSON.stringify(credentials), { mode: 0o600 });
        return await run(['import:credentials', `--input=${file}`], 120000);
      } finally {
        await rm(file, { force: true });
      }
    },
  };
}
