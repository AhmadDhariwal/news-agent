import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

if (!existsSync('../node_modules/@electric-sql/pglite')) {
  execFileSync(process.execPath, [process.env.npm_execpath, 'ci', '--ignore-scripts'], {
    cwd: '..',
    stdio: 'inherit',
  });
}
const { demo } = await import('./app.js');
const { app, db } = await demo();
const server = app.listen(3000, '127.0.0.1', () => {
  const ng = spawn(
    process.execPath,
    ['node_modules/@angular/cli/bin/ng.js', 'serve', '--proxy-config', 'dev/proxy.json', '--open'],
    { stdio: 'inherit', env: { ...process.env, NG_CLI_ANALYTICS: 'false' } },
  );
  ng.on('exit', async (code) => {
    server.close();
    await db.close();
    process.exitCode = code;
  });
});
