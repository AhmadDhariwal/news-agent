WITH cfg AS (
  SELECT
    (SELECT value::int FROM settings WHERE key = 'max_article_age_hours') AS max_age,
    (SELECT value::float FROM settings WHERE key = 'duplicate_similarity') AS min_similarity,
    COALESCE(
      (SELECT max(claimed_at) FROM editions WHERE status = 'sent'),
      now() - interval '12 hours'
    ) AS shown_before
),
latest AS (
  SELECT DISTINCT ON (d.story_id) d.*
  FROM story_details d
  WHERE d.created_at > now() - interval '24 hours'
    AND d.status = 'active'
  ORDER BY d.story_id, d.version DESC
),
unsent AS (
  SELECT l.*
  FROM latest l
  WHERE NOT EXISTS (
      SELECT 1
      FROM edition_items i
      WHERE i.story_version_id = l.version_id
    )
    -- Not a story that only switched-off sources reported.
    AND EXISTS (
      SELECT 1
      FROM articles a
      JOIN sources c ON c.id = a.source_id
      WHERE a.story_id = l.story_id
        AND c.enabled
    )
),
headlines AS MATERIALIZED (
  SELECT
    a.*,
    s.name AS source_name,
    COALESCE(s.publisher, s.id) AS publisher,
    s.region,
    s.category_hint,
    s.trust_weight,
    s.show_summary,
    s.is_major,
    s.ownership
  FROM cfg, articles a
  JOIN sources s ON s.id = a.source_id
  WHERE s.ai_mode = 'headline_only'
    AND s.enabled
    AND a.published_at > now() - make_interval(hours => cfg.max_age)
    AND (a.story_id IS NULL OR a.story_id IN (SELECT story_id FROM unsent))
)
SELECT jsonb_build_object(
  'settings', (
    SELECT jsonb_object_agg(key, value)
    FROM settings
    WHERE key <> 'mail'
      AND key <> 'run_request'
  ),
  'mail', (SELECT value FROM settings WHERE key = 'mail'),
  'categories', (
    SELECT jsonb_agg(to_jsonb(c) ORDER BY c.sort_order)
    FROM categories c
  ),
  'shown_before_ms', (
    SELECT floor(extract(epoch FROM shown_before) * 1000)
    FROM cfg
  ),
  'stories', COALESCE((
    SELECT jsonb_agg(
      to_jsonb(u) || jsonb_build_object(
        'was_sent', u.is_update,
        'published_ms', floor(extract(epoch FROM u.published_at) * 1000),
        'coverage', (
          SELECT jsonb_agg(jsonb_build_object(
            'source_id', c.id,
            'name', c.name,
            'publisher', COALESCE(c.publisher, c.id),
            'is_major', c.is_major,
            'agency', a.agency
          ))
          FROM articles a
          JOIN sources c ON c.id = a.source_id
          WHERE a.story_id = u.story_id
            AND c.ai_mode = 'full'
            AND c.enabled
        ),
        'source_titles', (
          SELECT jsonb_agg(a.title)
          FROM articles a
          WHERE a.story_id = u.story_id
        )
      )
      ORDER BY u.importance DESC, u.published_at DESC
    )
    FROM unsent u
  ), '[]'::jsonb),
  -- The first story of the last sent edition. It leads again only with something new.
  'last_lead', (
    SELECT jsonb_build_object(
      'story_id', COALESCE(s.merged_into, s.id),
      'content_en', v.content_en - 'reading',
      'content_ur', v.content_ur - 'reading'
    )
    FROM editions e
    JOIN edition_items i ON i.edition_id = e.id
    JOIN story_versions v ON v.id = i.story_version_id
    JOIN stories s ON s.id = v.story_id
    WHERE e.status = 'sent'
    ORDER BY e.sent_at DESC, i.position
    LIMIT 1
  ),
  'headlines', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', h.id,
      'story_id', h.story_id,
      'source_id', h.source_id,
      'source_name', h.source_name,
      'publisher', h.publisher,
      'region', h.region,
      'category_hint', h.category_hint,
      'trust_weight', h.trust_weight,
      'is_major', h.is_major,
      'ownership', h.ownership,
      'agency', h.agency,
      'language', h.language,
      'title', h.title,
      'title_norm', h.title_norm,
      'snippet', h.snippet,
      'show_summary', h.show_summary,
      'url', h.original_url,
      'published_ms', floor(extract(epoch FROM h.published_at) * 1000),
      'fetched_ms', floor(extract(epoch FROM h.fetched_at) * 1000)
    ))
    FROM headlines h
  ), '[]'::jsonb),
  'pairs', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'a', a.id,
      'b', b.id,
      'similarity', similarity(a.title_norm, b.title_norm)
    ))
    FROM cfg, headlines a
    JOIN headlines b
      ON a.id < b.id
      AND a.language = b.language
    WHERE similarity(a.title_norm, b.title_norm) >= cfg.min_similarity
  ), '[]'::jsonb),
  -- What the reader saw in the last day: a headline about the same event is not news any more.
  'known_titles', COALESCE((
    SELECT jsonb_agg(title)
    FROM (
      SELECT x->>'title' AS title
      FROM editions e, jsonb_array_elements(e.headlines) x
      WHERE e.status = 'sent'
        AND e.sent_at > now() - interval '24 hours'
      UNION
      SELECT s.title
      FROM editions e
      JOIN edition_items i ON i.edition_id = e.id
      JOIN story_sources s ON s.story_version_id = i.story_version_id
      WHERE e.status = 'sent'
        AND e.sent_at > now() - interval '24 hours'
    ) seen
  ), '[]'::jsonb),
  'poem', (
    SELECT to_jsonb(p)
    FROM poems p
    WHERE $1 = (SELECT value #>> '{}' FROM settings WHERE key = 'poem_slot')
    ORDER BY p.last_used_on NULLS FIRST, random()
    LIMIT 1
  )
) AS edition
