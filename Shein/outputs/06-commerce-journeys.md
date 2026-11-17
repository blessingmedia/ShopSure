# 06 — Commerce, payment and fulfilment journeys

**Status:** Proposed — design only. No payment, server order or fulfilment service exists. The current app records `payment: "DEMO_NO_PAYMENT"`.
**Owner / approver:** ShopSure product owner (policy); principal backend engineer (contracts); finance/operations lead (markup, fees, refunds); security reviewer (no-contact and payment integrity).
**Updated:** 2026-11-17.
**Sources:** `00-repo-audit.md`; `03-feed-techspec.md`; `packages/core` files cited inline; `DECISIONS.md` (ADR-03/06/07); Paynow status **unverified** — see §3.
**Dependencies:** PostgreSQL (ADR-03), protected business API (ADR-06), Better Auth identity (ADR-04), Paynow sandbox (ADR-07), notification transport and job runner (ADR-14 open), markup policy (G3).
**Open questions:** §16. Blocking: markup rule, refund policy, reservation timeout, and the Paynow contract itself.

---

## 1. The one-sentence rule

> Money, stock, price and custody are proved by the server, in one transaction boundary per fact, and every customer-visible status is derived from those facts rather than written by whoever happens to be editing.

Everything below follows from that. The current code does many of the *rules* correctly but in one device's memory, with three different writers to `order.status` and a caller-supplied total (`00-repo-audit.md` §8A). This document replaces the authority model, not the business intent.

---

## 2. Current state versus required state

| Capability | Current (verified) | Required | Gap |
|---|---|---|---|
| Listing approval | Real state machine, client-side (`packages/core/studio/domain.js:2-9,40-45`; `apps/web/src/studio/CatalogProvider.jsx:285-331`) | Same machine, server-enforced, audited | Server + audit |
| Cart validation | Real, re-derives lines from published catalogue (`packages/core/domain/commerce.js:47-59`) | Same, server-side | Server |
| Price | Retailer price only; no markup (`grep markup` → 0) | Base + versioned markup + fees, snapshotted | **Missing entirely** |
| Total authority | `subtotalCents`/`totalCents` accepted from caller (`packages/core/demo/native.js:241-243` → `smartHandoff.js:112-116`) | Recomputed server-side; client money fields ignored | **Missing** |
| Payment | None; `payment: "DEMO_NO_PAYMENT"` (`native.js:244`) | Paynow sandbox, server-verified, idempotent | **Missing** |
| Reservation | Real (`inventory.js:19-63`), in-process, no timeout | Durable, expiring, reconcilable | Server + sweeper |
| Order status | **Three writers** (`orderState.js`, `smartHandoff.js:187-206`, `collect.js:147-170`) | One write authority; others project | **Architecture defect** |
| Collection credential | Derivable from parcel id (`collect.js:174`) | Random, hashed, single-use, expiring | **Security defect** |
| Custody | Real state machine with single-use verification (`smartHandoff.js:388-462`) | Same, server-authoritative | Server |
| Notifications | Local records, no delivery | Outbox with retry and dead-letter | **Missing** |
| Refund/return | None | Full state machine | **Missing** |
| Audit | Partial per-domain events | Append-only, queryable, retained | Partial |

**Read this table as the P0 backlog.** Nothing later in the document is implemented.

---

## 3. Paynow: what is and is not verified

> **Update 2026-11-17 (stage 14):** the earlier HTTP 403 blocker is **resolved**. The official Paynow Developer Hub was retrieved later the same day and the initiation fields, hash algorithm, status vocabulary, polling/trace behaviour and sandbox scenarios are now **verified vendor facts** — see `14-source-audit.md` §3 and SRC-017–023. The table below is therefore largely confirmed, not speculative. The adapter contract is still required (vendor strings must never leak into the rest of the system), and Paynow remains **unimplemented in ShopSure** with no merchant credentials. Items such as settlement timing, refund API and status-query rate limits were **not** covered by the pages read and remain to confirm.

This document specifies an **adapter contract** — the invariants ShopSure needs — and lists exactly what must be confirmed before implementation:

| Must confirm | Why it matters |
|---|---|
| Initiation request fields and response shape | Determines `payment_intent` columns and the redirect/instruction flow |
| Whether the customer is redirected, given a USSD instruction, or both | Determines the mobile UX and the pending-state copy |
| Callback/webhook authentication mechanism | Determines how `PAYMENT_CALLBACK_INVALID` is detected |
| Status query endpoint and its status vocabulary | This is the **source of truth** for reconciliation |
| Whether status queries are rate-limited or cost money | Determines poll interval and retry budget |
| Refund API (if any) and its asynchronous semantics | Determines whether refunds are automatic or manual |
| Sandbox behaviour: can it simulate failure, timeout and duplicate callback? | Determines testability |
| Settlement timing and reference format | Determines reconciliation against a bank statement |
| Currency and amount format (decimal vs minor units) | Prevents a 100× pricing error |

