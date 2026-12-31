-- Read again for every batch, so a story from the first batch is known to the second.
SELECT jsonb_build_object(
  'categories', (SELECT jsonb_agg(id ORDER BY sort_order) FROM categories),
  'ai', (
    SELECT jsonb_object_agg(key, value)
    FROM settings
    WHERE key LIKE 'ai\_%'
  ),
  'stories', COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object('id', id, 'headline', headline)
      ORDER BY id DESC
    )
    FROM (
      SELECT s.id, s.headline
      FROM stories s, settings w
      WHERE w.key = 'duplicate_window_hours'
        AND s.status = 'active'
        AND s.updated_at > now() - make_interval(hours => w.value::int)
      ORDER BY s.updated_at DESC, s.id DESC
      LIMIT 200
    ) recent
  ), '[]'::jsonb)
) AS context
