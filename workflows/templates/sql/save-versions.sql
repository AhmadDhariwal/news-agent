-- $1 finished versions, $2 refused stories with the reason: [{story_id, attempt, reason}]
WITH refused AS (
  INSERT INTO story_refusals (story_id, attempt, reason)
  SELECT x.story_id, x.attempt, left(x.reason, 200) FROM jsonb_to_recordset($2::jsonb) AS x(story_id bigint, attempt smallint, reason text)
)
SELECT save_story_versions_with_source($1::jsonb) AS saved
