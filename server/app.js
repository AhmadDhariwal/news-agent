import express from 'express';
import { HttpError } from './http/errors.js';
import { editionRoutes } from './routes/editions.js';
import { headlineRoutes } from './routes/headlines.js';
import { healthRoutes } from './routes/health.js';
import { homeRoutes } from './routes/home.js';
import { sourceRoutes } from './routes/sources.js';
import { storyRoutes } from './routes/stories.js';

/**
 * The read-only backend. It gets its database from outside, so the tests can use their own.
 * @param {import('./queries/editions.js').Db} db
 * @param {{ logError?: (error: Error) => void }} [options]
 */
export function createApp(db, { logError = () => {} } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((_request, response, next) => {
    response.set('X-Content-Type-Options', 'nosniff');
    // The browser of the reader may keep an answer for one minute. Nobody between may keep it.
    response.set('Cache-Control', 'private, max-age=60');
    next();
  });
  app.use((request, response, next) => {
    if (request.method === 'GET' || request.method === 'HEAD') return next();
    response.set('Allow', 'GET, HEAD');
    return next(new HttpError(405, 'Only GET is allowed'));
  });
  app.use(
    healthRoutes(db),
    homeRoutes(db),
    storyRoutes(db),
    headlineRoutes(db),
    editionRoutes(db),
    sourceRoutes(db),
  );
  app.use((_request, _response, next) => next(new HttpError(404, 'Not found')));

  // Express recognises an error handler by its four parameters.
  app.use(
    (
      /** @type {any} */ error,
      /** @type {any} */ _request,
      /** @type {any} */ response,
      /** @type {any} */ _next,
    ) => {
      response.set('Cache-Control', 'no-store');
      if (error instanceof HttpError)
        return response.status(error.status).json({ error: error.message });
      // For example an address with a broken % code.
      if (error.status === 400) return response.status(400).json({ error: 'Bad request' });
      logError(error);
      return response.status(500).json({ error: 'Internal server error' });
    },
  );
  return app;
}
