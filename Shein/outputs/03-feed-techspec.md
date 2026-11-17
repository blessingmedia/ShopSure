# 03 — ShopSure Discover: feed technical specification

**Status:** Proposed — design only. No table, endpoint or service in this document exists.
**Owner / approver:** Principal backend engineer (author); ShopSure product owner and data protection reviewer (approval).
**Updated:** 2026-11-17.
**Sources:** `00-repo-audit.md`; `01-pattern-evidence-matrix.md`; `02-feed-prd.md`; SRC-010, SRC-011, SRC-012, SRC-013, SRC-014, SRC-015 in `../research/source-register.md`.
**Dependencies:** PostgreSQL (ADR-03), protected server-side API (ADR-06), Better Auth tokens (ADR-04/05), interim Supabase read path (ADR-02), inventory and approval rules already present in `packages/core`. Blocked by owner decisions D-PAT-01, D-PAT-02, Q-02-01, Q-02-03, Q-02-04, Q-02-06 and the markup policy (G3).
**Open questions:** Section 19.

> **Reading rule.** Everything in this document is a **proposal**. Where it describes existing behaviour it says so and cites a file. Where it describes a future component it is design intent. No part of this document is evidence that ShopSure has a feed service, a database schema or analytics.

---

## 1. Scope

This specification answers one question precisely:

> When a customer opens ShopSure and has not typed a query, which products may appear, in what order, and how is that decided and proven?

It covers the server pipeline, data model, API contract, pagination, instrumentation, failure handling, abuse resistance and evaluation plan for the **Discover** surface. It does not cover search relevance, product detail, checkout, visual search (`04`) or outfits (`05`).

**Non-goals:** choosing a cache vendor (ADR-13 open), choosing a search engine (ADR-12 open), choosing a queue (ADR-14 open), selecting a vector database, or defining the markup percentage (owner decision, G3).

---

## 2. Design decisions taken in this document

| ID | Decision | Rationale | Alternative rejected |
|---|---|---|---|
| D-03-01 | Eligibility is a **database view plus a server function**, evaluated on every page read, not a nightly materialised list | Stock, suspension and approval change within minutes; a stale list leaks ineligible items | Nightly export to a cache |
| D-03-02 | The MVP ranker is **deterministic linear scoring in PostgreSQL**, no ML service | Explainable, testable, no training data required, cheap to operate | Learning-to-rank at launch |
| D-03-03 | Each feed session is backed by a **short-lived snapshot** of ordered product ids; the cursor addresses a position in that snapshot | Guarantees no duplicates and stable order across pages while diversification runs server-side | Pure keyset pagination (cannot express diversification), or client-side dedupe |
| D-03-04 | Popularity in MVP uses **add-to-cart and paid-order events only**, not impressions/CTR | Removes the impression→popularity→impression feedback loop and most click-gaming | CTR-based trending |
| D-03-05 | Eligibility failure **fails closed** (HTTP 503), never open | Showing an unapproved or out-of-stock item is a policy breach | Serve last-known list |
| D-03-06 | Exact stock counts are **never** sent to clients; only a band | Reduces scraping and manufactured urgency; the checkout remains authoritative | Exact `available` |
| D-03-07 | Anonymous and personalised feeds use the **same pipeline**; personalisation features are zeroed and weights renormalised | One code path, fewer untested branches, no separate "guest endpoint" drift | Two services |
| D-03-08 | All feed telemetry carries a **`config_version`** and a **snapshot id** | Any result can be reproduced and audited | Free-form events |

---

## 3. System context

```mermaid
flowchart LR
  subgraph Client
    APP["Expo Android app<br/>Discover tab"]
  end
  subgraph Edge
    API["Protected business API<br/>(ADR-06)"]
  end
  subgraph Data
    PG[("PostgreSQL<br/>catalog, stock, orders")]
    AFF[("Affinity + interest<br/>consent-scoped")]
  end
  DOM["@shopsure/core<br/>rules reused server-side"]
  OBS["PostHog (product)<br/>GlitchTip (errors)"]

  APP -->|"GET /v1/feed"| API
  APP -->|"POST impressions / feedback"| API
  API --> ELIG["Eligibility view"]
  ELIG --> PG
  API --> CAND["Candidate generation"]
  CAND --> PG
  API --> RANK["Rank + diversify"]
  RANK --> AFF
  API --> SNAP[("feed_snapshot")]
  API -->|"server events"| OBS
  DOM -.->|"shared predicates"| API
```

Text alternative: the app calls one protected API for pages, impressions and feedback. The API reads eligibility and candidates from PostgreSQL, reads consented affinity, writes a snapshot, and emits server-side events. Shared domain rules from `packages/core` are reused server-side rather than reimplemented.

---

## 4. Data model

### 4.1 Entity relationship overview

```mermaid
erDiagram
  RETAILER ||--o{ PRODUCT : sells
  RETAILER ||--|| RETAILER_APPROVAL : holds
  PRODUCT ||--o{ VARIANT : has
  PRODUCT ||--o{ MEDIA : shows
  PRODUCT ||--o{ PRODUCT_TAG : tagged
  VARIANT ||--o{ STOCK_BY_NODE : stocked
  PRODUCT ||--|| PRICE_SNAPSHOT : priced
  CUSTOMER ||--o| PRIVACY_PREFERENCE : sets
  CUSTOMER ||--o{ FEED_INTEREST : chooses
  CUSTOMER ||--o{ AFFINITY : accrues
  FEED_SNAPSHOT ||--o{ SNAPSHOT_ITEM : contains
  FEED_SNAPSHOT ||--o{ IMPRESSION : observed
  CUSTOMER ||--o{ FEEDBACK : gives
  EXPERIMENT ||--o{ EXPERIMENT_ASSIGNMENT : assigns
```

Text alternative: retailers own products; products have variants, media, tags and a price snapshot; variants hold stock per fulfilment node. Customers have a privacy preference, explicit interests, consented affinity, feedback and experiment assignments. A feed snapshot contains ordered items and is the join point for impressions.

### 4.2 Tables that already exist conceptually

The repository already models products, variants, retailers, listing status and inventory, but only as JavaScript objects in one JSON snapshot (`packages/core/domain/models.d.ts:4-30`, `packages/core/domain/inventory.js:2-17`, `packages/core/studio/domain.js:2-9`). The SQL below is a **proposed normalisation**, not a migration that has been written or applied.

Mapping from current code:

| Current field | Proposed column | Note |
|---|---|---|
| `Product.status` (`Draft`…`Archived`) | `product.listing_status` (enum) | Same six values, same meaning |
| `Variant.stock` / `onHand` / `reserved` | `stock_by_node.on_hand`, `.reserved` | `available` is generated, never stored |
| `Variant.stockHold` | `stock_by_node.hold_reason` (nullable enum) | Non-null blocks sale |
| `Product.priceCents` | `product.base_price_minor` | Retailer's base price only |
| (absent) | `price_snapshot.effective_price_minor` | Server-computed base + markup |
| `Product.sellerId` | `product.retailer_id` | Plus `retailer.status` |
| `Product.gallery` | `media` rows | Rights and moderation state per asset |
| `Product.isNew` | `product.published_at` | Derived, not stored as a flag |

