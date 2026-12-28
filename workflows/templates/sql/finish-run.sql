UPDATE run_log SET status = $2, details = $3::jsonb, finished_at = now()
WHERE id = $1
RETURNING status, details
