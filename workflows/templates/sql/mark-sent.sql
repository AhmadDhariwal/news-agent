-- One statement, so the edition and its content are saved together or not at all.
-- A test run changes nothing.
WITH done AS (
  UPDATE editions
  SET status = 'sent',
      sent_at = now(),
      headlines = $3::jsonb,
      poem_id = $4
  WHERE id = $1
    AND status = 'sending'
  RETURNING id, edition_date
),
items AS (
  INSERT INTO edition_items (edition_id, story_version_id, position, read_also)
  SELECT
    done.id,
    (x.value->>'version_id')::bigint,
    x.ordinality,
    COALESCE(x.value->'read_also', '[]')
  FROM done, jsonb_array_elements($2::jsonb) WITH ORDINALITY AS x
),
poem AS (
  UPDATE poems
  SET last_used_on = done.edition_date
  FROM done
  WHERE poems.id = $4
),
repeats AS (
  SELECT join_sent_repeats($2::jsonb) AS joined
  FROM done
)
SELECT
  'sent' AS status,
  COALESCE((SELECT joined FROM repeats), 0) AS joined,
  jsonb_array_length($2::jsonb) AS stories,
  jsonb_array_length($3::jsonb) AS headlines,
  $5::jsonb AS numbers
