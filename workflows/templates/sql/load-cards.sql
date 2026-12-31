-- The headlines of the last two days that may become cards on the website, and the stories they
-- are compared with. A headline is compared with stories up to 36 hours older or newer.
SELECT jsonb_build_object(
  'headlines', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', a.id,
      'title', a.title,
      'snippet', a.snippet,
      'language', a.language,
      'published_ms', floor(extract(epoch FROM a.published_at) * 1000)
    ) ORDER BY a.published_at DESC, a.id DESC)
    FROM articles a
    JOIN sources s ON s.id = a.source_id
    WHERE s.enabled
      AND s.ai_mode = 'headline_only'
      AND s.web_card IS NOT NULL
      AND a.published_at > now() - interval '48 hours'
  ), '[]'::jsonb),
  'stories', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'story_id', d.story_id,
      'event_id', d.event_id,
      'content_en', d.content_en,
      'content_ur', d.content_ur,
      'published_ms', floor(extract(epoch FROM d.published_at) * 1000),
      'source_titles', (
        SELECT jsonb_agg(a.title)
        FROM articles a
        JOIN sources c ON c.id = a.source_id
        WHERE a.story_id = d.story_id
          AND c.ai_mode = 'full'
      )
    ))
    FROM (
      SELECT DISTINCT ON (v.story_id) v.*
      FROM story_details v
      WHERE v.status = 'active'
        AND v.published_at > now() - interval '84 hours'
      ORDER BY v.story_id, v.version DESC
    ) d
  ), '[]'::jsonb)
) AS cards
