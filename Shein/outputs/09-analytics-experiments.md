# 09 — Measurement, instrumentation and experiments

**Status:** Proposed — no product analytics or error tracking is installed. Every event, funnel and threshold below is a design, not a measured result.
**Owner / approver:** Product owner (event purpose and consent); data protection reviewer (PII, retention and stitching); principal backend engineer (authoritative events and correlation); operations lead (GlitchTip routing).
**Updated:** 2026-11-17.
**Sources:** `00-repo-audit.md`; `03` §7 and §13; `04` §15; `05` §15; `06` §11–§13; `08` ADR-26/ADR-27; SRC-014 (PostHog best practices) in `../research/source-register.md`; `prompts/06-product-analytics-qa.md`; `templates/ANALYTICS.events-starter.md`.
**Dependencies:** ADR-08 (PostHog + GlitchTip) is **selected but not installed**. Authoritative events depend on the business API (`07`), which does not exist. Identity stitching depends on Better Auth and the identity bridge (D-ARCH-03), which is unproven in this repo.
**Open questions:** §16. Blocking: analytics consent default, identity stitching permission, and retention periods.

> **Truth rule (from ADR-26).** Client events describe *intent* — a page rendered, a tap, a wish. Server events describe *facts* — money, stock, consent, custody, order creation. **No funnel, dashboard or experiment may count a client event as a sale.** The app currently has no analytics at all (`00-repo-audit.md` §11); the retailer "Insights" card is a local computation over seeded fixture orders and explicitly says so (`apps/mobile/src/studio.tsx:81-84`, `packages/core/domain/customerAnalytics.js:21`). Nothing in this document is evidence that measurement exists.

---

## 1. What exists today (verified)

| Claim | Evidence | Reality |
|---|---|---|
| PostHog is connected | Repo-wide search for `posthog` in tracked source | **Zero matches** outside this untracked pack |
| GlitchTip / Sentry is connected | Search; `apps/web/src/control/monitoring.js:39-57` | Zero SDK matches; the Control page literally reports *"Error tracking: Not connected"*, *"Uptime monitor: Not connected"* |
| Crash reporting | `apps/mobile/app/_layout.tsx:89-104` | A render-level error boundary with a retry button. No upload, breadcrumbs or device context |
| Conversion / retention metrics | `packages/core/domain/customerAnalytics.js:1-2` | *"Explicit demo observations, never an identity service."* Only `signup`/`login` counts with a SHA-256 contact key; UI warns inactivity is a 30-day sign-in proxy, not churn |
| Order revenue | `apps/web/src/operations/BusinessInsights.jsx:78-92` | Gated on `commerce.paymentFeed` containing `CAPTURED`/`REFUNDED`; nothing writes it, so the UI says *"Payment feed not connected"* |
| Event transport | No fetch to a telemetry host in `apps/mobile/**/*.tsx` | Absent |

**Consequence:** there is no baseline. Every number in §11–§13 is a proposed threshold or a formula to be populated after measurement. None is a claimed observation.

---

## 2. Principles

| # | Principle | Consequence |
|---|---|---|
| P1 | Facts come from the server | `payment_verified`, `order_created`, `cart_add_succeeded`, consent and custody events are emitted only by the business API |
| P2 | Client events are claims about experience | An impression is "the client says a card was on screen"; the server computes validity and never trusts a client `valid` flag (`03` §6.5) |
| P3 | One event, one meaning | Names are versioned (`feed_page_loaded.v1`). A rename is a new event with a documented alias, never a silent change |
| P4 | No raw identifiers or content | No name, phone, email, address, free-text query, image byte, image URL, QR value, PIN or card data — ever |
| P5 | Consent before collection | Analytics consent is an explicit toggle; behavioural collection is off until granted; withdrawal stops collection and deletes derived data |
| P6 | Idempotency everywhere | Every event has an `event_id`; every batch has a `batch_id`; replay is a no-op |
| P7 | Reproducibility | Every event carries `config_version` and, where relevant, `snapshot_id` so a result can be reconstructed |
| P8 | Measure outcomes, not engagement theatre | Primary outcomes are paid orders and delivered orders. Time-in-app and raw impression count are explicitly rejected metrics (`03` §13.4) |
| P9 | Scrub at the edge | PII filtering runs in the client SDK **and** in a server-side ingest proxy; GlitchTip drops request bodies for payment and Lens endpoints |
| P10 | No invented baselines | Thresholds are labelled *proposed* until a 14-day measurement window produces a real figure |

---

## 3. Event envelope

Every event, from any source, carries this envelope. Unknown fields are rejected by the schema registry, not passed through.

