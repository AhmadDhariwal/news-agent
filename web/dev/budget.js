import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const dir = 'dist/browser/';
const files = readdirSync(dir).filter((x) => x.endsWith('.js'));
const seen = new Set();
function size(file) {
  if (seen.has(file)) return 0;
  seen.add(file);
  const source = readFileSync(dir + file, 'utf8');
  let bytes = gzipSync(source).length;
  for (const match of source.matchAll(/(?:from\s*|import\s*)["'`]\.\/([^"'`]+\.js)["'`]/g))
    bytes += size(match[1]);
  return bytes;
}
const main = files.find((f) => f.startsWith('main'));
if (!main) throw Error('Missing main bundle');
const today = readFileSync(dir + main, 'utf8').match(
  /import\(["'`]\.\/([^"'`]+\.js)["'`]\)\.then\([^)]*TodayComponent/,
);
if (!today) throw Error('Missing Today bundle');
const total =
  size(main) +
  size(today[1]) +
  files.filter((f) => f.startsWith('polyfills')).reduce((n, f) => n + size(f), 0);
console.log('First page gzip JS', total, 'bytes', [...seen]);
if (total > 170000) throw Error('First page exceeds 170 kB compressed');
