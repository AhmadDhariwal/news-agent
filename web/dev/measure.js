// How much work every address is for the program at Cloudflare: npm run measure:cloud
// The free plan allows about 10 ms of CPU time for a request. Waiting for the database does not count.
// Each address gets a new program, so its first request is like the first one after a quiet hour.
// The tables show which part of the program uses the time.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { startCloud } from './cloud.js';

const TIMES = 20;
// A first request happens once per new program, so it is measured in several new programs and the
// middle result is shown. Other programs on this computer change single results a lot.
const ROUNDS = 3;
// The profiler looks about every 0.6 ms while the program works. A longer gap is waiting.
const LONGEST_MS = 1;
const PATHS = [
  'home',
  'home?edition=1',
  'stories?category=pakistan',
  'stories?category=world',
  'stories?search=train',
  'stories/51',
  'headlines',
  'editions',
  'editions/6',
  'sources',
  'nothing',
];

// Not our work: waiting. V8 writes "(program)" when no JavaScript runs.
const WAITING = ['(idle)', '(root)', '(program)'];
// workerd: native code of the runtime that no JavaScript function called, mostly streams and
// sockets. It is only partly ours, and at Cloudflare it may differ.
const PARTS = ['compiling', 'Express', 'login', 'database', 'JSON', 'queries', 'workerd', 'other'];

// Which part of the program a file belongs to. null: ask the function that called it.
function partOf(file) {
  if (!file) return null;
  if (/server\/http\/access\.js$/.test(file)) return 'login';
  if (
    /express\/lib\/response\.js$|node_modules\/etag\/|crypto_hash$|server\/http\/(json|gzip)\.js$/.test(
      file,
    )
  )
    return 'JSON';
  if (/node_modules\/(pg|pg-[^/]+|postgres-[^/]+|pgpass|split2)\/|server\/db\/|sockets/.test(file))
    return 'database';
  if (/server\/(queries|routes|http)\//.test(file)) return 'queries';
  if (/node_modules\/|internal_http|cloudflare:node|server\/(app|worker)\.js$/.test(file))
    return 'Express';
  if (/src\//.test(file)) return 'other';
  return null;
}

// The bundle has one comment like "// ../node_modules/pg/lib/client.js" before each file.
function fileFinder(source) {
  const starts = [];
  source.split('\n').forEach((line, number) => {
    const match = /^\/\/ (\S+\.(?:[cm]?js|json|ts))$/.exec(line);
    if (match) starts.push([number, match[1]]);
  });
  return (line) => {
    let file = null;
    for (const [start, name] of starts) {
      if (start > line) break;
      file = name;
    }
    return file;
  };
}

// Adds up the working time of a profile by part. `fileAt` names the file of a bundle line.
function split(profile, fileAt) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parents = new Map();
  for (const node of profile.nodes)
    for (const child of node.children ?? []) parents.set(child, node.id);
  const partOfNode = new Map();
  const find = (id) => {
    if (partOfNode.has(id)) return partOfNode.get(id);
    const { callFrame } = nodes.get(id);
    const { url } = callFrame;
    let part;
    // The small starter around the bundle: Cloudflare reads and compiles the code here.
    if (url.startsWith('file:///bundle/') && !url.endsWith('/worker.js')) part = 'compiling';
    else if (url.startsWith('file:///bundle/'))
      part = partOf(fileAt(callFrame.scriptId, callFrame.lineNumber));
    else part = partOf(url);
    if (!part && parents.has(id)) part = find(parents.get(id));
    if (!part && !url && !callFrame.functionName && callFrame.scriptId === '0') part = 'workerd';
    partOfNode.set(id, part);
    return part;
  };
  const time = Object.fromEntries(PARTS.map((part) => [part, 0]));
  const functions = new Map();
  let total = 0;
  profile.samples.forEach((id, i) => {
    const { functionName, url, scriptId, lineNumber } = nodes.get(id).callFrame;
    if (WAITING.includes(functionName)) return;
    const ms = Math.min(profile.timeDeltas[i] / 1000, LONGEST_MS);
    const part = find(id) ?? 'other';
    time[part] += ms;
    total += ms;
    let file = url;
    if (url.endsWith('/worker.js')) file = fileAt(scriptId, lineNumber);
    const name = `${part}: ${functionName || '(anonymous)'} ${file ?? ''}`;
    functions.set(name, (functions.get(name) ?? 0) + ms);
  });
  return { total, time, functions };
}

// The functions that used the most time, for the slowest address.
function biggest({ functions }, times) {
  return [...functions]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([name, ms]) => ({ function: name.slice(0, 110), ms: round(ms / times) }));
}

/** The profiler of the running program. It counts only the time in which the program works. */
async function profiler(port) {
  const [target] = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl, {
    headers: { Origin: 'http://localhost' },
  });
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = () => fail(Error('The profiler did not answer'));
  });
  const waiting = new Map();
  let next = 1;
  socket.onmessage = ({ data }) => {
    const { id, result } = JSON.parse(data);
    waiting.get(id)?.(result);
  };
  const send = (method, params = {}) =>
    new Promise((done) => {
      waiting.set(next, done);
      socket.send(JSON.stringify({ id: next++, method, params }));
    });
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: 100 });
  const finders = new Map();
  // Asked only after the measurement, so that the debugger does not slow it down.
  const fileAt = async (profile) => {
    const ids = new Set(
      profile.nodes
        .filter(({ callFrame }) => callFrame.url.startsWith('file:///bundle/'))
        .map(({ callFrame }) => callFrame.scriptId),
    );
    await send('Debugger.enable');
    for (const scriptId of ids)
      if (!finders.has(scriptId)) {
        const { scriptSource } = await send('Debugger.getScriptSource', { scriptId });
        finders.set(scriptId, fileFinder(scriptSource));
      }
    await send('Debugger.disable');
    return (scriptId, line) => finders.get(scriptId)(line);
  };
  return {
    start: () => send('Profiler.start'),
    async stop() {
      const { profile } = await send('Profiler.stop');
      return profile;
    },
    split: async (profile) => split(profile, await fileAt(profile)),
    close: () => socket.close(),
  };
}