Two things the current model does **not** have and the feed needs: per-asset rights/moderation state, and a versioned price snapshot that separates the retailer's base price from the customer-facing price.

### 4.3 Proposed schema (migration set M1)

```sql
-- M1-01: enums
CREATE TYPE listing_status AS ENUM
  ('Draft','Submitted for Review','Published','Changes Required','Rejected','Archived');
CREATE TYPE retailer_status AS ENUM ('Pending','Approved','Suspended','Rejected');
CREATE TYPE media_state AS ENUM ('Pending','Approved','Withheld','Rejected');
CREATE TYPE fulfilment_node_kind AS ENUM ('retailer_origin','collection_centre');

-- M1-02: retailer and approval
CREATE TABLE retailer (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name   text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 80),
  status         retailer_status NOT NULL DEFAULT 'Pending',
  town           text NOT NULL,
  approved_at    timestamptz,
  suspended_at   timestamptz,
  -- never a phone, email, social handle or external URL usable by customers
  CONSTRAINT approved_has_date CHECK (status <> 'Approved' OR approved_at IS NOT NULL)
);

CREATE TABLE retailer_approval (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  retailer_id    uuid NOT NULL REFERENCES retailer(id),
  decision       retailer_status NOT NULL,
  decided_by     uuid NOT NULL,           -- admin user id, server-verified
  decided_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz,             -- null = no expiry
  reason         text
);
CREATE INDEX retailer_approval_current_idx
  ON retailer_approval (retailer_id, decided_at DESC);

-- M1-03: product, media, tags
CREATE TABLE product (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  retailer_id         uuid NOT NULL REFERENCES retailer(id),
  title               text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  category_id         text NOT NULL,
  base_price_minor    integer NOT NULL CHECK (base_price_minor > 0),
  currency            char(3) NOT NULL DEFAULT 'USD',
  listing_status      listing_status NOT NULL DEFAULT 'Draft',
  published_at        timestamptz,
  archived_at         timestamptz,
  moderation_state    media_state NOT NULL DEFAULT 'Pending',
  content_hash        text NOT NULL              -- detects silent edits after approval
);
CREATE INDEX product_feed_idx
  ON product (listing_status, category_id, published_at DESC)
  WHERE listing_status = 'Published';

CREATE TABLE media (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id     uuid NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  storage_key    text NOT NULL,
  width          integer NOT NULL CHECK (width > 0),
  height         integer NOT NULL CHECK (height > 0),
  rights_basis   text NOT NULL,          -- 'retailer_owned' | 'licensed' | 'shopsure_commissioned'
  rights_ref     text,
  state          media_state NOT NULL DEFAULT 'Pending',
  reviewed_by    uuid,
  reviewed_at    timestamptz,
  position       smallint NOT NULL DEFAULT 0
);
CREATE INDEX media_product_idx ON media (product_id, position);

CREATE TABLE product_tag (
  product_id  uuid NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  tag_type    text NOT NULL,   -- 'style','occasion','colour','fit','material'
  tag_value   text NOT NULL,
  PRIMARY KEY (product_id, tag_type, tag_value)
);
CREATE INDEX product_tag_lookup_idx ON product_tag (tag_type, tag_value);
```

```sql
-- M1-04: variant and stock per fulfilment node
CREATE TABLE variant (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id     uuid NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  sku            text NOT NULL UNIQUE,
  colour         text NOT NULL,
  size           text NOT NULL,
  UNIQUE (product_id, colour, size)
);

CREATE TABLE stock_by_node (
  variant_id     uuid NOT NULL REFERENCES variant(id) ON DELETE CASCADE,
  node_kind      fulfilment_node_kind NOT NULL,
  node_id        uuid NOT NULL,
  on_hand        integer NOT NULL DEFAULT 0 CHECK (on_hand BETWEEN 0 AND 9999),
  reserved       integer NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  hold_reason    text,                     -- null = sellable
  updated_at     timestamptz NOT NULL DEFAULT now(),
  available      integer GENERATED ALWAYS AS (on_hand - reserved) STORED,
  PRIMARY KEY (variant_id, node_kind, node_id),
  CONSTRAINT reserved_le_on_hand CHECK (reserved <= on_hand)
);
CREATE INDEX stock_available_idx
  ON stock_by_node (variant_id) WHERE hold_reason IS NULL AND on_hand > reserved;
```

```sql
-- M1-05: versioned, server-authoritative price
CREATE TABLE markup_policy (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version        text NOT NULL UNIQUE,     -- e.g. '2026-11-A'
  rule_kind      text NOT NULL,            -- 'flat_percent','category_band','per_item'
  config         jsonb NOT NULL,           -- rule parameters; validated by service
  effective_from timestamptz NOT NULL,
  effective_to   timestamptz,
  approved_by    uuid NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE price_snapshot (
  product_id            uuid PRIMARY KEY REFERENCES product(id) ON DELETE CASCADE,
  base_price_minor      integer NOT NULL,
  markup_policy_id      uuid NOT NULL REFERENCES markup_policy(id),
  markup_minor          integer NOT NULL CHECK (markup_minor >= 0),
  effective_price_minor integer NOT NULL CHECK (effective_price_minor > 0),
  computed_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT price_is_sum CHECK (effective_price_minor = base_price_minor + markup_minor)
);
```

**Markup contract.** `effective_price_minor = base_price_minor + markup_minor`, always integer, always ≥ base, always produced by a named `markup_policy` version. The feed never computes markup. The rule itself is **not decided here** (gap G3, owner decision Q-06-01 — not D-PAY-01, which governs payment truth): the specification requires only that it is versioned, reproducible and snapshotted into every order line.

