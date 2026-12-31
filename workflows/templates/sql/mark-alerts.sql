WITH marked AS (
  UPDATE alerts
  SET sent_at = now()
  WHERE $2::boolean
    AND id IN (
      SELECT value::bigint
      FROM jsonb_array_elements_text($1::jsonb)
    )
  RETURNING 1
)
SELECT count(*)::int AS alerts_sent
FROM marked
