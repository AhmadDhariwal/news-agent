// Checks the whole local setup. Sends no email and uses no Gemini request.
import tls from 'node:tls';
import { connect, connectReadOnly } from './lib/database.js';
import { compose, docker } from './lib/docker.js';
import { compareEditor } from './lib/editor.js';
import {
  localDatabaseUrl,
  readEnvFile,
  redact,
  requireVariables,
  SECRET_NAMES,
} from './lib/env.js';

const env = readEnvFile('.env');

/** Logs in to Gmail and leaves again. */
function checkGmail() {
  return new Promise((resolve, reject) => {
    const login = Buffer.from(
      `\0${env.GMAIL_USER.trim()}\0${env.GMAIL_APP_PASSWORD.replace(/\s/g, '')}`,
    ).toString('base64');
    const commands = ['EHLO localhost', `AUTH PLAIN ${login}`, 'QUIT'];
    const socket = tls.connect({ host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' });
    socket.setTimeout(20000, () => socket.destroy(new Error('no answer from smtp.gmail.com')));
    socket.on('error', reject);
    socket.on('data', (data) => {
      const code = /^(\d{3}) /m.exec(data.toString())?.[1];
      if (!code) return;
      if (code.startsWith('5')) {
        socket.destroy();
        reject(
          new Error(
            code === '535'
              ? 'Gmail refuses the login. Create a new App Password for the GMAIL_USER account'
              : `Gmail answered ${code}`,
          ),
        );
      } else if (code === '221') resolve('login works');
      else socket.write(`${commands.shift()}\r\n`);
    });
  });
}

/** @param {string} url */
async function checkTables(url) {
  const db = connectReadOnly(url);
  try {
    const {
      rows: [row],
    } = await db.query(
      `SELECT
         (SELECT count(*)::int FROM schema_migrations) AS migrations,
         (SELECT count(*)::int FROM sources WHERE enabled) AS sources`,
    );
    return `${row.migrations} migrations, ${row.sources} sources`;
  } finally {
    await db.close();
  }
}

/** @type {Array<[string, () => Promise<string>]>} */
const checks = [
  [
    '.env',
    async () => {
      requireVariables(env, SECRET_NAMES);
      return 'all values are set';
    },
  ],
  [
    'Docker',
    async () => {
      const { code, output } = await docker(['info', '--format', '{{.ServerVersion}}']);
      if (code !== 0) throw new Error('Docker is not running');
      return `version ${output.trim()}`;
    },
  ],
  [
    'Local containers',
    async () => {
      const { output } = await compose(['ps', '--format', '{{.Service}} {{.Health}}']);
      for (const service of ['postgres', 'n8n'])
        if (!output.includes(`${service} healthy`))
          throw new Error(`${service} is not running. Run: npm start`);
      return 'postgres and n8n are healthy';
    },
  ],
  ['Local database', () => checkTables(localDatabaseUrl())],
  [
    'Neon database',
    async () => {
      await (await connect(env.DATABASE_URL)).close();
      return checkTables(env.DATABASE_URL).catch(() => 'connected, no tables yet');
    },
  ],
  [
    'Workflows',
    async () => {
      const different = (await compareEditor()).filter(({ state }) => state !== 'same');
      if (different.length > 0)
        throw new Error(
          `different in the editor: ${different.map(({ name }) => name).join(', ')}. See: npm run export-check`,
        );
      return 'editor and repository are the same';
    },
  ],
  [
    'Gemini key',
    async () => {
      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
        { headers: { 'x-goog-api-key': env.GEMINI_API_KEY }, signal: AbortSignal.timeout(20000) },
      );
      if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
      return 'accepted';
    },
  ],
  ['Gmail', checkGmail],
];

const results = await Promise.all(
  checks.map(async ([name, check]) => {
    try {
      return { name, ok: true, text: await check() };
    } catch (error) {
      return { name, ok: false, text: redact(/** @type {Error} */ (error).message, env) };
    }
  }),
);
for (const { name, ok, text } of results)
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name.padEnd(17)} ${text}`);
if (results.some(({ ok }) => !ok)) process.exitCode = 1;