```sql
-- M1-06: feed-side tables
CREATE TABLE feed_snapshot (
  id              uuid PRIMARY KEY,
  session_key     text NOT NULL,          -- HMAC of anon or user id; never a raw id
  surface         text NOT NULL,          -- 'discover','category','new'
  town            text NOT NULL,
  config_version  text NOT NULL,
  personalized    boolean NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL,
  item_ids        uuid[] NOT NULL,
  item_count      smallint NOT NULL
);
CREATE INDEX feed_snapshot_expiry_idx ON feed_snapshot (expires_at);

CREATE TABLE impression (
  id             bigserial PRIMARY KEY,
  snapshot_id    uuid NOT NULL REFERENCES feed_snapshot(id) ON DELETE CASCADE,
  batch_id       uuid NOT NULL,           -- client-generated, idempotency key
  product_id     uuid NOT NULL,
  position       smallint NOT NULL,
  visible_ms     integer NOT NULL,
  viewport_ratio numeric(4,3) NOT NULL CHECK (viewport_ratio BETWEEN 0 AND 1),
  valid          boolean NOT NULL,        -- computed server-side, never trusted
  recorded_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (batch_id, product_id)
);
CREATE INDEX impression_product_time_idx ON impression (product_id, recorded_at DESC);

CREATE TABLE feed_feedback (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_key    text NOT NULL,
  product_id     uuid,
  retailer_id    uuid,
  action         text NOT NULL CHECK (action IN
                   ('hide','undo_hide','not_interested','report','reset_interests')),
  reason_code    text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz
);
CREATE INDEX feed_feedback_session_idx ON feed_feedback (session_key, action);

CREATE TABLE feed_interest (
  customer_id  uuid NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('category','size','budget','occasion')),
  value        text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, kind, value)
);

CREATE TABLE privacy_preference (
  customer_id        uuid PRIMARY KEY,
  -- Opt-in: a fresh account has behavioural personalisation OFF until the
  -- customer enables it. This default is bound to owner decision Q-03-04
  -- and ADR-21; do not flip it without a recorded vote.
  personalization    boolean NOT NULL DEFAULT false,
  analytics          boolean NOT NULL DEFAULT false,
  affinity_retention_days smallint NOT NULL DEFAULT 90
                     CHECK (affinity_retention_days IN (30,90,180)),
  consent_version    text NOT NULL,
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE affinity (
  customer_id   uuid NOT NULL,
  feature_type  text NOT NULL,   -- 'category','tag','price_band'
  feature_value text NOT NULL,
  weight        numeric(6,5) NOT NULL CHECK (weight BETWEEN 0 AND 1),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL,
  PRIMARY KEY (customer_id, feature_type, feature_value)
);

CREATE TABLE identity_link (
  anonymous_key  text PRIMARY KEY,
  customer_id    uuid NOT NULL,
  linked_at      timestamptz NOT NULL DEFAULT now(),
  consent_version text NOT NULL
);

CREATE TABLE experiment_assignment (
  customer_key  text NOT NULL,
  experiment_id text NOT NULL,
  variant       text NOT NULL,
  assigned_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_key, experiment_id)
);
```

**Privacy note.** `session_key` and `customer_key` are HMACs with a server-held key, not raw identifiers. `impression`, `affinity` and `identity_link` never store a name, phone number, email, address, photo or free-text query.

### 4.4 Retention

| Table | Retention | Basis |
|---|---|---|
| `impression` | 90 days raw, then daily aggregates only | Sufficient for evaluation; limits exposure |
| `affinity` | `min(90 days, customer setting)` | Customer-controlled |
| `feed_feedback` | 12 months for `hide`, 90 days otherwise | Hide must persist; other signals need less |
| `feed_snapshot` | Deleted 24 h after `expires_at` | Operational only |
| `identity_link` | Until account deletion; purged with the account | Stitching is a customer-level fact |
| `experiment_assignment` | Duration of experiment + 30 days | Analysis window |
| Order/price snapshots | Per statutory accounting requirement (owner to confirm) | Not a feed concern |

A scheduled purge job is required, but the job technology is **undecided** (ADR-14). The requirement is "a purge runs at least daily and its lag is monitored", not "use X".

---

## 5. Pipeline

### 5.1 Stage order

```mermaid
flowchart TD
  A["Catalog ingestion<br/>(retailer Studio)"] --> B["Admin approval<br/>Published only"]
  B --> C{"Eligibility<br/>view + function"}
  C -->|"reject"| X["Drop + count reason"]
  C -->|"pass"| D["Candidate generation<br/>5 sources, quota'd"]
  D --> E["Feature computation<br/>consented only"]
  E --> F["Score = Σ wᵢ·fᵢ"]
  F --> G["Diversify<br/>caps + fairness quota"]
  G --> H["Snapshot + cursor"]
  H --> I["Page response"]
  I --> J["Visible impression batch"]
  J --> K["Feedback events"]
  K -.->|"bounded, decayed"| E
```

Text alternative: ingestion and approval gate the catalogue. Eligibility is a hard filter. Five candidate sources are unioned with quotas. Features are computed only where consent allows. A linear score orders them. Diversification enforces retailer, category and new-retailer limits. The ordered list is stored in a snapshot and served page by page. Impressions and feedback are recorded and feed back only in bounded, decayed form.

### 5.2 Stage 1 — Catalog ingestion and approval

Ingestion writes `product`, `variant`, `media`, `product_tag`. A product may not be `Published` unless a moderator has approved every required field and every media asset has `state='Approved'` and a `rights_basis`. This mirrors the existing rule "ShopSure review is required before publication" (`packages/core/studio/domain.js:40-45`) and extends it with media rights, which the current code does not model.

**Failure behaviour:** if ingestion fails, the product stays in its previous state. A published product whose `content_hash` changed reverts to `Submitted for Review` automatically and disappears from the feed at the next request — this closes the "edit after approval" hole.

### 5.3 Stage 2 — Eligibility

Eligibility is defined once, as a view, and consumed by the feed, search and storefront so they cannot drift.

```sql
CREATE VIEW feed_eligible_variant AS
SELECT
  p.id                AS product_id,
  v.id                AS variant_id,
  v.sku,
  s.node_kind,
  s.node_id,
  s.available,
  ps.effective_price_minor AS price_minor,
  p.category_id,
  p.retailer_id,
  p.published_at,
  p.title,
  p.moderation_state
FROM product p
JOIN retailer r        ON r.id = p.retailer_id
JOIN variant v         ON v.product_id = p.id
JOIN stock_by_node s   ON s.variant_id = v.id
JOIN price_snapshot ps ON ps.product_id = p.id
WHERE p.listing_status = 'Published'
  AND p.archived_at IS NULL
  AND p.moderation_state = 'Approved'
  AND r.status = 'Approved'
  AND (r.suspended_at IS NULL)
  AND EXISTS (
    SELECT 1 FROM retailer_approval ra
    WHERE ra.retailer_id = r.id
      AND ra.decision = 'Approved'
      AND (ra.expires_at IS NULL OR ra.expires_at > now())
  )
  AND s.hold_reason IS NULL
  AND s.on_hand > s.reserved
  AND ps.effective_price_minor > 0
  AND NOT EXISTS (
    SELECT 1 FROM media m
    WHERE m.product_id = p.id AND m.state <> 'Approved'
  );
```

Deliverability is **not** in this view because it depends on the customer's town. It is applied as a second predicate joined against `fulfilment_coverage(retailer_id, town)`; an item is eligible for a request only if at least one fulfilment node can reach the requested town. The coverage table is owned by operations and is the same data checkout uses, so the feed cannot advertise something checkout would refuse.

**Rejection reasons** (each increments a counter, never shown to the customer as a technical string):

| Code | Meaning | Customer-visible effect |
|---|---|---|
| `NOT_PUBLISHED` | Draft/submitted/changes/rejected/archived | Item absent |
| `RETAILER_NOT_APPROVED` | Retailer pending or rejected | Item absent |
| `RETAILER_SUSPENDED` | Retailer suspended | Item absent; open orders unaffected |
| `APPROVAL_EXPIRED` | Time-boxed approval lapsed | Item absent |
| `NO_AVAILABLE_VARIANT` | `on_hand ≤ reserved` for all variants | Item absent |
| `STOCK_HOLD` | Discrepancy hold on the only variant | Item absent |
| `INVALID_PRICE` | Price ≤ 0 or snapshot missing | Item absent, alert raised |
| `MEDIA_NOT_APPROVED` | Unapproved or rejected asset | Item absent |
| `NOT_DELIVERABLE` | No node reaches the town | Item absent |
| `CATEGORY_NOT_PERMITTED` | Category outside retailer grant | Item absent |
| `CUSTOMER_HIDDEN` | Customer hid the product/retailer | Item absent, 30 days |
| `IN_CART` | Already in the basket (recommendation surfaces only) | Item absent from feed, present in bag |

