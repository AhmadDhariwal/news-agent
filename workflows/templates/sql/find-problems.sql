-- The unique key (problem, alert_date) allows one alert per problem per day.
WITH today AS (
  SELECT (now() AT TIME ZONE 'Asia/Karachi')::date AS day
),
problems AS (
  SELECT
    'source-' || id AS problem,
    format(
      'The source %s failed %s times in a row: %s',
      name,
      consecutive_failures,
      left(last_error, 200)
    ) AS message
  FROM sources
  WHERE enabled
    AND consecutive_failures >= (
      SELECT value::int
      FROM settings
      WHERE key = 'source_failure_alert'
    )
  UNION ALL
  SELECT
    format('edition-%s-%s', edition_date, slot),
    CASE status
      WHEN 'skipped' THEN format('The %s edition of %s was missed.', slot, edition_date)
      ELSE format(
        'The %s edition of %s failed. It may or may not have arrived, and is not sent again.',
        slot,
        edition_date
      )
    END
  FROM editions e, today
  WHERE status IN ('failed', 'skipped')
    AND edition_date >= day - 1
    AND NOT EXISTS (
      SELECT 1
      FROM alerts a
      WHERE a.problem = format('edition-%s-%s', e.edition_date, e.slot)
    )
  UNION ALL
  SELECT
    'run-failed',
    format(
      'A run failed at %s (Karachi time).',
      to_char(max(started_at) AT TIME ZONE 'Asia/Karachi', 'HH24:MI')
    )
  FROM run_log, today
  WHERE status = 'failed'
    AND mode = 'scheduled'
    AND (started_at AT TIME ZONE 'Asia/Karachi')::date = day
  HAVING count(*) > 0
  UNION ALL
  SELECT
    'ai-cap',
    format(
      'The daily limit of %s Gemini requests is reached. News is sent without AI explanations until it resets.',
      count(*)
    )
  FROM ai_usage
  WHERE usage_date = (now() AT TIME ZONE 'America/Los_Angeles')::date
  HAVING count(*) >= (
    SELECT value::int
    FROM settings
    WHERE key = 'ai_daily_cap'
  )
  UNION ALL
  SELECT
    'storage',
    format('The database uses %s MB of %s MB.', used, max_mb)
  FROM (
    SELECT
      pg_database_size(current_database()) / 1048576 AS used,
      (SELECT value::int FROM settings WHERE key = 'storage_limit_mb') AS max_mb,
      (SELECT value::int FROM settings WHERE key = 'storage_alert_percent') AS percent
  ) size
  WHERE used * 100 >= max_mb * percent
),
added AS (
  INSERT INTO alerts (problem, alert_date, message)
  SELECT problem, day, message
  FROM problems, today
  ON CONFLICT (problem, alert_date) DO NOTHING
  RETURNING 1
)
SELECT count(*)::int AS new_alerts
FROM added
