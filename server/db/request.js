import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

// The database for the server at Cloudflare. A connection there may only live as long as one
// request, so each request opens its own one. All queries run in one read-only transaction.
export function createRequestDatabase() {
  const current = new AsyncLocalStorage();

  async function connectReadOnly(connectionString) {
    const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
    // A lost connection already makes the query fail. It must not stop the server too.
    client.on('error', () => {});
    await client.connect();
    await client.query('BEGIN READ ONLY');
    return client;
  }

  return {
    // Runs a SQL query on the connection opened for the active request.
    async query(sql, params) {
      const client = await current.getStore().open();
      return client.query(sql, params);
    },

    // Runs one request and returns { response, close }. The connection opens on the first query,
    // so a wrong address opens none.
    async run(connectionString, work) {
      let opened;
      const open = () => {
        if (!opened) {
          opened = connectReadOnly(connectionString);
        }
        return opened;
      };
      const close = async () => {
        const client = await opened?.catch(() => undefined);
        await client?.query('ROLLBACK').catch(() => {});
        await client?.end().catch(() => {});
      };
      try {
        const response = await current.run({ open }, work);
        return { response, close };
      } catch (error) {
        await close();
        throw error;
      }
    },
  };
}
