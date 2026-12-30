import { Router } from 'express';
import { readHeadlineFilters } from '../http/filters.js';
import { headlines } from '../queries/headlines.js';
import { PAGE_SIZE } from '../queries/stories.js';

/** @param {import('../queries/editions.js').Db} db */
export function headlineRoutes(db) {
  return Router().get('/api/headlines', async (request, response) => {
    const filter = await readHeadlineFilters(db, request.query);
    response.json({ page: filter.page, page_size: PAGE_SIZE, ...(await headlines(db, filter)) });
  });
}
