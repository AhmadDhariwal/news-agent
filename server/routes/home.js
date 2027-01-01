import { Router } from 'express';
import { HttpError } from '../http/errors.js';
import { keys, readId } from '../http/input.js';
import { sendJson } from '../http/json.js';
import { home } from '../queries/home.js';

export function homeRoutes(db) {
  return Router().get('/api/home', async (request, response) => {
    keys(request.query, ['edition']);
    let editionId = null;
    if (request.query.edition !== undefined) {
      editionId = readId(request.query.edition);
    }
    const answer = await home(db, editionId);
    if (!answer) throw new HttpError(404, 'Edition not found');
    sendJson(response, answer);
  });
}
