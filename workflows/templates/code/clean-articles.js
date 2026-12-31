import { cleanFeed } from '../../../src/feeds/feed.js';

// One output item per source, so a broken feed only affects itself.
const nowMs = Date.now();
return $input.all().map((item, index) => {
  const source = $('Load the enabled sources').itemMatching(index).json;
  const result = { source_id: source.id, articles: [], error: null };
  try {
    // Some error messages contain the whole error page after the status code.
    if (item.json.error)
      throw new Error(String(item.json.error.message ?? item.json.error).split(' - ')[0]);
    result.articles = cleanFeed(item.json.xml, source, {
      nowMs,
      maxAgeHours: source.max_age_hours,
    });
  } catch (error) {
    result.error = error.message.slice(0, 300);
  }
  return { json: result, pairedItem: index };
});
