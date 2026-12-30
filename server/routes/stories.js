import { Router } from 'express';
import { HttpError } from '../errors.js';
import { categoryExists, listStories, PAGE_SIZE } from '../queries/stories.js';
import { home, story, headlines } from '../queries/reader.js';
import { readId, readPage, readText, readDate, readTime, keys } from '../validate.js';
import { TOPICS, WORLD_REGIONS } from '../../src/regions.js';

export function storyRoutes(db) {
  const router = Router();
  router.get('/api/home', async (req, res) => {
    keys(req.query, ['edition']);
    const data = await home(db, req.query.edition === undefined ? null : readId(req.query.edition));
    if (!data) throw new HttpError(404, 'Edition not found');
    res.json(data);
  });
  router.get('/api/stories/:id', async (req, res) => {
    keys(req.query, []);
    const data = await story(db, readId(req.params.id));
    if (!data) throw new HttpError(404, 'Story not found');
    res.json(data);
  });
  router.get(['/api/stories', '/api/headlines'], async (req, res) => {
    const q = req.query,
      links = req.path === '/api/headlines';
    keys(q, [
      'page',
      'region',
      'date',
      'search',
      'category',
      ...(links ? [] : ['country', 'topic', 'sort', 'ids', 'since', 'only']),
    ]);
    const category = readText(q.category, 'category', 50),
      region = readText(q.region, 'region', 40);
    const country = readText(q.country, 'country', 80),
      topic = readText(q.topic, 'topic', 30);
    const sort = readText(q.sort, 'sort', 15) ?? 'newest';
    if (category && !(await categoryExists(db, category))) throw new HttpError(400, 'Unknown category');
    if (
      (region && !WORLD_REGIONS.some((r) => r.id === region)) ||
      (topic && !TOPICS.includes(topic)) ||
      !['newest', 'important'].includes(sort)
    )
      throw new HttpError(400, 'Invalid filter');
    const since = readTime(q.since, 'since'),
      only = readText(q.only, 'only', 5);
    if (only && (only !== 'new' || !since)) throw new HttpError(400, 'only=new needs since');
    const ids = readText(q.ids, 'ids', 1100)?.split(',').map(readId) ?? null;
    if (ids && ids.length > 100) throw new HttpError(400, 'Too many IDs');
    const page = readPage(q.page);
    const filter = {
      page,
      category,
      region,
      country,
      topic,
      sort,
      ids,
      since,
      only,
      date: readDate(q.date),
      search: readText(q.search, 'search', 100),
    };
    res.json({ page, page_size: PAGE_SIZE, ...(await (links ? headlines : listStories)(db, filter)) });
  });
  return router;
}
