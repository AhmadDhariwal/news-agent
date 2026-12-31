WITH missed AS (
  INSERT INTO editions (edition_date, slot, status, error)
  SELECT
    (x->>'date')::date,
    x->>'slot',
    'skipped',
    'No run in time'
  FROM jsonb_array_elements($1::jsonb) AS x
  ON CONFLICT (edition_date, slot) DO UPDATE
  SET status = 'skipped',
      error = EXCLUDED.error
  WHERE editions.status = 'pending'
  RETURNING 1
)
SELECT count(*)::int AS missed
FROM missed
