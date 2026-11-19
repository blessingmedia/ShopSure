-- PROPOSAL — DO NOT APPLY. Optional features activate only after their policy gates.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL search_path=ss_next,pg_catalog;
CREATE TABLE wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject_id uuid NOT NULL REFERENCES subjects,
  name label NOT NULL, UNIQUE(subject_id,name)
);
CREATE TABLE wishlist_items (
  wishlist_id uuid NOT NULL REFERENCES wishlists ON DELETE CASCADE, product_id uuid NOT NULL REFERENCES products,
  added_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(wishlist_id,product_id)
);
CREATE TABLE collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), retailer_id uuid REFERENCES retailers,
  slug label NOT NULL, title label NOT NULL, published boolean NOT NULL DEFAULT false,
  UNIQUE NULLS NOT DISTINCT(retailer_id,slug)
);
CREATE TABLE collection_items (
  collection_id uuid NOT NULL REFERENCES collections ON DELETE CASCADE, product_id uuid NOT NULL REFERENCES products,
  position integer NOT NULL CHECK (position>=0), PRIMARY KEY(collection_id,product_id), UNIQUE(collection_id,position)
);
CREATE TABLE outfits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES subjects,
  title label NOT NULL, visibility text NOT NULL CHECK (visibility IN ('private','review','published')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE outfit_items (
  outfit_id uuid NOT NULL REFERENCES outfits ON DELETE CASCADE, variant_id uuid NOT NULL REFERENCES variants,
  slot label NOT NULL, PRIMARY KEY(outfit_id,slot)
);
CREATE TABLE preferences (
  subject_id uuid NOT NULL REFERENCES subjects, category_id uuid NOT NULL REFERENCES categories,
  strength smallint NOT NULL CHECK (strength BETWEEN -1 AND 1), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(subject_id,category_id)
);
CREATE TABLE lens_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject_id uuid NOT NULL REFERENCES subjects,
  asset_id uuid, asset_class text NOT NULL DEFAULT 'lens' CHECK (asset_class='lens'),
  request_key uuid NOT NULL, model_version label NOT NULL,
  state text NOT NULL CHECK (state IN ('queued','ready','failed','purged')), expires_at timestamptz NOT NULL,
  FOREIGN KEY(subject_id,asset_id,asset_class) REFERENCES assets(owner_id,id,class),
  UNIQUE(subject_id,request_key)
);
CREATE TABLE lens_matches (
  request_id uuid NOT NULL REFERENCES lens_requests ON DELETE CASCADE, product_id uuid NOT NULL REFERENCES products,
  rank integer NOT NULL CHECK (rank>0), PRIMARY KEY(request_id,product_id), UNIQUE(request_id,rank)
);
CREATE TABLE customer_reviews (
  order_line_id uuid PRIMARY KEY REFERENCES order_lines, stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  body text CHECK (length(body)<=2000), state text NOT NULL CHECK (state IN ('submitted','published','hidden')),
  submitted_at timestamptz NOT NULL DEFAULT now(), moderated_by uuid REFERENCES subjects
);
CREATE TABLE support_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), requester_id uuid NOT NULL REFERENCES subjects,
  order_id uuid, assignee_id uuid REFERENCES subjects,
  state text NOT NULL CHECK (state IN ('open','in_progress','resolved','closed')),
  topic label NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(order_id,requester_id) REFERENCES orders(id,subject_id)
);
CREATE TABLE support_events (
  case_id uuid NOT NULL REFERENCES support_cases, sequence bigint NOT NULL CHECK (sequence>0),
  actor_id uuid NOT NULL REFERENCES subjects, visibility text NOT NULL CHECK (visibility IN ('requester','staff')),
  body_cipher bytea NOT NULL, asset_id uuid,
  asset_class text NOT NULL DEFAULT 'support' CHECK (asset_class='support'),
  at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(asset_id,asset_class,case_id,visibility) REFERENCES assets(id,class,case_scope_id,support_visibility),
  PRIMARY KEY(case_id,sequence)
);
CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid REFERENCES subjects,
  actor_grant_id uuid REFERENCES role_grants, kind label NOT NULL, subject_type label NOT NULL,
  subject_key label NOT NULL, correlation_id uuid NOT NULL, reason label NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind label NOT NULL, dedup_key label NOT NULL,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object' AND octet_length(payload::text)<=4096),
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','leased','done','dead')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts>=0), run_after timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz, lease_token uuid, last_error_code label, finished_at timestamptz,
  CHECK ((state='leased' AND lease_until IS NOT NULL AND lease_token IS NOT NULL)
      OR (state<>'leased' AND lease_until IS NULL AND lease_token IS NULL)),
  UNIQUE(kind,dedup_key)
);
CREATE TABLE legacy_links (
  entity text NOT NULL CHECK (entity IN ('retailer','site','product','variant','order','audit')),
  legacy_key label NOT NULL, target_id uuid NOT NULL, source_digest sha256 NOT NULL,
  witnessed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(entity,legacy_key), UNIQUE(entity,target_id)
);
CREATE INDEX wishlist_recent ON wishlist_items(wishlist_id,added_at DESC,product_id);
CREATE INDEX outfits_owner_recent ON outfits(owner_id,updated_at DESC,id DESC);
CREATE INDEX lens_expiry ON lens_requests(expires_at,id) WHERE state<>'purged';
CREATE INDEX support_queue ON support_cases(state,updated_at,id);
CREATE INDEX support_customer ON support_cases(requester_id,updated_at DESC,id DESC);
CREATE INDEX audit_subject_timeline ON audit_events(subject_type,subject_key,at DESC,id DESC);
CREATE INDEX jobs_due ON jobs(run_after,id) WHERE state='queued';
CREATE INDEX jobs_lease_due ON jobs(lease_until,id) WHERE state='leased';
COMMIT;
