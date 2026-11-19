-- READ-ONLY. Compare known cohorts on a restored staging copy before any writer switch.
\set ON_ERROR_STOP on
BEGIN READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SELECT count(*) AS unmapped_auth_subjects FROM shopsure_auth."user" u
WHERE NOT EXISTS (SELECT 1 FROM ss_next.subjects s WHERE s.auth_user_id=u.id);
SELECT count(*) AS legacy_order_total_mismatch FROM shopsure.orders o
WHERE o.total_minor IS DISTINCT FROM
 (SELECT sum(i.quantity::bigint*i.unit_minor) FROM shopsure.order_items i WHERE i.order_id=o.id);
SELECT count(*) AS stock_balance_divergence FROM ss_next.stock s
LEFT JOIN (
 SELECT variant_id,location_id,sum(on_hand_delta) AS on_hand,sum(reserved_delta) AS held,sum(allocated_delta) AS allocked
 FROM ss_next.stock_movements GROUP BY variant_id,location_id
) m USING(variant_id,location_id)
WHERE (s.on_hand,s.reserved,s.allocated) IS DISTINCT FROM
      (coalesce(m.on_hand,0),coalesce(m.held,0),coalesce(m.allocked,0));
SELECT count(*) AS confirmed_without_receipt FROM ss_next.orders o
WHERE state='confirmed' AND NOT EXISTS (SELECT 1 FROM ss_next.receipts r WHERE r.order_id=o.id AND r.applied);
SELECT count(*) AS receipt_without_journal FROM ss_next.receipts r
WHERE NOT EXISTS (
 SELECT 1 FROM ss_next.ledger_events e JOIN ss_next.ledger_transfers t ON t.event_id=e.id
 WHERE e.source_kind='receipt' AND e.source_key=r.id::text AND e.currency=r.currency AND e.order_id=r.order_id
 GROUP BY e.id HAVING sum(t.amount_minor)=r.amount_minor);
COMMIT;
