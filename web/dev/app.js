import express from 'express';
import { createMigratedDatabase } from '../../tests/integration/database.js';
import { createApp } from '../../server/app.js';
import { seed } from './data.js';
import { seedReal } from './real.js';
import { illustration, illustrated } from './illustrations.js';

// The tidy demo has 6 sent editions. The real one is uneven and has none.
export async function demo(kind = 'tidy') {
  const db = await createMigratedDatabase();
  if (kind === 'real') await seedReal(db);
  else await seed(db);
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/pictures/:name', (req, res) => {
    const svg = illustration(req.params.name);
    if (!svg) return res.sendStatus(404);
    res.type('svg').send(svg);
  });
  // Only the local demo decorates the shared API responses with invented illustrations.
  app.use((req, res, next) => {
    const send = res.json.bind(res);
    res.json = (data) => {
      if (data && !data.error) {
        if (data.story_id) data = illustrated(data);
        for (const key of ['stories', 'related', 'earlier'])
          if (Array.isArray(data[key])) data[key] = data[key].map(illustrated);
        data.demo = true;
      }
      return send(data);
    };
    // The server sends most answers as JSON text that PostgreSQL wrote (server/http/json.js).
    const sendText = res.send.bind(res);
    res.send = (body) => {
      if (typeof body !== 'string' || !/^application\/json/.test(res.get('Content-Type') ?? ''))
        return sendText(body);
      res.send = sendText;
      return res.json(JSON.parse(body));
    };
    next();
  });
  app.use(createApp(db));
  return { app, db };
}
