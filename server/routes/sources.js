import { Router } from 'express';
import { listSources } from '../queries/sources.js';

export function sourceRoutes(db) {
  return Router().get('/api/sources', async (_request, response) => {
    const sources = await listSources(db);
    response.json({ sources });
  });
}