**Rule:** the vendor's exact status strings are mapped to ShopSure's internal enum in one adapter file with tests. The rest of the system never sees a vendor string.

---

## 4. Aggregate and authority model

### 4.1 One writer per fact

| Fact | Owning aggregate | Who may write | Who may read |
|---|---|---|---|
| Listing state | `product` | Retailer (to Draft/Submitted), moderator (to Published/Changes/Rejected) | All (published fields only) |
| Price | `price_snapshot` | Pricing service only, from an approved `markup_policy` | Feed, cart, checkout, receipts |
| Stock | `stock_by_node` | Inventory service only | Feed (banded), cart, checkout |
| Reservation | `reservation` | Checkout and inventory service | Order, fulfilment |
| Payment | `payment_intent` | Payment service only, from verified provider data | Order, support, finance |
| Fulfilment | `fulfilment_group` | Retailer (availability/ready), logistics (custody) | Customer (projected) |
| Custody | `custody_event` (append-only) | Courier and collection staff through verified actions | Operations, audit |
| Order status | **Derived projection** | **Nobody** — computed from the four aggregates above | Customer, support, retailer (scoped) |

`order.status` becoming a projection is the single most important structural change. Today three modules write it (`00-repo-audit.md` §8A). A projection removes the possibility of disagreement by construction.

```mermaid
flowchart LR
  P["payment_intent"] --> O["order_status<br/>(read-only projection)"]
  R["reservation"] --> O
  F["fulfilment_group"] --> O
  C["custody_event"] --> O
  O --> UI["Customer, retailer, support views"]
```

Text alternative: four aggregates own their facts; the order status is computed from them and never written directly.

### 4.2 Identifier and idempotency conventions

- All ids are UUIDv4, generated server-side.
- Every mutating endpoint requires `Idempotency-Key`. The server stores `(key, endpoint, request_hash, response_hash, status, created_at)` for 24 hours. A replay with the same key and same body returns the stored response; a replay with a different body returns `409 IDEMPOTENCY_CONFLICT`.
- Money is always an integer in minor units with an explicit currency. No floats, ever.

---

## 5. End-to-end journey

```mermaid
sequenceDiagram
  autonumber
  participant R as Retailer
  participant A as ShopSure admin
  participant C as Customer app
  participant API as Business API
  participant DB as PostgreSQL
  participant PN as Paynow
  participant CO as Courier
  participant HUB as Collection centre

  R->>API: Create listing (Draft)
  R->>API: Submit for review
  A->>API: Approve (Published)
  API->>DB: product.listing_status = Published
  C->>API: GET /feed (eligible only)
  C->>API: Add to cart (SKU + variant)
  API->>DB: Validate published + available
  C->>API: POST /orders (idempotency key)
  API->>DB: Compute price from base + markup policy
  API->>DB: Create order AWAITING_PAYMENT + reservations (TTL)
  API->>PN: Initiate payment
  PN-->>C: Redirect / instruction
  C->>PN: Customer pays
  PN->>API: Callback (trigger, not truth)
  API->>PN: Verify status (source of truth)
  API->>DB: payment_intent PAID, reservations confirmed
  R->>API: Confirm availability, mark ready
  API->>DB: fulfilment_group READY, pickup batch
  CO->>API: Scan credential, count items, accept
  API->>DB: custody_event, credential consumed
  CO->>HUB: Deliver parcels
  HUB->>API: Receive, store, mint collection credential
  C->>HUB: Present code + PIN
  HUB->>API: Verify and release
  API->>DB: custody_event COLLECTED, order projection COMPLETED
```

Text alternative: retailer submits, admin approves, customer discovers and buys, the server prices and reserves, Paynow collects the money, the server verifies it, the retailer prepares, the courier takes custody with a single-use scan, the hub stores it, and the customer collects with a code and PIN. Every state change is a server write.

---

## 6. State machines

### 6.1 Payment

```mermaid
stateDiagram-v2
  [*] --> CREATED
  CREATED --> INITIATED: provider accepted
  INITIATED --> PENDING: awaiting customer
  PENDING --> PAID: verified server-side
  PENDING --> FAILED: verified failure
  PENDING --> EXPIRED: TTL elapsed
  INITIATED --> FAILED: provider rejected
  PAID --> REFUND_PENDING: refund approved
  REFUND_PENDING --> REFUNDED: provider confirms
  REFUND_PENDING --> REFUND_FAILED
  PAID --> PARTIALLY_REFUNDED: partial confirmed
  PAID --> DISPUTED: chargeback or complaint
  FAILED --> [*]
  EXPIRED --> [*]
```