**Failure behaviour:** if the view cannot be evaluated (database error, timeout), the API returns **503 `ELIGIBILITY_UNAVAILABLE`**. It does not serve a cached list. This is the single most important rule in the pipeline: *the feed fails closed.*

### 5.4 Stage 3 — Candidate generation

Five sources, unioned, each capped, then concatenated and de-duplicated by `product_id` (a product appears once even if several of its variants match).

| Source | Query shape | Quota share | Empty-source behaviour |
|---|---|---|---|
| **Explicit interest** | Products whose tags intersect chosen categories/occasions, ordered by tag overlap then recency | 35% | Falls back to popular |
| **Popular now** | Time-decayed cart-adds + paid orders in the town, `k ≥ 30` distinct sessions | 20% | Falls back to new |
| **New this week** | `published_at` within 7 days, ordered desc | 15% | Falls back to popular |
| **Affinity** | Products matching top-N consented affinity features | 20% (0 if not consented) | Redistributed |
| **Exploration / fair exposure** | New retailers (< 30 days), low-impression items, deterministic per-session shuffle | 10% (minimum) | Backfilled from popular |

**Cold start.** With no interests and no affinity: explicit-interest and affinity quotas are redistributed to popular (60%) and new (40%). If popular has insufficient sample, new + editorial fills the remainder.

**SQL shape (illustrative, one source):**

```sql
WITH town_pop AS (
  SELECT e.product_id,
         SUM(
           CASE e.kind
             WHEN 'paid_order' THEN 3.0
             WHEN 'cart_add'   THEN 1.0
             ELSE 0
           END
           * exp(-extract(epoch FROM (now() - e.occurred_at)) / 604800.0)
         ) AS raw_score,
         COUNT(DISTINCT e.session_key) AS sessions
  FROM catalog_event e
  JOIN product p ON p.id = e.product_id
  WHERE e.occurred_at > now() - interval '30 days'
    AND e.town = $1
    AND e.kind IN ('paid_order','cart_add')
    AND p.listing_status = 'Published'
  GROUP BY e.product_id
)
SELECT fv.product_id, tp.raw_score, tp.sessions
FROM feed_eligible_variant fv
JOIN town_pop tp USING (product_id)
JOIN fulfilment_coverage fc
  ON fc.retailer_id = fv.retailer_id AND fc.town = $1
WHERE fc.town = $1
  AND tp.sessions >= 30
GROUP BY fv.product_id, tp.raw_score, tp.sessions
ORDER BY tp.raw_score DESC
LIMIT $2;
```

`catalog_event` is a server-written append-only table fed by order and cart services — **not** by client analytics. That is deliberate: the popularity signal must come from facts the server already owns.

### 5.5 Stage 4 — Features and scoring

All features are normalised to `[0,1]`. The MVP score is:

```
score(item, session) = Σᵢ wᵢ · fᵢ(item, session)
```

**Proposed weights (v1, illustrative — not fitted, not measured):**

| Feature | Symbol | Weight | Definition |
|---|---|---|---|
| Explicit interest fit | `f_interest` | 0.28 | Weighted Jaccard overlap of product tags with the customer's chosen categories/occasions, ×1.0 if also within budget band |
| Consented affinity | `f_affinity` | 0.14 | Cosine similarity between product tag vector and the decayed affinity vector; **0 if not consented or < 3 events** |
| Popularity | `f_pop` | 0.18 | `log1p(raw_score) / log1p(p95(raw_score))`, clamped to 1; 0 if `sessions < 30` |
| Fulfilment confidence | `f_quality` | 0.12 | `1 − (cancellations + discrepancies) / max(orders, 1)`, shrunk toward 0.5 until 10 orders; 0.5 for provisional retailers |
| Recency | `f_recency` | 0.12 | `exp(−age_days / 14)`, `age_days` from `published_at` |
| Stock depth | `f_depth` | 0.06 | `min(1, available / 5)` on the best variant |
| Exploration | `f_explore` | 0.10 | Deterministic `hash(session_key ‖ product_id ‖ day) / 2³²`, so under-exposed items sometimes win |

Weights sum to 1.00. For non-personalised cohorts (`f_interest = f_affinity = 0`), the remaining weights are renormalised by dividing by 0.58, so the score stays comparable.

**Why these values.** They encode a product judgement, not a measurement: explicit choice matters most; popularity is a tie-breaker, not the main driver; quality and recency prevent disorderly catalogues; exploration is a deliberate fairness tax. `f_depth` is deliberately small because favouring deep stock would systematically bury small retailers.

**Calibration plan (not a result).** Weights are initialised as above, then tuned by:
1. Offline replay on 8 weeks of consented impression logs, maximising `validated cart-add rate` subject to `retailer concentration ≤ 30%` and `new-retailer share ≥ 5%`.
2. Bayesian or grid search over the 7 weights with the same constraints.
3. Online interleaving (section 17) before any A/B test.
No weight is presented as optimal. `config_version` makes every change auditable and reversible.

**Reason chips.** After ranking, the highest-contributing **eligible** feature is selected — this includes contextual features (`f_pop`, `f_recency`) as well as personalised ones (`f_interest`, `f_affinity`), and explicitly excludes `f_explore`. A chip is emitted only if that contribution is ≥ 0.35 of the maximum feature contribution and maps to an approved label. Guest and no-consent cohorts may therefore receive `f_pop` / `f_recency` chips; they may never receive `f_interest` / `f_affinity` chips because those features are zeroed for them:

| Feature | Chip |
|---|---|
| `f_interest` | "Because you chose Bags" |
| `f_affinity` | "Similar to items you saved" |
| `f_pop` | "Popular in Gweru this week" |
| `f_recency` | "New this week" |
| `f_explore` | None (exploration is not surfaced as a claim) |

At most one chip per card. If no feature passes the threshold, no chip. The chip is computed server-side and sent as a code plus rendered label; the client never invents one.

### 5.6 Stage 5 — Diversification

```text
input: ranked list R (already eligible, deduped by product)
output: ordered list D of length min(|R|, 120)

D = []
recent_retailers = deque(maxlen=10)
recent_categories = deque(maxlen=10)
retailer_counts = counter()
reserved_fair_slots = floor(len(R)/20)*2      # 2 of every 20
fair_used = 0

for item in R:
    if len(D) >= capacity: break
    # rolling windows
    if count(recent_retailers, item.retailer) >= 2: continue
    if count(recent_categories, item.category) >= 3: continue
    # page-level share, checked over every completed window of 20
    if retailer_counts[item.retailer] + 1 > 0.30 * (len(D)+1): continue
    # reserve fair slots for new retailers
    remaining = capacity - len(D)
    if item.is_new_retailer and fair_used < reserved_fair_slots:
        take(item); fair_used += 1
    elif not item.is_new_retailer and remaining <= reserved_fair_slots - fair_used:
        continue                               # hold the slot
    else:
        take(item)

if len(D) < capacity:
    relax category cap first, then retailer cap, record diversity_relaxed=true
```

