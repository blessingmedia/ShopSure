-- Shadow foundation revision 2 (replaces proposed 010). Requires release approval.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
CREATE SCHEMA ss_next;
REVOKE ALL ON SCHEMA ss_next FROM PUBLIC;
SET LOCAL search_path=ss_next,pg_catalog;
CREATE DOMAIN currency_code AS text CHECK (VALUE IN ('USD','ZWG'));
CREATE DOMAIN minor AS bigint CHECK (VALUE BETWEEN 0 AND 1000000000000);
CREATE DOMAIN label AS text CHECK (length(btrim(VALUE)) BETWEEN 1 AND 300);
CREATE DOMAIN sha256 AS bytea CHECK (octet_length(VALUE)=32);

CREATE TABLE subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The unique constraint indexes the external Better Auth text ID.
  -- Cross-schema enforcement is deferred while the shadow is inert.
  auth_user_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  detached_at timestamptz,
  CHECK (detached_at IS NULL OR auth_user_id IS NULL)
);
CREATE TABLE profiles (
  subject_id uuid PRIMARY KEY REFERENCES subjects ON DELETE CASCADE,
  display_name label, locale text NOT NULL DEFAULT 'en-ZW', phone_cipher bytea,
  notification_mask smallint NOT NULL DEFAULT 0 CHECK (notification_mask BETWEEN 0 AND 7)
);
CREATE TABLE consent_events (
  subject_id uuid NOT NULL REFERENCES subjects,
  purpose text NOT NULL CHECK (purpose IN ('personalisation','analytics','lens')),
  version bigint NOT NULL CHECK (version>0),
  policy label NOT NULL, granted boolean NOT NULL, at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(subject_id,purpose,version)
);
CREATE TABLE addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject_id uuid NOT NULL REFERENCES subjects,
  alias label NOT NULL, address_cipher bytea, region_code label NOT NULL, retired_at timestamptz,
  CHECK (retired_at IS NOT NULL OR address_cipher IS NOT NULL),
  UNIQUE(subject_id,id)
);
CREATE TABLE retailers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trading_name label NOT NULL, legal_name label NOT NULL,
  state text NOT NULL CHECK (state IN ('pending','approved','suspended','closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE logistics_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name label NOT NULL, active boolean NOT NULL DEFAULT false
);
CREATE TABLE locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name label NOT NULL,
  kind text NOT NULL CHECK (kind IN ('retailer_stock','pickup','hub')),
  retailer_id uuid REFERENCES retailers, region_code label NOT NULL,
  public_address label, active boolean NOT NULL DEFAULT false,
  CHECK ((kind='retailer_stock')=(retailer_id IS NOT NULL)),
  UNIQUE(retailer_id,id), UNIQUE(id,kind)
);
CREATE TABLE pickup_sites (
  location_id uuid PRIMARY KEY, kind text NOT NULL DEFAULT 'pickup' CHECK (kind='pickup'),
  FOREIGN KEY(location_id,kind) REFERENCES locations(id,kind)
);
CREATE TABLE bins (
  site_id uuid NOT NULL REFERENCES pickup_sites, code label NOT NULL, active boolean NOT NULL DEFAULT true,
  PRIMARY KEY(site_id,code)
);
CREATE TABLE role_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject_id uuid NOT NULL REFERENCES subjects,
  role text NOT NULL CHECK (role IN ('customer','retailer_staff','retailer_manager','courier','pickup_operator','control','support','finance','admin','superadmin')),
  retailer_id uuid REFERENCES retailers, site_id uuid REFERENCES pickup_sites,
  provider_id uuid REFERENCES logistics_providers, granted_by uuid NOT NULL REFERENCES subjects,
  reason label NOT NULL, granted_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz,
  CHECK ((role IN ('retailer_staff','retailer_manager'))=(retailer_id IS NOT NULL)
     AND (role='pickup_operator')=(site_id IS NOT NULL) AND (role='courier')=(provider_id IS NOT NULL)),
  CHECK (revoked_at IS NULL OR revoked_at>=granted_at),
  UNIQUE(id,provider_id)
);
CREATE UNIQUE INDEX role_live_scope ON role_grants(subject_id,role,retailer_id,site_id,provider_id)
  NULLS NOT DISTINCT WHERE revoked_at IS NULL;
