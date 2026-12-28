SELECT count(*)::int AS waiting, COALESCE(jsonb_agg(id ORDER BY id), '[]'::jsonb) AS ids,
       string_agg('- ' || message, E'\n' ORDER BY id) AS text,
       (SELECT value->>'to' FROM settings WHERE key = 'mail') AS mail_to,
       (SELECT value->>'from' FROM settings WHERE key = 'mail') AS mail_from
FROM alerts WHERE sent_at IS NULL AND created_at > now() - interval '24 hours'
