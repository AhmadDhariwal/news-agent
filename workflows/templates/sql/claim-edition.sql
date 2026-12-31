-- Gives the edition to one run only. A test run gets the number 0 and claims nothing.
SELECT (
  CASE
    WHEN $3::boolean THEN 0
    ELSE claim_edition($1::date, $2)
  END
)::int AS edition_id
