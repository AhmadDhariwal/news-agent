import categories from '../../config/categories.json' with { type: 'json' };
import { picUrl, seedHeadlines, sourceNames } from './data.js';
import { realStories } from './real-stories.js';

const MINUTE = 60000;

/** A database like the owner's own: 60 stories from the last 24 hours, and no email was sent yet. */
export async function seedReal(db) {
  for (const c of categories)
    await db.query(
      'INSERT INTO categories VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
      Object.values(c),
    );
  const now = Date.now();
  // Saved oldest first, as the news system does, so the ids do not follow the importance.
  for (const item of [...realStories].sort((a, b) => b.hours - a.hours)) {
    const copies = [item.en, item.ur].map(
      (text) =>
        text && {
          headline: text[0],
          what_happened: text[1],
          why_it_matters: text[2] ?? null,
          reading: null,
        },
    );
    const headline = (copies[0] ?? copies[1]).headline;
    const {
      rows: [{ id }],
    } = await db.query(
      `INSERT INTO stories(category,importance,headline,country,world_region,topic)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [item.category, item.importance, headline, item.country, item.region, item.topic],
    );
    const published = now - item.hours * 60 * MINUTE;
    await db.query('SELECT save_story_versions_with_source($1)', [
      JSON.stringify([
        {
          story_id: id,
          content_en: copies[0],
          content_ur: copies[1],
          is_ai: item.isAi ?? true,
          image_url: picUrl(item.pic),
          published_at: new Date(published),
          sources: sourceNames.slice(0, item.sources).map((source_name, k) => ({
            source_name,
            title: headline,
            url: `https://example.org/${id}/${k}`,
            label: item.stateSource ? 'state' : null,
          })),
        },
      ]),
    ]);
    await db.query('UPDATE story_versions SET created_at=$2 WHERE story_id=$1', [
      id,
      new Date(published + 12 * MINUTE),
    ]);
  }
  await seedHeadlines(db);
}
