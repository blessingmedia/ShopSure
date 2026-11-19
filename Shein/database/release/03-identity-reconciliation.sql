-- READ ONLY. Run after any identity backfill and before any authority cutover.
-- Counts only. The account adapter must still check the current session and grants at request time.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path=pg_catalog;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';

SELECT
  (SELECT count(*) FROM ss_next.subjects s
   WHERE s.auth_user_id IS NOT NULL AND NOT EXISTS (
     SELECT 1 FROM shopsure_auth."user" u WHERE u.id=s.auth_user_id
   )) AS orphaned_subject_links,
  (SELECT count(*) FROM shopsure_auth."user" u
   WHERE NOT EXISTS (
     SELECT 1 FROM ss_next.subjects s WHERE s.auth_user_id=u.id
   )) AS unmapped_auth_users;

COMMIT;
