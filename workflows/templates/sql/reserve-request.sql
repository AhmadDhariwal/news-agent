-- $1 number of the question, $2 purpose, $3 model, $4 daily limit, $5 no request after this time,
-- $6 backup model or NULL, $7 start of this edition, $8 most requests for one edition, failed
-- ones included. A model that gave no answer twice in ten minutes is only the second choice.
-- After four times in a row it is left alone. usage_id NULL means: do not call Gemini.
-- The limit or the time is used up, or no model answers.
WITH recent AS (
  SELECT
    model,
    error LIKE 'No answer%' AS is_silent,
    row_number() OVER (PARTITION BY model ORDER BY id DESC) AS nr
  FROM ai_usage
  WHERE requested_at > now() - interval '10 minutes'
    AND status <> 'reserved'
),
choice AS (
  SELECT m.model
  FROM unnest(ARRAY[$3::text, $6::text]) WITH ORDINALITY AS m(model, position)
  LEFT JOIN recent r ON r.model = m.model
  WHERE m.model IS NOT NULL
  GROUP BY m.model, m.position
  HAVING count(*) FILTER (WHERE r.is_silent AND r.nr <= 4) < 4
  ORDER BY (count(*) FILTER (WHERE r.is_silent) >= 2), m.position
  LIMIT 1
)
SELECT
  $1::int AS index,
  (SELECT model FROM choice) AS model,
  CASE
    WHEN now() <= $5::timestamptz
      AND EXISTS (SELECT 1 FROM choice)
      AND (SELECT count(*) FROM ai_usage WHERE requested_at >= $7::timestamptz) < $8::int
    THEN reserve_ai_request($2, (SELECT model FROM choice), $4::int)
  END::int AS usage_id
