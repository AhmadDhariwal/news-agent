// Cloudflare on this computer: `wrangler dev` with invented news, a local login page and free
// ports. Nothing leaves the computer, and no account is needed.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { createMigratedDatabase } from '../../tests/integration/database.js';
import { seed } from './data.js';
import { seedReal } from './real.js';

const WEB = fileURLToPath(new URL('..', import.meta.url));
const READER = new URL('../../server/db/web-reader.sql', import.meta.url);

async function freePort() {
  const server = net.createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  server.close();
  return port;
}

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const RSA = {
  name: 'RSASSA-PKCS1-v1_5',
  hash: 'SHA-256',
  modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]),
};

// Signs tokens as Cloudflare Access does, and shows its public key in the same way.
export async function createIssuer() {
  const pair = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
  const other = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
  const { n, e, kty } = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const keys = { keys: [{ kid: 'test-key', kty, alg: 'RS256', use: 'sig', n, e }] };
  return {
    keys,
    // `forged` signs with a key that does not belong to the login page.
    async sign(claims, { head = { alg: 'RS256', kid: 'test-key' }, forged = false } = {}) {
      const text = `${encode(head)}.${encode(claims)}`;
      let key = pair.privateKey;
      if (forged) key = other.privateKey;
      const signature = await crypto.subtle.sign(RSA.name, key, new TextEncoder().encode(text));
      return `${text}.${Buffer.from(signature).toString('base64url')}`;
    },
  };
}

// Stops a program and everything it started.
function stop(child) {
  if (process.platform === 'win32')
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else process.kill(-child.pid, 'SIGTERM');
}

// Starts a local Cloudflare dev server. Without settings nobody may read.
export async function startCloud({ kind = 'tidy', settings = true } = {}) {
  const db = await createMigratedDatabase();
  if (kind === 'real') await seedReal(db);
  else await seed(db);
  await db.exec(readFileSync(READER, 'utf8'));
  // From here on the database only knows the user of the website.
  await db.exec('SET ROLE web_reader; SET default_transaction_read_only = on;');
  const databasePort = await freePort();
  const socket = new PGLiteSocketServer({ db, port: databasePort, maxConnections: 20 });
  await socket.start();

  const issuer = await createIssuer();
  const login = createServer((request, response) => {
    if (request.url !== '/cdn-cgi/access/certs') return response.writeHead(404).end();
    response.setHeader('Content-Type', 'application/json').end(JSON.stringify(issuer.keys));
  }).listen(0, '127.0.0.1');
  await once(login, 'listening');
  const teamDomain = `http://127.0.0.1:${login.address().port}`;
  const audience = 'daily-brief-test';

  let child;
  let output = '';
  const cloud = {};
  const stopWorker = async () => {
    if (child?.exitCode === null) {
      stop(child);
      await once(child, 'exit');
    }
  };
  const close = async () => {
    await stopWorker();
    login.close();
    await socket.stop();
    await db.close();
  };
  // A new program at Cloudflare starts without anything prepared, as after a quiet hour.
  const startWorker = async () => {
    const [port, inspector] = [await freePort(), await freePort()];
    const wranglerArgs = [
      'node_modules/wrangler/bin/wrangler.js',
      'dev',
      '--local',
      '--ip',
      '127.0.0.1',
      '--port',
      String(port),
      '--inspector-port',
      String(inspector),
      '--show-interactive-dev-session=false',
    ];
    if (settings) {
      wranglerArgs.push('--var', `TEAM_DOMAIN:${teamDomain}`, `POLICY_AUD:${audience}`);
    }
    child = spawn(process.execPath, wranglerArgs, {
      cwd: WEB,
      detached: process.platform !== 'win32',
      env: {
        ...process.env,
        CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: `postgres://web_reader:test@127.0.0.1:${databasePort}/postgres?sslmode=disable`,
        WRANGLER_SEND_METRICS: 'false',
        WRANGLER_HIDE_BANNER: 'true',
        CI: 'true',
      },
    });
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    cloud.origin = `http://127.0.0.1:${port}`;
    cloud.inspector = inspector;
    for (let i = 0; ; i++) {
      if (
        await fetch(cloud.origin + '/').then(
          (r) => r.ok,
          () => false,
        )
      )
        break;
      if (i > 240 || child.exitCode !== null) {
        await close();
        throw Error('wrangler dev did not start:\n' + output);
      }
      await new Promise((done) => setTimeout(done, 250));
    }
  };
  await startWorker();
  const now = () => Math.floor(Date.now() / 1000);
  return Object.assign(cloud, {
    close,
    restart: async () => {
      await stopWorker();
      await startWorker();
    },
    output: () => output,
    // A token as after a real login. The parts can be changed to make a wrong one.
    token: (claims = {}, options = {}) =>
      issuer.sign(
        { iss: teamDomain, aud: [audience], iat: now(), nbf: now(), exp: now() + 600, ...claims },
        options,
      ),
  });
}