| Field | Type | Required | Notes |
|---|---|---|---|
| `event` | string | yes | Versioned canonical name, e.g. `product_impression.v1` |
| `event_id` | uuid | yes | Client-generated for client events; server-generated otherwise |
| `occurred_at` | ISO-8601 | yes | Client clock; server records `received_at` and `clock_skew_ms` |
| `source` | enum | yes | `client_android`, `client_web`, `server_api`, `server_worker` |
| `session_key` | string | yes | HMAC of the anonymous session id; never the raw id |
| `customer_key` | string | no | HMAC of the user id — present only when signed in **and** analytics consent is granted |
| `surface` | enum | no | `discover`, `category`, `search`, `look`, `lens`, `product`, `checkout`, `orders`, `studio`, `collect`, `courier` |
| `config_version` | string | no | Ranking / complement / consent configuration in force |
| `snapshot_id` | uuid | no | Feed or look reproducibility key |
| `app_version` | string | client | e.g. `1.4.2` |
| `app_build` | integer | client | Android build number |
| `release_channel` | enum | client | `development`, `preview`, `production` |
| `platform` | enum | yes | `android`, `web` |
| `device_class` | enum | client | `low`, `mid`, `high` — coarse tier, **not** a fingerprint |
| `correlation_id` | uuid | server | Matches the API request log line and GlitchTip event |
| `endpoint` | string | server | Route template, e.g. `POST /v1/orders` — never a full URL with ids |
| `endpoint_status` | integer | server | HTTP status of the originating request |
| `experiment` | string | no | `experiment_id:variant` if the session is assigned; never a PII bucket |

**Prohibited property-name lint:** `name`, `email`, `phone`, `address`, `street`, `postcode`, `query_text`, `search_term`, `image`, `image_url`, `photo`, `exif`, `token`, `qr`, `pin`, `password`, `pan`, `cvv`, `card`. A CI test scans the schema registry and fails the build on a match. Enforced again at ingest.

**Identity stitching rule.** Client events and server events join on `session_key`. `customer_key` is added only after a verified login **and** `POST /v1/session/link` with current analytics consent (`03` §9). An anonymous session that never links remains anonymous forever. Stitch rows are deleted with the account. Stitching is **off** by default and is a blocking owner decision (Q-09-02).

---

## 4. Event registry

Column key for *Source of truth*: **S** = server fact, **C** = client claim. *Sensitivity*: **high** = tied to a person or a photo, **medium** = behaviour with a pseudonym, **low** = aggregate-safe.

