WITH waiting AS (
  SELECT s.* FROM stories s
  WHERE s.needs_text AND s.updated_at > now() - interval '24 hours'
    AND s.importance >= (SELECT value::int FROM settings WHERE key = 'min_importance')
), ready AS (
  SELECT DISTINCT ON (d.story_id) d.story_id, d.category, d.importance, d.version_id, d.published_at,
         COALESCE(d.content_en, d.content_ur)->>'headline' AS headline
  FROM story_details d
  WHERE d.created_at > now() - interval '24 hours' ORDER BY d.story_id, d.version DESC
)
SELECT jsonb_build_object(
  'settings', (SELECT jsonb_object_agg(key, value) FROM settings WHERE key LIKE 'ai\_%' OR key LIKE 'max\_stories%'
    OR key IN ('min_importance', 'edition_max_age_hours', 'major_story_max_age_hours', 'major_story_min_importance')),
  'ready', COALESCE((
    SELECT jsonb_agg(jsonb_build_object('story_id', r.story_id, 'category', r.category, 'importance', r.importance,
      'headline', r.headline, 'published_ms', floor(extract(epoch FROM r.published_at) * 1000)))
    FROM ready r WHERE NOT EXISTS (SELECT 1 FROM edition_items i WHERE i.story_version_id = r.version_id)
      AND NOT EXISTS (SELECT 1 FROM waiting w WHERE w.id = r.story_id)
  ), '[]'::jsonb),
  'waiting', COALESCE((
    SELECT jsonb_agg(jsonb_build_object('story_id', w.id, 'category', w.category, 'importance', w.importance,
      'headline', w.headline, 'published_ms', a.published_ms,
      'previous', (
        SELECT jsonb_build_object('headline', COALESCE(v.content_en, v.content_ur)->>'headline', 'what_happened', COALESCE(v.content_en, v.content_ur)->>'what_happened')
        FROM story_versions v WHERE v.story_id = w.id ORDER BY v.version DESC LIMIT 1),
      'articles', a.list) ORDER BY w.importance DESC, w.updated_at DESC)
    FROM waiting w JOIN LATERAL (
      SELECT jsonb_agg(x.item) AS list, max(x.published_ms) AS published_ms FROM (
        SELECT jsonb_build_object('id', a.id, 'ai_mode', c.ai_mode, 'source_name', c.name, 'publisher', COALESCE(c.publisher, c.id),
          'language', a.language, 'title', a.title, 'snippet', a.snippet, 'url', a.original_url, 'image_url', a.image_url,
          'published_ms', floor(extract(epoch FROM a.published_at) * 1000)) AS item,
          floor(extract(epoch FROM a.published_at) * 1000) AS published_ms
        FROM articles a JOIN sources c ON c.id = a.source_id
        WHERE a.story_id = w.id ORDER BY (c.ai_mode = 'full') DESC, a.published_at DESC LIMIT 6
      ) x
    ) a ON a.list IS NOT NULL
  ), '[]'::jsonb)
) AS work
