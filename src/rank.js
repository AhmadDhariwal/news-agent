// Chooses the most useful groups without AI.

/**
 * @typedef {object} RankArticle
 * @property {number} id
 * @property {string} source_id
 * @property {string} region
 * @property {string} category_hint
 * @property {number} trust_weight
 * @property {number} published_ms
 */

/**
 * More independent sources, trusted sources and fresh news score higher.
 * @param {RankArticle[]} group
 * @param {number} nowMs
 * @param {Record<string, number>} categoryWeights
 */
export function scoreGroup(group, nowMs, categoryWeights) {
  const sourceCount = new Set(group.map((article) => article.source_id)).size;
  const trust = Math.max(...group.map((article) => article.trust_weight));
  const newest = Math.max(...group.map((article) => article.published_ms));
  const ageHours = Math.max(0, (nowMs - newest) / 3600000);
  const category = categoryWeights[group[0].category_hint] ?? 1;
  return (1 + 0.6 * Math.log2(sourceCount)) * trust * category * 0.5 ** (ageHours / 18);
}

/**
 * Keeps the best groups. Each region first gets a fair share, then the best of the rest fill up.
 * @template {RankArticle} T
 * @param {T[][]} groups
 * @param {{ nowMs: number, limit: number, minPerRegion: number, categoryWeights: Record<string, number> }} options
 * @returns {T[][]}
 */
export function rankGroups(groups, { nowMs, limit, minPerRegion, categoryWeights }) {
  const scored = groups
    .map((group) => ({ group, score: scoreGroup(group, nowMs, categoryWeights) }))
    .sort((a, b) => b.score - a.score || a.group[0].id - b.group[0].id);
  /** @type {Record<string, number>} */
  const perRegion = {};
  const guaranteed = scored.filter(({ group }) => {
    perRegion[group[0].region] = (perRegion[group[0].region] ?? 0) + 1;
    return perRegion[group[0].region] <= minPerRegion;
  });
  const chosen = new Set([...guaranteed, ...scored.filter((item) => !guaranteed.includes(item))].slice(0, limit));
  return scored.filter((item) => chosen.has(item)).map((item) => item.group);
}

/**
 * Fills an edition: the most important stories first, with a limit per category.
 * Free places at the end go to the best stories that are left.
 * @template {{ category: string, importance: number }} T
 * @param {T[]} stories Best first within the same importance.
 * @param {{ limit: number, maxPerCategory: number }} options
 * @returns {T[]}
 */
export function balanceStories(stories, { limit, maxPerCategory }) {
  const sorted = [...stories].sort((a, b) => b.importance - a.importance);
  /** @type {Record<string, number>} */
  const counts = {};
  const first = sorted.filter((story) => {
    counts[story.category] = (counts[story.category] ?? 0) + 1;
    return counts[story.category] <= maxPerCategory;
  });
  const chosen = new Set([...first, ...sorted.filter((story) => !first.includes(story))].slice(0, limit));
  return sorted.filter((story) => chosen.has(story));
}
