-- PROPOSAL — DO NOT APPLY. Transaction kernels for synthetic QA.
-- Invoker functions are callable only by trusted server roles after reviewed grants.
BEGIN;
SET LOCAL search_path=ss_next,pg_catalog;

CREATE FUNCTION check_order_total() RETURNS trigger LANGUAGE plpgsql
SET search_path=ss_next,pg_catalog AS $$
DECLARE target uuid; header orders%ROWTYPE; total numeric; n bigint;
BEGIN
  IF TG_TABLE_NAME='orders' THEN target := NEW.id;
  ELSE target := NEW.order_id; END IF;
  SELECT * INTO STRICT header FROM orders WHERE id=target;
  SELECT count(*),sum(line_minor) INTO n,total FROM order_lines WHERE order_id=target;
  IF n=0 OR n>20 OR header.total_minor<>total+header.delivery_minor THEN
    RAISE EXCEPTION 'order_total_mismatch' USING ERRCODE='23514';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM order_destinations WHERE order_id=target) THEN
    RAISE EXCEPTION 'order_destination_missing' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER order_header_total AFTER INSERT ON orders
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_order_total();
CREATE CONSTRAINT TRIGGER order_line_total AFTER INSERT ON order_lines
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_order_total();
ALTER TABLE order_lines ADD CONSTRAINT positive_sealed_line CHECK (line_minor>0);

CREATE FUNCTION guard_order_snapshot() RETURNS trigger LANGUAGE plpgsql
SET search_path=ss_next,pg_catalog AS $$
BEGIN
  IF TG_TABLE_NAME='orders' AND TG_OP='UPDATE' THEN
    IF (to_jsonb(NEW)-'state'-'reserve_until') = (to_jsonb(OLD)-'state'-'reserve_until') THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'sealed_order_snapshot' USING ERRCODE='23514';
END $$;
CREATE TRIGGER order_snapshot_guard BEFORE UPDATE OR DELETE ON orders
  FOR EACH ROW EXECUTE FUNCTION guard_order_snapshot();
CREATE TRIGGER order_line_snapshot_guard BEFORE UPDATE OR DELETE ON order_lines
  FOR EACH ROW EXECUTE FUNCTION guard_order_snapshot();

CREATE FUNCTION guard_order_destination() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,ss_next,pg_temp AS $$
DECLARE selected_site uuid;
BEGIN
  IF TG_OP='INSERT' THEN
    SELECT q.pickup_site_id INTO STRICT selected_site
      FROM orders o JOIN checkout_quotes q ON q.id=o.quote_id WHERE o.id=NEW.order_id;
    IF selected_site IS NOT DISTINCT FROM NEW.site_id THEN RETURN NEW; END IF;
  ELSIF TG_OP='UPDATE' THEN
    IF (to_jsonb(NEW)-'route_cipher')=(to_jsonb(OLD)-'route_cipher') AND NEW.route_cipher IS NULL
    THEN RETURN NEW; END IF;
  END IF;
  RAISE EXCEPTION 'sealed_order_destination' USING ERRCODE='23514';
END $$;
CREATE TRIGGER order_destination_snapshot_guard BEFORE INSERT OR UPDATE OR DELETE ON order_destinations
  FOR EACH ROW EXECUTE FUNCTION guard_order_destination();

CREATE FUNCTION reserve_line(p_order uuid,p_line uuid,p_location uuid,p_quantity integer)
RETURNS uuid LANGUAGE plpgsql SET search_path=ss_next,pg_catalog AS $$
DECLARE header orders%ROWTYPE; item order_lines%ROWTYPE; prior reservations%ROWTYPE; result uuid;
BEGIN
  SELECT * INTO STRICT header FROM orders WHERE id=p_order FOR UPDATE;
  SELECT * INTO STRICT item FROM order_lines WHERE order_id=p_order AND id=p_line;
  SELECT * INTO prior FROM reservations WHERE order_id=p_order AND line_id=p_line AND location_id=p_location;
  IF FOUND THEN
    IF prior.quantity IS DISTINCT FROM p_quantity THEN
      RAISE EXCEPTION 'reservation_payload_changed' USING ERRCODE='23514';
    END IF;
    RETURN prior.id;
  END IF;
  IF p_quantity IS NULL OR p_quantity<=0 OR header.state<>'pending_payment'
      OR header.reserve_until<=clock_timestamp()
      OR p_quantity+coalesce((SELECT sum(quantity) FROM reservations WHERE order_id=p_order AND line_id=p_line),0)>item.quantity
  THEN RAISE EXCEPTION 'reservation_ineligible' USING ERRCODE='23514'; END IF;
  UPDATE stock SET reserved=reserved+p_quantity
    WHERE variant_id=item.variant_id AND location_id=p_location
      AND on_hand-reserved-allocated>=p_quantity;
  IF NOT FOUND THEN RAISE EXCEPTION 'stock_unavailable' USING ERRCODE='P0001'; END IF;
  INSERT INTO reservations(order_id,line_id,variant_id,location_id,quantity,state)
    VALUES(p_order,p_line,item.variant_id,p_location,p_quantity,'held') RETURNING id INTO result;
  INSERT INTO stock_movements(variant_id,location_id,reservation_id,command_key,phase,reserved_delta,reason)
    VALUES(item.variant_id,p_location,result,result,'reserve',p_quantity,'checkout');
  RETURN result;