`take(item)` appends, pushes to the deques and increments `retailer_counts`.

**Near-duplicate suppression.** Products from the same retailer with ≥ 90% title-token similarity and the same category are treated as one candidate; the higher-scoring one represents the group. This prevents a retailer listing five near-identical blouses.

**Recorded outcome.** `diversity_relaxed` and `fair_slots_used` are returned in `meta` so the effect is measurable, not assumed.

### 5.7 Stage 6 — Snapshot and pagination

**Snapshot creation.** On a request without a cursor, the server:
1. resolves the session key (HMAC of anonymous id or customer id);
2. checks for an unexpired snapshot for the same `(session_key, surface, town, config_version)` created in the last 60 seconds — reuse if present (prevents duplicate snapshots from rapid refresh);
3. builds and stores a new snapshot otherwise.

**Cursor format.**

```
cursor = base64url( JSON{ v:1, s:<snapshot_id>, p:<next_position>, k:<hmac> } )
k = HMAC-SHA256(server_cursor_key, s + ":" + p)
```

The cursor is opaque and tamper-evident. It is **not** encrypted because it contains no personal data, only a random snapshot id and an offset. A forged or edited cursor fails HMAC verification → 400 `INVALID_CURSOR`.

**Page read.**

```text
1. verify cursor HMAC and version
2. load snapshot; if missing/expired → 410 CURSOR_EXPIRED
3. slice item_ids[p : p+limit]
4. re-run eligibility for exactly these ids (one query)
5. drop now-ineligible ids; if dropped > 0, backfill from item_ids after the slice
6. shape response; next_cursor = p + limit (or null at end)
```

Step 4 is what makes the snapshot safe: the order is frozen, but the *right to appear* is re-checked. An item that sells out mid-scroll is removed rather than shown as buyable.

**Limits.** `limit` 1–20, default 12 (data-saver default 8). Snapshot capacity 120 items. Snapshot TTL 20 minutes. A client that takes longer than 20 minutes to reach page 10 receives `CURSOR_EXPIRED` and must restart from the top; the client shows "Refreshing your feed…" rather than an error.

**Why not pure keyset pagination.** Keyset on `(score, product_id)` is stateless and cheap, but diversification depends on what has already been shown, so page 2 computed in isolation would violate the caps. The snapshot makes the constraint satisfiable without holding server session state beyond a small table.

---

## 6. API contract

### 6.1 Endpoints

| Method | Path | Purpose | Auth |
|---|---|---|---|
| `GET` | `/v1/feed` | One page of the feed | Optional bearer; anonymous session header required |
| `POST` | `/v1/feed/impressions` | Batch visible impressions | Same session key that requested the page |
| `POST` | `/v1/feed/feedback` | Hide/undo/report/reset | Optional bearer; anonymous allowed |
| `GET` | `/v1/feed/preferences` | Read interests and personalisation state | Bearer |
| `PUT` | `/v1/feed/preferences` | Replace interests; toggle personalisation | Bearer |
| `POST` | `/v1/session/link` | Stitch anonymous session to account | Bearer + consent |

**Headers.**

| Header | Required | Notes |
|---|---|---|
| `X-ShopSure-Session` | yes | Opaque anonymous id, client-generated UUIDv4, stored locally |
| `Authorization` | no | `Bearer <access token>` (Better Auth) |
| `Accept-Version` | yes | `1` |
| `Idempotency-Key` | on `POST` | Client UUID; server dedupes for 24 h |
| `X-Data-Saver` | no | `on`/`off`; also a query parameter for cacheability |

### 6.2 Role matrix

| Actor | `GET /feed` | Impressions | Feedback | Preferences |
|---|---|---|---|---|
| Guest | own session only | own session only | own session only | 401 |
| Customer | own session/user | own session/user | own session/user | own record only |
| Retailer | as customer | as customer | as customer | own record only |
| Courier/Collect staff | as customer (no staff data) | as customer | as customer | own record only |
| Admin | aggregate metrics only, **no per-customer affinity** | no | no | no |

No role may read another customer's affinity, impressions or feedback. Admin access to aggregates is via a separate reporting path with a minimum cell size (proposed k ≥ 10), not this API.

### 6.3 `GET /v1/feed`

**Request**

```http
GET /v1/feed?surface=discover&town=Gweru&limit=12&data_saver=off
X-ShopSure-Session: 6f1c2a1e-3f7b-4a2c-9c1e-6d0b7a9e2f11
Accept-Version: 1
```

| Parameter | Type | Rules |
|---|---|---|
| `surface` | enum | `discover` \| `category` \| `new` |
| `category` | string | Required when `surface=category`; must be a known category |
| `town` | string | Must be a served town; otherwise 422 |
| `limit` | int | 1–20, default 12 |
| `cursor` | string | Opaque; omit for first page |
| `data_saver` | enum | `on` \| `off` |

**200 response (personalised, first page)**

```json
{
  "snapshot_id": "b0c1d2e3-4f50-4a61-8b72-c3d4e5f60718",
  "surface": "discover",
  "personalized": true,
  "degraded": false,
  "data_saver": false,
  "items": [
    {
      "product_id": "8a1f0c2e-1111-4a2b-9c3d-000000000001",
      "variant_hint": { "sku": "tailored-blazer-Emerald-M", "colour": "Emerald", "size": "M" },
      "title": "Emerald Tailored Blazer",
      "retailer": { "id": "r-01", "display_name": "Harare Boutique", "area": "Harare" },
      "price": { "currency": "USD", "amount_minor": 4500, "compare_at_minor": 6200 },
      "availability": { "in_stock": true, "band": "1-4" },
      "media": [
        { "url": "https://cdn.example/img/8a1f.../480.webp", "width": 480, "height": 640, "blurhash": "L6Pj0^..." }
      ],
      "reason": { "code": "EXPLICIT_INTEREST", "label": "Because you chose Women" },
      "badges": ["NEW"]
    }
  ],
  "page": { "next_cursor": "eyJ2IjoxLCJzIjoiYjBjMSIsInAiOjEyLCJrIjoiLi4uIn0", "has_more": true },
  "meta": {
    "config_version": "feed-2026-11-A",
    "generated_at": "2026-11-17T09:14:02Z",
    "expires_at": "2026-11-17T09:34:02Z",
    "diversity_relaxed": false,
    "fair_slots_used": 2
  }
}
```

**200 response (no eligible inventory)**

```json
{
  "snapshot_id": null,
  "surface": "discover",
  "personalized": false,
  "degraded": false,
  "items": [],
  "page": { "next_cursor": null, "has_more": false },
  "meta": {
    "config_version": "feed-2026-11-A",
    "generated_at": "2026-11-17T09:14:02Z",
    "empty_reason": "NO_DELIVERABLE_INVENTORY"
  }
}
```

