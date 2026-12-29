-- Next phase: places and subjects, two text lengths, agency credits, reasons for refused stories, and "Read also" links.
-- Everything is added, nothing is changed or removed, so the version that is running in the cloud keeps working.
ALTER TABLE sources
  ADD COLUMN fetch_article boolean NOT NULL DEFAULT false,
  ADD COLUMN site          text,
  ADD COLUMN is_major      boolean NOT NULL DEFAULT false,
  ADD COLUMN ownership     text CHECK (ownership IN ('state', 'government')),
  ADD CONSTRAINT sources_fetch_only_full CHECK (NOT fetch_article OR (ai_mode = 'full' AND site IS NOT NULL));

ALTER TABLE articles ADD COLUMN agency text;

ALTER TABLE stories
  ADD COLUMN country      text,
  ADD COLUMN world_region text CHECK (world_region IN ('south-asia', 'middle-east', 'china-east-asia', 'russia-ukraine', 'europe', 'americas', 'africa', 'other')),
  ADD COLUMN topic        text,
  ADD COLUMN event_id     bigint,
  ADD COLUMN merged_into  bigint REFERENCES stories (id);
CREATE INDEX stories_place_idx ON stories (category, world_region, updated_at DESC);

-- How the text was obtained. The text itself is never saved.
ALTER TABLE story_versions ADD COLUMN text_source text CHECK (text_source IN ('feed_summary', 'feed_full', 'page'));
ALTER TABLE story_sources ADD COLUMN label text;
ALTER TABLE edition_items ADD COLUMN read_also jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE story_refusals (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  story_id   bigint NOT NULL REFERENCES stories (id),
  attempt    smallint NOT NULL,
  reason     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX story_refusals_created_idx ON story_refusals (created_at);

CREATE OR REPLACE VIEW story_details AS
SELECT v.id AS version_id, v.story_id, v.version, s.category, s.importance, v.what_changed, v.is_ai,
       v.content_en, v.content_ur, v.image_url, v.published_at, v.created_at,
       EXISTS (
         SELECT 1 FROM edition_items i JOIN story_versions o ON o.id = i.story_version_id
         WHERE o.story_id = v.story_id AND o.version < v.version
       ) AS is_update,
       COALESCE((
         SELECT jsonb_agg(jsonb_build_object('name', x.source_name, 'title', x.title, 'url', x.url, 'label', x.label) ORDER BY x.source_name)
         FROM story_sources x WHERE x.story_version_id = v.id
       ), '[]'::jsonb) AS sources,
       s.country, s.world_region, s.topic, s.event_id, s.status, v.text_source
FROM story_versions v JOIN stories s ON s.id = v.story_id;

-- Saves the sorting result with place and subject. An existing story that was joined leads to its main story.
CREATE FUNCTION save_sorted_stories_with_place(p_stories jsonb)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  item    jsonb;
  v_story bigint;
BEGIN
  FOR item IN SELECT * FROM jsonb_array_elements(p_stories) LOOP
    SELECT COALESCE(merged_into, id) INTO v_story FROM stories WHERE id = (item->>'existing_story_id')::bigint;
    IF v_story IS NULL THEN
      INSERT INTO stories (category, importance, headline, needs_text, country, world_region, topic)
      VALUES (item->>'category', (item->>'importance')::smallint, item->>'headline', true, item->>'country', item->>'world_region', item->>'topic')
      RETURNING id INTO v_story;
    ELSIF item->>'status' = 'development' THEN
      UPDATE stories SET importance = (item->>'importance')::smallint, headline = item->>'headline', needs_text = true, updated_at = now(),
                         country = COALESCE(item->>'country', country), world_region = COALESCE(item->>'world_region', world_region), topic = COALESCE(item->>'topic', topic)
      WHERE id = v_story;
    END IF;
    UPDATE articles SET story_id = v_story
    WHERE story_id IS NULL AND id IN (SELECT value::bigint FROM jsonb_array_elements_text(item->'article_ids'));
  END LOOP;
  RETURN jsonb_array_length(p_stories);
END $$;

-- Joins stories about one event: {joins: [{keep, drop, importance, rewrite}], events: [{event_id, story_ids}]}.
CREATE FUNCTION join_stories(p_plan jsonb)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  item    jsonb;
  v_drop  bigint[];
  v_count integer := 0;
BEGIN
  FOR item IN SELECT * FROM jsonb_array_elements(p_plan->'joins') LOOP
    v_drop := ARRAY(SELECT value::bigint FROM jsonb_array_elements_text(item->'drop'));
    UPDATE articles SET story_id = (item->>'keep')::bigint WHERE story_id = ANY (v_drop);
    UPDATE stories SET status = 'closed', needs_text = false, merged_into = (item->>'keep')::bigint WHERE id = ANY (v_drop);
    UPDATE stories SET merged_into = (item->>'keep')::bigint WHERE merged_into = ANY (v_drop);
    UPDATE stories SET importance = (item->>'importance')::smallint, needs_text = needs_text OR (item->>'rewrite')::boolean, updated_at = now()
    WHERE id = (item->>'keep')::bigint;
    v_count := v_count + cardinality(v_drop);
  END LOOP;
  UPDATE stories s SET event_id = (e->>'event_id')::bigint
  FROM jsonb_array_elements(p_plan->'events') AS e
  WHERE s.id IN (SELECT value::bigint FROM jsonb_array_elements_text(e->'story_ids'));
  RETURN v_count;
END $$;

-- Saves written stories together with the way their text was obtained and the labels of their sources.
CREATE FUNCTION save_story_versions_with_source(p_versions jsonb)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  item      jsonb;
  v_version bigint;
BEGIN
  FOR item IN SELECT * FROM jsonb_array_elements(p_versions) LOOP
    INSERT INTO story_versions (story_id, version, what_changed, content_en, content_ur, is_ai, image_url, published_at, text_source)
    SELECT (item->>'story_id')::bigint,
           1 + COALESCE((SELECT max(version) FROM story_versions WHERE story_id = (item->>'story_id')::bigint), 0),
           item->>'what_changed', NULLIF(item->'content_en', 'null'), NULLIF(item->'content_ur', 'null'),
           (item->>'is_ai')::boolean, item->>'image_url', (item->>'published_at')::timestamptz, item->>'text_source'
    RETURNING id INTO v_version;
    INSERT INTO story_sources (story_version_id, url, source_name, title, label)
    SELECT v_version, x.url, x.source_name, x.title, x.label
    FROM jsonb_to_recordset(item->'sources') AS x(url text, source_name text, title text, label text)
    ON CONFLICT DO NOTHING;
    UPDATE stories SET needs_text = false WHERE id = (item->>'story_id')::bigint;
  END LOOP;
  RETURN jsonb_array_length(p_versions);
END $$;
