-- $1 number of the question, $2 purpose, $3 model, $4 daily limit, $5 no request after this time, $6 backup model or NULL.
-- A model whose last four requests got no answer is left alone for ten minutes, and the backup model is asked instead.
-- usage_id NULL means: do not call Gemini. The limit or the time is used up, or no model answers.
WITH models AS (
  SELECT m.model, m.position FROM unnest(ARRAY[$3::text, $6::text]) WITH ORDINALITY AS m(model, position)
  WHERE m.model IS NOT NULL AND NOT (
    SELECT count(*) = 4 FROM (
      SELECT error FROM ai_usage WHERE model = m.model AND requested_at > now() - interval '10 minutes' AND status <> 'reserved' ORDER BY id DESC LIMIT 4
    ) last_four WHERE error LIKE 'No answer%'
  ) ORDER BY m.position LIMIT 1
)
SELECT $1::int AS index, (SELECT model FROM models) AS model,
       CASE WHEN now() <= $5::timestamptz AND EXISTS (SELECT 1 FROM models) THEN reserve_ai_request($2, (SELECT model FROM models), $4::int) END::int AS usage_id