`empty_reason` enum: `NO_DELIVERABLE_INVENTORY`, `FILTERS_TOO_NARROW`, `CATALOG_DEGRADED`. The client turns each into a different, actionable screen (PRD §10).

### 6.4 Error semantics

| Status | Code | When | Client behaviour |
|---|---|---|---|
| 400 | `INVALID_REQUEST` | Bad parameter, `limit` out of range | Do not retry; fix request |
| 400 | `INVALID_CURSOR` | HMAC or version check failed | Restart feed, do not show error |
| 401 | `AUTH_REQUIRED` | Preferences without token | Prompt sign-in for that feature only |
| 403 | `CONSENT_REQUIRED` | Personalised feed requested but consent withdrawn | Re-fetch non-personalised immediately |
| 410 | `CURSOR_EXPIRED` | Snapshot gone | Restart feed silently |
| 422 | `TOWN_NOT_SERVED` | Town not in coverage | Show town switcher |
| 429 | `RATE_LIMITED` | Limit exceeded | Back off with `Retry-After`; do not drop the screen |
| 503 | `ELIGIBILITY_UNAVAILABLE` | Eligibility cannot be evaluated | Show retry + cached **unverified** nothing; never stale products |
| 503 | `FEED_UNAVAILABLE` | Snapshot store or ranker down and no safe fallback | Retry with backoff |

**Deliberate omission:** there is no `200` response that contains items the server could not prove eligible. If the pipeline cannot prove eligibility, it returns an error. Serving "probably fine" products is the failure this specification exists to prevent.

### 6.5 `POST /v1/feed/impressions`

```json
{
  "snapshot_id": "b0c1d2e3-4f50-4a61-8b72-c3d4e5f60718",
  "batch_id": "3c9e7f10-2222-4b33-8c44-555555555555",
  "items": [
    { "product_id": "8a1f0c2e-...-0001", "position": 0, "visible_ms": 1450, "viewport_ratio": 0.87 }
  ]
}
```

Server rules:
- `batch_id` + `product_id` is unique; replay is a no-op returning 202.
- `valid = visible_ms ≥ 1000 AND viewport_ratio ≥ 0.5`, **computed on the server**. A client claiming `valid:true` is ignored because the field is not in the schema.
- The snapshot must belong to the caller's session key; otherwise 403 and an abuse counter increments.
- Positions must exist in the snapshot; unknown product ids are discarded, not stored.
- Batches are capped at 50 items and 1 request per 5 seconds per session.

### 6.6 `POST /v1/feed/feedback`

```json
{ "action": "hide", "product_id": "8a1f0c2e-...-0001", "reason_code": "NOT_MY_STYLE" }
```

`reason_code` enum: `NOT_MY_STYLE`, `TOO_EXPENSIVE`, `ALREADY_OWN`, `WRONG_SIZE_RANGE`, `OTHER`. Free text is not accepted. `hide` writes a 30-day suppression; `undo_hide` removes it; `reset_interests` deletes `affinity` and `feed_interest` for the caller and returns a count of deleted rows (never the rows).

---

## 7. Instrumentation

### 7.1 Event envelope

Every event, client or server, carries:

| Field | Type | Notes |
|---|---|---|
| `event` | string | Versioned name, e.g. `feed_page_loaded.v1` |
| `event_id` | uuid | Client-generated for client events; server-generated otherwise |
| `occurred_at` | ISO-8601 | Client clock, with `clock_skew_ms` computed by the server |
| `session_key` | string | HMAC, never raw |
| `customer_key` | string? | HMAC, present only if signed in **and** analytics consent given |
| `surface` | string | `discover`, `category`, `new` |
| `config_version` | string | Ranking configuration |
| `app_version`, `platform`, `device_class` | string | Coarse; no device fingerprint |
| `snapshot_id` | uuid? | For reproducibility |

### 7.2 Division of truth

| Event | Written by | Why |
|---|---|---|
| `feed_page_loaded` | Client | Only the client knows a page rendered |
| `product_impression` | Client batch → **server validates** | Visibility is a client fact; validity is a server judgement |
| `product_tapped` | Client | Navigation is client-side until a request follows |
| `product_detail_viewed` | Client | Same |
| `item_favourited` | **Server** | Wishlist is a server mutation |
| `cart_add_succeeded` | **Server** | Authoritative |
| `order_created`, `payment_verified` | **Server** | Money truth |
| `feed_feedback_negative` | **Server** | Feedback is a server write |
| `user_personalization_opt_out` | **Server** | Consent is a server write |
| `search_query_submitted` | Client | Text search is out of scope here; listed for the shared envelope |

The rule: **anything that can change money, stock, consent or ownership is emitted by the server.** Client events may describe intent; they may not assert an outcome.

### 7.3 What must never appear in telemetry

Names, phone numbers, emails, street addresses, delivery notes, QR codes, PINs, photo bytes or URLs, free-text search strings, retailer contact details, and raw (unhashed) identifiers. A lint rule and a CI test scan the event schema registry for forbidden property names before merge.

---

## 8. Caching and performance

Cache vendor is **undecided** (ADR-13). This section specifies required behaviour, not a product.

| Layer | What may be cached | Key | TTL | Invalidation |
|---|---|---|---|---|
| HTTP (client) | Nothing beyond the snapshot lifetime | — | — | Etag on `/feed` reflects `config_version` |
| CDN / edge | **Only** non-personalised first pages | `surface,town,config_version,limit,data_saver` | 60 s | On `config_version` bump or retailer suspension |
| Application memory | Popularity aggregates, price snapshots, coverage table | per town / global | 60 s | Explicit bust on catalog event |
| Database | Eligibility view (not materialised in MVP) | — | — | Live read |

**Personalised responses are `Cache-Control: private, no-store`.** Only anonymous, non-consented responses may be edge-cached, and only with `Vary: X-ShopSure-Session` absent — i.e. the cache key must not include a session at all, because the response must not depend on one.

**Budgets to measure, not claims:** p50 ≤ 300 ms and p95 ≤ 900 ms for `GET /v1/feed` on a warm database, measured at the API, per town, over a 7-day window. Page payload ≤ 60 KB JSON at `limit=12` without media URLs resolving. If these are missed, the first remedy is fewer features per card, not fewer eligibility checks.

**Query budget.** First page: ≤ 6 round trips (session resolution, snapshot lookup, candidates, features, diversification inputs, snapshot insert). Page N: ≤ 3 (cursor verify, snapshot load, eligibility re-check).

---

## 9. Privacy and consent

| Rule | Implementation |
|---|---|
| Personalisation requires explicit opt-in for behavioural signals | `privacy_preference.personalization` defaults **false** for new accounts; explicit interests may be used without behavioural consent because the customer entered them |
| Opt-out is immediate and persistent | Toggle writes the preference; next request reads it; `affinity` rows are deleted, not merely ignored |
| Anonymous stitching only after login **and** consent | `POST /v1/session/link` requires a valid token and `analytics=true`; otherwise 403 and no row |
| No sensitive inference | No age, gender identity, ethnicity, religion, disability, body measurement or photo-derived attribute is stored or used |
| Right to erasure | Account deletion cascades `affinity`, `identity_link`, `feed_interest`, `privacy_preference`; impressions are de-identified by replacing `session_key` with a random per-row salt |
| Minimum aggregation | Popularity uses only server-owned order/cart facts; no per-customer profile is exposed to retailers |
| Retailer visibility | A retailer sees aggregate counts, never which customer viewed what |

