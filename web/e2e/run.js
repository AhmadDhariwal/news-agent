import express from 'express';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { demo } from '../dev/app.js';

const distDir = resolve('dist/browser');
if (!existsSync(resolve(distDir, 'index.html'))) {
  throw new Error('Build the app first: npm run build');
}

const { app: demoApp, db } = await demo();
const host = express();
host.disable('x-powered-by');
host.use(express.static(distDir));
host.use((req, res, next) => {
  if (req.path.startsWith('/api/') || req.path === '/health' || req.path.startsWith('/editions/')) {
    return demoApp(req, res, next);
  }
  res.sendFile(resolve(distDir, 'index.html'));
});

const server = host.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
const scripts = process.argv.slice(2);
const list = scripts.length
  ? scripts
  : ['pdf.js', 'flow.js', 'alignment.js', 'media.js', 'design.js', 'sections.js', 'pages.js', 'layout.js'];

function runScript(name) {
  return new Promise((ok, fail) => {
    const child = spawn(process.execPath, [`e2e/${name}`], {
      stdio: 'inherit',
      env: { ...process.env, ORIGIN: origin },
    });
    child.on('error', fail);
    child.on('exit', (code) => (code === 0 ? ok() : fail(new Error(`e2e/${name} exited with ${code}`))));
  });
}

try {
  for (const name of list) {
    console.log(`\n=== e2e/${name} ===`);
    await runScript(name);
  }
} finally {
  server.close();
  await db.close();
}