| Status | Meaning | Written by |
|---|---|---|
| `CREATED` | Row exists, provider not yet called | Payment service |
| `INITIATED` | Provider accepted the request and returned a reference | Payment service |
| `PENDING` | Customer has been asked to pay; no verified outcome | Payment service |
| `PAID` | **Verified** by a server-to-server status check | Payment service, after verification |
| `FAILED` | Verified failure or provider rejection | Payment service |
| `EXPIRED` | Not paid within the payment window | Sweeper, after a final status check |
| `REFUND_PENDING` | Refund approved, awaiting provider | Finance |
| `REFUNDED` / `PARTIALLY_REFUNDED` | Provider confirmed | Payment service |
| `DISPUTED` | Chargeback or formal complaint | Finance |

**`PAID` may only be written by the verification path, never by a callback handler directly and never by a client.** A callback is a *hint to go and check*.

### 6.2 Reservation

| Status | Meaning | Transition |
|---|---|---|
| `HELD` | Stock reserved for a specific order, with `expires_at` | → `CONFIRMED` on payment, `RELEASED` on cancel, `EXPIRED` on timeout |
| `CONFIRMED` | Paid; stock will be consumed | → `CONSUMED` on handover |
| `RELEASED` | Returned to available | Terminal |
| `EXPIRED` | Timed out and returned | Terminal |
| `CONSUMED` | Physically gone | Terminal |

Reservation TTL: **15 minutes** for the initial payment window, extended to 30 minutes once the provider reports `PENDING` with a known instruction. Both values are owner decisions (Q-06-03).

### 6.3 Fulfilment group

| Status | Owner |
|---|---|
| `AWAITING_RETAILER` | Retailer must confirm stock |
| `PREPARING` | Retailer |
| `READY_FOR_PICKUP` | Retailer |
| `IN_COURIER_CUSTODY` | Courier |
| `AT_COLLECTION_CENTRE` | Hub |
| `READY_FOR_CUSTOMER` | Hub |
| `COLLECTED` / `DELIVERED` | Hub / courier |
| `EXCEPTION` | Operations |

A group is one retailer + origin. An order has one or more groups. The group is the unit of fulfilment, not the order, because a multi-retailer order is physically several parcels.

### 6.4 Order projection

```
CANCELLED            if all reservations released AND no payment captured
AWAITING_PAYMENT     if any payment not PAID
PAID                 if all payments PAID and no group started
IN_FULFILMENT        if any group in {AWAITING_RETAILER, PREPARING, READY_FOR_PICKUP,
                                       IN_COURIER_CUSTODY, AT_COLLECTION_CENTRE}
READY_FOR_CUSTOMER   if all groups READY_FOR_CUSTOMER
COMPLETED            if all groups COLLECTED or DELIVERED
PARTIALLY_COMPLETED  if some groups completed and no group is active
DISPUTED             if any payment DISPUTED or any open dispute
```

The projection is a SQL view, not a stored column. If a stored column is required for performance, it is a cache with a rebuild function and a consistency check — never a second source of truth.

---

## 7. Price and amount calculation

```
line_subtotal      = effective_price_minor × quantity
effective_price    = base_price_minor + markup_minor(policy_version, category, base)
order_subtotal     = Σ line_subtotal
delivery_fee       = quote(fulfilment_groups, town)      # server-computed
service_fee        = policy(service_fee_rule, order)      # optional, must be disclosed
discount           = policy(discount_rule, order)         # only from an approved rule
order_total        = order_subtotal + delivery_fee + service_fee − discount
```

Rules:
- Every component is an integer in minor units.
- The client sends **items and quantities only**. Any `price`, `total`, `discount` or `fee` in the request body is rejected with `422 CLIENT_PRICE_NOT_ACCEPTED` rather than silently ignored — silence hides bugs.
- The order stores a full **price snapshot**: policy version, base, markup, fees, total, currency.
- If the effective price changed between cart display and order creation, the server returns `409 PRICE_CHANGED` with the new total and the lines that changed. The customer must confirm. No silent re-pricing.
- Markup is **never** applied to delivery or service fees, and markup changes are effective-dated, never retroactive to existing orders.

The markup rule itself is undecided (G3). This document requires only that it is:
1. versioned (`markup_policy.version`),
2. reproducible from stored inputs,
3. approved by an authorised admin,
4. snapshotted into every order line,
5. never editable in place.

---

## 8. Integration contracts

### 8.1 Payment adapter

Abstract interface; the Paynow implementation fills it. Names are ShopSure's, not the vendor's.

