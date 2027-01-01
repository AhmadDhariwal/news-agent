import { Router } from 'express';
import { sendJson } from '../http/json.js';
import { listSources } from '../queries/sources.js';

export function sourceRoutes(db) {
  return Router().get('/api/sources', async (_request, response) => {
    sendJson(response, await listSources(db));
  });
}
