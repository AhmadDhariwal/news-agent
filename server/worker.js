// Starts the read-only backend at Cloudflare. The website itself is served from files, and only
// addresses that start with /api come here. See web/wrangler.jsonc and web/HOSTING.md.
import { handleAsNodeRequest } from 'cloudflare:node';
import { createApp } from './app.js';
import { createRequestDatabase } from './db/request.js';
import { createAccessCheck } from './http/access.js';
import { describeDatabaseError } from './http/errors.js';

const PORT = 3000;
const db = createRequestDatabase();
createApp(db, {
  logError: (error) => console.error(`Database request failed: ${describeDatabaseError(error)}`),
}).listen(PORT);

/**
 * Made once, so that the public keys are not loaded for every request.
 * @type {ReturnType<typeof createAccessCheck> | undefined}
 */
let mayRead;

/** @param {number} status @param {string} error */
const refuse = (status, error) =>
  Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  /** @param {Request} request @param {any} env @param {any} context */
  async fetch(request, env, context) {
    // Closed by default: the check only depends on the settings, never on what a request says.
    mayRead ??= createAccessCheck({ teamDomain: env.TEAM_DOMAIN, audience: env.POLICY_AUD });
    if (!(await mayRead(request.headers))) return refuse(403, 'Please log in');
    if (!env.HYPERDRIVE) return refuse(503, 'The database is not connected');
    const { response, close } = await db.run(env.HYPERDRIVE.connectionString, () =>
      handleAsNodeRequest(PORT, request),
    );
    // The reader does not wait for the end of the connection.
    context.waitUntil(close());
    return response;
  },
};