| Operation | Input | Output | Failure semantics |
|---|---|---|---|
| `initiate(intent)` | order reference, amount, currency, customer contact, return URL | provider reference, instruction (redirect URL or USSD text), expiry | `PROVIDER_UNAVAILABLE` → order stays `AWAITING_PAYMENT`, no reservation loss |
| `query(providerRef)` | provider reference | normalised status + amount + currency + paid_at | `UNKNOWN` → keep `PENDING`, retry with backoff; never guess `PAID` |
| `refund(intent, amount)` | provider reference, amount, reason | refund reference, normalised status | `REFUND_PENDING` until verified |
| `verifyCallback(headers, rawBody)` | raw request | `{valid, eventId, providerRef, normalisedStatus}` | Invalid → 401, log, no state change |

**Normalised statuses:** `PENDING`, `PAID`, `FAILED`, `CANCELLED`, `EXPIRED`, `REFUNDED`, `PARTIALLY_REFUNDED`, `UNKNOWN`.

**Verification rules:**
1. Verify the callback signature/hash over the raw body **before** parsing JSON.
2. Deduplicate by provider `eventId`; a replay returns 200 and changes nothing.
3. Never trust the amount in the callback; compare it to the stored intent amount and currency. A mismatch sets `PAYMENT_MISMATCH` and holds the order.
4. Independently call `query()` before writing `PAID`, even if the callback says so. This is the "verified source of truth" rule.
5. If `query()` is unavailable, the payment stays `PENDING`; the order does not progress and the customer sees "We're confirming your payment".
6. Callback processing is idempotent and transactional: status write + order projection + outbox event commit together.

### 8.2 Reservation service

| Operation | Semantics |
|---|---|
| `hold(orderId, lines, ttl)` | All-or-nothing per line set; returns `HELD` or `INSUFFICIENT_STOCK` with the failing SKUs |
| `confirm(orderId)` | `HELD → CONFIRMED`; idempotent |
| `release(orderId, reason)` | `HELD|CONFIRMED → RELEASED`; idempotent |
| `consume(orderId)` | Decrements `on_hand`; called on physical handover, not on payment |
| `sweepExpired(now)` | `HELD` past `expires_at` → `EXPIRED`; emits an event per order |

**Race condition rule:** `hold` performs `SELECT … FOR UPDATE` on the `stock_by_node` rows in a deterministic order (sorted by `variant_id`) to prevent deadlocks, recomputes `available` inside the transaction, and writes all holds or none. Two buyers racing for the last unit produce one `HELD` and one `INSUFFICIENT_STOCK`; never a negative `available`.

**Compensation:** if `hold` succeeds but payment initiation fails, the order is cancelled and the reservation released in the same workflow. If the process dies between the two, the sweeper releases the expired hold and the order projection becomes `CANCELLED`.

### 8.3 Fulfilment and custody

| Operation | Actor | Preconditions | Effect |
|---|---|---|---|
| `retailerConfirm(orderGroupId)` | Retailer owning the group | Group `AWAITING_RETAILER`, payment `PAID` | `PREPARING`; availability confirmed |
| `retailerReady(orderGroupId)` | Same retailer | Group `PREPARING`, all lines confirmed | `READY_FOR_PICKUP`; a pickup batch is created or joined |
| `assignPickup(batchId, courierId, window)` | Operations admin | Batch `READY`, courier active with the right capability | Credential issued: random value, hashed at rest, expiry = window end |
| `courierArrive` / `courierValidate` / `courierInspect` / `courierAccept` | Assigned courier | Sequential; online | Custody event; credential consumed exactly once at `courierAccept` |
| `hubReceive` / `hubStore` | Collection staff | Parcel `INCOMING`, seal intact, count matches | Custody `CENTRE`; collection credential minted |
| `customerCollect` | Collection staff with customer present | Parcel `READY`, code valid, PIN valid, identity matched | Custody `COLLECTOR`; receipt; order projection updates |
| `deliverHome` | Courier | Parcel `OUT_FOR_DELIVERY` | Recipient confirmation; custody `CUSTOMER` |

**Credential rules (replacing the current derivable code):**

| Property | Current | Required |
|---|---|---|
| Value | `COLLECT-<parcelId>` (`collect.js:174`) | 128-bit random, base32-encoded, displayed as a QR and an 8-character manual code |
| Storage | Plaintext in the snapshot | Hash only (`sha256(value + pepper)`); the plaintext exists only in the customer's response |
| Single use | Yes (`redeemedAt`) | Yes, enforced by a conditional update `WHERE redeemed_at IS NULL`, not a read-then-write |
| Expiry | 7 days | Configurable, default 7 days, with staff override requiring a reason |
| Rate limit | None | 5 attempts per code per 10 minutes, then lock and alert |
| Offline | `online` is always `true` | Credential consumption **requires** a successful server call; offline scans queue but never consume |

---

## 9. Role matrix

