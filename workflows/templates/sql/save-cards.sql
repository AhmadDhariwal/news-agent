-- Saves which headlines may be cards on the website. A check is replaced by the newer one.
WITH saved AS (
  INSERT INTO headline_checks AS h (article_id, story_id, shown, checked_at)
  SELECT x.article_id, x.story_id, x.shown, now()
  FROM jsonb_to_recordset($1::jsonb) AS x(article_id bigint, story_id bigint, shown boolean)
  WHERE EXISTS (SELECT 1 FROM articles a WHERE a.id = x.article_id)
  ON CONFLICT (article_id) DO UPDATE
  SET story_id = EXCLUDED.story_id,
      shown = EXCLUDED.shown,
      checked_at = EXCLUDED.checked_at
  RETURNING h.shown
)
SELECT
  count(*)::int AS checked,
  (count(*) FILTER (WHERE shown))::int AS shown
FROM saved
