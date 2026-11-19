-- STAGING-ONLY TEST. Assertions raise an exception on any mismatch.
SET search_path=ss_next,pg_catalog;
DO $$
DECLARE winner uuid; loser uuid; paid_uuid uuid; late_uuid uuid; attempt uuid; observation uuid;
 parcel uuid; site uuid; other_site uuid; actor uuid; grant_uuid uuid; challenge bytea;
 cmd uuid := gen_random_uuid(); request_sha bytea := decode(repeat('44',32),'hex'); seq bigint;
BEGIN
  IF (SELECT count(*) FROM reservations WHERE state='allocated')<>1 OR
     (SELECT reserved FROM stock)<>0 OR (SELECT allocated FROM stock)<>1
     THEN RAISE EXCEPTION 'stock_not_conserved'; END IF;
  SELECT order_id INTO STRICT winner FROM reservations;
  SELECT id INTO STRICT loser FROM orders WHERE id<>winner;
  SELECT a.id,p.id INTO STRICT attempt,observation FROM payment_attempts a JOIN payment_observations p
    ON p.attempt_id=a.id WHERE a.order_id=loser;
  -- Callback evidence alone cannot book a receipt.
  INSERT INTO payment_observations(attempt_id,account_id,source,digest,provider_status,provider_reference,amount_minor)
    SELECT id,account_id,'callback',decode(repeat('99',32),'hex'),'funds_verified',provider_reference,amount_minor
    FROM payment_attempts WHERE id=attempt RETURNING id INTO paid_uuid;
  BEGIN
    PERFORM record_receipt(attempt,paid_uuid);
    RAISE EXCEPTION 'callback_treated_as_proof';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  SELECT id INTO STRICT paid_uuid FROM receipts WHERE order_id=winner AND applied;
  IF (SELECT count(*) FROM receipts)<>1 OR
     (SELECT state FROM orders WHERE id=winner)<>'confirmed' OR (SELECT allocated FROM stock)<>1
    THEN RAISE EXCEPTION 'receipt_retry_or_allocation_failure'; END IF;
  UPDATE stock SET on_hand=on_hand+1;
  INSERT INTO stock_movements(variant_id,location_id,command_key,phase,on_hand_delta,reason)
    SELECT variant_id,location_id,gen_random_uuid(),'restock',1,'fixture restock' FROM stock;
  PERFORM reserve_line(loser,l.id,s.location_id,1)
    FROM order_lines l CROSS JOIN stock s WHERE l.order_id=loser;
  -- Fixtures need a valid created_at/reserve_until interval even after simulating clock progression.
  UPDATE orders SET created_at=clock_timestamp()-interval '2 seconds',
    reserve_until=clock_timestamp()-interval '1 second' WHERE id=loser;
  IF NOT expire_order(loser) OR expire_order(loser) THEN RAISE EXCEPTION 'expiry_not_idempotent'; END IF;
  IF (SELECT reserved FROM stock)<>0 OR
     (SELECT state FROM reservations WHERE order_id=loser)<>'released'
    THEN RAISE EXCEPTION 'expiry_did_not_release_held_stock'; END IF;
  SELECT a.id,p.id INTO STRICT attempt,observation FROM payment_attempts a JOIN payment_observations p
    ON p.attempt_id=a.id WHERE a.order_id=loser AND p.source='poll';
  late_uuid := record_receipt(attempt,observation);
  IF (SELECT applied FROM receipts WHERE id=late_uuid) OR (SELECT count(*) FROM jobs WHERE kind='payment_exception')<>1
      OR (SELECT count(*) FROM ledger_transfers)<>2 OR (SELECT state FROM orders WHERE id=loser)<>'expired'
    THEN RAISE EXCEPTION 'late_money_lost_or_fulfilled'; END IF;

  SELECT id INTO STRICT site FROM locations WHERE name='site';
  SELECT id INTO STRICT other_site FROM locations WHERE name='other site';
  SELECT id,subject_id INTO STRICT grant_uuid,actor FROM role_grants WHERE site_id=site;
  INSERT INTO parcels(order_id,tracking_code,site_id,state) VALUES(winner,'fixture-scan',site,'at_site') RETURNING id INTO parcel;
  challenge := decode(repeat('33',32),'hex');
  INSERT INTO handover_challenges(parcel_id,site_id,digest,expires_at) VALUES(parcel,site,challenge,now()+interval '1 minute');
  BEGIN
    PERFORM redeem_pickup(actor,grant_uuid,parcel,other_site,challenge,cmd,request_sha);
    RAISE EXCEPTION 'cross_site_allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  seq := redeem_pickup(actor,grant_uuid,parcel,site,challenge,cmd,request_sha);
  IF seq<>2 OR redeem_pickup(actor,grant_uuid,parcel,site,challenge,cmd,request_sha)<>seq
      OR (SELECT count(*) FROM custody_events WHERE parcel_id=parcel)<>1
    THEN RAISE EXCEPTION 'custody_retry_failed'; END IF;
  BEGIN
    PERFORM redeem_pickup(actor,grant_uuid,parcel,site,challenge,gen_random_uuid(),request_sha);
    RAISE EXCEPTION 'handover_reuse_allowed';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  UPDATE role_grants SET revoked_at=clock_timestamp() WHERE id=grant_uuid;
  BEGIN
    PERFORM redeem_pickup(actor,grant_uuid,parcel,site,challenge,cmd,request_sha);
    RAISE EXCEPTION 'revoked_operator_allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
CREATE ROLE lab_untrusted NOLOGIN;
SET ROLE lab_untrusted;
DO $$ BEGIN
  BEGIN
    PERFORM 1 FROM shopsure_auth.session;
    RAISE EXCEPTION 'untrusted_session_read_allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM 1 FROM ss_next.orders;
    RAISE EXCEPTION 'untrusted_order_read_allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;
\echo PASS receipt idempotency, callback-only denial, expiry, late funds, cross-site denial, replay and revocation
