const summary = `d.story_id::int, d.category, d.country, d.world_region, d.published_at,d.created_at,
  d.is_update, d.image_url, d.sources, d.is_ai,
  d.content_en - 'reading' AS content_en, d.content_ur - 'reading' AS content_ur`;

const newest = `d.status = 'active' AND d.version =
  (SELECT max(version) FROM story_versions WHERE story_id = d.story_id)`;

/** @param {import('./editions.js').Db} db @param {number|null} id */
export async function home(db, id) {
  const { rows: editions } = await db.query(`
    SELECT id::int, slot, edition_date::text AS date, sent_at FROM editions
    WHERE status = 'sent' ORDER BY sent_at DESC, id DESC LIMIT 30`);
  const edition = id === null ? editions[0] : editions.find((e) => e.id === id);
  if (id !== null && !edition) return null;
  const { rows: stories } = await db.query(
    `
    SELECT ${summary} FROM story_details d
    LEFT JOIN edition_items i ON i.story_version_id = d.version_id AND i.edition_id = $1
    WHERE i.position IS NOT NULL OR ($2 AND ${newest}
      AND ($1::bigint IS NULL OR (d.created_at > $3 AND d.importance >= 6))
      AND NOT EXISTS (SELECT 1 FROM edition_items ei WHERE ei.story_version_id = d.version_id)
      AND NOT EXISTS (SELECT 1 FROM edition_items ei JOIN story_versions v ON v.id=ei.story_version_id
                      WHERE ei.edition_id=$1 AND v.story_id=d.story_id))
    ORDER BY i.position NULLS LAST, d.published_at DESC, d.story_id DESC LIMIT 60`,
    [edition?.id ?? null, id === null, edition?.sent_at ?? null],
  );
  return { editions, edition: edition ?? null, stories };
}

/** @param {import('./editions.js').Db} db @param {number} id */
export async function story(db, id) {
  const {
    rows: [item],
  } = await db.query(
    `
    SELECT d.story_id::int, d.category, d.country, d.world_region, d.published_at,d.created_at,
      d.is_update, d.image_url, d.sources, d.is_ai, d.content_en, d.content_ur,
      d.what_changed, coalesce(i.read_also,'[]') AS read_also
    FROM story_details d LEFT JOIN edition_items i ON i.story_version_id=d.version_id
    WHERE d.story_id=(SELECT coalesce(merged_into,id) FROM stories WHERE id=$1)
    ORDER BY d.version DESC LIMIT 1`,
    [id],
  );
  if (!item) return null;
  const { rows: earlier } = await db.query(
    `SELECT ${summary} FROM story_details d
    WHERE d.story_id=$1 ORDER BY d.version DESC OFFSET 1`,
    [item.story_id],
  );
  const { rows: related } = await db.query(
    `SELECT ${summary} FROM story_details d
    WHERE d.event_id=(SELECT event_id FROM stories WHERE id=$1) AND d.story_id<>$1
    AND ${newest} ORDER BY d.published_at DESC LIMIT 5`,
    [item.story_id],
  );
  return { ...item, earlier, related };
}

export async function headlines(db, { category, region, date, search, page }) {
  const { rows } = await db.query(
    `
 WITH restricted AS (
   SELECT DISTINCT ON (lower(btrim(s.name)), lower(btrim(a.title)))
     a.id::int, a.original_url AS url, a.title, a.language, a.published_at,
     s.name AS source, s.ownership AS label,
     CASE WHEN s.show_summary THEN left(a.snippet, 300) END AS summary,
     CASE WHEN s.region IN ('pakistan', 'india') THEN 'south-asia'
       WHEN s.region = 'china' THEN 'china-east-asia'
       WHEN s.region IN ('russia', 'ukraine') THEN 'russia-ukraine'
       WHEN s.region = 'america' THEN 'americas'
       WHEN s.region IN ('middle-east', 'europe', 'africa') THEN s.region
       ELSE 'other' END AS region
   FROM articles a JOIN sources s ON a.source_id = s.id
   WHERE s.ai_mode = 'headline_only' AND s.enabled
     AND ($1::text IS NULL OR s.category_hint = $1)
     AND (($2::date IS NULL AND a.published_at >= now() - interval '48 hours')
       OR ($2::date IS NOT NULL AND (a.published_at AT TIME ZONE 'Asia/Karachi')::date = $2))
     AND ($3::text IS NULL OR strpos(lower(a.title), lower($3)) > 0)
   ORDER BY lower(btrim(s.name)), lower(btrim(a.title)), a.published_at DESC, a.id DESC
 )
 SELECT *, count(*) OVER ()::int AS total FROM restricted
 WHERE ($4::text IS NULL OR region = $4)
 ORDER BY published_at DESC, id DESC LIMIT 20 OFFSET $5`,
    [category, date, search, region, (page - 1) * 20],
  );
  return { total: rows[0]?.total ?? 0, headlines: rows.map(({ total, ...item }) => item) };
}
