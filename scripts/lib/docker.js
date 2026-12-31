import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { ROOT } from './env.js';

export const IMAGE = 'news-agent:local';
export const NETWORK = 'news-agent_default';
const WINDOWS_FOLDER = 'C:\\Program Files\\Docker\\Docker\\resources\\bin';

/**
 * Runs a docker command.
 * @param {string[]} args
 * @param {{ env?: Record<string, string>, input?: string, show?: boolean }} [options] show: print
 *   the output while it runs.
 * @returns {Promise<{ code: number | null, output: string }>}
 */
export function docker(args, { env = {}, input = '', show = false } = {}) {
  // A terminal that was open before Docker was installed does not know its folder yet.
  const PATH = existsSync(WINDOWS_FOLDER)
    ? `${process.env.PATH};${WINDOWS_FOLDER}`
    : process.env.PATH;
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

/**
 * Docker Compose with the local passwords.
 * @param {string[]} args
 * @param {Parameters<typeof docker>[1]} [options]
 */
export const compose = (args, options) =>
  docker(['compose', '--env-file', '.env.local', ...args], options);

/**
 * Runs the cloud container once, with the memory of the cloud plan. Secrets are passed by name, so
 * they are not in the command.
 * @param {{ secrets: Record<string, string>, args?: string[], mounts?: string[], cpus?: number,
 *   show?: boolean }} options
 */
export function runCloudContainer({ secrets, args = [], mounts = [], cpus, show }) {
  return docker(
    [
      'run',
      '--rm',
      '--memory=2g',
      '--memory-swap=2g',
      ...(cpus ? [`--cpus=${cpus}`] : []),
      `--network=${NETWORK}`,
      ...Object.keys(secrets).flatMap((name) => ['-e', name]),
      ...mounts.flatMap((mount) => ['-v', mount]),
      IMAGE,
      ...args,
    ],
    { env: secrets, show },
  );
}
