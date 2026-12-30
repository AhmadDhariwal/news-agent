import { Router } from 'express';
import { HttpError } from '../http/errors.js';
import { keys, readDate, readId, readPage } from '../http/input.js';
import { getEdition, listEditions, PAGE_SIZE, renderEdition } from '../queries/editions.js';

/** @param {import('../queries/editions.js').Db} db */
export function editionRoutes(db) {
  const find = async (/** @type {unknown} */ id) => {
    const edition = await getEdition(db, readId(id));
    if (!edition) throw new HttpError(404, 'Edition not found');
    return edition;
  };
  const router = Router();

  router.get('/api/editions', async (request, response) => {
    keys(request.query, ['page', 'date']);
    const page = readPage(request.query.page);
    response.json({
      page,
      page_size: PAGE_SIZE,
      editions: await listEditions(db, page, readDate(request.query.date)),
    });
  });

  router.get('/api/editions/:id', async (request, response) => {
    keys(request.query, []);
    response.json(await find(request.params.id));
  });

  router.get('/editions/:id/preview', async (request, response) => {
    const { html } = await renderEdition(db, await find(request.params.id));
    // The email has no scripts, so none may run.
    response.set(
      'Content-Security-Policy',
      "default-src 'none'; img-src http: https:; style-src 'unsafe-inline'",
    );
    response.type('html').send(html);
  });
  return router;
}
