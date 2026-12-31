import { Router } from 'express';
import { readHeadlineFilters } from '../http/filters.js';
import { headlines } from '../queries/headlines.js';
import { PAGE_SIZE } from '../queries/stories.js';

export function headlineRoutes(db) {
  return Router().get('/api/headlines', async (request, response) => {
    const filter = await readHeadlineFilters(db, request.query);
    const result = await headlines(db, filter);
    response.json({ page: filter.page, page_size: PAGE_SIZE, ...result });
  });
}
