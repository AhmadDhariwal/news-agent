import { Router } from 'express';

/** @param {import('../queries/editions.js').Db} db */
export function healthRoutes(db) {
  return Router().get('/health', async (_request, response) => {
    response.set('Cache-Control', 'no-store');
    try {
      await db.query('SELECT 1');
      response.json({ status: 'ok', database: 'ok' });
    } catch {
      response.status(503).json({ status: 'error', database: 'not available' });
    }
  });
}
