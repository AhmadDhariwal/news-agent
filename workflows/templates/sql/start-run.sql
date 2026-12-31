-- Uses the request written by scripts/cloud-run.js once.
-- A run started by hand in the editor is a test run.
WITH request AS (
  SELECT value
  FROM settings
  WHERE key = 'run_request'
    AND NOT EXISTS (
      SELECT 1
      FROM run_log
      WHERE run_key = value->>'runKey'
    )
)
INSERT INTO run_log (run_key, mode)
SELECT
  COALESCE((SELECT value->>'runKey' FROM request), gen_random_uuid()::text),
  COALESCE((SELECT value->>'mode' FROM request), 'test')
RETURNING id::int AS run_id, mode = 'test' AS is_test
