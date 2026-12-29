WITH cfg AS (
  SELECT (SELECT value::int FROM settings WHERE key = 'max_article_age_hours') AS max_age,
         (SELECT value::float FROM settings WHERE key = 'duplicate_similarity') AS min_similarity,
         COALESCE((SELECT max(claimed_at) FROM editions WHERE status = 'sent'), now() - interval '12 hours') AS shown_before
), latest AS (
  SELECT DISTINCT ON (d.story_id) d.* FROM story_details d
  WHERE d.created_at > now() - interval '24 hours' ORDER BY d.story_id, d.version DESC
), headlines AS MATERIALIZED (
  SELECT a.*, s.name AS source_name, COALESCE(s.publisher, s.id) AS publisher, s.region, s.category_hint, s.trust_weight, s.show_summary
  FROM cfg, articles a JOIN sources s ON s.id = a.source_id
  WHERE s.ai_mode = 'headline_only' AND s.enabled AND a.story_id IS NULL AND a.published_at > now() - make_interval(hours => cfg.max_age)
)
SELECT jsonb_build_object(
  'settings', (SELECT jsonb_object_agg(key, value) FROM settings WHERE key IN (
    'max_stories', 'max_stories_per_category', 'min_importance', 'max_headlines', 'category_weights',
    'auto_merge_similarity', 'edition_max_age_hours', 'major_story_max_age_hours', 'major_story_min_importance'
  )),
  'mail', (SELECT value FROM settings WHERE key = 'mail'),
  'categories', (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.sort_order) FROM categories c),
  'shown_before_ms', (SELECT floor(extract(epoch FROM shown_before) * 1000) FROM cfg),
  'stories', COALESCE((
    SELECT jsonb_agg(to_jsonb(l) ORDER BY l.importance DESC, l.published_at DESC) FROM latest l
    WHERE NOT EXISTS (SELECT 1 FROM edition_items i WHERE i.story_version_id = l.version_id)
  ), '[]'::jsonb),
  'headlines', COALESCE((
    SELECT jsonb_agg(jsonb_build_object('id', h.id, 'source_id', h.source_id, 'source_name', h.source_name, 'publisher', h.publisher,
      'region', h.region, 'category_hint', h.category_hint, 'trust_weight', h.trust_weight, 'language', h.language,
      'title', h.title, 'title_norm', h.title_norm, 'snippet', h.snippet, 'show_summary', h.show_summary, 'url', h.original_url,
      'published_ms', floor(extract(epoch FROM h.published_at) * 1000), 'fetched_ms', floor(extract(epoch FROM h.fetched_at) * 1000)))
    FROM headlines h
  ), '[]'::jsonb),
  'pairs', COALESCE((
    SELECT jsonb_agg(jsonb_build_object('a', a.id, 'b', b.id, 'similarity', similarity(a.title_norm, b.title_norm)))
    FROM cfg, headlines a JOIN headlines b ON a.id < b.id AND a.language = b.language
    WHERE similarity(a.title_norm, b.title_norm) >= cfg.min_similarity
  ), '[]'::jsonb),
  'poem', (
    SELECT to_jsonb(p) FROM poems p WHERE $1 = (SELECT value #>> '{}' FROM settings WHERE key = 'poem_slot')
    ORDER BY p.last_used_on NULLS FIRST, random() LIMIT 1
  )
) AS edition
