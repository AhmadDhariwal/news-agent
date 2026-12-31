import pg from 'pg';

/**
 * "require" already checks the certificate in this version of pg. This keeps it so in later
 * versions.
 * @param {string} url
 */
const strictTls = (url) => url.replace('sslmode=require', 'sslmode=verify-full');

/**
 * Opens one PostgreSQL connection.
 * @param {string} connectionString
 */
export async function connect(connectionString) {
  const client = new pg.Client({
    connectionString: strictTls(connectionString),
    connectionTimeoutMillis: 20000,
  });
  await client.connect();
  return {
    query: (/** @type {string} */ sql, /** @type {unknown[]} */ params) =>
      client.query(sql, params),
    exec: (/** @type {string} */ sql) => client.query(sql),
    close: () => client.end(),
  };
}

/**
 * Opens a pool for the backend. Every query runs in a read-only transaction, so it can never change
 * the news.
 * @param {string} connectionString
 */
export function connectReadOnly(connectionString) {
  const pool = new pg.Pool({
    connectionString: strictTls(connectionString),
    max: 4,
    connectionTimeoutMillis: 20000,
  });
  // An idle connection may be closed by the server. The pool opens a new one for the next query.
  pool.on('error', () => {});
  return {
    async query(/** @type {string} */ sql, /** @type {unknown[]} */ params) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN READ ONLY');
        const result = await client.query(sql, params);
        await client.query('COMMIT');
        client.release();
        return result;
      } catch (error) {
        client.release(true);
        throw error;
      }
    },
    close: () => pool.end(),
  };
}
