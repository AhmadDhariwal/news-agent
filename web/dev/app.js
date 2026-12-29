import { illustration, illustrated } from './illustrations.js';
import express from 'express';
import { createMigratedDatabase } from '../../tests/integration/database.js';
import { createApp } from '../../server/app.js';
import { readId } from '../../server/validate.js';
import { seed } from './data.js';
import { home, story } from './reader.js';

export async function demo() {
  const db = await createMigratedDatabase();
  await seed(db);
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/pictures/:name', (req, res) => {
    const svg = illustration(req.params.name);
    if (!svg) return res.sendStatus(404);
    res.type('svg').send(svg);
  });
  app.get('/api/home', async (req, res) => {
    const data = await home(db, req.query.edition === undefined ? null : readId(req.query.edition));
    if (!data) return res.sendStatus(404);
    res.json({ ...data, stories: data.stories.map(illustrated), demo: true });
  });
  app.get('/api/stories/:id', async (req, res) => {
    const data = await story(db, readId(req.params.id));
    if (!data) return res.sendStatus(404);
    res.json({
      ...illustrated(data),
      related: data.related.map(illustrated),
      earlier: data.earlier.map(illustrated),
      demo: true,
    });
  });
  app.use(createApp(db));
  app.use((err, req, res, next) => res.sendStatus(err.status === 400 ? 400 : 500));
  return { app, db };
}
