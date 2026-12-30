import express from 'express';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { demo } from '../dev/app.js';

/** Serves the built app and one demo on a free port. */
export async function host(kind) {
  const distDir = resolve('dist/browser');
  if (!existsSync(resolve(distDir, 'index.html')))
    throw new Error('Build the app first: npm run build');
  const { app, db } = await demo(kind);
  // The demo news does not change, and one small database answers many browsers at once.
  const answers = new Map();
  const site = express();
  site.disable('x-powered-by');
  site.use(express.static(distDir));
  site.use((req, res, next) => {
    if (
      req.path.startsWith('/api/') ||
      req.path === '/health' ||
      req.path.startsWith('/editions/')
    ) {
      const known = answers.get(req.url);
      if (known) return res.status(known.status).type(known.type).send(known.body);
      const send = res.send.bind(res);
      res.send = (body) => {
        if (res.statusCode < 500)
          answers.set(req.url, {
            status: res.statusCode,
            type: res.get('Content-Type') ?? 'json',
            body,
          });
        return send(body);
      };
      return app(req, res, next);
    }
    res.sendFile(resolve(distDir, 'index.html'));
  });
  const server = site.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: async () => {
      server.close();
      await db.close();
    },
  };
}
