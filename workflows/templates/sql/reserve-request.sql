-- NULL means: do not call Gemini. Either the daily cap is reached, or the last two requests got no answer.
-- $4 is true for the first try of a question.
SELECT CASE WHEN $4::boolean AND (
    SELECT count(*) = 2 FROM (
      SELECT error FROM ai_usage WHERE requested_at > now() - interval '15 minutes' ORDER BY id DESC LIMIT 2
    ) last_two WHERE error LIKE 'No answer%'
  ) THEN NULL
  ELSE reserve_ai_request($1, $2, $3::int)
END::int AS usage_id
