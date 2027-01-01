-- Stories without text, finished stories that were not sent yet, and restricted headlines
-- (only counted in code, never sent to AI).
WITH cfg AS (
  SELECT (SELECT value::int FROM settings WHERE key = 'min_importance') AS min_importance
),
waiting AS (
  -- A story that has only original text and was not sent gets another chance with Gemini.
  -- So does an unsent text from before 30 December, which has no place: its section was
  -- never checked.
  SELECT s.*
  FROM stories s, cfg
  WHERE (
      s.needs_text
      OR (
        SELECT
          (NOT v.is_ai OR NOT COALESCE(v.content_en ? 'place', false))
          AND NOT EXISTS (
            SELECT 1
            FROM edition_items i
            WHERE i.story_version_id = v.id
          )
        FROM story_versions v
        WHERE v.story_id = s.id
        ORDER BY v.version DESC
        LIMIT 1
      )
    )
    AND s.status = 'active'
    AND s.updated_at > now() - interval '24 hours'
    AND s.importance >= cfg.min_importance
),
ready AS (
  SELECT DISTINCT ON (d.story_id)
    d.*,
    COALESCE(d.content_en, d.content_ur)->>'headline' AS headline
  FROM story_details d
  WHERE d.created_at > now() - interval '24 hours'
    AND d.status = 'active'
  ORDER BY d.story_id, d.version DESC
)
SELECT jsonb_build_object(
  'settings', (
    SELECT jsonb_object_agg(key, value)
    FROM settings
    WHERE key <> 'mail'
      AND key <> 'run_request'
  ),
  'ready', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'story_id', r.story_id,
      'category', r.category,
      'importance', r.importance,
      'headline', r.headline,
      'is_ai', r.is_ai,
      'sources', r.sources,
      'country', r.country,
      'world_region', r.world_region,
      'topic', r.topic,
      'event_id', r.event_id,
      'was_sent', r.is_update,
      'what_changed', r.what_changed,
      'content_en', r.content_en,
      'content_ur', r.content_ur,
      'published_ms', floor(extract(epoch FROM r.published_at) * 1000),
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
        WHERE a.story_id = r.story_id
          AND c.enabled
      )
    ))
    FROM ready r
    WHERE NOT EXISTS (
        SELECT 1
        FROM edition_items i
        WHERE i.story_version_id = r.version_id
      )
      AND NOT EXISTS (
        SELECT 1
        FROM waiting w
        WHERE w.id = r.story_id
      )
      -- Not a story that only switched-off sources reported.
      AND EXISTS (
        SELECT 1
        FROM articles a
        JOIN sources c ON c.id = a.source_id
        WHERE a.story_id = r.story_id
          AND c.enabled
      )
  ), '[]'::jsonb),
  'waiting', COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'story_id', w.id,
        'category', w.category,
        'importance', w.importance,
        'headline', w.headline,
        'country', w.country,
        'world_region', w.world_region,
        'topic', w.topic,
        'event_id', w.event_id,
        'published_ms', a.published_ms,
        'previous', (
          SELECT jsonb_build_object(
            'headline', COALESCE(v.content_en, v.content_ur)->>'headline',
            'what_happened', COALESCE(v.content_en, v.content_ur)->>'what_happened'
          )
          FROM story_versions v
          JOIN edition_items i ON i.story_version_id = v.id
          WHERE v.story_id = w.id
          ORDER BY v.version DESC
          LIMIT 1
        ),
        'articles', a.list
      )
      ORDER BY w.importance DESC, w.updated_at DESC
    )
    FROM waiting w
    JOIN LATERAL (
      SELECT
        jsonb_agg(x.item) AS list,
        max(x.published_ms) AS published_ms
      FROM (
        SELECT
          jsonb_build_object(
            'id', a.id,
            'source_id', c.id,
            'ai_mode', c.ai_mode,
            'source_name', c.name,
            'publisher', COALESCE(c.publisher, c.id),
            'is_major', c.is_major,
            'ownership', c.ownership,
            'agency', a.agency,
            'site', c.site,
            'feed_url', c.feed_url,
            'fetch_article', c.fetch_article,
            'language', a.language,
            'title', a.title,
            'snippet', a.snippet,
            'url', a.original_url,
            'image_url', a.image_url,
            'published_ms', floor(extract(epoch FROM a.published_at) * 1000)
          ) AS item,
          floor(extract(epoch FROM a.published_at) * 1000) AS published_ms
        FROM articles a
        JOIN sources c ON c.id = a.source_id
        WHERE a.story_id = w.id
          AND c.enabled
        ORDER BY
          (c.ai_mode = 'full') DESC,
          (a.agency IS NULL) DESC,
          a.published_at DESC
        LIMIT 10
      ) x
    ) a ON a.list IS NOT NULL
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
      'id', a.id,
      'source_id', s.id,
      'publisher', COALESCE(s.publisher, s.id),
      'is_major', s.is_major,
      'agency', a.agency,
      'title', a.title,
      'published_ms', floor(extract(epoch FROM a.published_at) * 1000)
    ))
    FROM articles a
    JOIN sources s ON s.id = a.source_id
    WHERE s.ai_mode = 'headline_only'
      AND s.enabled
      AND a.story_id IS NULL
      AND a.published_at > now() - interval '24 hours'
  ), '[]'::jsonb)
) AS work