CREATE TABLE staff_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), token_digest sha256 NOT NULL UNIQUE,
  invited_email_digest sha256 NOT NULL, role text NOT NULL
    CHECK (role IN ('retailer_staff','retailer_manager','courier','pickup_operator','control','support','finance','admin')),
  retailer_id uuid REFERENCES retailers, site_id uuid REFERENCES pickup_sites, provider_id uuid REFERENCES logistics_providers,
  created_by uuid NOT NULL REFERENCES subjects, expires_at timestamptz NOT NULL,
  redeemed_grant_id uuid UNIQUE REFERENCES role_grants, revoked_at timestamptz,
  CHECK ((role IN ('retailer_staff','retailer_manager'))=(retailer_id IS NOT NULL)
     AND (role='pickup_operator')=(site_id IS NOT NULL) AND (role='courier')=(provider_id IS NOT NULL))
);
CREATE TABLE assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES subjects,
  retailer_id uuid REFERENCES retailers, store label, object_key label,
  digest sha256, mime label NOT NULL, bytes bigint NOT NULL CHECK (bytes BETWEEN 1 AND 104857600),
  width integer CHECK (width>0), height integer CHECK (height>0),
  class text NOT NULL CHECK (class IN ('catalogue','verification','return','support','lens','import')),
  state text NOT NULL CHECK (state IN ('staged','ready','quarantined','deleted')),
  created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz, hold_until timestamptz,
  case_scope_id uuid, support_visibility text CHECK (support_visibility IN ('staff','requester')),
  CHECK ((class='support')=(case_scope_id IS NOT NULL) AND (case_scope_id IS NULL)=(support_visibility IS NULL)),
  CHECK ((state='deleted' AND store IS NULL AND object_key IS NULL AND digest IS NULL)
      OR (state<>'deleted' AND store IS NOT NULL AND object_key IS NOT NULL AND digest IS NOT NULL)),
  CHECK ((width IS NULL)=(height IS NULL)), UNIQUE(store,object_key),
  UNIQUE(retailer_id,id,class), UNIQUE(owner_id,id,class), UNIQUE(id,class,case_scope_id,support_visibility)
);
CREATE TABLE retailer_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), retailer_id uuid NOT NULL REFERENCES retailers,
  reviewer_id uuid NOT NULL REFERENCES subjects,
  decision text NOT NULL CHECK (decision IN ('approved','rejected','suspended','reinstated')),
  reason label NOT NULL, terms_version label, evidence_id uuid, evidence_class text NOT NULL DEFAULT 'verification' CHECK (evidence_class='verification'),
  at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(retailer_id,evidence_id,evidence_class) REFERENCES assets(retailer_id,id,class)
);
CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid REFERENCES categories,
  slug label NOT NULL UNIQUE, name label NOT NULL, active boolean NOT NULL DEFAULT true,
  CHECK (id IS DISTINCT FROM parent_id)
);
CREATE TABLE brands (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name label NOT NULL UNIQUE);
CREATE TABLE colours (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name label NOT NULL UNIQUE);
CREATE TABLE sizes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), system label NOT NULL, code label NOT NULL,
  sort_order smallint NOT NULL DEFAULT 0, UNIQUE(system,code)
);
CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  retailer_id uuid NOT NULL REFERENCES retailers, brand_id uuid REFERENCES brands,
  category_id uuid NOT NULL REFERENCES categories, title label NOT NULL,
  description text NOT NULL DEFAULT '' CHECK (length(description)<=10000),
  attributes jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(attributes)='object' AND octet_length(attributes::text)<=4096),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','review','published','archived')),
  revision bigint NOT NULL DEFAULT 1 CHECK (revision>0),
  published_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (state<>'published' OR published_at IS NOT NULL),
  UNIQUE(retailer_id,id)
);
CREATE TABLE product_reviews (
  product_id uuid NOT NULL REFERENCES products, revision bigint NOT NULL CHECK (revision>0),
  reviewer_id uuid NOT NULL REFERENCES subjects, approved boolean NOT NULL, reason label NOT NULL,
  at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(product_id,revision)
);
CREATE TABLE variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  retailer_id uuid NOT NULL, product_id uuid NOT NULL, colour_id uuid REFERENCES colours,
  size_id uuid REFERENCES sizes, sku label NOT NULL CHECK (sku=upper(btrim(sku))),
  active boolean NOT NULL DEFAULT false,
  FOREIGN KEY(retailer_id,product_id) REFERENCES products(retailer_id,id),
  UNIQUE(retailer_id,sku), UNIQUE NULLS NOT DISTINCT(product_id,colour_id,size_id),
  UNIQUE(retailer_id,id), UNIQUE(product_id,id)
);
CREATE TABLE product_media (
  product_id uuid NOT NULL, retailer_id uuid NOT NULL, variant_id uuid,
  asset_id uuid NOT NULL, asset_class text NOT NULL DEFAULT 'catalogue' CHECK (asset_class='catalogue'),
  position smallint NOT NULL CHECK (position BETWEEN 0 AND 39), alt_text label NOT NULL,
  FOREIGN KEY(retailer_id,product_id) REFERENCES products(retailer_id,id),
  FOREIGN KEY(product_id,variant_id) REFERENCES variants(product_id,id),
  FOREIGN KEY(retailer_id,asset_id,asset_class) REFERENCES assets(retailer_id,id,class),
  UNIQUE NULLS NOT DISTINCT(product_id,variant_id,position),
  UNIQUE NULLS NOT DISTINCT(product_id,variant_id,asset_id)
);
CREATE TABLE import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), retailer_id uuid NOT NULL REFERENCES retailers,
  submitted_by uuid NOT NULL REFERENCES subjects, source_id uuid NOT NULL,
  source_class text NOT NULL DEFAULT 'import' CHECK (source_class='import'),
  request_key uuid NOT NULL, state text NOT NULL CHECK (state IN ('staged','validating','ready','publishing','complete','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(retailer_id,source_id,source_class) REFERENCES assets(retailer_id,id,class),
  UNIQUE(retailer_id,request_key), UNIQUE(id,retailer_id)
);
CREATE TABLE import_rows (
  job_id uuid NOT NULL, retailer_id uuid NOT NULL, line integer NOT NULL CHECK (line>0),
  source_digest sha256 NOT NULL, sku label, state text NOT NULL CHECK (state IN ('staged','invalid','valid','materialised')),
  error_code label, variant_id uuid, photo_id uuid, photo_class text NOT NULL DEFAULT 'catalogue' CHECK (photo_class='catalogue'),
  FOREIGN KEY(job_id,retailer_id) REFERENCES import_jobs(id,retailer_id),
  FOREIGN KEY(retailer_id,variant_id) REFERENCES variants(retailer_id,id),
  FOREIGN KEY(retailer_id,photo_id,photo_class) REFERENCES assets(retailer_id,id,class),
  CHECK ((state='materialised')=(variant_id IS NOT NULL)), PRIMARY KEY(job_id,line)
);
CREATE INDEX catalog_feed ON products(published_at DESC,id DESC) WHERE state='published';
CREATE INDEX catalog_category_feed ON products(category_id,published_at DESC,id DESC) WHERE state='published';
CREATE INDEX retailer_review_history ON retailer_reviews(retailer_id,at DESC,id DESC);
CREATE INDEX import_jobs_recent ON import_jobs(retailer_id,created_at DESC,id DESC);
COMMIT;
