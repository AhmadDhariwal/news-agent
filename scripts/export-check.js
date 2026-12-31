// Shows workflows that are different in the n8n editor and in the repository.
import { compareEditor } from './lib/editor.js';

const states = await compareEditor();
for (const { name, state, nodes } of states)
  console.log(`${state.padEnd(8)} ${name}${nodes.length > 0 ? `: ${nodes.join(', ')}` : ''}`);
if (states.some(({ state }) => state !== 'same')) {
  console.log('\nTo keep a change, copy it into workflows/templates/ and run: npm run build');
  console.log('To drop it, run: npm start -- --overwrite');
  process.exitCode = 1;
}