| Action | Customer | Retailer (own) | Courier (assigned) | Collection staff (own centre) | Operations admin | Superadmin | Support |
|---|---|---|---|---|---|---|---|
| View order | Own | Own lines only | Assigned batch only | Parcels at own centre | All | All | Scoped, read-only |
| View customer name/phone | Own | **No** | Delivery only, masked | Collection only, masked | Yes, if needed | Yes | Masked |
| View customer address | Own | **No** | Delivery leg only | **No** | Yes | Yes | Masked |
| Change price | No | Base price only, pre-publish | No | No | No | Via policy, dual-approved | No |
| Approve listing | No | No | No | No | Yes | Yes | No |
| Confirm availability | No | Own group | No | No | Override with reason | Override | No |
| Issue credential | No | No | No | No | Yes | Yes | No |
| Verify handover | No | Acknowledge only | Yes, own batch | Yes, own centre | No | No | No |
| Release parcel | No | No | No | Yes | No | Break-glass, audited | No |
| Refund | No | No | No | No | Propose | Approve | No |
| Edit markup policy | No | No | No | No | Propose | Approve (second approver) | No |

**Ownership rule:** every query is scoped by an id taken from the verified token, never from a request parameter. `GET /orders/{id}` returns 404 (not 403) for an order the caller does not own, to avoid confirming existence.

---

## 10. The no-direct-contact rule

This is absolute: no retailer may contact a customer, and no customer may contact a retailer, outside ShopSure-mediated support.

### 10.1 Surfaces that must be checked

| Surface | Leak vector | Control |
|---|---|---|
| Store profile | Phone, WhatsApp, Instagram, address, "visit us", email | Field allow-list in the API response; no free-text contact field; pattern scan on description |
| Product description | "Call 077…", "DM @shop", "order direct" | Publish-time scan for phone/email/URL/social patterns; block with `CONTACT_PATTERN_DETECTED` |
| Order confirmation | Retailer contact block | Receipt template has no retailer contact section |
| Email/SMS/push | Reply-to, body, deep link to retailer | All messages sent from ShopSure domains; deep links resolve to ShopSure routes only |
| QR payload | Retailer phone or address embedded | Payload contains only batch/credential ids, version and a signature; tested for field allow-list |
| Order comments / notes | Free text exchanged | Customer notes are for delivery only, length-capped, scanned, never shown to the retailer verbatim; retailer sees "Customer note: delivery instructions" without content, or a staff-filtered summary |
| Support flows | "Contact the seller" button | Replaced by "Ask ShopSure" ticket, handled by ShopSure staff |
| Push notification | Retailer name plus contact | Template uses ShopSure branding and approved retailer display name only |
| Deep links | `shopsure://retailer/077…` | Router rejects unknown hosts and any link carrying a phone number |
| Invoice/receipt PDF | Seller block with address | Approved display name and area only |
| API responses | Extra fields leaked from a join | Response shaping via explicit DTOs; a schema test fails on unknown fields |
| Courier app | Customer phone visible to retailer via shared state | Separate DTOs per role; retailer never receives a shipment object |

### 10.2 ShopSure-mediated messaging

Instead of peer contact, a **ticket** model:

- The customer writes to ShopSure support from the order.
- Support can send a structured question to the retailer ("Is this available in navy?"), which the retailer answers inside its workspace.
- The customer never sees the retailer's identity beyond the public display name, and the retailer never sees the customer's contact details.
- Free-text peer-to-peer is not a feature and must not be added as a shortcut.

### 10.3 Required tests

Every row of §10.1 becomes an automated test. At minimum:

1. Store profile response contains no field matching a phone, email, URL or social handle pattern.
2. A listing description containing a phone number cannot be published.
3. Order confirmation payload and rendered receipt contain no retailer contact.
4. QR payload decodes to exactly the allowed keys.
5. Push payload for an order event contains no customer contact and no retailer contact.
6. Deep link with an embedded phone number is rejected.
7. A retailer token requesting a customer object receives 404.
8. A customer token requesting retailer contact fields receives a response with those fields absent.
9. Support ticket flow never exposes one party's contact to the other.
10. A schema-diff test fails if a new field is added to a shared DTO without review.

---

## 11. Security tests (required, not optional)

