// Talks to the n8n editor that runs in Docker Compose.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { compose } from './docker.js';
import { ROOT } from './env.js';

/** @returns {Promise<any[]>} */
export async function builtWorkflows() {
  const folder = path.join(ROOT, 'workflows', 'dist');
  const names = (await readdir(folder)).sort();
  return Promise.all(
    names.map(async (name) => JSON.parse(await readFile(path.join(folder, name), 'utf8'))),
  );
}

/**
 * Sends JSON through a temporary file that exists only while n8n reads it.
 * @param {'credentials' | 'workflow'} kind
 * @param {any[]} data
 */
export async function importToEditor(kind, data) {
  const script = `umask 077; f=$(mktemp); cat > "$f"; n8n import:${kind} --input="$f"; c=$?; rm -f "$f"; exit $c`;
  const { code, output } = await compose(['exec', '-T', 'n8n', 'sh', '-c', script], {
    input: JSON.stringify(data),
  });
  if (code !== 0 || !output.includes('Successfully imported'))
    throw new Error(`Importing the ${kind} failed:\n${output.slice(-1500)}`);
}

/** Only what a person can change in the editor. @param {any} workflow */
function comparable({ nodes, connections }) {
  const byName = (/** @type {any} */ a, /** @type {any} */ b) => a.name.localeCompare(b.name);
  const clean = (/** @type {any} */ value) => JSON.parse(JSON.stringify(value));
  return {
    nodes: clean(
      nodes
        .map(
          (
            /** @type {any} */ {
              name,
              type,
              typeVersion,
              position,
              parameters,
              onError,
              executeOnce,
              alwaysOutputData,
              disabled,
            },
          ) => ({
            name,
            type,
            typeVersion,
            position,
            parameters,
            onError,
            executeOnce,
            alwaysOutputData,
            disabled,
          }),
        )
        .sort(byName),
    ),
    connections: clean(connections),
  };
}

/**
 * Compares the editor with workflows/dist/.
 * @returns {Promise<Array<{ name: string, state: 'same' | 'changed' | 'missing',
 *   nodes: string[] }>>}
 */
export async function compareEditor() {
  const { code, output } = await compose([
    'exec',
    '-T',
    'n8n',
    'sh',
    '-c',
    'f=$(mktemp); n8n export:workflow --all --output="$f" >/dev/null 2>&1; echo "=====";  cat "$f"; rm -f "$f"',
  ]);
  if (code !== 0) throw new Error('The n8n editor is not running. Start it with: npm start');
  const json = output.split('=====\n')[1]?.trim();
  const inEditor = new Map(
    (json ? JSON.parse(json) : []).map((/** @type {any} */ workflow) => [workflow.id, workflow]),
  );
  return (await builtWorkflows()).map((built) => {
    const found = inEditor.get(built.id);
    if (!found) return { name: built.name, state: 'missing', nodes: [] };
    const [a, b] = [comparable(built), comparable(found)];
    const names = new Set([...a.nodes, ...b.nodes].map((node) => node.name));
    const nodes = [...names].filter(
      (name) =>
        !isDeepStrictEqual(
          a.nodes.find((/** @type {any} */ n) => n.name === name),
          b.nodes.find((/** @type {any} */ n) => n.name === name),
        ),
    );
    if (!isDeepStrictEqual(a.connections, b.connections)) nodes.push('(connections)');
    return { name: built.name, state: nodes.length > 0 ? 'changed' : 'same', nodes };
  });
}
