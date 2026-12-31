// Starts the read-only backend on this computer: npm run server
// It reads the local database. To read the cloud database: npm run server -- --neon
import { createApp } from './app.js';
import { openDatabase } from './db/connection.js';
import { checkSchema, OLDER_DATABASE_MESSAGE } from './db/version.js';
import { describeDatabaseError } from './http/errors.js';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const useNeon = process.argv.includes('--neon');

let db;
try {
  db = openDatabase({ neon: useNeon });
} catch (error) {
  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error('Configuration is missing.');
  }
  process.exit(1);
}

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
    if (error.code === 'EADDRINUSE') {
      console.error(
        `Port ${PORT} is already in use. Close the program using port ${PORT} and try again.`,
      );
    } else {
      console.error(`The server did not start (${error.code || 'error'}).`);
    }
    db.close().finally(() => process.exit(1));
    return;
  }
  const target = useNeon ? 'Neon' : 'local';
  console.log(`Reading the ${target} database. Open http://${HOST}:${PORT}/api/editions`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => db.close()));
}