| # | Event | Emitter | Trigger | Required properties | Enum / accepted values | Truth | Sens. | Idempotency key |
|---|---|---|---|---|---|---|---|---|
| 1 | `app_opened.v1` | Client (Android/Web) | App enters foreground after ≥ 30 s background | `session_key`, `app_version`, `release_channel`, `platform` | channel per §3 | C | low | `event_id` |
| 2 | `onboarding_interest_set.v1` | **Server** | Preferences saved | `customer_key`, `kind`, `value_count`, `consent_version` | kind: `category`, `size`, `budget`, `occasion` | S | medium | preference write id |
| 3 | `onboarding_interest_skipped.v1` | Client | User taps Skip | `session_key`, `entry_point` | `first_run`, `settings` | C | low | `event_id` |
| 4 | `feed_page_loaded.v1` | Client | A valid page response renders | `snapshot_id`, `surface`, `config_version`, `item_count`, `page_index` | surface per §3 | C | low | `session_key+snapshot_id+page_index` |
| 5 | `product_impression.v1` | Client batch → **server validates** | Card ≥ 50% visible for ≥ 1000 ms | `product_id`, `snapshot_id`, `position`, `visible_ms`, `viewport_ratio` | `valid` computed server-side | C→S | low | `batch_id+product_id` (`03` §6.5) |
| 6 | `product_tapped.v1` | Client | Card tapped to open detail | `product_id`, `source_surface`, `position` | source per §3 | C | low | `event_id` |
| 7 | `product_detail_viewed.v1` | Client | Detail screen becomes visible | `product_id`, `source_surface`, `snapshot_id` | — | C | low | `event_id` |
| 8 | `variant_selected.v1` | Client | Size/colour chosen | `product_id`, `sku`, `in_stock` (client observation) | — | C | medium | `event_id` |
| 9 | `item_favourited.v1` | **Server** | Wishlist mutation commits | `customer_key`, `product_id`, `action` | action: `added`, `removed` | S | medium | mutation id |
| 10 | `cart_add_requested.v1` | Client | Add-to-cart tapped | `product_id`, `sku`, `quantity`, `surface` | — | C | low | `event_id` |
| 11 | `cart_add_succeeded.v1` | **Server** | Cart line written | `session_key`, `product_id`, `sku`, `quantity`, `line_id` | — | S | medium | mutation id |
| 12 | `cart_add_failed.v1` | **Server** | Add rejected | `session_key`, `product_id`, `reason_code` | `OUT_OF_STOCK`, `INELIGIBLE`, `SUSPENDED`, `NOT_DELIVERABLE`, `INVALID_VARIANT` | S | medium | request id |
| 13 | `checkout_started.v1` | Client | Checkout screen renders with a non-empty bag | `session_key`, `line_count`, `currency` | currency: `USD` (enum, fixed) | C | low | `event_id` |
| 14 | `payment_initiated.v1` | **Server** | Provider accepted the intent | `order_key`, `provider_ref_key`, `currency`, `amount_minor` | — | S | high | intent id |
| 15 | `payment_pending.v1` | **Server** | Provider reports no verified outcome | `order_key`, `reason` | `AWAITING_CUSTOMER`, `PROVIDER_UNREACHABLE` | S | high | status-transition id |
| 16 | `payment_verified.v1` | **Server** | Status query confirms `PAID` with matching amount | `order_key`, `currency`, `amount_minor`, `provider_ref_key` | — | S | **high** | status-transition id |
| 17 | `payment_failed.v1` | **Server** | Verified failure, expiry or rejection | `order_key`, `reason_code` | `DECLINED`, `EXPIRED`, `CANCELLED`, `MISMATCH` | S | high | status-transition id |
| 18 | `order_created.v1` | **Server** | Order row commits (never payment) | `order_key`, `line_count`, `group_count`, `currency`, `experiment` | — | S | high | order id + idempotency key |
| 19 | `image_search_started.v1` | Client | Consent accepted and query started | `session_key`, `source` | source: `camera`, `gallery` | C | high | `event_id` |
| 20 | `image_search_results.v1` | Server (on-device path: client summary) | Results returned | `query_key`, `band`, `result_count`, `latency_ms`, `path` | band: `close`, `similar`, `none`; path: `on_device`, `server` | S/C | high | query id |
| 21 | `image_search_failed.v1` | Client | Rejection, timeout or unavailable | `session_key`, `reason_code` | `REJECTED`, `TIMEOUT`, `UNAVAILABLE`, `OFFLINE`, `CONSENT` | C | medium | `event_id` |
| 22 | `look_viewed.v1` | Client | Look detail renders | `look_id`, `item_count`, `surface` | — | C | low | `event_id` |
| 23 | `look_item_selected.v1` | Client | Hotspot or list item opened | `look_id`, `slot`, `product_id` | slot per `05` §5 | C | low | `event_id` |
| 24 | `look_added_to_cart.v1` | **Server** | Look add mutation commits | `look_id`, `outcomes` (counts only), `customer_key` | — | S | medium | add request id |
| 25 | `feed_feedback_negative.v1` | **Server** | Hide / not-interested / report write | `session_key`, `action`, `reason_code` | action: `hide`, `undo_hide`, `not_interested`, `report`; reason per `03` §6.6 | S | medium | feedback id |
| 26 | `user_personalization_opt_out.v1` | **Server** | Preference toggle saved | `customer_key`, `previous`, `new`, `consent_version` | `true`/`false` | S | medium | preference write id |
| 27 | `search_query_submitted.v1` | Server (client sends opaque ref) | Search executed | `session_key`, `query_key`, `result_count`, `filter_count` | **`query_key` = HMAC of normalised query; never the text** | C→S | **high** | request id |
| 28 | `catalog_event.v1` | **Server** | Internal popularity fact | `product_id`, `kind`, `town`, `session_key` | kind: `cart_add`, `paid_order` | S | medium | mutation id |
| 29 | `look_component_unavailable.v1` | Client | A look slot renders unavailable | `look_id`, `slot`, `reason_band` | slot per `05` §5; band: `out_of_stock`, `held`, `not_deliverable` | C | low | `event_id` |
| 30 | `look_auto_withdrawn.v1` | **Server** | Anchor ineligibility unpublishes a look | `look_id`, `reason` | reason: `ANCHOR_UNAVAILABLE` | S | low | look state-transition id |
| 31 | `complements_requested.v1` | Client | Complements endpoint called | `anchor_product_id`, `size_supplied`, `occasion_supplied` | booleans for the two supplied flags | C | low | `event_id` |
| 32 | `complement_outfit_viewed.v1` | Client | An outfit candidate renders | `outfit_id`, `config_version`, `position` | — | C | low | `event_id` |
| 33 | `complement_item_added.v1` | **Server** | A complement line commits to cart | `outfit_id`, `slot`, `product_id` | slot per `05` §11.1 | S | medium | mutation id |
| 34 | `refund_requested.v1` | **Server** | Refund intent approved and created | `order_key`, `reason_code`, `amount_minor` | reason per `06` §12.1 | S | high | refund intent id |
| 35 | `refund_completed.v1` | **Server** | Provider confirms the refund | `order_key`, `amount_minor`, `provider_ref_key` | — | S | high | refund state-transition id |
| 36 | `refund_failed.v1` | **Server** | Refund rejected or reversed | `order_key`, `reason_code` | `DECLINED`, `PROVIDER_UNAVAILABLE`, `REVERSED` | S | high | refund state-transition id |
| 37 | `feed_eligibility_dropped` | **Server (internal counter)** | An item fails an eligibility reason during a feed read | `reason_code`, `surface`, `count` | 12 codes per `03` §5.3 | S | low | aggregate per minute; **not** a product analytics event |
| 38 | `governance_audit` | **Server (internal counter)** | An approval, moderation or privileged action is recorded | `action`, `actor_role`, `target_type` | action enum per `06` §13.1 | S | medium | audit row id; **not** a product analytics event |

