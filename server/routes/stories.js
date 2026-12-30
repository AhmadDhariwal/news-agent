import { Router } from 'express';
import { HttpError } from '../http/errors.js';
import { readStoryFilters } from '../http/filters.js';
import { keys, readId } from '../http/input.js';
import { listStories, PAGE_SIZE } from '../queries/stories.js';
import { story } from '../queries/story.js';

/** @param {import('../queries/editions.js').Db} db */
export function storyRoutes(db) {
  const router = Router();

  router.get('/api/stories', async (request, response) => {
    const filter = await readStoryFilters(db, request.query);
    response.json({ page: filter.page, page_size: PAGE_SIZE, ...(await listStories(db, filter)) });
  });

  router.get('/api/stories/:id', async (request, response) => {
    keys(request.query, []);
    const answer = await story(db, readId(request.params.id));
    if (!answer) throw new HttpError(404, 'Story not found');
    response.json(answer);
  });
  return router;
}
