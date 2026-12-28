UPDATE ai_usage SET status = CASE WHEN $2::boolean THEN 'ok' ELSE 'failed' END, error = $3
WHERE id = $1
RETURNING $2::boolean AS ok, $3::text AS error, $4::jsonb AS stories