**Registry classification.** Events 1–36 are product/service events subject to the §3 envelope, PII lint and the consent rules. Events 37–38 are **operational counters and audit records**, registered here so that every telemetry reference in `10-acceptance-matrix.md` resolves to a named, owned definition. They are emitted regardless of the analytics consent toggle under the same "essential operational facts" rule as `order_created`, carry no behavioural profile, and follow the operational/financial retention policies in `06` §13.3 rather than the 90-day analytics retention in §6.2. They are excluded from product funnels by construction.

**Alias mapping (honest reconciliation with the template).** The starter template uses shorter names. Canonical names in this table win; aliases are recorded so a future review does not treat them as missing events: `feed_loaded` → 4; `product_opened` → 7; `product_added_to_cart` → 11; `visual_search_submitted` → 19; `look_opened` → 22; `personalization_disabled` → 26.

**Coverage check against the prompt list:** `app_opened` (1), onboarding set/skipped (2/3), `feed_page_loaded` (4), `product_impression` (5), `product_tapped` (6), `product_detail_viewed` (7), `variant_selected` (8), `item_favourited` (9), `cart_add_requested` (10), `cart_add_succeeded/failed` (11/12), `checkout_started` (13), `payment_initiated` (14), `payment_verified/failed/pending` (16/17/15), `order_created` (18), `image_search_started/results/failed` (19/20/21), `look_viewed` (22), `look_item_selected` (23), `look_added_to_cart` (24), `feed_feedback_negative` (25), `user_personalization_opt_out` (26), `search_query_submitted` (27). All requested events are present. `catalog_event` (28) is added because ADR-16 scoring depends on a server-owned popularity fact. Rows 29–36 were added after independent review (SR-02) because `05` §15 and `06` §14.2 declare look/complement and refund events that the registry had omitted; rows 37–38 resolve the counter names previously noted as undefined in `10` §4. The registry therefore contains **38 named signals (36 events + 2 internal counters)**, not 28. No requirement was added or upgraded by this correction — only names that other documents already used were given a canonical definition.

---

## 5. Detailed contracts for the highest-risk events

### 5.1 `product_impression.v1`

The only event where the client claims a fact the server then judges. Contract from `03` §6.5:

```json
{
  "event": "product_impression.v1",
  "event_id": "3c9e7f10-2222-4b33-8c44-555555555555",
  "batch_id": "b1d2e3f4-...",
  "source": "client_android",
  "session_key": "hmac-...",
  "snapshot_id": "b0c1d2e3-4f50-4a61-8b72-c3d4e5f60718",
  "items": [
    { "product_id": "8a1f...0001", "position": 0, "visible_ms": 1450, "viewport_ratio": 0.87 }
  ]
}
```

Server rules: `valid = visible_ms ≥ 1000 AND viewport_ratio ≥ 0.5`, computed server-side; positions must exist in the snapshot; unknown ids are discarded; a `valid` field supplied by the client is rejected as an unknown field; batches are capped at 50 items and one per 5 seconds per session; `batch_id + product_id` is unique. Dedupe is therefore structural, not best-effort.

### 5.2 `payment_verified.v1`

```json
{
  "event": "payment_verified.v1",
  "event_id": "svr-9a8b...",
  "source": "server_api",
  "correlation_id": "7f3c...",
  "endpoint": "POST /v1/payments/callbacks",
  "endpoint_status": 200,
  "order_key": "hmac-of-order-id",
  "currency": "USD",
  "amount_minor": 6300,
  "provider_ref_key": "hmac-of-provider-reference",
  "occurred_at": "2026-11-17T09:14:02Z"
}
```

Emitted **only** after the verification path in `06` §8.1 succeeds: signature valid, event id de-duplicated, amount and currency matched, and a provider status query confirms payment. A callback alone never emits this event. Customer success animation never emits it. No PAN, CVV, card expiry, phone number or raw provider reference appears.

### 5.3 `search_query_submitted.v1`

Search text is high-risk free text: it can contain phone numbers, names or intimate terms. The client normalises (lowercase, trim, collapse whitespace), HMACs the normalised string with a key held by the API, and sends only `query_key`. The API records result count and filter count. **No raw query is stored in analytics.** If the product later needs query-level relevance analysis, that requires a separate privacy review and a short retention with a stated purpose (Q-09-05).

