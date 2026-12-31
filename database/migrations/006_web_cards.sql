-- Cards on the website for publishers whose texts may not go to AI, such as BBC and DW.
-- web_card is the short name on the card, such as "BBC". Only a headline_only source has one.
ALTER TABLE sources
  ADD COLUMN web_card text
  CHECK (web_card IS NULL OR (web_card <> '' AND ai_mode = 'headline_only'));

-- Each run compares the recent headlines of these sources with our stories. A headline about an
-- event that has a story, or one that repeats another card, is not shown.
CREATE TABLE headline_checks (
  article_id bigint PRIMARY KEY REFERENCES articles (id) ON DELETE CASCADE,
  story_id   bigint REFERENCES stories (id) ON DELETE SET NULL,
  shown      boolean NOT NULL,
  checked_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX headline_checks_shown_idx ON headline_checks (article_id) WHERE shown;
