// Creates local passwords once. Safe to run again: existing values are kept.
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync } from 'node:fs';
import { readEnvFile, ROOT, SECRET_NAMES } from './lib/env.js';

const local = readEnvFile('.env.local');
for (const name of ['LOCAL_DB_PASSWORD', 'LOCAL_N8N_ENCRYPTION_KEY']) {
  if (local[name]) {
    console.log(`${name}: already set, kept`);
  } else {
    appendFileSync(`${ROOT}.env.local`, `${name}=${randomBytes(24).toString('hex')}\n`, {
      mode: 0o600,
    });
    console.log(`${name}: created in .env.local`);
  }
}

if (!existsSync(`${ROOT}.env`)) {
  console.log('\n.env does not exist yet. Copy .env.example to .env and fill it in.');
} else {
  const env = readEnvFile('.env');
  for (const name of SECRET_NAMES) console.log(`${name}: ${env[name] ? 'set' : 'MISSING in .env'}`);
}