### 5.4 `image_search_*.v1`

Never emit image bytes, data URLs, signed URLs, object keys, EXIF, face-detection results or derived vectors. Properties are limited to `source`, `band`, `result_count`, `latency_ms`, `path` and `reason_code`. `query_key` is an opaque query id, not an image hash that could be reversed into a lookup. This directly implements `04` §6.2.

---

## 6. Consent, privacy and retention

### 6.1 Consent model

| Toggle | Default | Controls | Withdrawal effect |
|---|---|---|---|
| `personalization` | **off** (ADR-21) | Behavioural affinity, reason chips, personalised ranking | `affinity` rows deleted; next feed request non-personalised |
| `analytics` | **off** until owner decides otherwise (Q-09-01) | Non-essential product events (2, 3, 4–13, 19, 21–23, 27) | Stop collection immediately; delete or de-identify derived cohorts within 30 days |
| `lens_consent` | off | Photo capture/use | Retained query images deleted; Lens entry disabled (`04`) |
| `session_link` | off | Anonymous → account stitching | Delete `identity_link`; future events stay anonymous |

Essential operational events (server facts needed to run the service — `order_created`, `payment_*`, `cart_add_*`, consent writes, custody events) are recorded regardless of the analytics toggle, but they carry no marketing or profiling purpose and are retained under operational/financial policies, not analytics retention. This distinction must be stated in the privacy notice; it is not a loophole for collecting profiles.

### 6.2 Retention (proposed; owner decision required)

| Data class | Retention | Mechanism |
|---|---|---|
| Client product events (PostHog) | 90 days raw, then aggregate only | Vendor retention setting + documented export of aggregates |
| Server authoritative events | 12 months | Separate ingest pipeline with its own key |
| `product_impression` rows in `03` schema | 90 days raw, then daily aggregates | Scheduled purge |
| `affinity` | `min(90 days, customer setting)` | Purge job (`03` §4.4) |
| Lens queries | 24 h (Q-04-01) | Object lifecycle + application delete (`04` §11.3) |
| Search `query_key` | 30 days | HMAC means it is not reversible without the server key |
| GlitchTip issues | 90 days, PII-scrubbed | Vendor setting; no request bodies on payment/Lens routes |
| Cohort/aggregate tables | 24 months | No row-level identifiers |

A single daily purge job covers all of these; the implementation technology is undecided (ADR-14). A test asserts zero rows older than the stated retention for each class (ADR-27).

### 6.3 Data residency

PostHog and GlitchTip are managed services (ADR-08). Their processing region must be confirmed before launch (Q-09-06). If either cannot process in an acceptable region, use self-hosted instances or do not collect the affected events. Vendor configuration is **not** verified in this repo.

---

## 7. Funnel definitions (PostHog)

All funnels are **draft queries** against the canonical events. Thresholds in §11 are proposed, not measured. Each funnel separates anonymous and signed-in cohorts and excludes internal release channels.

### 7.1 Discover → paid order

```mermaid
flowchart LR
  A["app_opened"] --> B["feed_page_loaded"]
  B --> C["product_impression (valid)"]
  C --> D["product_tapped"]
  D --> E["product_detail_viewed"]
  E --> F["cart_add_succeeded"]
  F --> G["checkout_started"]
  G --> H["order_created"]
  H --> I["payment_verified"]
```

Text alternative: app open → feed page load → valid impression → tap → detail view → server-confirmed cart add → checkout start → server order creation → server-verified payment. Only the last four steps may be used to claim commercial outcomes.

**Step guards:** `cart_add_succeeded` is a server event; a `cart_add_requested` that never succeeds is a failure, not a drop-off to be silently ignored. `order_created` without `payment_verified` within the payment window is `payment_pending`/`payment_failed`, never a sale.

### 7.2 Visual search funnel

`image_search_started` → `image_search_results` (band ≠ `none`) → `product_tapped` (source `lens`) → `cart_add_succeeded` → `payment_verified`. The `none` band is reported separately as an *honesty* outcome, not treated purely as failure (a truthful no-match is better than a fabricated match — `04` §9).

### 7.3 Look funnel

`look_viewed` → `look_item_selected` → `look_added_to_cart` (server) → `checkout_started` → `payment_verified`. Report partial-availability rate alongside conversion: a look where one of five items is unavailable is a distinct experience, not a generic drop-off.

### 7.4 Funnel integrity rules

1. A step fires at most once per `event_id`/dedupe key.
2. Steps are ordered by `occurred_at` with server `received_at` correcting for `clock_skew_ms` > 5 s.
3. Any funnel that ends in `payment_verified` must record the `order_key`; funnels without it are diagnostics only.
4. Backfills use documented migration events, never a rewrite of historical events.

