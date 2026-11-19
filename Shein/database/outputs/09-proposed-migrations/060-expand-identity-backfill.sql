-- PROPOSAL — DO NOT APPLY. Transaction template for reviewed, bounded identity cohorts.
-- Run after signup path provisions subjects or during a gated pause; never use created_at as a high water mark.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='10s';
-- :after_user_id and :batch_size are required psql inputs; advance only after durable external checkpoint.
WITH batch AS MATERIALIZED (
 SELECT id FROM shopsure_auth."user" WHERE id COLLATE "C" > :'after_user_id' COLLATE "C"
 ORDER BY id COLLATE "C" LIMIT :batch_size
), inserted AS (
 INSERT INTO ss_next.subjects(auth_user_id) SELECT id FROM batch
 ON CONFLICT(auth_user_id) DO NOTHING RETURNING id
)
SELECT max(id COLLATE "C") AS restricted_resume_cursor, count(*) AS scanned,
       (SELECT count(*) FROM inserted) AS inserted FROM batch;
COMMIT;
-- Use the resume cursor only in a private operator checkpoint. A final anti-join catches inserts below it.
-- Role backfill is intentionally gated: per grant map approved scope and resolve NULL site, never default to admin.
