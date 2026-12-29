-- Publisher grouping (feeds from one publisher count as one source)
-- and per-source permission to show a headline_only RSS summary unchanged.
ALTER TABLE sources
  ADD COLUMN publisher text,
  ADD COLUMN show_summary boolean NOT NULL DEFAULT false;
