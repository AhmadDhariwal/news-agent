-- $1 source, $2 articles, $3 error text or NULL. Known articles are ignored.
WITH saved AS (
  INSERT INTO articles (
    source_id,
    original_url,
    canonical_url,
    title,
    title_norm,
    snippet,
    language,
    image_url,
    published_at,
    agency
  )
  SELECT
    $1,
    x.original_url,
    x.canonical_url,
    x.title,
    x.title_norm,
    x.snippet,
    x.language,
    x.image_url,
    x.published_at,
    x.agency
  FROM jsonb_to_recordset($2::jsonb) AS x(
    original_url text,
    canonical_url text,
    title text,
    title_norm text,
    snippet text,
    language text,
    image_url text,
    published_at timestamptz,
    agency text
  )
  ON CONFLICT (canonical_url) DO NOTHING
  RETURNING 1
),
health AS (
  UPDATE sources
  SET
    consecutive_failures = CASE
      WHEN $3::text IS NULL THEN 0
      ELSE consecutive_failures + 1
    END,
    last_success_at = CASE
      WHEN $3::text IS NULL THEN now()
      ELSE last_success_at
    END,
    last_error = $3::text
  WHERE id = $1
)
SELECT
  $1::text AS source_id,
  (SELECT count(*)::int FROM saved) AS saved,
  $3::text AS error
