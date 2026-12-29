// Starts the read-only backend on this computer: npm run server
// It reads the local database. To read the cloud database: npm run server -- --neon
import { connectReadOnly } from '../scripts/lib/database.js';
import { localDatabaseUrl, readEnvFile, requireVariables } from '../scripts/lib/env.js';
import { createApp } from './app.js';
import { describeDatabaseError } from './errors.js';
import { checkSchema, OLDER_DATABASE_MESSAGE } from './schema.js';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const useNeon = process.argv.includes('--neon');

let url;
try {
  const env = useNeon ? readEnvFile('.env') : {};
  if (useNeon) requireVariables(env, ['DATABASE_URL']);
  url = useNeon ? env.DATABASE_URL : localDatabaseUrl();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Configuration is missing.');
  process.exit(1);
}

const db = connectReadOnly(url);
try {
  await checkSchema(db);
} catch (error) {
  if (error instanceof Error && error.message === OLDER_DATABASE_MESSAGE) {
    console.error(OLDER_DATABASE_MESSAGE);
  } else {
    console.error(`The server could not connect to the database: ${describeDatabaseError(error)}`);
  }
  await db.close().catch(() => {});
  process.exit(1);
}

const app = createApp(db, {
  logError: (error) => console.error(`Database request failed: ${describeDatabaseError(error)}`),
});
const server = app.listen(PORT, HOST, (error) => {
  if (error) {
    console.error(
      error.code === 'EADDRINUSE'
        ? `Port ${PORT} is already in use. Close the program using port ${PORT} and try again.`
        : `The server did not start (${error.code || 'error'}).`,
    );
    db.close().finally(() => process.exit(1));
    return;
  }
  console.log(`Reading the ${useNeon ? 'Neon' : 'local'} database. Open http://${HOST}:${PORT}/api/editions`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => db.close()));
}
