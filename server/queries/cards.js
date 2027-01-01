import { list, time } from './columns.js';

// The newest cards of publishers whose texts may not go to AI, such as BBC and DW: their own
// headline, the unchanged summary only where `show_summary` allows it, their name and the link.
// A card is shown only when the news system found no story about the same event and no other card
// about it (headline_checks). A JSON list of the newest cards from the last day, at most three of one
// publisher, so that one busy publisher does not fill the whole row.
export const MOST_CARDS = 8;
export const MOST_OF_ONE_PUBLISHER = 3;
export const CARDS = `(
  SELECT ${list(
    `json_build_object(
      'id', c.id::int,
      'title', c.title,
      'url', c.original_url,
      'source', c.source,
      'mark', c.web_card,
      'language', c.language,
      'published_at', ${time('c.published_at')},
      'summary', c.summary
    )`,
    'c.published_at DESC, c.id DESC',
  )}
  FROM (
    SELECT *
    FROM (
      SELECT
        a.id,
        a.title,
        a.original_url,
        s.name AS source,
        s.web_card,
        a.language,
        a.published_at,
        CASE WHEN s.show_summary THEN NULLIF(left(btrim(a.snippet), 300), '') END AS summary,
        row_number() OVER (
          PARTITION BY s.web_card
          ORDER BY a.published_at DESC, a.id DESC
        ) AS of_publisher
      FROM articles a
      JOIN sources s ON s.id = a.source_id
      JOIN headline_checks h ON h.article_id = a.id AND h.shown
      WHERE s.enabled
        AND s.ai_mode = 'headline_only'
        AND s.web_card IS NOT NULL
        AND a.published_at >= now() - interval '24 hours'
    ) ranked
    WHERE of_publisher <= ${MOST_OF_ONE_PUBLISHER}
    ORDER BY published_at DESC, id DESC
    LIMIT ${MOST_CARDS}
  ) c
)`;
