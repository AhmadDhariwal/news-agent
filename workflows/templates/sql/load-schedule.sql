SELECT jsonb_build_object(
  'slots', (SELECT value FROM settings WHERE key = 'slots'),
  'max_late_minutes', (SELECT value FROM settings WHERE key = 'max_late_minutes'),
  'installed_at', (SELECT value FROM settings WHERE key = 'installed_at'),
  'editions', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'date', edition_date,
      'slot', slot,
      'status', status
    ))
    FROM editions
    WHERE edition_date >= (now() AT TIME ZONE 'Asia/Karachi')::date - 2
  ), '[]'::jsonb)
) AS schedule
