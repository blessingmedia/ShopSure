-- PROPOSAL — DO NOT APPLY. Shadow orders only. Legacy writers stay authoritative initially.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL search_path=ss_next,pg_catalog;
CREATE TABLE markup_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), currency currency_code NOT NULL,
  policy_key label NOT NULL, version integer NOT NULL CHECK (version>0), flat_minor minor NOT NULL,
  basis_points integer NOT NULL CHECK (basis_points BETWEEN 0 AND 100000),
  approved_by uuid NOT NULL REFERENCES subjects, effective_at timestamptz NOT NULL,
  UNIQUE(currency,policy_key,version), UNIQUE(id,currency)
);
CREATE TABLE variant_prices (
  variant_id uuid NOT NULL REFERENCES variants, currency currency_code NOT NULL,
  version bigint NOT NULL CHECK (version>0), base_minor minor NOT NULL CHECK (base_minor>0),
  policy_id uuid NOT NULL, effective_at timestamptz NOT NULL,
  FOREIGN KEY(policy_id,currency) REFERENCES markup_policies(id,currency),
  PRIMARY KEY(variant_id,currency,version), UNIQUE(variant_id,currency,effective_at)
);
CREATE TABLE promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code label NOT NULL CHECK (code=upper(btrim(code))),
  currency currency_code NOT NULL, discount_minor minor NOT NULL CHECK (discount_minor>0),
  starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
  use_limit integer NOT NULL CHECK (use_limit>0), CHECK (ends_at>starts_at),
  UNIQUE(code,currency), UNIQUE(id,currency)
);
CREATE TABLE carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject_id uuid NOT NULL REFERENCES subjects,
  state text NOT NULL CHECK (state IN ('open','submitted','abandoned')),
  version bigint NOT NULL DEFAULT 1 CHECK (version>0), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(id,subject_id)
);
CREATE UNIQUE INDEX one_open_cart ON carts(subject_id) WHERE state='open';
CREATE TABLE cart_lines (
  cart_id uuid NOT NULL REFERENCES carts ON DELETE CASCADE, variant_id uuid NOT NULL REFERENCES variants,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  saved boolean NOT NULL DEFAULT false, PRIMARY KEY(cart_id,variant_id)
);
CREATE TABLE checkout_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cart_id uuid NOT NULL, subject_id uuid NOT NULL,
  cart_version bigint NOT NULL CHECK (cart_version>0), retailer_id uuid NOT NULL REFERENCES retailers,
  currency currency_code NOT NULL, delivery_method text NOT NULL CHECK (delivery_method IN ('pickup','courier')),
  pickup_site_id uuid REFERENCES pickup_sites, address_id uuid, promotion_id uuid,
  delivery_minor minor NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(cart_id,subject_id) REFERENCES carts(id,subject_id),
  FOREIGN KEY(subject_id,address_id) REFERENCES addresses(subject_id,id),
  FOREIGN KEY(promotion_id,currency) REFERENCES promotions(id,currency),
  CHECK ((delivery_method='pickup' AND pickup_site_id IS NOT NULL AND address_id IS NULL)
      OR (delivery_method='courier' AND pickup_site_id IS NULL AND address_id IS NOT NULL)),
  CHECK (expires_at>created_at), UNIQUE(id,retailer_id,currency), UNIQUE(id,subject_id),
  UNIQUE(id,subject_id,retailer_id,currency)
);
CREATE TABLE quote_lines (
  quote_id uuid NOT NULL, retailer_id uuid NOT NULL, currency currency_code NOT NULL,
  variant_id uuid NOT NULL, price_version bigint NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  base_minor minor NOT NULL, markup_minor minor NOT NULL, discount_minor minor NOT NULL,
  tax_minor minor NOT NULL DEFAULT 0,
  CHECK (discount_minor<=quantity*(base_minor+markup_minor)),
  FOREIGN KEY(quote_id,retailer_id,currency) REFERENCES checkout_quotes(id,retailer_id,currency) ON DELETE CASCADE,
  FOREIGN KEY(retailer_id,variant_id) REFERENCES variants(retailer_id,id),
  FOREIGN KEY(variant_id,currency,price_version) REFERENCES variant_prices(variant_id,currency,version),
  PRIMARY KEY(quote_id,variant_id)
);
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid NOT NULL UNIQUE,
  subject_id uuid NOT NULL REFERENCES subjects, retailer_id uuid NOT NULL REFERENCES retailers,
  currency currency_code NOT NULL, request_key uuid NOT NULL, request_digest sha256 NOT NULL,
  total_minor minor NOT NULL CHECK (total_minor>0), delivery_minor minor NOT NULL,
  state text NOT NULL CHECK (state IN ('pending_payment','confirmed','expired','cancelled','closed')),
  created_at timestamptz NOT NULL DEFAULT now(), reserve_until timestamptz NOT NULL,
  FOREIGN KEY(quote_id,subject_id,retailer_id,currency) REFERENCES checkout_quotes(id,subject_id,retailer_id,currency),
  CHECK (reserve_until>created_at), UNIQUE(subject_id,request_key),
  UNIQUE(id,retailer_id,currency), UNIQUE(id,currency), UNIQUE(id,subject_id), UNIQUE(id,currency,total_minor)
);
CREATE TABLE order_destinations (
  order_id uuid PRIMARY KEY REFERENCES orders, site_id uuid REFERENCES pickup_sites,
  region_code label, route_cipher bytea,
  CHECK ((site_id IS NOT NULL AND route_cipher IS NULL) OR (site_id IS NULL AND region_code IS NOT NULL))
);
CREATE TABLE order_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL, retailer_id uuid NOT NULL,
  currency currency_code NOT NULL, variant_id uuid NOT NULL, price_version bigint NOT NULL,
  title label NOT NULL, sku label NOT NULL, colour label, size label,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10), base_minor minor NOT NULL, markup_minor minor NOT NULL,
  discount_minor minor NOT NULL, tax_minor minor NOT NULL DEFAULT 0,
  CHECK (discount_minor<=quantity*(base_minor+markup_minor)),
  line_minor bigint GENERATED ALWAYS AS (quantity*(base_minor+markup_minor)-discount_minor+tax_minor) STORED,
  FOREIGN KEY(order_id,retailer_id,currency) REFERENCES orders(id,retailer_id,currency),
  FOREIGN KEY(retailer_id,variant_id) REFERENCES variants(retailer_id,id),
  FOREIGN KEY(variant_id,currency,price_version) REFERENCES variant_prices(variant_id,currency,version),
  UNIQUE(order_id,id,variant_id), UNIQUE(order_id,variant_id), UNIQUE(order_id,id)
);
CREATE TABLE order_events (
  order_id uuid NOT NULL REFERENCES orders, revision bigint NOT NULL CHECK (revision>0),
  state text NOT NULL CHECK (state IN ('pending_payment','confirmed','expired','cancelled','closed')),
  actor_id uuid REFERENCES subjects, reason label NOT NULL, at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(order_id,revision)
);
CREATE TABLE promotion_uses (
  promotion_id uuid NOT NULL, order_id uuid NOT NULL UNIQUE, currency currency_code NOT NULL,
  state text NOT NULL CHECK (state IN ('held','used','released')),
  FOREIGN KEY(promotion_id,currency) REFERENCES promotions(id,currency),
  FOREIGN KEY(order_id,currency) REFERENCES orders(id,currency), PRIMARY KEY(promotion_id,order_id)
);
CREATE TABLE stock (
  retailer_id uuid NOT NULL, variant_id uuid NOT NULL, location_id uuid NOT NULL,
  on_hand integer NOT NULL CHECK (on_hand>=0), reserved integer NOT NULL DEFAULT 0 CHECK (reserved>=0),
  allocated integer NOT NULL DEFAULT 0 CHECK (allocated>=0),
  CHECK (reserved::bigint+allocated<=on_hand),
  FOREIGN KEY(retailer_id,variant_id) REFERENCES variants(retailer_id,id),
  FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
  PRIMARY KEY(variant_id,location_id)
);
CREATE TABLE reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL, line_id uuid NOT NULL,
  variant_id uuid NOT NULL, location_id uuid NOT NULL, quantity integer NOT NULL CHECK (quantity>0),
  state text NOT NULL CHECK (state IN ('held','allocated','released','shipped')),
  FOREIGN KEY(order_id,line_id,variant_id) REFERENCES order_lines(order_id,id,variant_id),
  FOREIGN KEY(variant_id,location_id) REFERENCES stock,
  UNIQUE(order_id,line_id,location_id), UNIQUE(id,variant_id,location_id), UNIQUE(order_id,line_id,id)
);
CREATE TABLE stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), variant_id uuid NOT NULL, location_id uuid NOT NULL,
  reservation_id uuid, command_key uuid NOT NULL, phase label NOT NULL,
  on_hand_delta integer NOT NULL DEFAULT 0, reserved_delta integer NOT NULL DEFAULT 0,
  allocated_delta integer NOT NULL DEFAULT 0, at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid REFERENCES subjects, reason label NOT NULL,
  CHECK (on_hand_delta<>0 OR reserved_delta<>0 OR allocated_delta<>0),
  FOREIGN KEY(variant_id,location_id) REFERENCES stock,
  FOREIGN KEY(reservation_id,variant_id,location_id) REFERENCES reservations(id,variant_id,location_id),
  UNIQUE(variant_id,location_id,command_key,phase)
);
CREATE INDEX order_customer_history ON orders(subject_id,created_at DESC,id DESC);
CREATE INDEX order_retailer_history ON orders(retailer_id,created_at DESC,id DESC);
CREATE INDEX order_expiry ON orders(reserve_until,id) WHERE state='pending_payment';
CREATE INDEX stock_location_work ON stock(location_id,variant_id);
CREATE INDEX stock_movement_history ON stock_movements(variant_id,location_id,at DESC,id DESC);
CREATE INDEX quote_cart_history ON checkout_quotes(cart_id,created_at DESC,id DESC);
COMMIT;