| # | Attack | Expected |
|---|---|---|
| S-06-01 | Wrong retailer calls `retailerReady` on another retailer's group | 404, no state change, audit entry |
| S-06-02 | Client posts `payment_status: PAID` | Field rejected; order remains `AWAITING_PAYMENT` |
| S-06-03 | Forged callback body with a valid-looking reference | Signature check fails; 401; no state change |
| S-06-04 | Replay a genuine callback 50 times | First one processes; the rest return 200 and change nothing |
| S-06-05 | Callback with a different amount | `PAYMENT_MISMATCH`; order held; alert |
| S-06-06 | Reuse a consumed pickup QR | Rejected before any state change; audit entry |
| S-06-07 | Reuse a consumed collection code | Rejected; staff sees "already collected" |
| S-06-08 | Retailer edits price after order creation | Existing order total unchanged; new orders use the new price |
| S-06-09 | Retailer edits price after approval but before purchase | Listing returns to review; feed excludes it |
| S-06-10 | Two customers buy the last unit concurrently | One succeeds; one gets `INSUFFICIENT_STOCK`; stock never negative |
| S-06-11 | Payment succeeds after the reservation expired | Order moves to `PAID` but to `EXCEPTION` if stock is gone; automatic refund initiated, never silent cancellation |
| S-06-12 | Courier scans while offline | Queued; credential not consumed; on reconnect the server decides |
| S-06-13 | Courier replays an acceptance | Idempotent; one custody event |
| S-06-14 | Support user requests full customer PII without a reason | 403; reason required and audited |
| S-06-15 | Superadmin changes markup without a second approver | Blocked by the dual-control rule |
| S-06-16 | Retailer requests a customer's address for a pickup order | 404; the field is not in the retailer DTO |
| S-06-17 | Order id enumeration | 404 for non-owned ids, with rate limiting |
| S-06-18 | Refund exceeds captured amount | 422 `REFUND_EXCEEDS_CAPTURED` |
| S-06-19 | Duplicate order creation with the same idempotency key | One order, identical response |
| S-06-20 | Cancellation after handover | Refused; must go through a return/dispute path |

---

## 12. Exceptions, compensation and recovery

### 12.1 Exception queue

A single operations queue for anything that cannot resolve itself:

| Type | Trigger | Required action |
|---|---|---|
| `PAYMENT_MISMATCH` | Amount/currency mismatch, or callback vs query disagreement | Finance investigates; order held |
| `PAID_BUT_NO_STOCK` | Payment verified after reservation expiry and stock is gone | Refund initiated automatically; support contacts the customer |
| `STOCK_DISCREPANCY` | Retailer reports fewer units than reserved | Partial fulfilment or cancellation + refund; customer chooses |
| `DELIVERY_FAILED` | Courier cannot deliver | Reattempt, redirect to hub, or refund |
| `PARCEL_DAMAGED` | Hub intake finds damage | Photo evidence, claim, replacement or refund |
| `CREDENTIAL_LOCKED` | Too many failed code attempts | Identity re-verification by staff |
| `NOTIFICATION_DEAD_LETTER` | Outbox retries exhausted | Manual send or in-app fallback |
| `CUSTODY_OFFLINE_CONFLICT` | Queued offline action conflicts with server state | Operations decides; never auto-merge |

Each item has an owner, an SLA and a resolution code. Resolution is an audited action, not a database edit.

### 12.2 Cancellation compensation

```
cancel(order, reason):
  if payment PAID and not yet refunded: create refund intent
  release reservations (HELD or CONFIRMED)
  if any group has custody: refuse, route to return flow
  write order_event(CANCELLED, reason)
  emit outbox notification
```

The cancellation is not "complete" until the refund is verified. The customer sees "Cancelled — refund in progress" then "Refunded", never a single ambiguous "Cancelled".

### 12.3 Notification delivery

- Transactional outbox written in the same transaction as the state change.
- A worker drains the outbox; the queue technology is **undecided** (ADR-14), so the requirement is expressed as behaviour: at-least-once delivery, deduplication by event id, exponential backoff, maximum 8 attempts, then dead-letter.
- Push, SMS and email are separate channels with independent retry.
- A notification failure never blocks an order transition.
- The customer's in-app order timeline is always the fallback source of truth.

### 12.4 Offline handover recovery

- Courier and collection apps may cache manifests for offline viewing.
- A scan while offline is stored locally with a device timestamp and shown as "Pending verification".
- **No credential is consumed offline.** The server consumes it on the first successful online call, and the operation is idempotent.
- If the server says the credential was already used (e.g. by a duplicate device), the app shows "This code has already been used" and refuses, even if the local state said otherwise.
- Conflict resolution is manual, in the exception queue.

---

## 13. Audit, invoices and retention

### 13.1 Audit tables (append-only)

| Table | Contents |
|---|---|
| `order_event` | order id, type, actor id, actor role, from/to status, reason, at, request id |
| `payment_event` | payment id, provider event id, normalised status, raw status (vendor string), amount, at |
| `custody_event` | batch/parcel id, actor, action, location, count, condition, at, device id |
| `admin_audit` | actor, action, target, before/after hash, reason, at |
| `idempotency_record` | key, endpoint, request hash, response hash, status, at |

No `UPDATE` or `DELETE` grants on these tables for application roles; only `INSERT` and `SELECT`.

### 13.2 Receipts and invoices