---

## 8. Cohorts, dashboards and alerts

### 8.1 Cohorts

| Cohort | Definition | Why separate |
|---|---|---|
| New — no consent | First 7 days, `analytics=off`, never signed in | The honest baseline; no behavioural signal |
| New — consented | First 7 days, `analytics=on` | Measures the value of opt-in |
| Guest anonymous | `customer_key` absent | Most Zimbabwean first-use traffic may be here |
| Cold-start returning | Signed in, < 3 authoritative events | Ranking has almost no signal |
| Warm returning | Signed in, ≥ 3 authoritative events | Personalisation can contribute |
| Opted-out | `user_personalization_opt_out` most recent | Guardrail cohort: must not degrade |
| Low-bandwidth / low device | `device_class=low` or data-saver on | Bandwidth and hardware equity |
| Town | Coarse town from the request (never address) | Logistics and coverage differences |

Cohorts are recomputed daily from server facts plus the consent state, not from a client-supplied segment field.

### 8.2 Guardrail dashboards

| Dashboard | Panels | Audience |
|---|---|---|
| Trust & privacy | opt-out rate, consent withdrawal rate, Lens rejection rate, PII-lint failures, identity-link creations | Product + DPO |
| Eligibility integrity | `cart_add_failed` by reason, count of unapproved/OOS leaks in audits, price-change conflicts | Backend + merchandising |
| Payment health | `payment_initiated` → `payment_verified` rate, pending age, mismatch count, refund rate | Finance + backend |
| Discovery fairness | retailer concentration, new-retailer share, hide rate, coverage (`03` §13) | Product + merchandising |
| Experience | p50/p95 API latency, error rate by `endpoint_status`, abandoned sessions, offline events | Backend + mobile |
| Outcome | paid orders, delivered orders, returns/complaints, GMV from server facts only | Product + owner |

**No dashboard panel may be labelled "revenue" unless its source is `payment_verified` plus refunds.** The current demo's local insights are not revenue.

### 8.3 GlitchTip alerts (proposed triggers — no baseline exists)

| Alert | Trigger (proposal) | Severity | First action |
|---|---|---|---|
| Payment mismatch | Any `payment_verified` amount mismatch / `MISMATCH` failure | critical | Page finance; hold order |
| Eligibility leak | Any audited response containing an ineligible SKU | critical | Kill feed flag; incident |
| Credential replay breach | A consumed code accepted, or lockout bypassed | critical | Disable credential service; incident |
| Error-rate spike | 5× trailing 7-day median for 10 min, min 20 events | high | On-call backend |
| API latency | p95 > 900 ms for 15 min (`03` §8 target) | high | Check DB and cache |
| Negative stock | Any `available < 0` detected | critical | Halt checkout |
| Outbox dead-letter | Any dead-lettered notification | medium | Operations queue item |
| Lens upload failure | > 10% `image_search_failed(UNAVAILABLE)` in 15 min | medium | Check matcher; keep on-device path |
| PII lint failure | Any prohibited property in an event | high | Block release; scrub pipeline |
| Backup failure | Missed daily backup or failed restore drill | high | Ops incident |

Thresholds marked *proposal* must be recalibrated after a 14-day baseline. Alert fatigue is a real risk: every alert must name the first action and an owner, or it is not created.

---

## 9. Experiments

### 9.1 Assignment

- Hash-based, sticky: `bucket = HMAC(customer_key or session_key, experiment_id) mod 100`. Anonymous sessions use `session_key`; signed-in sessions use `customer_key` so the experience follows the account.
- A session that signs in mid-experiment is re-bucketed once (documented) or retained on the anonymous bucket for the experiment duration — owner choice (Q-09-07). Re-bucketing must not change a price or an order.
- Assignment is recorded in `experiment_assignment` (`03` §4.3) and echoed as `experiment` in the event envelope.

### 9.2 Stratification

Report every result separately for: **cold start vs returning**, **guest vs signed-in**, **consented vs opted-out**, and **low vs higher device class**. A single blended number can hide harm to new users — the exact failure the master brief warns about.

### 9.3 Guardrails (any breach pauses the experiment automatically)

| Guardrail | Threshold (proposed) |
|---|---|
| Privacy | No increase in opt-out/withdrawal rate; zero PII-lint failures |
| Eligibility | Zero unapproved/OOS/undeliverable items surfaced |
| Deceptive ranking | No reason chip unsupported by a feature contribution ≥ 0.35 (`03` §5.5); no hidden sponsored placement |
| Payment | No rise in `payment_failed`, mismatch or refund rate |
| Returns/complaints | No rise in returns or complaints per delivered order |
| Latency / errors | p95 within `03` §8 budget; error rate not above baseline |
| Fairness | retailer concentration ≤ 30%, new-retailer share ≥ 5%, explore share 8–12% (`03` §13) |
| Coverage | Distinct eligible products shown ≥ 60% weekly |

