import net from 'node:net';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

function canConnect(port, host) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const done = (busy) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(busy);
    };
    socket.setTimeout(300, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

function canBind(port, host) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.unref();
    probe.once('error', () => resolve(false));
    probe.listen(port, host, () => probe.close(() => resolve(true)));
  });
}

// Throws a clear message if a required local port is already busy.
export async function assertPortFree(port) {
  const [busyV4, busyV6, bindable] = await Promise.all([
    canConnect(port, '127.0.0.1'),
    canConnect(port, '::1'),
    canBind(port, '127.0.0.1'),
  ]);
  if (busyV4 || busyV6 || !bindable) {
    throw new Error(
      `Port ${port} is already in use. Close the program using port ${port} and try again.`,
    );
  }
}

export function ensureRootDependencies() {
  if (!existsSync('../node_modules/pg') || !existsSync('../node_modules/express')) {
    execFileSync(process.execPath, [process.env.npm_execpath, 'ci', '--ignore-scripts'], {
      cwd: '..',
      stdio: 'inherit',
    });
  }
}

async function waitForApi(api, port) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (api.exitCode !== null) return false;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return true;
    } catch {
      // API is still starting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

export async function launch(mode) {
  if (mode !== 'local' && mode !== 'live') {
    throw new Error('Usage: node dev/launch.js <local|live>');
  }
  ensureRootDependencies();
  await assertPortFree(3000);
  await assertPortFree(4200);

  const serverArgs = ['server/server.js'];
  if (mode === 'live') serverArgs.push('--neon');
  const api = spawn(process.execPath, serverArgs, {
    cwd: '..',
    stdio: 'inherit',
  });

  let ng = null;
  let stopping = false;
  const stopAll = (code = 0) => {
    if (stopping) return;
    stopping = true;
    if (ng && ng.exitCode === null) ng.kill('SIGINT');
    if (api.exitCode === null) api.kill('SIGINT');
    setTimeout(() => {
      if (ng && ng.exitCode === null) ng.kill();
      if (api.exitCode === null) api.kill();
      process.exit(code);
    }, 1500).unref();
    process.exitCode = code;
  };

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => stopAll(0));
  }
  api.on('exit', (code) => {
    if (!stopping) stopAll(code ?? 1);
  });

  const ready = await waitForApi(api, 3000);
  if (!ready) {
    if (!stopping) {
      if (api.exitCode === null) {
        console.error('The API on port 3000 did not answer in time.');
      }
      stopAll(api.exitCode || 1);
    }
    return;
  }

  const noOpen = process.argv.includes('--no-open') || process.env.NO_OPEN === '1';
  const ngArgs = [
    'node_modules/@angular/cli/bin/ng.js',
    'serve',
    '--proxy-config',
    'dev/proxy.json',
  ];
  if (!noOpen) ngArgs.push('--open');
  ng = spawn(process.execPath, ngArgs, {
    stdio: 'inherit',
    env: { ...process.env, NG_CLI_ANALYTICS: 'false' },
  });
  ng.on('exit', (code) => {
    if (!stopping) stopAll(code ?? 0);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  launch(process.argv[2]).catch((error) => {
    let message = String(error);
    if (error instanceof Error) message = error.message;
    console.error(message);
    process.exit(1);
  });
}
