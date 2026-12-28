// Groups articles about the same event, using title similarity.

/**
 * The same trigram method as PostgreSQL's pg_trgm, for text that is already normalized.
 * @param {string} text
 */
export function trigrams(text) {
  const result = new Set();
  for (const word of text.split(' ').filter(Boolean)) {
    const chars = Array.from(`  ${word} `);
    for (let i = 0; i + 2 < chars.length; i += 1) result.add(chars.slice(i, i + 3).join(''));
  }
  return result;
}

/** @param {string} a @param {string} b @returns {number} From 0 to 1. */
export function similarity(a, b) {
  const left = trigrams(a);
  const right = trigrams(b);
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const gram of left) if (right.has(gram)) shared += 1;
  return shared / (left.size + right.size - shared);
}

/**
 * Joins articles that are linked by pairs, so A-B and B-C give one group.
 * @template {{ id: number }} T
 * @param {T[]} articles
 * @param {Array<{ a: number, b: number }>} pairs
 * @returns {T[][]}
 */
export function groupByPairs(articles, pairs) {
  const parent = new Map(articles.map((article) => [article.id, article.id]));
  const find = (/** @type {number} */ id) => {
    let root = id;
    while (parent.get(root) !== root) root = /** @type {number} */ (parent.get(root));
    parent.set(id, root);
    return root;
  };
  for (const { a, b } of pairs) {
    if (parent.has(a) && parent.has(b)) parent.set(find(a), find(b));
  }
  const groups = new Map();
  for (const article of articles) {
    const root = find(article.id);
    groups.set(root, [...(groups.get(root) ?? []), article]);
  }
  return [...groups.values()];
}
