SELECT
  id,
  name,
  feed_url,
  language,
  ai_mode,
  (SELECT value::int FROM settings WHERE key = 'max_article_age_hours') AS max_age_hours
FROM sources
WHERE enabled
ORDER BY id