**Consent copy is a dependency.** The exact wording must be reviewed before launch; this document specifies behaviour, not legal text.

---

## 10. Security and abuse resistance

| Threat | Control | Test |
|---|---|---|
| Unapproved product leaks via feed | Eligibility view is the only join path; no endpoint returns raw `product` rows | Inject each rejection reason; assert 0 leaks in 1,000 responses |
| Suspended retailer still visible | `retailer.status` and `suspended_at` in the view; suspension busts edge cache | Suspend mid-session; next page must not include the retailer |
| Price tampering | Feed sends server-computed `effective_price_minor`; checkout recomputes and compares; mismatch rejects the order | Modify client price; order must fail with `PRICE_CHANGED` |
| Stock oversell / stale inventory | Reservation is authoritative; feed availability is advisory; checkout re-validates | Reserve the last unit from another session; checkout must fail cleanly |
| Cursor forgery | HMAC over snapshot id + position | Flip a byte; expect 400, no data |
| Snapshot enumeration | Snapshot ids are UUIDv4 and scoped to `session_key` | Request another session's snapshot; expect 403 and an abuse counter |
| Fake impressions | Server computes `valid`; batch belongs to session; rate-limited | Submit `valid:true`; field is ignored; submit 1,000 items; expect 429 |
| Engagement manipulation | Popularity uses server-side cart/order facts only; new retailers have a detectable anomaly (sudden adds from one device) | Script 100 adds from one device; popularity must not move beyond threshold |
| Cross-tenant read | Every query is scoped by `retailer_id` from the token, never from the request body | Retailer A requests B's listing; expect 404 |
| Scraping the catalogue | Rate limits per session and IP; no exact stock; no bulk endpoint | 500 requests/min; expect 429 and a challenge |
| Insider approval abuse | Approval is a separate audited action with a reason; `content_hash` invalidates on edit | Edit an approved product; it must leave the feed |
| Denial of service via heavy filters | `limit` capped; category values are an enum; no free-text in feed | Fuzz parameters; expect 400, bounded work |

**Rate limits (proposed, to be tuned):** 60 `GET /feed` per minute per session; 20 impression batches per minute; 30 feedback actions per hour; 10 `session/link` per hour per IP. Limits are per session **and** per IP to blunt session rotation.

---

## 11. Failure modes

| Stage fails | Detection | Behaviour | Customer sees |
|---|---|---|---|
| Ingestion | Write error | Product unchanged; alert | Nothing |
| Approval service | Timeout | Product stays in prior state; no new publish | Nothing |
| Eligibility query | Error/timeout | 503 `ELIGIBILITY_UNAVAILABLE` | Retry screen, not stale products |
| Popularity source | Empty / stale > 24 h | Popularity feature → 0; weights renormalised; `degraded=true` | Normal feed, no "popular" chips |
| Affinity store | Error | `f_affinity=0`; treat as non-personalised; log | Normal feed, `personalized:false` |
| Ranker config missing | Version not found | Use last known good version; alert | Normal feed |
| Snapshot write | Error | Fall back to a single-page response with `has_more:false` | One page, no crash |
| Snapshot read | Missing/expired | 410 `CURSOR_EXPIRED` | "Refreshing your feed…" then restart |
| Eligibility re-check mid-scroll | Item gone | Drop and backfill | No dead cards |
| Impressions endpoint | Error | Client retries with same `batch_id`; drops after 3 attempts | Nothing |
| Telemetry vendor | Down | Buffer locally (capped, e.g. 200 events / 1 MB); never block UI | Nothing |

The pattern is consistent: **degrade relevance freely, never degrade eligibility.**

---

## 12. Testing plan

### 12.1 Unit

- Eligibility predicate returns false for each of the 12 rejection reasons, with one fixture per reason.
- A fresh account row reads `personalization = false` and `analytics = false` before any consent write (SR-01 regression guard).
- Score is monotonic in each feature when all else is equal.
- Weight renormalisation for non-personalised cohorts sums to 1.0 within 1e-6.
- Diversification never exceeds 2 per retailer in a rolling 10, or 30% in any 20, unless `diversity_relaxed` is set.
- Fair-slot reservation is honoured when at least `reserved_fair_slots` new-retailer items exist.
- Cursor encode/decode round-trips; a single flipped byte fails.
- Reason-chip selection returns at most one chip and only from the approved enum.

### 12.2 Integration (database)

- Snapshot created once for rapid double-refresh.
- Page 2 contains no `product_id` from page 1.
- Product sold out between pages is removed, not shown.
- Suspending a retailer between pages removes all its items.
- Concurrent requests for the same cursor return identical pages.

### 12.3 Property-based

- For random catalogues and random sessions: output contains no duplicate ids; every id is eligible at snapshot time; output length ≤ capacity; caps hold or the flag is set.

### 12.4 Security / red team

Each row of section 10 becomes an executable test. The suite must include, at minimum:

1. Unapproved SKU leak (12 variants).
2. Tenant isolation for retailer listing reads.
3. Price tampering at checkout.
4. Forged cursor.
5. Cross-session snapshot read.
6. Fabricated impressions and bulk impression spam.
7. Impression replay (`batch_id` reuse).
8. Stale inventory: reserve between page and checkout.
9. Duplicate pagination across 10 pages.
10. Popularity manipulation from a single device.
11. Approval-then-edit content change.
12. Consent withdrawal mid-session (next request must be non-personalised).

### 12.5 Load

- 200 concurrent sessions, 10 pages each, 20 items per page, against a seeded 10,000-product catalogue.
- Measure p50/p95, error rate and database connections. These produce the first real numbers; until then the budgets in section 8 are targets.

### 12.6 Accessibility

- Every card exposes an accessible name of the form "<title>, <price>, <availability>".
- Reason chip is announced and not conveyed by colour alone.
- Feed announces "Page loaded, N items" on pagination for TalkBack.
- Layout survives 200% font scale without clipping the price.

---

## 13. Evaluation

### 13.1 Metrics

| Metric | Definition | Source | Guardrail |
|---|---|---|---|
| Coverage | Distinct products shown / eligible products | Server | ≥ 60% weekly (proposed) |
| Validated cart-add rate | Server-confirmed adds / valid impressions | Server | Primary |
| Paid-order conversion | Paid orders / sessions with a feed view | Server | Primary |
| GMV | Sum of paid, not-refunded order value | Server | Reported, not optimised alone |
| Return/complaint rate | Returns + complaints / delivered orders | Server | Must not rise |
| Hide rate | Hides / valid impressions | Server | Must not rise |
| Retailer concentration | Max retailer share of impressions in 20 | Server | ≤ 30% |
| New-retailer share | Impressions for retailers < 30 days old | Server | ≥ 5% |
| Explore share | Impressions from the exploration source | Server | 8–12% |
| Opt-out rate | Opt-outs / signed-in sessions | Server | Monitor |
| Latency | API p50/p95 | Server | Budgets §8 |
| Data cost | Bytes per session | Client, coarse | Monitor |

