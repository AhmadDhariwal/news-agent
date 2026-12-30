-- The section, country and region of a story follow its finished text, and stories about one event become one.
-- Only functions are added, so the version that is running in the cloud keeps working.

-- Saves written stories, and puts each story in the section and country of its text: [{story_id, category, country, world_region, ...}].
CREATE FUNCTION save_story_versions_with_place(p_versions jsonb)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  v_count integer := save_story_versions_with_source(p_versions);
BEGIN
  UPDATE stories s SET category = item->>'category', country = item->>'country', world_region = item->>'world_region'
  FROM jsonb_array_elements(p_versions) AS item
  WHERE s.id = (item->>'story_id')::bigint AND item->>'category' IS NOT NULL;
  RETURN v_count;
END $$;

-- Joins stories. The section, country, region and subject come from the newest report about the event.
CREATE FUNCTION join_stories_with_place(p_plan jsonb)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  v_count integer := join_stories(p_plan);
BEGIN
  UPDATE stories s SET category = item->>'category', country = item->>'country', world_region = item->>'world_region', topic = item->>'topic'
  FROM jsonb_array_elements(p_plan->'joins') AS item
  WHERE s.id = (item->>'keep')::bigint AND item->>'category' IS NOT NULL;
  RETURN v_count;
END $$;

-- Two finished stories of one email were the same event. The sent one gets the links of the other one, and the other one is closed:
-- [{version_id, story_id, importance, repeats: [{story_id, sources}]}]. Items without repeats are ignored.
CREATE FUNCTION join_sent_repeats(p_items jsonb)
RETURNS integer LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO story_sources (story_version_id, url, source_name, title, label)
  SELECT (item->>'version_id')::bigint, x->>'url', x->>'name', x->>'title', x->>'label'
  FROM jsonb_array_elements(p_items) AS item, jsonb_array_elements(item->'repeats') AS r, jsonb_array_elements(r->'sources') AS x
  WHERE item ? 'repeats'
  ON CONFLICT DO NOTHING;
  RETURN join_stories(jsonb_build_object('events', '[]'::jsonb, 'joins', COALESCE((
    SELECT jsonb_agg(jsonb_build_object('keep', item->'story_id', 'importance', item->'importance', 'rewrite', false,
      'drop', (SELECT jsonb_agg(r->'story_id') FROM jsonb_array_elements(item->'repeats') AS r)))
    FROM jsonb_array_elements(p_items) AS item WHERE item ? 'repeats'), '[]'::jsonb)));
END $$;