### 9.4 Success metrics (primary vs diagnostic)

| Primary | Diagnostic, not a target |
|---|---|
| `payment_verified` per session with a feed view | Impressions, taps, scroll depth |
| Delivered orders | Time in app |
| Validated cart-add rate | Number of photos uploaded |
| Return/complaint rate (guardrail) | Raw GMV without refunds |

Sample size is computed from the observed baseline and an owner-approved minimum detectable effect. **No sample size or lift is asserted here** because no baseline has been measured. Offline evaluation uses inverse-propensity weighting on stored impression positions (`03` §13.2); interleaving precedes any A/B test.

---

## 10. Test plan (events fire once, nothing sensitive leaks)

| # | Test | Expected |
|---|---|---|
| T-09-01 | Fresh install, no consent | Only essential server facts recorded; no product analytics events |
| T-09-02 | Grant analytics consent, open feed | One `app_opened`, one `feed_page_loaded` per page; no duplicates |
| T-09-03 | Refresh the same page twice with the same `snapshot_id` | Dedupe key prevents a second `feed_page_loaded` for the same page index |
| T-09-04 | Card scrolled past in 200 ms | No valid `product_impression`; below threshold |
| T-09-05 | Same impression batch posted twice | Second is a no-op (`batch_id + product_id`) |
| T-09-06 | Client sends `valid: true` | Unknown field rejected; server computes validity |
| T-09-07 | Cart tap fails (out of stock) | `cart_add_requested` + `cart_add_failed` from server; **no** `cart_add_succeeded` |
| T-09-08 | Customer sees "paid" animation but provider unreachable | `payment_pending`, not `payment_verified`; no order progression |
| T-09-09 | Callback replayed 50× | One `payment_verified`; one state change (`06` S-06-04) |
| T-09-10 | Search for a phone number | Event contains `query_key` only; no phone digits in any payload |
| T-09-11 | Lens query with GPS EXIF | Events contain source/band/count only; no image data or EXIF |
| T-09-12 | Consent withdrawn mid-session | Collection stops immediately; derived cohorts deleted within 30 days |
| T-09-13 | Schema registry scan | Zero prohibited property names; CI fails on injection |
| T-09-14 | GlitchTip capture on payment route | Request body absent; correlation id present |
| T-09-15 | GlitchTip capture on Lens route | No image URL or bytes in breadcrumbs |
| T-09-16 | Anonymous then login with stitch off | No `customer_key` attached; events stay unlinked |
| T-09-17 | Anonymous then login with stitch on + consent | Events link only after `session/link`; stitch row deletable |
| T-09-18 | Clock skew of 2 minutes | `clock_skew_ms` recorded; funnel ordering corrected |
| T-09-19 | Release channel `development` | Events excluded from production dashboards |
| T-09-20 | Retention purge | Zero raw events older than stated retention; aggregates intact |
| T-09-21 | Experiment re-bucketing on login | Price and order unaffected; assignment change recorded |
| T-09-22 | Guardrail breach in a test experiment | Experiment pauses automatically; alert fires |

---

## 11. Requirements and acceptance

| ID | Requirement | Measurable acceptance |
|---|---|---|
| SS-AN-001 | Every event carries the §3 envelope | Schema validation passes for 100% of sampled events |
| SS-AN-002 | Client and server events are distinguishable | `source` is present and enumerable in all events |
| SS-AN-003 | Money facts are server-only | No client can emit `payment_verified` or `order_created`; schema test proves it |
| SS-AN-004 | Impression is meaningful and deduped | T-09-04 and T-09-05 pass |
| SS-AN-005 | Cart add requested vs succeeded are distinct | T-09-07 passes |
| SS-AN-006 | Payment truth is authoritative | T-09-08 and T-09-09 pass |
| SS-AN-007 | No prohibited property leaks | T-09-10, T-09-11, T-09-13 pass |
| SS-AN-008 | Consent gates collection and withdrawal stops it | T-09-01, T-09-12 pass |
| SS-AN-009 | Identity stitching is consented and reversible | T-09-16, T-09-17 pass |
| SS-AN-010 | Events are idempotent | Every event has a dedupe key; replay tests pass for impressions, callbacks, cart adds |
| SS-AN-011 | Android version, channel and correlation are captured | Present on all relevant events; development excluded from dashboards |
| SS-AN-012 | Order ids are pseudonymised | `order_key` is HMAC; no raw order id in any analytics event |
| SS-AN-013 | Funnels are reproducible | Same inputs yield same counts; snapshots and config versions logged |
| SS-AN-014 | Guardrail dashboards exist | All six dashboards in §8.2 present with named owners |
| SS-AN-015 | Alerts have owners and first actions | Every §8.3 alert names both; none is a bare threshold |
| SS-AN-016 | Experiments stratify cold start vs returning | All experiment reports include the four §9.2 splits |
| SS-AN-017 | Thresholds are not presented as measured | Every §8.3 / §9.3 number labelled *proposed* until a 14-day baseline |
| SS-AN-018 | Retention is enforced | T-09-20 passes for every data class in §6.2 |
| SS-AN-019 | GlitchTip scrubs sensitive routes | T-09-14, T-09-15 pass |
| SS-AN-020 | No engagement-theatre success metric | Time-in-app and raw impression count absent from primary metrics |

