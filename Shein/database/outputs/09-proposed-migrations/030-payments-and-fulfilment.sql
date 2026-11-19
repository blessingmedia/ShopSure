-- PROPOSAL — DO NOT APPLY. Provider and fulfilment contracts require sandbox proof.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL search_path=ss_next,pg_catalog;
CREATE TABLE payment_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider text NOT NULL CHECK (provider='paynow'),
  environment text NOT NULL CHECK (environment IN ('sandbox','live')), currency currency_code NOT NULL,
  secret_alias label NOT NULL UNIQUE, active boolean NOT NULL DEFAULT false, UNIQUE(id,currency)
);
CREATE TABLE payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL, account_id uuid NOT NULL,
  currency currency_code NOT NULL, amount_minor minor NOT NULL CHECK (amount_minor>0),
  trace text NOT NULL CHECK (trace ~ '^[0-9a-f]{32}$'), provider_reference label,
  poll_locator_cipher bytea, browser_locator_cipher bytea,
  state text NOT NULL CHECK (state IN ('queued','unknown','pending','terminal_no_funds','received')),
  next_poll_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(order_id,currency,amount_minor) REFERENCES orders(id,currency,total_minor),
  FOREIGN KEY(account_id,currency) REFERENCES payment_accounts(id,currency),
  UNIQUE(account_id,trace), UNIQUE(account_id,provider_reference), UNIQUE(id,account_id),
  UNIQUE(id,order_id,currency,amount_minor)
);
CREATE UNIQUE INDEX payment_one_open_attempt ON payment_attempts(order_id)
  WHERE state IN ('queued','unknown','pending');
CREATE INDEX payment_reconcile_due ON payment_attempts(next_poll_at,id)
  WHERE state IN ('queued','unknown','pending');
