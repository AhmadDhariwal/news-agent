import { Router } from 'express';
import { listSources } from '../queries/sources.js';

/** @param {import('../queries/editions.js').Db} db */
export function sourceRoutes(db) {
  return Router().get('/api/sources', async (_request, response) => {
    response.json({ sources: await listSources(db) });
  });
}
