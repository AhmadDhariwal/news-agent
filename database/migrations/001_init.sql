-- Core schema. A website can read these tables later without any change.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE categories (
  id         text PRIMARY KEY,
  name_en    text NOT NULL,
  name_ur    text NOT NULL,
  sort_order integer NOT NULL
);

CREATE TABLE sources (
  id                   text PRIMARY KEY,
  name                 text NOT NULL,
  feed_url             text NOT NULL UNIQUE CHECK (feed_url ~ '^https?://'),
  language             text NOT NULL CHECK (language IN ('en', 'ur')),
  region               text NOT NULL,
  category_hint        text REFERENCES categories (id),
  trust_weight         numeric(3, 2) NOT NULL DEFAULT 1 CHECK (trust_weight BETWEEN 0 AND 2),
  ai_mode              text NOT NULL CHECK (ai_mode IN ('full', 'headline_only', 'disabled')),
  enabled              boolean NOT NULL DEFAULT false,
  consecutive_failures integer NOT NULL DEFAULT 0 CHECK (consecutive_failures >= 0),
  last_success_at      timestamptz,
  last_error           text,
  CHECK (NOT (enabled AND ai_mode = 'disabled'))
);

CREATE TABLE stories (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category      text NOT NULL REFERENCES categories (id),
  importance    smallint NOT NULL CHECK (importance BETWEEN 1 AND 10),
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  headline      text NOT NULL,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stories_updated_idx ON stories (updated_at DESC);

CREATE TABLE articles (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_id     text NOT NULL REFERENCES sources (id),
  story_id      bigint REFERENCES stories (id) ON DELETE SET NULL,
  original_url  text NOT NULL CHECK (original_url ~ '^https?://'),
  canonical_url text NOT NULL UNIQUE,
  title         text NOT NULL CHECK (title <> ''),
  title_norm    text NOT NULL,
  snippet       text NOT NULL DEFAULT '' CHECK (char_length(snippet) <= 500),
  language      text NOT NULL CHECK (language IN ('en', 'ur')),
  image_url     text CHECK (image_url ~ '^https?://'),
  published_at  timestamptz NOT NULL,
  fetched_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX articles_title_trgm_idx ON articles USING gin (title_norm gin_trgm_ops);
CREATE INDEX articles_published_idx ON articles (published_at DESC);
CREATE INDEX articles_fetched_idx ON articles (fetched_at);
CREATE INDEX articles_story_idx ON articles (story_id);
CREATE INDEX articles_source_idx ON articles (source_id);

CREATE TABLE story_versions (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  story_id       bigint NOT NULL REFERENCES stories (id),
  version        integer NOT NULL CHECK (version >= 1),
  what_changed   text,
  content_en     jsonb NOT NULL,
  content_ur     jsonb,
  is_ai          boolean NOT NULL,
  image_url      text CHECK (image_url ~ '^https?://'),
  published_at   timestamptz NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (story_id, version)
);

-- Copies of the source details, so links survive after an article is deleted.
CREATE TABLE story_sources (
  story_version_id bigint NOT NULL REFERENCES story_versions (id),
  url              text NOT NULL CHECK (url ~ '^https?://'),
  source_name      text NOT NULL,
  title            text NOT NULL,
  PRIMARY KEY (story_version_id, url)
);

CREATE TABLE editions (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  edition_date date NOT NULL,
  slot         text NOT NULL CHECK (slot ~ '^[0-2][0-9]:[0-5][0-9]$'),
  status       text NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'skipped')),
  claimed_at   timestamptz,
  sent_at      timestamptz,
  error        text,
  UNIQUE (edition_date, slot),
  CHECK (status <> 'sent' OR sent_at IS NOT NULL)
);

-- A story version may appear in one edition only.
CREATE TABLE edition_items (
  edition_id       bigint NOT NULL REFERENCES editions (id),
  story_version_id bigint NOT NULL UNIQUE REFERENCES story_versions (id),
  position         integer NOT NULL,
  PRIMARY KEY (edition_id, story_version_id)
);

-- One row per Gemini request, written before the request is made.
CREATE TABLE ai_usage (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usage_date   date NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  purpose      text NOT NULL,
  model        text NOT NULL,
  status       text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'ok', 'failed')),
  error        text
);
CREATE INDEX ai_usage_date_idx ON ai_usage (usage_date);

CREATE TABLE run_log (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_key     text NOT NULL UNIQUE,
  mode        text NOT NULL CHECK (mode IN ('scheduled', 'test')),
  status      text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'success', 'failed')),
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  details     jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX run_log_started_idx ON run_log (started_at DESC);

CREATE TABLE alerts (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  problem    text NOT NULL,
  alert_date date NOT NULL,
  message    text NOT NULL,
  sent_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (problem, alert_date)
);

CREATE TABLE poems (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  poet         text NOT NULL,
  title        text,
  body         text NOT NULL UNIQUE,
  language     text NOT NULL CHECK (language IN ('en', 'ur')),
  source_url   text NOT NULL CHECK (source_url ~ '^https?://'),
  last_used_on date
);

-- Counts and reserves in one locked step, so parallel runs cannot pass the cap.
-- Gemini resets its daily quota at midnight Pacific time, so that date is used.
CREATE FUNCTION reserve_ai_request(p_purpose text, p_model text, p_cap integer)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE
  v_date date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
  v_id   bigint;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('news-agent-ai-usage'));
  IF (SELECT count(*) FROM ai_usage WHERE usage_date = v_date) >= p_cap THEN
    RETURN NULL;
  END IF;
  INSERT INTO ai_usage (usage_date, purpose, model)
  VALUES (v_date, p_purpose, p_model) RETURNING id INTO v_id;
  RETURN v_id;
END $$;

-- Returns the edition id to exactly one caller. Everyone else gets NULL.
CREATE FUNCTION claim_edition(p_date date, p_slot text)
RETURNS bigint LANGUAGE sql AS $$
  INSERT INTO editions AS e (edition_date, slot, status, claimed_at)
  VALUES (p_date, p_slot, 'sending', now())
  ON CONFLICT (edition_date, slot)
  DO UPDATE SET status = 'sending', claimed_at = now()
  WHERE e.status = 'pending'
  RETURNING e.id;
$$;
