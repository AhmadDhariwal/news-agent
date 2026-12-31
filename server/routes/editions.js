import { Router } from 'express';
import { HttpError } from '../http/errors.js';
import { keys, readDate, readId, readPage } from '../http/input.js';
import { getEdition, listEditions, PAGE_SIZE, renderEdition } from '../queries/editions.js';

export function editionRoutes(db) {
  const find = async (id) => {
    const edition = await getEdition(db, readId(id));
    if (!edition) throw new HttpError(404, 'Edition not found');
    return edition;
  };
  const router = Router();

  router.get('/api/editions', async (request, response) => {
    keys(request.query, ['page', 'date']);
    const page = readPage(request.query.page);
    const date = readDate(request.query.date);
    const editions = await listEditions(db, page, date);
    response.json({ page, page_size: PAGE_SIZE, editions });
  });

  router.get('/api/editions/:id', async (request, response) => {
    keys(request.query, []);
    const edition = await find(request.params.id);
    response.json(edition);
  });

  router.get('/editions/:id/preview', async (request, response) => {
    const edition = await find(request.params.id);
    const { html } = await renderEdition(db, edition);
    // The email has no scripts, so none may run.
    response.set(
      'Content-Security-Policy',
      "default-src 'none'; img-src http: https:; style-src 'unsafe-inline'",
    );
    response.type('html').send(html);
  });
  return router;
}
