import { Router } from 'express';
import { readHeadlineFilters } from '../http/filters.js';
import { sendJson } from '../http/json.js';
import { headlines } from '../queries/headlines.js';
import { PAGE_SIZE } from '../queries/stories.js';

export function headlineRoutes(db) {
  return Router().get('/api/headlines', async (request, response) => {
    const filter = await readHeadlineFilters(db, request.query);
    sendJson(response, await headlines(db, { ...filter, pageSize: PAGE_SIZE }));
  });
}
