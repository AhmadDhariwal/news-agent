import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { ROOT } from './env.js';

export const IMAGE = 'news-agent:local';
export const NETWORK = 'news-agent_default';
const WINDOWS_FOLDER = 'C:\\Program Files\\Docker\\Docker\\resources\\bin';

// Runs a docker command. Set show to print the output while it runs.
export function docker(args, { env = {}, input = '', show = false } = {}) {
  // A terminal that was open before Docker was installed does not know its folder yet.
  let PATH = process.env.PATH;
  if (existsSync(WINDOWS_FOLDER)) PATH = `${process.env.PATH};${WINDOWS_FOLDER}`;
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, {
      cwd: ROOT,
      env: { ...process.env, PATH, Path: PATH, ...env },
    });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk) => {
        output += chunk;
        if (show) process.stdout.write(chunk);
      });
    }
    child.on('error', () =>
      reject(new Error('Docker was not found. Install and start Docker Desktop.')),
    );
    child.on('close', (code) => resolve({ code, output }));
    child.stdin.end(input);
  });
}

// Docker Compose with the local passwords.
export const compose = (args, options) =>
  docker(['compose', '--env-file', '.env.local', ...args], options);

// Runs the cloud container once, with the memory of the cloud plan. Secrets are passed by name, so
// they are not in the command.
export function runCloudContainer({ secrets, args = [], mounts = [], cpus, show }) {
  const dockerArgs = ['run', '--rm', '--memory=2g', '--memory-swap=2g'];
  if (cpus) dockerArgs.push(`--cpus=${cpus}`);
  dockerArgs.push(`--network=${NETWORK}`);
  for (const name of Object.keys(secrets)) dockerArgs.push('-e', name);
  for (const mount of mounts) dockerArgs.push('-v', mount);
  dockerArgs.push(IMAGE, ...args);
  return docker(dockerArgs, { env: secrets, show });
}
