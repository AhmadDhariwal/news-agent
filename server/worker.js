// Starts the read-only backend at Cloudflare. The website itself is served from files, and only
// addresses that start with /api come here. See web/wrangler.jsonc and web/HOSTING.md.
import { handleAsNodeRequest } from 'cloudflare:node';
import { createApp } from './app.js';
import { createRequestDatabase } from './db/request.js';
import { createAccessCheck } from './http/access.js';
import { describeDatabaseError } from './http/errors.js';
import { packed } from './http/gzip.js';

const PORT = 3000;
const db = createRequestDatabase();
createApp(db, {
  logError: (error) => console.error(`Database request failed: ${describeDatabaseError(error)}`),
}).listen(PORT);

// Made once, so that the public keys are not loaded for every request.
let mayRead;

const refuse = (status, error) =>
  Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env, context) {
    // Closed by default: the check only depends on the settings, never on what a request says.
    if (!mayRead) {
      mayRead = createAccessCheck({ teamDomain: env.TEAM_DOMAIN, audience: env.POLICY_AUD });
    }
    if (!(await mayRead(request.headers))) return refuse(403, 'Please log in');
    if (!env.HYPERDRIVE) return refuse(503, 'The database is not connected');
    const { response, close } = await db.run(env.HYPERDRIVE.connectionString, () =>
      handleAsNodeRequest(PORT, request),
    );
    // The reader does not wait for the end of the connection.
    context.waitUntil(close());
    return packed(request, response);
  },
};
