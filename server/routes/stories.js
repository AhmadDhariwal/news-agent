import { Router } from 'express';
import { HttpError } from '../http/errors.js';
import { readStoryFilters } from '../http/filters.js';
import { keys, readId } from '../http/input.js';
import { sendJson } from '../http/json.js';
import { listStories } from '../queries/stories.js';
import { story } from '../queries/story.js';

export function storyRoutes(db) {
  const router = Router();

  router.get('/api/stories', async (request, response) => {
    const filter = await readStoryFilters(db, request.query);
    sendJson(response, await listStories(db, filter));
  });

  router.get('/api/stories/:id', async (request, response) => {
    keys(request.query, []);
    const answer = await story(db, readId(request.params.id));
    if (!answer) throw new HttpError(404, 'Story not found');
    sendJson(response, answer);
  });
  return router;
}
