-- PROPOSAL — DO NOT APPLY. Standalone, outside migrate.js and outside BEGIN.
-- Apply only after exact existing indexes and query plans on a restored cohort justify the cost.
-- Check pg_index.indisvalid beforehand. A same-named invalid index is not evidence of success.
SET lock_timeout='2s';
SET statement_timeout='15min';
CREATE INDEX CONCURRENTLY shopsure_orders_customer_cursor
  ON shopsure.orders(customer_id,created_at DESC,id DESC);