END $$;

CREATE FUNCTION settle_holds(p_order uuid,p_allocate boolean) RETURNS void LANGUAGE plpgsql
SET search_path=ss_next,pg_catalog AS $$
DECLARE held reservations%ROWTYPE;
BEGIN
  -- Parent order must already be locked. This helper has no worker-facing grant.
  FOR held IN SELECT * FROM reservations WHERE order_id=p_order AND state='held'
    ORDER BY variant_id,location_id,id FOR UPDATE
  LOOP
    UPDATE stock SET reserved=reserved-held.quantity,
      allocated=allocated+CASE WHEN p_allocate THEN held.quantity ELSE 0 END
      WHERE variant_id=held.variant_id AND location_id=held.location_id;
    UPDATE reservations SET state=CASE WHEN p_allocate THEN 'allocated' ELSE 'released' END WHERE id=held.id;
    INSERT INTO stock_movements(variant_id,location_id,reservation_id,command_key,phase,reserved_delta,allocated_delta,reason)
      VALUES(held.variant_id,held.location_id,held.id,held.id,CASE WHEN p_allocate THEN 'allocate' ELSE 'release' END,
        -held.quantity,CASE WHEN p_allocate THEN held.quantity ELSE 0 END,'payment resolution');
  END LOOP;
  UPDATE promotion_uses SET state=CASE WHEN p_allocate THEN 'used' ELSE 'released' END
    WHERE order_id=p_order AND state='held';
END $$;

CREATE FUNCTION expire_order(p_order uuid) RETURNS boolean LANGUAGE plpgsql
SET search_path=ss_next,pg_catalog AS $$
DECLARE header orders%ROWTYPE;
BEGIN
  SELECT * INTO STRICT header FROM orders WHERE id=p_order FOR UPDATE;
  IF header.state<>'pending_payment' OR header.reserve_until>clock_timestamp() THEN RETURN false; END IF;
  PERFORM settle_holds(p_order,false);
  UPDATE orders SET state='expired' WHERE id=p_order;
  INSERT INTO order_events(order_id,revision,state,reason)
    SELECT p_order,coalesce(max(revision),0)+1,'expired','reservation expiry' FROM order_events WHERE order_id=p_order;
  RETURN true;
END $$;

CREATE FUNCTION record_receipt(p_attempt uuid,p_observation uuid) RETURNS uuid LANGUAGE plpgsql
SET search_path=ss_next,pg_catalog AS $$
DECLARE attempt payment_attempts%ROWTYPE; header orders%ROWTYPE; evidence payment_observations%ROWTYPE;
  result uuid; apply_payment boolean; event_id uuid; debit uuid; credit uuid; decision_time timestamptz;
