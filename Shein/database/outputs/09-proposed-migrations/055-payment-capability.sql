-- PROPOSAL — DO NOT APPLY. Demonstrates least-privilege receipt/expiry capability.
-- Per-database review of role-name collisions, object ownership and schema ACL is required.
-- Synthetic harness uses the disposable cluster bootstrap superuser for CREATE ROLE and OWNER TO.
-- Production equivalent requires an approved DBA provisioning step. Runtime logins never get these rights.
BEGIN;
CREATE ROLE ss_payment_command_owner NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
CREATE ROLE ss_payment_posting NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA ss_next TO ss_payment_command_owner,ss_payment_posting;
REVOKE CREATE ON SCHEMA ss_next FROM PUBLIC,ss_payment_posting;
GRANT SELECT ON ss_next.orders,ss_next.order_lines,ss_next.reservations,ss_next.stock,
  ss_next.payment_attempts,ss_next.payment_observations,ss_next.receipts,ss_next.order_events,
  ss_next.ledger_accounts TO ss_payment_command_owner;
GRANT UPDATE(state) ON ss_next.orders,ss_next.reservations,ss_next.payment_attempts TO ss_payment_command_owner;
GRANT UPDATE(reserved,allocated) ON ss_next.stock TO ss_payment_command_owner;
GRANT SELECT(order_id,state), UPDATE(state) ON ss_next.promotion_uses TO ss_payment_command_owner;
GRANT SELECT(id) ON ss_next.ledger_events TO ss_payment_command_owner;
GRANT INSERT ON ss_next.order_events,ss_next.stock_movements,ss_next.receipts,ss_next.ledger_events,
  ss_next.ledger_transfers,ss_next.jobs TO ss_payment_command_owner;
GRANT EXECUTE ON FUNCTION ss_next.settle_holds(uuid,boolean) TO ss_payment_command_owner;
ALTER FUNCTION ss_next.settle_holds(uuid,boolean) SET search_path TO pg_catalog,ss_next,pg_temp;
ALTER FUNCTION ss_next.expire_order(uuid) SET search_path TO pg_catalog,ss_next,pg_temp;
ALTER FUNCTION ss_next.record_receipt(uuid,uuid) SET search_path TO pg_catalog,ss_next,pg_temp;
ALTER FUNCTION ss_next.expire_order(uuid) SECURITY DEFINER;
ALTER FUNCTION ss_next.record_receipt(uuid,uuid) SECURITY DEFINER;
ALTER FUNCTION ss_next.expire_order(uuid) OWNER TO ss_payment_command_owner;
ALTER FUNCTION ss_next.record_receipt(uuid,uuid) OWNER TO ss_payment_command_owner;
GRANT EXECUTE ON FUNCTION ss_next.record_receipt(uuid,uuid),ss_next.expire_order(uuid) TO ss_payment_posting;
COMMIT;
