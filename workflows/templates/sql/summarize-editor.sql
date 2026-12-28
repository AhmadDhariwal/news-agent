SELECT count(*) FILTER (WHERE is_ai)::int AS explained_by_ai, count(*) FILTER (WHERE NOT is_ai)::int AS original_text
FROM story_versions WHERE created_at > $1::timestamptz