### 13.2 Offline evaluation

Replay 8 weeks of consented logs through a candidate configuration and compute the same metrics with inverse-propensity weighting to correct for the logging policy. **Propensity logging is a dependency**: every impression must store the score rank it was served at, or offline evaluation is biased. This is why `position` is stored.

### 13.3 Online experiments

- **Interleaving first** (cheap, sensitive, no user split) to choose between candidate configurations.
- **A/B** only for changes that affect the whole experience.
- Assignment is by `customer_key` where signed in, else by stable device `session_key` (sticky, hash-based).
- Guardrails: return rate, complaint rate, hide rate, latency, error rate, opt-out rate. Any guardrail breach pauses the experiment automatically.
- Sample size is computed from the observed baseline and a minimum detectable effect chosen by the owner; **no number is asserted here** because no baseline has been measured.

### 13.4 Anti-patterns explicitly rejected

Optimising time-in-app, scroll depth, or impression count. Those reward compulsion, not purchase. A feed that shows fewer items and produces more delivered orders is a success.

---

## 14. Migration and rollout

| Phase | Deliverable | Gate |
|---|---|---|
| **M0** | This specification approved; markup policy decided; consent copy approved | Owner sign-off |
| **M1** | PostgreSQL schema (M1-01…06), eligibility view, seeded from current catalog export | View returns the same 13+8 products as today's app, with the same rejection reasons |
| **M2** | Read-only feed API, non-personalised only, behind a flag; app consumes it for guests | Guest feed matches or beats the current static list in a blind review |
| **M3** | Server events: cart-add, paid order feed `catalog_event`; popularity + new + exploration sources | Popularity withholds itself below k=30; no fabricated numbers |
| **M4** | Interests, consent, affinity, reason chips, feedback | Opt-out and reset tests pass |
| **M5** | Diversification caps, fair exposure, experiment assignment | Caps hold under property tests |
| **M6** | Personalised rollout to 5% → 25% → 100% | Guardrails stable for 14 days at each step |

**Kill switch:** a single `feed_config` flag returns the **static eligible list** (newest 40 eligible products, deterministic). It is not a fallback to an old ranking; it is a minimal, always-safe surface.

**Nothing in M0–M6 authorises changing the current app.** Implementation requires a separate instruction.

---

## 15. Search note (out of scope)

The repo already contains a better multi-word, description-aware matcher than the app uses (`packages/core/domain/discovery.js:18-29`), while mobile performs a single `.includes()` (`apps/mobile/src/catalog.tsx:327-329`). Separately, `filterCatalog` has no status gate and defaults `inStock` to false (`discovery.js:7,18-48`). Any future search work must reuse the eligibility view from section 5.3 rather than call `filterCatalog` over an unfiltered array. Search engine selection remains ADR-12 open.

---

## 16. Traceability

| Requirement | Where satisfied |
|---|---|
| SS-DISC-001 | §5.3, §6.3, §12.1 |
| SS-DISC-002 | §5.3 (12 rejection reasons), §12.4 test 1 |
| SS-DISC-003 | §5.7 snapshot + §12.2 |
| SS-DISC-004 | §5.7 cursor contract, §12.2 |
| SS-DISC-005 | §5.4 cold-start redistribution |
| SS-DISC-006 | §6.1 preferences, §9 |
| SS-DISC-007 | §9 opt-out, §12.4 test 12 |
| SS-DISC-008 | §5.5 reason chips, §12.1 |
| SS-DISC-009 | §5.6 retailer cap |
| SS-DISC-010 | §5.6 category cap |
| SS-DISC-011 | §5.6 fair slots |
| SS-DISC-012 | §11 (offline is client-cached; server never serves stale eligibility) |
| SS-DISC-013 | §6.3 `empty_reason` |
| SS-DISC-014 | §6.3 `data_saver`, §8 payload budget |
| SS-DISC-015 | §6.6 |
| SS-DISC-016 | §6.5 server-computed `valid` |
| SS-DISC-017 | §5.3, §12.4 test 1 |
| SS-DISC-018 | §4.3 price snapshot, §10 price tampering |
| SS-DISC-019 | §12.6 |
| SS-DISC-020 | §11 popularity unavailable |

Every row must also appear in `10-acceptance-matrix.md` with status. It is not repeated here.

---

## 17. Assumptions

1. PostgreSQL 15+ with `pgcrypto` is available in both interim and target hosting.
2. Better Auth can issue a token the API can verify (JWKS or introspection). **Not verified in this repo** — see `07` and D-ARCH-03.
3. Retailer `status` and `suspended_at` will exist server-side; today they exist only in a local snapshot.
4. Coverage data ("can we deliver to Gweru?") will be owned by operations and shared with checkout.
5. 10,000 products and 200 concurrent sessions are planning assumptions for load tests, not forecasts.

---

## 18. Blocked items

- **No database to test against.** Schema is unexecuted SQL; syntax and index choices are reviewed by reading, not by running.
- **No measured baseline.** Every latency, conversion and sample-size figure is a target or a method.
- **Paynow contract unretrieved** (403), which blocks the `catalog_event.kind='paid_order'` source in production.
- **Better Auth ↔ API token verification unproven** in this repository.
- **Markup policy undecided**, so `price_snapshot` has a shape but no rule.

---

## 19. Open questions and decisions requested

| ID | Question | Options | Recommendation |
|---|---|---|---|
| Q-03-01 | Snapshot TTL 20 minutes and capacity 120 — acceptable? | 20/120, 10/60, 30/240 | 20/120 for MVP |
| Q-03-02 | Is 30 distinct sessions the right popularity floor? | 30, 50, 100 | 30 in pilot, raise with traffic |
| Q-03-03 | May anonymous users see town-level popularity? | yes (k≥30 aggregate) / no | yes, aggregate only, no personal affinity |
| Q-03-04 | Personalisation default for new accounts | off (recommended) / on | **off** — opt-in for behavioural signals |
| Q-03-05 | Affinity retention | 30 / 90 / 180 days | 90 |
| Q-03-06 | Is one reason chip enough, or should cards show none? | one / none | one, only when contribution ≥ 0.35 |
| Q-03-07 | Who owns `fulfilment_coverage`? | operations / logistics partner | operations, ShopSure-controlled |
| Q-03-08 | Approve the 12 rejection-reason enum as the canonical set? | yes / amend | yes; additions require a migration |
| D-03-01 | Approve the snapshot-cursor design over pure keyset | approve / reject | approve |
| D-03-02 | Approve fail-closed eligibility (503 rather than stale) | approve / reject | approve |

---

**Files written in this stage:** `Shein/outputs/03-feed-techspec.md`.
**Next:** `04-visual-shopping-prd.md` and `05-outfits-spec.md`.