- A receipt is created on `PAID`; an invoice number is allocated from a gapless sequence per financial year.
- The receipt contains: order reference, date, line items with the price actually charged, delivery fee, total, currency, ShopSure trading identity, and refund status.
- It contains **no retailer contact details** — only the approved display name.
- Receipts are immutable; a correction is a credit note, not an edit.
- Retention is an owner decision (accounting advice required). The technical requirement is that receipts survive account deletion in a de-identified form.

### 13.3 Privacy retention

| Data | Retention | Notes |
|---|---|---|
| Delivery name, phone, address | Until delivery + dispute window, then redacted to a coarse area | No retailer access at any point |
| Order lines and amounts | Financial retention period | Needed for receipts and disputes |
| Payment references | Financial retention period | Provider reference and status only, no card data (Paynow handles that) |
| Custody photos | Until dispute window closes, then deleted | Access restricted to operations |
| Support tickets | 24 months | No peer contact |
| Idempotency records | 24 hours | Operational only |
| Revoked credentials | Hashes retained for 90 days for replay detection, then deleted | Never the plaintext |

---

## 14. Acceptance requirements

### 14.1 Commerce and order

| ID | Requirement | Measurable acceptance |
|---|---|---|
| SS-COM-001 | Checkout amount is server-computed | Tampered client price is rejected; 100 sampled orders match `base + markup + fees` exactly |
| SS-COM-002 | Client cannot choose an amount | Request with a `total` field returns 422 |
| SS-COM-003 | Price change is disclosed | Between cart and order, a changed price returns 409 with the new total; no silent charge |
| SS-COM-004 | Stock is reserved atomically | Concurrent buyers: exactly one succeeds on the last unit |
| SS-COM-005 | Reservation expires | Unpaid order releases stock at TTL; stock returns to available |
| SS-COM-006 | Idempotent order creation | Duplicate key returns the same order, not two |
| SS-COM-007 | One order status authority | The projection is computed; no endpoint writes `order.status` directly |
| SS-COM-008 | Partial availability is explicit | Customer chooses substitute, wait or cancel; no silent partial charge |
| SS-COM-009 | Cancellation compensates | Reservations released and refund initiated; status reflects both |
| SS-COM-010 | Receipt is accurate and immutable | Receipt total equals captured payment; correction creates a credit note |
| SS-COM-011 | Audit is complete | Every state change has an actor, a reason where required, and a timestamp |
| SS-COM-012 | Notifications never block state | Killing the notification worker does not stop order transitions |
| SS-COM-013 | Offline scan never consumes | Offline acceptance leaves the credential valid until the server confirms |
| SS-COM-014 | Delivery eligibility is checked | An order to an uncovered town cannot be created |
| SS-COM-015 | Refund cannot exceed capture | 422 on over-refund |
| SS-COM-016 | Custody is single-use | Replayed QR or code is rejected 100% of the time |
| SS-COM-017 | Exception queue is actionable | Every exception type has an owner, SLA and resolution code |
| SS-COM-018 | Retailer sees only its own group | Wrong-seller request returns 404 |
| SS-COM-019 | Customer PII is not sent to retailers | DTO test asserts absent fields |
| SS-COM-020 | Order history survives reinstall | Reinstall + sign-in restores orders from the server |

### 14.2 Payment

| ID | Requirement | Measurable acceptance |
|---|---|---|
| SS-PAY-001 | Payment truth is server-verified | `PAID` only after a successful status query; callback alone is insufficient |
| SS-PAY-002 | Callback replay is safe | 50 replays produce one state change |
| SS-PAY-003 | Callback authenticity is checked | Forged signature → 401, no change |
| SS-PAY-004 | Amount mismatch is caught | Altered amount → `PAYMENT_MISMATCH`, order held |
| SS-PAY-005 | Pending is honest | Provider unreachable → `PENDING`, customer sees "confirming", never "paid" |
| SS-PAY-006 | Duplicate initiation is prevented | Same idempotency key returns the same provider reference |
| SS-PAY-007 | Expiry is enforced | Unpaid intent expires; order cancels; stock releases |
| SS-PAY-008 | Refund is verified | Refund status only changes on provider confirmation |
| SS-PAY-009 | Currency and minor units are enforced | Mixed-currency order rejected |
| SS-PAY-010 | No card data is stored | Schema and log scan show no PAN, CVV or expiry |
| SS-PAY-011 | Sandbox and production are separated | Configuration key differs; a sandbox reference cannot mark a production order paid |
| SS-PAY-012 | Reconciliation report exists | Daily report of provider total vs ShopSure captured total, with a variance field |
| SS-PAY-013 | Failure is recoverable | A failed payment allows a retry without creating a second order |
| SS-PAY-014 | Customer sees the true state | UI states map 1:1 to internal statuses; no optimistic "paid" |
| SS-PAY-015 | Refund states are visible | Customer sees pending, completed or failed refund |