const middle = (results) => results.toSorted((a, b) => a.total - b.total)[results.length >> 1];

// Loading the program happens once in every new program, before its first request.
function measureStartup() {
  const folder = mkdtempSync(join(tmpdir(), 'daily-brief-'));
  const run = (args) => {
    const result = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args], {
      encoding: 'utf8',
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: 'true' },
    });
    if (result.status !== 0) throw Error(`wrangler ${args[0]} failed:\n${result.stderr}`);
  };
  try {
    // The same build as the one that check startup makes, kept here to find the files in it.
    run(['deploy', '--dry-run', '--outdir', folder]);
    const outfile = join(folder, 'startup.cpuprofile');
    const bundle = readFileSync(join(folder, 'worker.js'), 'utf8');
    const finder = fileFinder(bundle);
    const results = [];
    for (let i = 0; i < ROUNDS; i++) {
      run(['check', 'startup', '--outfile', outfile]);
      const profile = JSON.parse(readFileSync(outfile, 'utf8'));
      results.push(split(profile, (_id, line) => finder(line)));
    }
    return { 'bundle kB': Math.round(bundle.length / 1024), ...middle(results) };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const round = (ms) => +ms.toFixed(1);
const columns = ({ total, time }, times = 1) => ({
  'total ms': round(total / times),
  ...Object.fromEntries(PARTS.map((part) => [part, round(time[part] / times)])),
});

// `npm run measure:cloud -- real` uses the larger database, and names of addresses choose some.
const options = process.argv.slice(2);
const chosen = options.filter((option) => option !== 'real');
const startup = measureStartup();
const cloud = await startCloud({ kind: options.includes('real') ? 'real' : 'tidy' });
const firstRows = [];
const laterRows = [];
let slowest = { total: 0 };
let slowestFirst = { total: 0 };
try {
  for (const path of chosen.length ? chosen : PATHS) {
    const address = '/api/' + path;
    const firsts = [];
    let tool;
    let get;
    let body;
    for (let i = 0; i < ROUNDS; i++) {
      tool?.close();
      await cloud.restart();
      const headers = { 'Cf-Access-Jwt-Assertion': await cloud.token() };
      tool = await profiler(cloud.inspector);
      get = async () => {
        const response = await fetch(`${cloud.origin}/api/${path}`, { headers });
        // A refused or failed request would make the address look fast.
        if (response.status !== 200 && path !== 'nothing')
          throw Error(`${address} answered ${response.status}:\n${cloud.output().slice(-1000)}`);
        return response.text();
      };
      const started = performance.now();
      await tool.start();
      body = await get();
      const profile = await tool.stop();
      const wait = performance.now() - started;
      firsts.push({ ...(await tool.split(profile)), wait });
    }
    const firstParts = middle(firsts);
    if (firstParts.total > slowestFirst.total) slowestFirst = { ...firstParts, address };
    firstRows.push({ address, ...columns(firstParts), 'answer ms': Math.round(firstParts.wait) });
    // A program that already answered some requests is faster than a new one.
    for (let i = 0; i < 10; i++) await get();
    const batches = [];
    for (let i = 0; i < ROUNDS; i++) {
      await tool.start();
      const begin = performance.now();
      for (let j = 0; j < TIMES; j++) await get();
      const wait = (performance.now() - begin) / TIMES;
      batches.push({ ...(await tool.split(await tool.stop())), wait });
    }
    const parts = middle(batches);
    const { wait } = parts;
    if (parts.total > slowest.total) slowest = { ...parts, address };
    laterRows.push({
      address,
      'size kB': round(body.length / 1024),
      'sent kB': round(gzipSync(body).length / 1024),
      ...columns(parts, TIMES),
      'answer ms': Math.round(wait),
    });
    tool.close();
  }
} finally {
  await cloud.close();
}

console.log(
  `Loading the program (once in every new program, limit 1 second, middle of ${ROUNDS}):`,
);
console.table([{ 'bundle kB': startup['bundle kB'], ...columns(startup) }]);
console.log(`First request in a new program (ms, middle of ${ROUNDS} new programs):`);
console.table(firstRows);
console.log(`Later requests (ms per request, middle of ${ROUNDS} groups of ${TIMES}):`);
console.table(laterRows);
console.log(`Biggest functions of ${slowestFirst.address} in its first request (ms):`);
console.table(biggest(slowestFirst, 1));
console.log(`Biggest functions of ${slowest.address} in later requests (ms per request):`);
console.table(biggest(slowest, TIMES));
const median = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)];
console.log(
  `Median of all addresses: first ${round(median(firstRows.map((r) => r['total ms'])))} ms,` +
    ` later ${round(median(laterRows.map((r) => r['total ms'])))} ms.`,
);
