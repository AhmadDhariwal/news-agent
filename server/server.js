// Starts the read-only backend on this computer: npm run server
// It reads the local database. To read the cloud database: npm run server -- --neon
import { connectReadOnly } from '../scripts/lib/database.js';
import { localDatabaseUrl, readEnvFile, redact, requireVariables } from '../scripts/lib/env.js';
import { createApp } from './app.js';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const useNeon = process.argv.includes('--neon');
const env = readEnvFile('.env');
if (useNeon) requireVariables(env, ['DATABASE_URL']);

const db = connectReadOnly(useNeon ? env.DATABASE_URL : localDatabaseUrl());
const app = createApp(db, { logError: (error) => console.error(redact(`Error: ${error.message}`, env)) });
const server = app.listen(PORT, HOST, (error) => {
  if (error) {
    console.error(`The server did not start: ${error.message}`);
    process.exit(1);
  }
  console.log(`Reading the ${useNeon ? 'Neon' : 'local'} database. Open http://${HOST}:${PORT}/api/editions`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => db.close()));
}
