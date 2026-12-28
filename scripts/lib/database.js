import pg from 'pg';

/**
 * Opens one PostgreSQL connection.
 * @param {string} connectionString
 */
export async function connect(connectionString) {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 20000 });
  await client.connect();
  return {
    query: (/** @type {string} */ sql, /** @type {unknown[]} */ params) => client.query(sql, params),
    exec: (/** @type {string} */ sql) => client.query(sql),
    close: () => client.end(),
  };
}
