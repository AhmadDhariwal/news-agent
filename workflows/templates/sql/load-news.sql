-- New articles, and older ones with a similar title in the same language. A source that is
-- switched off gives no new article, also when its articles were saved before. An older article
-- that belongs to a story only shows that the event is known. Similar pairs are checked in code
-- so only almost-identical titles with matching numbers and direction words merge automatically.
WITH cfg AS (
  SELECT
    (SELECT value::int FROM settings WHERE key = 'max_article_age_hours') AS max_age,
    (SELECT value::int FROM settings WHERE key = 'duplicate_window_hours') AS duplicate_window,
    (SELECT value::float FROM settings WHERE key = 'duplicate_similarity') AS min_similarity
),
fresh AS MATERIALIZED (
  SELECT a.id, a.title_norm, a.language
  FROM cfg, articles a
  JOIN sources s ON s.id = a.source_id
  WHERE s.enabled
    AND a.story_id IS NULL
    AND a.published_at > now() - make_interval(hours => cfg.max_age)
),
pairs AS MATERIALIZED (
  SELECT
    f.id AS a,
    b.id AS b,
    similarity(b.title_norm, f.title_norm) AS similarity
  FROM cfg, fresh f
  JOIN articles b
    ON b.title_norm % f.title_norm
    AND b.language = f.language
    AND b.id <> f.id
  JOIN sources s
    ON s.id = b.source_id
    AND (s.enabled OR b.story_id IS NOT NULL)
  WHERE b.published_at > now() - make_interval(hours => cfg.duplicate_window)
    AND similarity(b.title_norm, f.title_norm) >= cfg.min_similarity
),
used AS (
  SELECT id FROM fresh
  UNION
  SELECT b FROM pairs
)
SELECT jsonb_build_object(
  'settings', (SELECT jsonb_object_agg(key, value) FROM settings),
  'pairs', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'a', a,
      'b', b,
      'similarity', similarity
    ))
    FROM pairs
  ), '[]'::jsonb),
  'articles', COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'id', a.id,
        'story_id', a.story_id,
        'source_id', a.source_id,
        'source_name', s.name,
        'publisher', COALESCE(s.publisher, s.id),
        'ai_mode', s.ai_mode,
        'region', s.region,
        'category_hint', s.category_hint,
        'trust_weight', s.trust_weight,
        'ownership', s.ownership,
        'language', a.language,
        'title', a.title,
        'title_norm', a.title_norm,
        'snippet', a.snippet,
        'published_ms', floor(extract(epoch FROM a.published_at) * 1000)
      )
      ORDER BY a.id
    )
    FROM used
    JOIN articles a USING (id)
    JOIN sources s ON s.id = a.source_id
  ), '[]'::jsonb)
) AS news
