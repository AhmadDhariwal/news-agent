import { Router } from 'express';
import { HttpError } from '../http/errors.js';
import { keys, readId } from '../http/input.js';
import { home } from '../queries/home.js';

/** @param {import('../queries/editions.js').Db} db */
export function homeRoutes(db) {
  return Router().get('/api/home', async (request, response) => {
    keys(request.query, ['edition']);
    const { edition } = request.query;
    const answer = await home(db, edition === undefined ? null : readId(edition));
    if (!answer) throw new HttpError(404, 'Edition not found');
    response.json(answer);
  });
}
