import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { assertPortFree } from './launch.js';

if (!existsSync('../node_modules/@electric-sql/pglite')) {
  execFileSync(process.execPath, [process.env.npm_execpath, 'ci', '--ignore-scripts'], {
    cwd: '..',
    stdio: 'inherit',
  });
}
try {
  await assertPortFree(3000);
  await assertPortFree(4200);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
const { demo } = await import('./app.js');
const { app, db } = await demo(process.argv.includes('real') ? 'real' : 'tidy');
const server = app.listen(3000, '127.0.0.1', () => {
  const ng = spawn(
    process.execPath,
    ['node_modules/@angular/cli/bin/ng.js', 'serve', '--proxy-config', 'dev/proxy.json', '--open'],
    { stdio: 'inherit', env: { ...process.env, NG_CLI_ANALYTICS: 'false' } },
  );
  const stop = async (code = 0) => {
    if (ng.exitCode === null) ng.kill('SIGINT');
    server.close();
    await db.close().catch(() => {});
    process.exitCode = code;
  };
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(0));
  ng.on('exit', (code) => stop(code ?? 0));
});
