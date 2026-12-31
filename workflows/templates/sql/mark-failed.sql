-- The email may or may not have arrived, so it is never sent again.
-- Maintenance sends an alert.
WITH failed AS (
  UPDATE editions
  SET status = 'failed',
      error = left($2, 500)
  WHERE id = $1
    AND status = 'sending'
)
SELECT
  'failed' AS status,
  'The email was not sent, or the result is unknown: ' || left($2, 300) AS error