---

## 12. Privacy settings and customer controls (UI contract)

| Control | Where | Behaviour |
|---|---|---|
| Personalisation toggle | Preferences | Off by default; on saves consent version; off deletes affinity and switches feed to contextual immediately |
| Analytics toggle | Preferences | Off by default; explains what is collected and the retention; withdrawal stops collection and schedules deletion |
| Photo search consent | Lens entry + Preferences | Per `04` §6; withdrawal deletes retained queries |
| "Delete my search history" | Preferences | Deletes `query_key` rows and Lens queries; returns a count, never the data |
| "How we use your data" | Preferences | Plain-language summary of §6; links to the privacy notice |
| Stitch control | Account | Explains anonymous→account linking; allows unlink (deletes `identity_link`) |
| Data export / erasure | Account | Requires identity verification; returns or deletes all personal rows; audit records the request |

A control that changes a setting but not the underlying collection is a deceptive control and fails acceptance. Withdrawal effects are tested, not merely described.

---

## 13. Zimbabwe and connectivity considerations

- Client events are buffered locally (bounded, e.g. 200 events / 1 MB) and flushed on connectivity; an event older than 7 days is dropped with a counter, not retried forever.
- Batching reduces radio use and data cost; impression batches are capped (`03` §6.5).
- No event carries a full image or media payload; uploads are a separate, consented path (`04`).
- A 2G-class device must not lose the shopping flow because telemetry is queued: telemetry never blocks the UI.
- Offline periods appear as `app_opened` with a connectivity flag; do not interpret a data gap as churn.

---

## 14. Assumptions

1. PostHog and GlitchTip can be configured with the retention and scrubbing described; **not verified** (vendor docs not inspected this session beyond SRC-014).
2. The business API can emit authoritative events with a `correlation_id` matching request logs. Depends on `07`, which does not exist.
3. Better Auth can supply a stable `customer_key` after verified login. Depends on D-ARCH-03.
4. A daily purge job exists. Depends on ADR-14 (open).
5. A 14-day measurement window is available before thresholds are treated as baselines.

---

## 15. Blocked items

- No analytics SDK installed and no business API to emit server events — the entire event registry is untestable today.
- No measured baseline: all thresholds in §8.3 and §9.3 are proposals.
- Paynow contract unretrieved (403), so `payment_verified` cannot be wired to a real provider.
- Identity bridge (B1/B2) undecided, so `customer_key` and stitching cannot be finalised.
- Vendor data-residency terms not confirmed.

---

## 16. Open questions and decisions

| ID | Question | Options | Recommendation |
|---|---|---|---|
| Q-09-01 | Analytics consent default | off / on | **off**; essential operational events remain |
| Q-09-02 | Anonymous→account stitching | allowed after consent / never | allow after explicit consent; off until D-ARCH-03 is proved |
| Q-09-03 | Raw event retention | 90 / 180 / 365 days | 90 days then aggregates |
| Q-09-04 | Server vs client event pipelines | one vendor for both / separate | two pipelines keyed by `source` to enforce the truth split |
| Q-09-05 | Store raw search text? | never / short-lived with review | never; keep `query_key` only |
| Q-09-06 | Vendor processing region | self-host / managed in-region / managed anywhere | in-region or self-hosted; confirm before launch |
| Q-09-07 | Re-bucket on login during experiment | yes / keep anonymous bucket | keep anonymous bucket for the experiment duration |
| Q-09-08 | Who owns each guardrail dashboard | product / backend / finance / ops | named owner per §8.2 row before launch |
| D-OBS-01 | Adopt ADR-26 division of truth | approve / reject | approve |
| D-OBS-02 | Adopt opt-in analytics and stitching | approve / reject | approve |

---

## 17. Traceability

`SS-AN-001`–`020` map into `10-acceptance-matrix.md`. This document also supplies the telemetry column for `SS-DISC-*`, `SS-LOOK-*`, `SS-VIS-*`, `SS-COM-*`, `SS-PAY-*` and `SS-SEC-*` rows. Status remains **Spec pending** — no event is implemented or tested.

---

**Files written in this stage:** `Shein/outputs/09-analytics-experiments.md`.
**Next:** `10-acceptance-matrix.md` (trace every `SS-*` requirement with status and evidence).
