-- Stories, versions, their source links and editions are kept.
WITH cfg AS (
  SELECT
    make_interval(
      days => (SELECT value::int FROM settings WHERE key = 'article_retention_days')
    ) AS articles,
    make_interval(
      days => (SELECT value::int FROM settings WHERE key = 'log_retention_days')
    ) AS logs
),
old_articles AS (
  DELETE FROM articles
  USING cfg
  WHERE fetched_at < now() - cfg.articles
  RETURNING 1
),
old_runs AS (
  DELETE FROM run_log
  USING cfg
  WHERE started_at < now() - cfg.logs
  RETURNING 1
),
old_usage AS (
  DELETE FROM ai_usage
  USING cfg
  WHERE requested_at < now() - cfg.logs
  RETURNING 1
),
old_refusals AS (
  DELETE FROM story_refusals
  USING cfg
  WHERE created_at < now() - cfg.logs
  RETURNING 1
),
old_alerts AS (
  DELETE FROM alerts
  USING cfg
  WHERE created_at < now() - cfg.logs
  RETURNING 1
)
SELECT
  (SELECT count(*) FROM old_articles)::int AS articles,
  (
    (SELECT count(*) FROM old_runs) +
    (SELECT count(*) FROM old_usage) +
    (SELECT count(*) FROM old_refusals) +
    (SELECT count(*) FROM old_alerts)
  )::int AS log_rows
