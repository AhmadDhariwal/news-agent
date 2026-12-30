// Runs the browser tests on both demos, several at the same time: node e2e/run.js [flow.js real.js ...]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { host } from './host.js';

// Each script opens up to 4 pages itself. More at once only makes all of them slower.
const AT_ONCE = 2;
// The longest ones first, so that the last ones do not wait for them.
const all = [
  'matrix.js',
  'layout.js',
  'alignment.js',
  'pages.js',
  'shots.js',
  'amounts.js',
  'bands.js',
  'flow.js',
  'real.js',
  'pdf.js',
  'design.js',
  'loading.js',
  'keyboard.js',
  'sections.js',
  'media.js',
];
const queue = process.argv.length > 2 ? process.argv.slice(2) : all;

mkdirSync('shots/full', { recursive: true });
const [tidy, real] = await Promise.all([host('tidy'), host('real')]);
const failed = [];

function run(name) {
  return new Promise((done) => {
    const started = Date.now();
    let output = '';
    const child = spawn(process.execPath, [`e2e/${name}`], {
      env: { ...process.env, ORIGIN: tidy.origin, REAL_ORIGIN: real.origin },
    });
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    child.on('close', (code) => {
      if (code !== 0) failed.push(name);
      const seconds = Math.round((Date.now() - started) / 1000);
      console.log(
        `\n=== e2e/${name}: ${code === 0 ? 'passed' : 'FAILED'} (${seconds} s) ===\n${output}`,
      );
      done();
    });
  });
}

const waiting = [...queue];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    while (waiting.length) await run(waiting.shift());
  }),
);
await Promise.all([tidy.close(), real.close()]);
if (failed.length) {
  console.error('Failed: ' + failed.join(', '));
  process.exit(1);
}
