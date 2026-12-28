-- What the workflows and the read-only backend need on top of the core schema.

-- An Urdu story that AI could not translate has no English text.
ALTER TABLE story_versions
  ALTER COLUMN content_en DROP NOT NULL,
  ADD CONSTRAINT story_versions_has_text CHECK (content_en IS NOT NULL OR content_ur IS NOT NULL);

-- True while a new or changed story still waits for its text.
ALTER TABLE stories ADD COLUMN needs_text boolean NOT NULL DEFAULT false;
CREATE INDEX stories_needs_text_idx ON stories (importance DESC) WHERE needs_text;

-- Kept so that a sent email can be shown again exactly.
ALTER TABLE editions
  ADD COLUMN headlines jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN poem_id   bigint REFERENCES poems (id);

-- One story version with everything an email or a website shows.
CREATE VIEW story_details AS
SELECT v.id AS version_id, v.story_id, v.version, s.category, s.importance, v.what_changed, v.is_ai,
       v.content_en, v.content_ur, v.image_url, v.published_at, v.created_at,
       EXISTS (
         SELECT 1 FROM edition_items i JOIN story_versions o ON o.id = i.story_version_id
         WHERE o.story_id = v.story_id AND o.version < v.version
       ) AS is_update,
       COALESCE((
         SELECT jsonb_agg(jsonb_build_object('name', x.source_name, 'title', x.title, 'url', x.url) ORDER BY x.source_name)
         FROM story_sources x WHERE x.story_version_id = v.id
       ), '[]'::jsonb) AS sources
FROM story_versions v JOIN stories s ON s.id = v.story_id;

-- Saves the sorting result: [{article_ids, existing_story_id, category, importance, status, headline}].
CREATE FUNCTION save_sorted_stories(p_stories jsonb)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  item    jsonb;
  v_story bigint;
BEGIN
  FOR item IN SELECT * FROM jsonb_array_elements(p_stories) LOOP
    v_story := (item->>'existing_story_id')::bigint;
    IF v_story IS NULL THEN
      INSERT INTO stories (category, importance, headline, needs_text)
      VALUES (item->>'category', (item->>'importance')::smallint, item->>'headline', true)
      RETURNING id INTO v_story;
    ELSIF item->>'status' = 'development' THEN
      UPDATE stories SET importance = (item->>'importance')::smallint, headline = item->>'headline',
                         needs_text = true, updated_at = now()
      WHERE id = v_story;
    END IF;
    UPDATE articles SET story_id = v_story
    WHERE story_id IS NULL AND id IN (SELECT value::bigint FROM jsonb_array_elements_text(item->'article_ids'));
  END LOOP;
  RETURN jsonb_array_length(p_stories);
END $$;

-- Saves written stories: [{story_id, what_changed, content_en, content_ur, is_ai, image_url, published_at, sources}].
CREATE FUNCTION save_story_versions(p_versions jsonb)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  item      jsonb;
  v_version bigint;
BEGIN
  FOR item IN SELECT * FROM jsonb_array_elements(p_versions) LOOP
    INSERT INTO story_versions (story_id, version, what_changed, content_en, content_ur, is_ai, image_url, published_at)
    SELECT (item->>'story_id')::bigint,
           1 + COALESCE((SELECT max(version) FROM story_versions WHERE story_id = (item->>'story_id')::bigint), 0),
           item->>'what_changed', NULLIF(item->'content_en', 'null'), NULLIF(item->'content_ur', 'null'),
           (item->>'is_ai')::boolean, item->>'image_url', (item->>'published_at')::timestamptz
    RETURNING id INTO v_version;
    INSERT INTO story_sources (story_version_id, url, source_name, title)
    SELECT v_version, x.url, x.source_name, x.title
    FROM jsonb_to_recordset(item->'sources') AS x(url text, source_name text, title text)
    ON CONFLICT DO NOTHING;
    UPDATE stories SET needs_text = false WHERE id = (item->>'story_id')::bigint;
  END LOOP;
  RETURN jsonb_array_length(p_versions);
END $$;
