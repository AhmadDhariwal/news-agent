// Turns a workflow template into a complete n8n workflow.
// "@code/x.js" and "@sql/x.sql" in a template stand for the content of that file.
// n8n Code nodes cannot import files, so imported source files are copied into the node.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from './env.js';

export const TEMPLATES = path.join(ROOT, 'workflows', 'templates');
const IMPORT = /^import \{[^}]*\} from '([^']+)';\n/gm;

const read = async (/** @type {string} */ file) =>
  (await readFile(file, 'utf8')).replace(/\r\n/g, '\n');

/**
 * Adds a file after everything it imports. Each file is added once.
 * @param {string} file
 * @param {Map<string, string>} found
 */
async function collect(file, found) {
  if (found.has(file)) return;
  const source = await read(file);
  for (const [, target] of source.matchAll(IMPORT))
    await collect(path.resolve(path.dirname(file), target), found);
  const code = source.replace(IMPORT, '').replace(/^export /gm, '');
  if (/^(import|export)\b/m.test(code))
    throw new Error(
      `${file}: only "import { name } from" and "export" in front of a declaration are supported`,
    );
  found.set(file, code.trim());
}

/** @param {string} file */
export async function bundleCode(file) {
  /** @type {Map<string, string>} */
  const found = new Map();
  await collect(file, found);
  let code = [...found.values()].join('\n\n');
  for (const [call, name] of code.matchAll(/includeText\('([^']+)'\)/g)) {
    const text = await read(path.join(ROOT, name));
    code = code.replace(call, () => JSON.stringify(text));
  }
  // The Code node has no URL object of its own.
  return /\bURL(SearchParams)?\(/.test(code)
    ? `const { URL, URLSearchParams } = require('url');\n\n${code}`
    : code;
}

/** @param {any} value @returns {Promise<any>} */
async function fill(value) {
  if (typeof value === 'string' && value.startsWith('@code/'))
    return bundleCode(path.join(TEMPLATES, value.slice(1)));
  if (typeof value === 'string' && value.startsWith('@sql/'))
    return (await read(path.join(TEMPLATES, value.slice(1)))).trim();
  if (Array.isArray(value)) return Promise.all(value.map(fill));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    await Promise.all(Object.entries(value).map(async ([key, item]) => [key, await fill(item)])),
  );
}

/** @param {string} name File name in workflows/templates/. */
export async function buildWorkflow(name) {
  return fill(JSON.parse(await read(path.join(TEMPLATES, name))));
}
