WITH stuck_editions AS (
  UPDATE editions
  SET status = 'failed',
      error = 'The run stopped while sending'
  WHERE status = 'sending'
    AND claimed_at < now() - interval '30 minutes'
  RETURNING 1
),
stuck_runs AS (
  UPDATE run_log
  SET status = 'failed',
      finished_at = now(),
      details = '{"error": "The run stopped before the end"}'
  WHERE status = 'running'
    AND started_at < now() - interval '30 minutes'
  RETURNING 1
)
SELECT
  (SELECT count(*) FROM stuck_editions)::int AS editions,
  (SELECT count(*) FROM stuck_runs)::int AS runs,
  (
    SELECT count(*) = 1
    FROM run_log
    WHERE mode = 'scheduled'
      AND (started_at AT TIME ZONE 'Asia/Karachi')::date =
        (now() AT TIME ZONE 'Asia/Karachi')::date
  ) AS first_run_today
