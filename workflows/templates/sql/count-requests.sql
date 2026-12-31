SELECT
  count(*)::int AS requests,
  count(*) FILTER (WHERE status <> 'ok')::int AS failed,
  COALESCE(
    (
      SELECT jsonb_object_agg(error, n)
      FROM (
        SELECT
          left(error, 120) AS error,
          count(*) AS n
        FROM ai_usage
        WHERE requested_at > $1::timestamptz
          AND error IS NOT NULL
        GROUP BY 1
      ) e
    ),
    '{}'::jsonb
  ) AS errors
FROM ai_usage
WHERE requested_at > $1::timestamptz