### 14.3 No contact

| ID | Requirement | Measurable acceptance |
|---|---|---|
| SS-SEC-001 | No retailer contact reaches a customer | 10 surface tests in §10.3 pass |
| SS-SEC-002 | No customer contact reaches a retailer | Retailer DTO test; pickup order has no address field |
| SS-SEC-003 | Free-text contact is blocked | Pattern scan blocks phone/email/URL/social in listings and notes |
| SS-SEC-004 | QR payload is minimal | Decodes to an allow-listed key set only |
| SS-SEC-005 | Deep links cannot embed contact | Router rejects phone-bearing links |
| SS-SEC-006 | Support is ShopSure-mediated | No peer-to-peer message endpoint exists |
| SS-SEC-007 | Cross-tenant reads fail closed | 404 for non-owned ids across order, parcel and batch |
| SS-SEC-008 | PII access is audited | Every support PII view writes an audit row with a reason |
| SS-SEC-009 | Credentials are not derivable | Code is random; a parcel id cannot construct it |
| SS-SEC-010 | Credential brute force is limited | 5 failed attempts locks the code and alerts |

---

## 15. Rollout gates

| Gate | Requirement | Evidence needed |
|---|---|---|
| **G0 — Demo (today)** | Local order lifecycle, no money, no server | Existing tests, correctly described as demo |
| **G1 — Server order core** | Order, reservation, price projection, audit | Integration tests against PostgreSQL; concurrency test |
| **G2 — Payment sandbox** | Paynow sandbox end-to-end, idempotent, verified | Sandbox success, failure, timeout, replay, mismatch tests |
| **G3 — Fulfilment** | Retailer → courier → hub → customer with new credentials | Custody tests, replay tests, offline test |
| **G4 — Refunds and disputes** | Refund state machine and exception queue | Refund tests, reconciliation report |
| **G5 — Production** | Real Paynow, real SMS/email, monitoring, runbook | Owner sign-off, security review, load test |

Each gate is a **stop**: G2 cannot begin until G1's concurrency tests pass; G5 cannot begin while any exception type lacks an owner.

---

## 16. Open questions and decisions

| ID | Question | Options | Recommendation |
|---|---|---|---|
| Q-06-01 | Markup rule | flat % / category bands / per-item | owner decision; must be versioned either way |
| Q-06-02 | Service fee | none / flat / percentage | none at launch; disclose if added |
| Q-06-03 | Reservation TTL | 10 / 15 / 30 min | 15, extend to 30 while `PENDING` |
| Q-06-04 | Refund policy window | 7 / 14 / 30 days | owner decision; must be published before launch |
| Q-06-05 | Who approves refunds | operations / finance / dual | finance, with an operations proposal |
| Q-06-06 | Delivery fee basis | distance / flat per town / zone | keep distance-based but verify the tariff |
| Q-06-07 | Receipt retention | 5 / 7 / 10 years | accounting advice required |
| Q-06-08 | PII redaction window after delivery | 30 / 90 / 180 days | 90, subject to dispute window |
| Q-06-09 | Is partial fulfilment allowed by default? | yes with consent / no | yes with explicit consent |
| Q-06-10 | Courier photo evidence required? | always / on exception only | on exception only, to limit PII |
| D-06-01 | Adopt `order.status` as a projection | approve / reject | approve |
| D-06-02 | Adopt three orthogonal machines (payment, reservation, fulfilment) | approve / reject | approve |
| D-06-03 | Adopt random hashed credentials for both pickup and collection | approve / reject | approve |
| D-06-04 | Reject client-supplied money fields with 422 | approve / reject | approve |
| D-PAY-01 | Server-verified payment truth: a callback is a trigger, the status query is truth; mismatch holds the order | approve / reject | approve |

---

## 17. Blocked items

- **Paynow contract unretrieved** (403). Every vendor-specific behaviour is marked unverified.
- **Markup policy undecided**, so `price_snapshot` can be specified but not populated.
- **Refund policy undecided**, so refund states are specified but their triggers are not.
- **Queue technology undecided** (ADR-14), so outbox drain is specified behaviourally.
- **No PostgreSQL instance** to test concurrency, `FOR UPDATE` ordering or the projection view.
- **No notification provider** configured (SMS/email/push).

---

## 18. Traceability

`SS-COM-001`–`020`, `SS-PAY-001`–`015`, `SS-SEC-001`–`010` map into `10-acceptance-matrix.md`. The pack template's `SS-COM-001` ("Checkout correct amount") and `SS-SEC-001` ("No seller-customer contact") are satisfied by §7 and §10 respectively, and remain **Spec pending**.

---

**Files written in this stage:** `Shein/outputs/06-commerce-journeys.md`.
**Next:** `07-architecture-map.md` and `08-adrs-open.md`.