BEGIN
  SELECT * INTO STRICT attempt FROM payment_attempts WHERE id=p_attempt;
  SELECT * INTO STRICT header FROM orders WHERE id=attempt.order_id FOR UPDATE;
  SELECT * INTO STRICT attempt FROM payment_attempts WHERE id=p_attempt FOR UPDATE;
  SELECT * INTO STRICT evidence FROM payment_observations WHERE attempt_id=p_attempt AND id=p_observation;
  IF evidence.source NOT IN ('poll','statement') OR evidence.provider_status<>'funds_verified'
      OR evidence.amount_minor IS DISTINCT FROM attempt.amount_minor OR attempt.provider_reference IS NULL
      OR evidence.verified_currency IS DISTINCT FROM attempt.currency
      OR evidence.provider_reference IS DISTINCT FROM attempt.provider_reference
  THEN RAISE EXCEPTION 'receipt_evidence_mismatch' USING ERRCODE='23514'; END IF;
  SELECT id INTO result FROM receipts WHERE attempt_id=p_attempt;
  IF FOUND THEN RETURN result; END IF;
  decision_time := clock_timestamp();
  apply_payment := header.state='pending_payment' AND header.reserve_until>decision_time
    AND NOT EXISTS (
      SELECT 1 FROM order_lines l WHERE l.order_id=header.id AND l.quantity<>coalesce(
       (SELECT sum(r.quantity) FROM reservations r WHERE r.order_id=header.id AND r.line_id=l.id AND r.state='held'),0)
    );
  IF apply_payment THEN
    PERFORM settle_holds(header.id,true);
    UPDATE orders SET state='confirmed' WHERE id=header.id;
    INSERT INTO order_events(order_id,revision,state,reason)
      SELECT header.id,coalesce(max(revision),0)+1,'confirmed','verified payment' FROM order_events WHERE order_id=header.id;
  ELSIF header.state='pending_payment' THEN
    IF header.reserve_until<=decision_time THEN
      PERFORM expire_order(header.id);
    ELSE
      PERFORM settle_holds(header.id,false);
      UPDATE orders SET state='cancelled' WHERE id=header.id;
      INSERT INTO order_events(order_id,revision,state,reason)
        SELECT header.id,coalesce(max(revision),0)+1,'cancelled','verified funds without complete stock'
        FROM order_events WHERE order_id=header.id;
    END IF;
  END IF;
  INSERT INTO receipts(attempt_id,order_id,currency,amount_minor,observation_id,applied)
    VALUES(attempt.id,header.id,header.currency,attempt.amount_minor,evidence.id,apply_payment) RETURNING id INTO result;
  SELECT id INTO STRICT debit FROM ledger_accounts WHERE currency=header.currency AND kind='provider_clearing';
  SELECT id INTO STRICT credit FROM ledger_accounts WHERE currency=header.currency AND
    kind=CASE WHEN apply_payment THEN 'customer_funds' ELSE 'suspense' END;
  INSERT INTO ledger_events(order_id,currency,source_kind,source_key)
    VALUES(header.id,header.currency,'receipt',result::text) RETURNING id INTO event_id;
  INSERT INTO ledger_transfers VALUES(event_id,1,header.currency,debit,credit,attempt.amount_minor);
  UPDATE payment_attempts SET state='received' WHERE id=attempt.id;
  IF NOT apply_payment THEN
    INSERT INTO jobs(kind,dedup_key,payload)
      VALUES('payment_exception',result::text,jsonb_build_object('receipt_id',result));
  END IF;
  RETURN result;
END $$;

CREATE FUNCTION redeem_pickup(p_subject uuid,p_grant uuid,p_parcel uuid,p_site uuid,
 p_digest sha256,p_key uuid,p_request sha256) RETURNS bigint LANGUAGE plpgsql
SET search_path=ss_next,pg_catalog AS $$
DECLARE parcel parcels%ROWTYPE; challenge handover_challenges%ROWTYPE;
  prior custody_events%ROWTYPE; next_revision bigint; parent_order uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM role_grants WHERE id=p_grant AND subject_id=p_subject
    AND site_id=p_site AND role='pickup_operator' AND revoked_at IS NULL FOR SHARE)
  THEN RAISE EXCEPTION 'pickup_forbidden' USING ERRCODE='42501'; END IF;
  SELECT order_id INTO STRICT parent_order FROM parcels WHERE id=p_parcel AND site_id=p_site;
  PERFORM 1 FROM orders WHERE id=parent_order AND state IN ('confirmed','closed') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_confirmed' USING ERRCODE='23514'; END IF;
  PERFORM 1 FROM order_destinations WHERE order_id=parent_order AND site_id=p_site FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'pickup_destination_mismatch' USING ERRCODE='23514'; END IF;
  SELECT * INTO STRICT parcel FROM parcels
    WHERE id=p_parcel AND order_id=parent_order AND site_id=p_site FOR UPDATE;
  SELECT * INTO prior FROM custody_events WHERE parcel_id=p_parcel AND command_key=p_key;
  IF FOUND THEN
    IF prior.request_digest IS DISTINCT FROM p_request OR prior.actor_id<>p_subject OR prior.state_to<>'released' THEN
      RAISE EXCEPTION 'handover_payload_changed' USING ERRCODE='23514';
    END IF;
    RETURN prior.sequence;
  END IF;
  SELECT * INTO STRICT challenge FROM handover_challenges
    WHERE parcel_id=p_parcel AND site_id=p_site AND digest=p_digest FOR UPDATE;
  IF parcel.state<>'at_site' OR challenge.revoked_at IS NOT NULL OR challenge.used_sequence IS NOT NULL
    OR challenge.expires_at<=clock_timestamp()
  THEN RAISE EXCEPTION 'handover_not_available' USING ERRCODE='23514'; END IF;
  next_revision := parcel.revision+1;
  INSERT INTO custody_events(parcel_id,sequence,actor_id,state_from,state_to,site_id,command_key,request_digest,reason)
    VALUES(p_parcel,next_revision,p_subject,'at_site','released',p_site,p_key,p_request,'verified pickup');
  UPDATE handover_challenges SET used_sequence=next_revision WHERE id=challenge.id;
  UPDATE parcels SET state='released',revision=next_revision,bin_code=NULL,updated_at=clock_timestamp() WHERE id=p_parcel;
  RETURN next_revision;
END $$;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA ss_next FROM PUBLIC;
COMMIT;
