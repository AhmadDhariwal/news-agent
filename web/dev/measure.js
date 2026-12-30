// How much work every address is for the program at Cloudflare: npm run measure:cloud
// The free plan allows about 10 ms of CPU time for a request. Waiting for the database does not count.
import { gzipSync } from 'node:zlib';
import { startCloud } from './cloud.js';

const TIMES = 20;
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
  return {
    start: () => send('Profiler.start'),
    async stop() {
      const { profile } = await send('Profiler.stop');
      const names = new Map(profile.nodes.map(({ id, callFrame }) => [id, callFrame]));
      const sum = (counts) =>
        profile.samples.reduce((total, id, i) => {
          const time = Math.min(profile.timeDeltas[i] / 1000, LONGEST_MS);
          return total + (counts(names.get(id)) ? time : 0);
        }, 0);
      return {
        // Our code and its libraries.
        code: sum(({ url }) => url),
        // Also the network calls of this computer. They are different at Cloudflare.
        all: sum(({ functionName }) => !WAITING.includes(functionName)),
      };
    },
    close: () => socket.close(),
  };
}

const cloud = await startCloud({ kind: process.argv[2] === 'real' ? 'real' : 'tidy' });
try {
  const headers = { 'Cf-Access-Jwt-Assertion': await cloud.token() };
  const tool = await profiler(cloud.inspector);
  const rows = [];
  for (const path of PATHS) {
    const get = async () => (await fetch(`${cloud.origin}/api/${path}`, { headers })).text();
    const started = performance.now();
    await tool.start();
    const body = await get();
    const first = await tool.stop();
    const firstWait = performance.now() - started;
    // A program that already answered some requests is faster than a new one.
    for (let i = 0; i < 10; i++) await get();
    await tool.start();
    const begin = performance.now();
    for (let i = 0; i < TIMES; i++) await get();
    const wait = (performance.now() - begin) / TIMES;
    const work = await tool.stop();
    rows.push({
      address: '/api/' + path,
      'size kB': +(body.length / 1024).toFixed(1),
      'sent kB': +(gzipSync(body).length / 1024).toFixed(1),
      'first: code ms': +first.code.toFixed(1),
      'first: all ms': +first.all.toFixed(1),
      'code ms': +(work.code / TIMES).toFixed(1),
      'all ms': +(work.all / TIMES).toFixed(1),
      'first answer ms': Math.round(firstWait),
      'answer ms': Math.round(wait),
    });
  }
  console.table(rows);
  tool.close();
} finally {
  await cloud.close();
}
