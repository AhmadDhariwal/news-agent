import { TOPICS, WORLD_REGIONS } from '../../src/places/regions.js';
import { categoryExists } from '../queries/stories.js';
import { HttpError } from './errors.js';
import { keys, readDate, readId, readPage, readText, readTime } from './input.js';

const SHARED = ['page', 'region', 'date', 'search', 'category'];

// Reads the query filters shared by stories and headlines.
async function readShared(db, query) {
  const category = readText(query.category, 'category', 50);
  const region = readText(query.region, 'region', 40);
  if (category && !(await categoryExists(db, category))) {
    throw new HttpError(400, 'Unknown category');
  }
  if (region && !WORLD_REGIONS.some(({ id }) => id === region)) {
    throw new HttpError(400, 'Invalid filter');
  }
  return {
    category,
    region,
    date: readDate(query.date),
    search: readText(query.search, 'search', 100),
    page: readPage(query.page),
  };
}

export function readHeadlineFilters(db, query) {
  keys(query, SHARED);
  return readShared(db, query);
}

export async function readStoryFilters(db, query) {
  keys(query, [...SHARED, 'country', 'topic', 'sort', 'ids', 'since', 'only']);
  const shared = await readShared(db, query);
  const country = readText(query.country, 'country', 80);
  const topic = readText(query.topic, 'topic', 30);
  const sort = readText(query.sort, 'sort', 15) ?? 'newest';
  if (topic && !TOPICS.includes(topic)) throw new HttpError(400, 'Invalid filter');
  if (!['newest', 'important'].includes(sort)) throw new HttpError(400, 'Invalid filter');
  const since = readTime(query.since, 'since');
  const only = readText(query.only, 'only', 5);
  if (only && (only !== 'new' || !since)) throw new HttpError(400, 'only=new needs since');
  const rawIds = readText(query.ids, 'ids', 1100);
  let ids = null;
  if (rawIds !== null) {
    ids = rawIds.split(',').map(readId);
    if (ids.length > 100) throw new HttpError(400, 'Too many IDs');
  }
  return { ...shared, country, topic, sort, since, only, ids };
}
