-- $1 finished versions, $2 refused stories [{story_id, attempt, reason}],
-- $3 ids of old news without a new fact.
WITH refused AS (
  INSERT INTO story_refusals (story_id, attempt, reason)
  SELECT
    x.story_id,
    x.attempt,
    left(x.reason, 200)
  FROM jsonb_to_recordset($2::jsonb) AS x(
    story_id bigint,
    attempt smallint,
    reason text
  )
),
weak AS (
  UPDATE stories
  SET importance = LEAST(importance, 3)
  WHERE id IN (
    SELECT value::bigint
    FROM jsonb_array_elements_text($3::jsonb)
  )
)
SELECT save_story_versions_with_place($1::jsonb) AS saved
