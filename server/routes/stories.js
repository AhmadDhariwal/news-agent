import { Router } from 'express';
import { HttpError } from '../errors.js';
import { categoryExists, listStories, PAGE_SIZE } from '../queries/stories.js';
import { readPage, readText } from '../validate.js';

/** @param {import('../queries/editions.js').Db} db */
export function storyRoutes(db) {
  return Router().get('/api/stories', async (request, response) => {
    const category = readText(request.query.category, 'category', 50);
    const search = readText(request.query.search, 'search', 100);
    const page = readPage(request.query.page);
    if (category !== null && !(await categoryExists(db, category))) throw new HttpError(400, 'Unknown category');
    response.json({ page, page_size: PAGE_SIZE, ...(await listStories(db, { category, search, page })) });
  });
}
