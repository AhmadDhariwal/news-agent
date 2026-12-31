import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

/**
 * The database for the server at Cloudflare. A connection there may only live as long as one
 * request,
 * so each request opens its own one. All its queries run together in one read-only transaction.
 */
export function createRequestDatabase() {
  const current = new AsyncLocalStorage();
  return {
    /** What the routes use. @param {string} sql @param {unknown[]} [params] */
    query: async (sql, params) => (await current.getStore().open()).query(sql, params),

    /**
     * Runs one request. The connection opens with the first query, so a wrong address needs none.
     * @param {string} connectionString @param {() => Promise<Response>} work
     * @returns {Promise<{ response: Response, close: () => Promise<void> }>}
     */
    async run(connectionString, work) {
      /** @type {Promise<pg.Client> | undefined} */
      let opened;
      const open = () =>
        (opened ??= (async () => {
          const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
          // A lost connection already makes the query fail. It must not stop the server too.
          client.on('error', () => {});
          await client.connect();
          await client.query('BEGIN READ ONLY');
          return client;
        })());
      const close = async () => {
        const client = await opened?.catch(() => undefined);
        await client?.query('ROLLBACK').catch(() => {});
        await client?.end().catch(() => {});
      };
      try {
        return { response: await current.run({ open }, work), close };
      } catch (error) {
        await close();
        throw error;
      }
    },
  };
}
