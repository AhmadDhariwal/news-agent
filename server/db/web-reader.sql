-- The database user of the website. It can read what the pages show, and nothing else.
-- Run it as the owner of the database. It may run again, for example after a new migration.
-- The password is random and nobody sees it.
-- Make a new one in the Neon Console (see web/HOSTING.md).
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'web_reader') THEN
    EXECUTE format(
      'CREATE ROLE web_reader WITH LOGIN PASSWORD %L',
      gen_random_uuid()::text || gen_random_uuid()::text
    );
  END IF;
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO web_reader', current_database());
END $$;

-- Every transaction of this user is read-only, also if the program forgets to ask for it.
ALTER ROLE web_reader SET default_transaction_read_only = on;
ALTER ROLE web_reader SET statement_timeout = '10s';

-- Start from nothing, then allow only what the queries in server/queries need.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM web_reader;
GRANT USAGE ON SCHEMA public TO web_reader;
GRANT SELECT ON story_details, stories, story_versions, edition_items, categories, headline_checks
  TO web_reader;

-- From these tables only some columns. Texts of errors can contain internal details.
GRANT SELECT (
  id, edition_date, slot, status, sent_at, headlines, poem_id
) ON editions TO web_reader;
GRANT SELECT (id, poet, title, body, source_url) ON poems TO web_reader;
GRANT SELECT (
  id, source_id, original_url, title, snippet, language, published_at
) ON articles TO web_reader;
GRANT SELECT (
  id,
  name,
  publisher,
  feed_url,
  language,
  region,
  category_hint,
  ai_mode,
  show_summary,
  ownership,
  web_card,
  enabled,
  consecutive_failures,
  last_success_at
) ON sources TO web_reader;

-- What the user can read now. "settings", "run_log" and "alerts" must not be in this list.
SELECT
  table_name,
  string_agg(column_name, ', ' ORDER BY column_name) AS columns
FROM information_schema.column_privileges
WHERE grantee = 'web_reader'
  AND privilege_type = 'SELECT'
GROUP BY table_name
ORDER BY table_name;
