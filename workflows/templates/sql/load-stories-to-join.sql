-- The stories of the next email, and those the reader got in the last day and a half.
WITH cfg AS (
  SELECT (SELECT value::int FROM settings WHERE key = 'min_importance') AS min_importance
),
latest AS (
  SELECT DISTINCT ON (d.story_id)
    d.*,
    EXISTS (
      SELECT 1
      FROM edition_items i
      WHERE i.story_version_id = d.version_id
    ) AS is_sent
  FROM story_details d
  WHERE d.created_at > now() - interval '36 hours'
  ORDER BY d.story_id, d.version DESC
),
items AS (
  SELECT
    s.id AS story_id,
    s.headline,
    NULL::text AS summary,
    s.importance,
    'waiting' AS state,
    s.category,
    s.country,
    s.world_region,
    s.topic,
    (SELECT max(a.published_at) FROM articles a WHERE a.story_id = s.id) AS published_at
  FROM stories s, cfg
  WHERE s.needs_text
    AND s.status = 'active'
    AND s.updated_at > now() - interval '24 hours'
    AND s.importance >= cfg.min_importance
    AND EXISTS (
      SELECT 1
      FROM articles a
      JOIN sources c ON c.id = a.source_id
      WHERE a.story_id = s.id
        AND c.enabled
    )
    AND NOT EXISTS (
      SELECT 1
      FROM latest l
      WHERE l.story_id = s.id
        AND (l.is_sent OR l.is_update)
    )
  UNION ALL
  SELECT
    l.story_id,
    COALESCE(l.content_en, l.content_ur)->>'headline',
    COALESCE(l.content_en, l.content_ur)->>'what_happened',
    l.importance,
    CASE WHEN l.is_sent OR l.is_update THEN 'sent' ELSE 'ready' END,
    l.category,
    l.country,
    l.world_region,
    l.topic,
    l.published_at
  FROM latest l, cfg
  WHERE l.status = 'active'
    AND l.importance >= cfg.min_importance
    AND (
      l.is_sent
      OR l.is_update
      OR NOT (SELECT needs_text FROM stories s WHERE s.id = l.story_id)
    )
)
SELECT jsonb_build_object(
  'ai', (
    SELECT jsonb_object_agg(key, value)
    FROM settings
    WHERE key LIKE 'ai\_%'
  ),
  'stories', COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'story_id', story_id,
        'headline', headline,
        'summary', summary,
        'importance', importance,
        'state', state,
        'category', category,
        'country', country,
        'world_region', world_region,
        'topic', topic,
        'published_ms', floor(extract(epoch FROM published_at) * 1000)
      )
      ORDER BY importance DESC, story_id
    )
    FROM (
      SELECT *
      FROM items
      WHERE published_at IS NOT NULL
      ORDER BY (state = 'sent'), importance DESC, story_id DESC
      LIMIT 200
    ) x
  ), '[]'::jsonb)
) AS work