CREATE TABLE payment_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), attempt_id uuid NOT NULL, account_id uuid NOT NULL,
  source text NOT NULL CHECK (source IN ('callback','poll','statement')),
  digest sha256 NOT NULL, provider_status label NOT NULL, provider_reference label,
  amount_minor minor, verified_currency currency_code, observed_at timestamptz NOT NULL DEFAULT now(),
  CHECK (source<>'callback' OR verified_currency IS NULL),
  FOREIGN KEY(attempt_id,account_id) REFERENCES payment_attempts(id,account_id),
  UNIQUE(attempt_id,source,digest), UNIQUE(attempt_id,id)
);
CREATE TABLE receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), attempt_id uuid NOT NULL UNIQUE,
  order_id uuid NOT NULL, currency currency_code NOT NULL, amount_minor minor NOT NULL,
  observation_id uuid NOT NULL, applied boolean NOT NULL, confirmed_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(attempt_id,order_id,currency,amount_minor) REFERENCES payment_attempts(id,order_id,currency,amount_minor),
  FOREIGN KEY(attempt_id,observation_id) REFERENCES payment_observations(attempt_id,id),
  UNIQUE(id,order_id,currency)
);
CREATE UNIQUE INDEX receipts_one_applied ON receipts(order_id) WHERE applied;
CREATE TABLE refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), receipt_id uuid NOT NULL, order_id uuid NOT NULL,
  currency currency_code NOT NULL, amount_minor minor NOT NULL CHECK (amount_minor>0),
  request_key uuid NOT NULL, requested_by uuid NOT NULL REFERENCES subjects,
  approved_by uuid REFERENCES subjects, external_reference label UNIQUE, reason label NOT NULL,
  state text NOT NULL CHECK (state IN ('requested','approved','unknown','confirmed','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(receipt_id,order_id,currency) REFERENCES receipts(id,order_id,currency),
  CHECK (approved_by IS NULL OR approved_by<>requested_by),
  CHECK (state NOT IN ('approved','unknown','confirmed') OR approved_by IS NOT NULL),
  CHECK (state<>'confirmed' OR external_reference IS NOT NULL),
  UNIQUE(receipt_id,request_key)
);
CREATE TABLE ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), retailer_id uuid REFERENCES retailers, currency currency_code NOT NULL,
  kind text NOT NULL CHECK (kind IN ('provider_clearing','cash','customer_funds','refund_payable','retailer_payable','platform_revenue','tax_payable','delivery_revenue','expense','suspense')),
  CHECK ((kind='retailer_payable')=(retailer_id IS NOT NULL)),
  UNIQUE NULLS NOT DISTINCT(currency,kind,retailer_id), UNIQUE(id,currency)
);
CREATE TABLE ledger_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid,
  currency currency_code NOT NULL, source_kind text NOT NULL
    CHECK (source_kind IN ('receipt','refund','earning','settlement','reversal','provider_statement')),
  source_key label NOT NULL, actor_id uuid REFERENCES subjects, booked_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(order_id,currency) REFERENCES orders(id,currency),
  UNIQUE(currency,source_kind,source_key), UNIQUE(id,currency)
);
CREATE TABLE ledger_transfers (
  event_id uuid NOT NULL, sequence smallint NOT NULL CHECK (sequence>0),
  currency currency_code NOT NULL, debit_id uuid NOT NULL, credit_id uuid NOT NULL,
  amount_minor minor NOT NULL CHECK (amount_minor>0), CHECK (debit_id<>credit_id),
  FOREIGN KEY(event_id,currency) REFERENCES ledger_events(id,currency),
  FOREIGN KEY(debit_id,currency) REFERENCES ledger_accounts(id,currency),
  FOREIGN KEY(credit_id,currency) REFERENCES ledger_accounts(id,currency), PRIMARY KEY(event_id,sequence)
);
CREATE INDEX ledger_debit_activity ON ledger_transfers(debit_id,event_id);
CREATE INDEX ledger_credit_activity ON ledger_transfers(credit_id,event_id);
CREATE TABLE settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), retailer_id uuid NOT NULL REFERENCES retailers,
  currency currency_code NOT NULL, request_key uuid NOT NULL, amount_minor minor NOT NULL CHECK (amount_minor>0),
  state text NOT NULL CHECK (state IN ('proposed','approved','unknown','confirmed','rejected')),
  requested_by uuid NOT NULL REFERENCES subjects, approved_by uuid REFERENCES subjects,
  bank_reference label UNIQUE, created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (approved_by IS NULL OR approved_by<>requested_by),
  CHECK (state NOT IN ('approved','unknown','confirmed') OR approved_by IS NOT NULL),
  CHECK (state<>'confirmed' OR bank_reference IS NOT NULL),
  UNIQUE(retailer_id,currency,request_key), UNIQUE(id,retailer_id,currency)
);
CREATE TABLE settlement_items (
  settlement_id uuid NOT NULL, retailer_id uuid NOT NULL, currency currency_code NOT NULL,
  order_id uuid NOT NULL UNIQUE, amount_minor minor NOT NULL CHECK (amount_minor>0),
  FOREIGN KEY(settlement_id,retailer_id,currency) REFERENCES settlements(id,retailer_id,currency),
  FOREIGN KEY(order_id,retailer_id,currency) REFERENCES orders(id,retailer_id,currency),
  PRIMARY KEY(settlement_id,order_id)
);
CREATE TABLE parcels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders,
  tracking_code label NOT NULL UNIQUE, site_id uuid REFERENCES pickup_sites, bin_code label,
  state text NOT NULL CHECK (state IN ('packing','handed_to_courier','at_site','out_for_delivery','released','exception','returning','returned')),
  revision bigint NOT NULL DEFAULT 1 CHECK (revision>0), updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(site_id,bin_code) REFERENCES bins(site_id,code),
  CHECK (bin_code IS NULL OR site_id IS NOT NULL), UNIQUE(order_id,id), UNIQUE(id,site_id)
);
CREATE TABLE parcel_lines (
  order_id uuid NOT NULL, parcel_id uuid NOT NULL, line_id uuid NOT NULL,
  qty integer NOT NULL CHECK (qty>0),
  FOREIGN KEY(order_id,parcel_id) REFERENCES parcels(order_id,id),
  FOREIGN KEY(order_id,line_id) REFERENCES order_lines(order_id,id),
  PRIMARY KEY(parcel_id,line_id), UNIQUE(order_id,parcel_id,line_id)
);
CREATE TABLE parcel_allocations (
  order_id uuid NOT NULL, parcel_id uuid NOT NULL, line_id uuid NOT NULL, reservation_id uuid NOT NULL,
  quantity integer NOT NULL CHECK (quantity>0), dispatched_at timestamptz,
  FOREIGN KEY(order_id,parcel_id,line_id) REFERENCES parcel_lines(order_id,parcel_id,line_id),
  FOREIGN KEY(order_id,line_id,reservation_id) REFERENCES reservations(order_id,line_id,id),
  PRIMARY KEY(parcel_id,line_id,reservation_id)
);
CREATE TABLE courier_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parcel_id uuid NOT NULL REFERENCES parcels,
  grant_id uuid NOT NULL, provider_id uuid NOT NULL REFERENCES logistics_providers,
  assigned_by uuid NOT NULL REFERENCES subjects, at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz,
  FOREIGN KEY(grant_id,provider_id) REFERENCES role_grants(id,provider_id),
  CHECK (ended_at IS NULL OR ended_at>=at), UNIQUE(parcel_id,id)
);
CREATE UNIQUE INDEX courier_one_current ON courier_assignments(parcel_id) WHERE ended_at IS NULL;
CREATE INDEX courier_queue ON courier_assignments(grant_id,at,id) WHERE ended_at IS NULL;
CREATE TABLE custody_events (
  parcel_id uuid NOT NULL REFERENCES parcels, sequence bigint NOT NULL CHECK (sequence>0),
  actor_id uuid NOT NULL REFERENCES subjects, state_from label NOT NULL, state_to label NOT NULL,
  site_id uuid REFERENCES pickup_sites, assignment_id uuid,
  command_key uuid NOT NULL, request_digest sha256 NOT NULL, reason label NOT NULL, at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(parcel_id,assignment_id) REFERENCES courier_assignments(parcel_id,id),
  PRIMARY KEY(parcel_id,sequence), UNIQUE(parcel_id,command_key)
);
CREATE TABLE handover_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parcel_id uuid NOT NULL, site_id uuid NOT NULL,
  digest sha256 NOT NULL UNIQUE, issued_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
  revoked_at timestamptz, used_sequence bigint,
  CHECK (expires_at>issued_at), CHECK (revoked_at IS NULL OR used_sequence IS NULL),
  FOREIGN KEY(parcel_id,site_id) REFERENCES parcels(id,site_id),
  FOREIGN KEY(parcel_id,used_sequence) REFERENCES custody_events(parcel_id,sequence),
  UNIQUE(parcel_id,used_sequence)
);
CREATE UNIQUE INDEX handover_one_outstanding ON handover_challenges(parcel_id)
  WHERE revoked_at IS NULL AND used_sequence IS NULL;
CREATE TABLE returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders,
  request_key uuid NOT NULL, reason label NOT NULL,
  state text NOT NULL CHECK (state IN ('requested','authorised','received','rejected','resolved')),
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(order_id,request_key), UNIQUE(id,order_id)
);
CREATE TABLE return_lines (
  return_id uuid NOT NULL, order_id uuid NOT NULL, line_id uuid NOT NULL,
  qty integer NOT NULL CHECK (qty>0), disposition text CHECK (disposition IN ('resellable','disposed','quarantined')),
  FOREIGN KEY(return_id,order_id) REFERENCES returns(id,order_id),
  FOREIGN KEY(order_id,line_id) REFERENCES order_lines(order_id,id), PRIMARY KEY(return_id,line_id)
);
CREATE INDEX parcel_order ON parcels(order_id,id);
CREATE INDEX parcel_site_queue ON parcels(site_id,updated_at,id) WHERE state IN ('at_site','exception');
CREATE INDEX refunds_by_receipt ON refunds(receipt_id,state);
CREATE INDEX settlement_retailer_queue ON settlements(retailer_id,currency,state,created_at,id);
COMMIT;
