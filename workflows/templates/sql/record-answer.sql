UPDATE ai_usage
SET status = CASE WHEN $2::boolean THEN 'ok' ELSE 'failed' END,
    error = $3
WHERE id = $1
RETURNING id::int AS usage_id
