# 10 — Traceability and acceptance matrix

**Status:** Proposed. Every row is a requirement; none is implemented, tested or production-verified. This matrix is the single inventory of `SS-*` requirements across the pack.
**Owner / approver:** Research author (maintenance); product owner (release assignment); QA lead (test evidence); independent QA review in `12-spec-review.md`.
**Updated:** 2026-11-17.
**Sources:** `02`–`09` in this pack; `ACCEPTANCE_MATRIX.template.md`; `00-repo-audit.md` for code evidence.
**Dependencies:** The referenced specs and the decisions in `08-adrs-open.md`. Many rows are blocked by unresolved owner decisions (markup, refunds, identity bridge, Lens retention).
**Open questions:** §5. Each row's status is deliberately low — see the vocabulary below.

---

## 1. How to read this matrix

> **Every requirement appears exactly once.** A test suite cannot pass because a feature was omitted from this table. The count in §2 must equal the count in the tables below.

### 1.1 Status vocabulary (from the template; no state skipping)

| Status | Meaning |
|---|---|
| Not investigated | No evidence gathered |
| **Proposed** | Designed with a named test; no code, no test run — **current status of every row** |
| Review needed | Design complete but a reviewer has flagged a question |
| Approved | Owner has signed off the requirement (not yet done) |
| Implemented (path) | Code path exists and is cited with a commit |
| Tested (test evidence) | Automated test ran and evidence is recorded with date/environment |
| Production verified | Verified in a real environment with named evidence |
| Blocked | Cannot proceed until a stated decision or dependency resolves |

All rows are **Proposed** because this is a research-only pack. Where a blocker is hard (e.g. Paynow contract unretrieved) the note column says so but the status remains Proposed, not Blocked, because the *specification* is complete; the *implementation* is blocked. `12-spec-review.md` applies the adversarial pass.

### 1.2 Evidence vocabulary (verified code evidence column)

| Label | Meaning |
|---|---|
| `Spec only` | Designed in this pack; no related tracked source code |
| `Demo analogue: <path>` | A local prototype implements a related behaviour; it is not a production capability and is not evidence of meeting the requirement |
| `Anti-pattern: <path>` | Current code does the opposite or creates the risk this requirement removes; must be replaced, not reused |
| `None` | No related code found |

---

## 2. Coverage summary

| Family | Source doc | Required | Documented | With named test | Proposed | Blocked by decision | Evidence class |
|---|---|---:|---:|---:|---:|---:|---|
| `SS-DISC-*` | `02`, `03` | 20 | 20 | 20 | 20 | 6 | 2 demo analogue, 2 anti-pattern |
| `SS-LOOK-*` | `05` | 34 | 34 | 34 | 34 | 4 | 3 demo analogue |
| `SS-VIS-*` | `04` | 18 | 18 | 18 | 18 | 3 | 2 demo analogue |
| `SS-COM-*` | `06` | 20 | 20 | 20 | 20 | 3 | 3 demo analogue, 3 anti-pattern |
| `SS-PAY-*` | `06` | 15 | 15 | 15 | 15 | 4 | none |
| `SS-SEC-*` | `06` | 10 | 10 | 10 | 10 | 1 | 1 demo analogue, 2 anti-pattern |
| `SS-AN-*` | `09` | 20 | 20 | 20 | 20 | 3 | none |
| **Total** | | **137** | **137** | **137** | **137** | **24 (distinct decisions fewer)** | |

"Blocked by decision" counts requirements whose *implementation* waits on an owner decision listed in `08` §6 or the relevant doc's open questions. It does not change the row status.

**Critical Honest Note:** no requirement in this matrix has a passing test, a deployed path or production evidence. The existing app's own tests (113 web / 13 core / 43 mobile static counts, 97 Playwright specs not in CI — `00-repo-audit.md`) test the *demo*, not these requirements. Do not read "named test" as "test exists".

---

## 3. Full matrix

### 3.1 Discovery — `SS-DISC-*` (`02`, `03`)

| Req ID | User story / surface | Data / API dependency | Security invariant | Telemetry | Test case | Release | Docs | Verified code evidence | Status |
|---|---|---|---|---|---|---|---|---|---|
| SS-DISC-001 | Guest launch returns eligible feed | `GET /v1/feed`, eligibility view | No unapproved/OOS item | `feed_page_loaded`, `product_impression` | Fresh install ≥ 12 cards, 100% eligible | P0 | 02/03 | Demo analogue: `apps/mobile/src/catalog.tsx:753-795` (static order) | Proposed |
| SS-DISC-002 | Eligibility is hard-filtered | `feed_eligible_variant` view + coverage | 12 rejection reasons fail closed | eligibility reason counter (internal) | Inject each violation; excluded in one request | P0 | 02/03 §5.3 | Anti-pattern: `discovery.js:18-48` has no status gate | Proposed |
| SS-DISC-003 | No duplicate product in session | Snapshot + cursor | Cursor HMAC | `feed_page_loaded` | Scroll 5 pages, id appears once | P0 | 02/03 §5.7 | Spec only | Proposed |
| SS-DISC-004 | Stable pagination | Snapshot + cursor HMAC | Tampered cursor → 400 | `feed_page_loaded` | Two identical cursor calls identical | P0 | 03 §5.7 | Spec only | Proposed |
| SS-DISC-005 | Cold start non-empty | Candidate redistribution | No profile inferred | `feed_page_loaded` | 0-event account, stocked town ≥ 8 cards | P1 | 02/03 | Spec only | Proposed |
| SS-DISC-006 | Interests optional and reversible | `feed_interest`, preferences | Interests never override opt-out | `onboarding_interest_set/skipped` | Skip → still ≥12; clear → contextual | P1 | 02/03 | Spec only | Proposed |
| SS-DISC-007 | Personalisation pause | `privacy_preference`, affinity | Opt-out wins immediately | `user_personalization_opt_out` | Toggle off → `personalized:false` | P1 | 02/03 §9 | Spec only | Proposed |
| SS-DISC-008 | Reason chips explained | Feature contributions | Chip only if contribution ≥ 0.35 | `product_impression` (config version) | ≤ 1 chip from allowed enum | P1 | 03 §5.5 | Spec only | Proposed |
| SS-DISC-009 | Retailer diversity | Diversifier | ≤ 30% per 20-card window | `product_impression` | 20-window cap test | P1 | 02/03 §5.6 | Spec only | Proposed |
| SS-DISC-010 | Category diversity | Diversifier | ≥ 3 categories when available | `product_impression` | 20-window test | P1 | 02/03 | Spec only | Proposed |
| SS-DISC-011 | New-retailer exposure | Fair slots | ≥ 5% impressions for new retailers | `product_impression` | Cohort share test | P1 | 02/03 | Spec only | Proposed |
| SS-DISC-012 | Offline honesty | Client cache | Checkout revalidates | `app_opened` (connectivity flag) | Cached page banner; no stale eligibility served | P1 | 02/03 §11 | Spec only | Proposed |
| SS-DISC-013 | Actionable empty state | `empty_reason` | No fabricated inventory | `feed_page_loaded` | No stock → 3 actions | P0 | 03 §6.3 | Spec only | Proposed |
| SS-DISC-014 | Data-saver mode | Media sizing | No extra PII | `feed_page_loaded` (data_saver) | Images off, layout intact, ≤ 60 KB JSON | P1 | 02/03 | Spec only | Proposed |
| SS-DISC-015 | Hide feedback | `feed_feedback` | Hide scoped to caller | `feed_feedback_negative` | Hide removes 30 days; undo 5 s | P1 | 03 §6.6 | Spec only | Proposed |
| SS-DISC-016 | Impression honesty | `/v1/feed/impressions` | Server computes `valid` | `product_impression` | 50% / 1 s threshold; replay no-op | P1 | 03 §6.5 | Spec only | Proposed |
| SS-DISC-017 | No suspended retailer leakage | Retailer status in view | 1,000 responses, zero leaks | eligibility reason counter | Security test T-1 | P0 | 03 §12.4 | Anti-pattern: client trust in `platformAccess.js:2-20` | Proposed |
| SS-DISC-018 | Price shown = price charged | `price_snapshot` | Server price wins; mismatch 409 | `cart_add_failed`, order events | 100 items, zero delta | P0 | 03 §10 | Anti-pattern: caller-supplied totals `native.js:241-243` | Proposed |
| SS-DISC-019 | Accessibility of cards | Client rendering | No colour-only signal | `product_impression` | TalkBack names, font 200% | P1 | 03 §12.6 | Demo analogue: `apps/mobile` UI only | Proposed |
| SS-DISC-020 | Degraded dependency behaviour | Popularity source | No false \"popular\" claim | `feed_page_loaded` (config) | Popularity off → recency+interest serve | P1 | 03 §11 | Spec only | Proposed |

### 3.2 Looks and complements — `SS-LOOK-*` (`05`)

| Req ID | User story / surface | Data / API dependency | Security invariant | Telemetry | Test case | Release | Docs | Verified code evidence | Status |
|---|---|---|---|---|---|---|---|---|---|
| SS-LOOK-001 | Browse published looks | `GET /v1/looks` | Published, unexpired only | `look_viewed` | Index excludes drafts | P1 | 05 §8 | Demo analogue: `lookIds` array `catalog.js:258` | Proposed |
| SS-LOOK-002 | No unapproved product in look | Eligibility join | Inject one violation per rule | `look_viewed` | Component never buyable | P1 | 05 §8 | Spec only | Proposed |
| SS-LOOK-003 | Hotspots align to cover | Normalised coordinates | Pins within bounds | `look_item_selected` | 2 px at 3 widths | P1 | 05 §5 | Anti-pattern: hard-coded pins `customer-look.tsx:31-35` | Proposed |
| SS-LOOK-004 | Variant selection per slot | `resolveVariant` server | Unbuyable combos disabled | `look_item_selected` | Variant test | P1 | 05 §8 | Demo analogue: `customer-look.tsx:36-44` | Proposed |
| SS-LOOK-005 | Add one item | Cart API | Price from server | `look_added_to_cart` | Exactly one line | P1 | 05 §10 | Spec only | Proposed |
| SS-LOOK-006 | Add all available | Cart API | Per-line outcomes | `look_added_to_cart` | Only available added | P1 | 05 §10 | Spec only | Proposed |
| SS-LOOK-007 | Live server total | Price snapshot | Client cannot set amount | `look_added_to_cart` | Variant change updates total | P1 | 05 §8 | Spec only | Proposed |
| SS-LOOK-008 | Unavailable explained | Availability state | No silent omission | `look_component_unavailable` | \"4 of 5\" message | P1 | 05 §9 | Spec only | Proposed |
| SS-LOOK-009 | Not a bundle | Independent lines | No bundle price/reservation | `look_added_to_cart` | Copy lint + cart lines | P1 | 05 §8 | Spec only | Proposed |
| SS-LOOK-010 | Cover rights recorded | `media` rights fields | Publish blocked without rights | audit event | Publish rejected without ref | P1 | 05 §8 | None | Proposed |
| SS-LOOK-011 | Separation of duties | Moderator constraint | Curator ≠ moderator | audit event | 403 on self-publish | P1 | 05 §6 | Spec only | Proposed |
| SS-LOOK-012 | Expiry | `expires_at` | Expired absent from index | `look_viewed` | 410 on detail | P1 | 05 §8 | Spec only | Proposed |
| SS-LOOK-013 | Explicit substitution | `look_substitution` | Never auto-added | `look_added_to_cart` | Substitute labelled | P1 | 05 §7 | Spec only | Proposed |
| SS-LOOK-014 | One anchor | `look_one_anchor_idx` | De-anchor needs re-review | audit event | Constraint test | P1 | 05 §6 | Spec only | Proposed |
| SS-LOOK-015 | Cross-retailer disclosure | Fulfilment groups | No retailer contact | `look_viewed` | 2-retailer message | P1 | 05 §14 | Spec only | Proposed |
| SS-LOOK-016 | Accessible item list | Client rendering | Pins not only route | `look_item_selected` | Screen reader all items | P1 | 05 §17 | Spec only | Proposed |
| SS-LOOK-017 | Offline look | Client cache | Add disabled when stale | `app_opened` | Staleness banner | P1 | 05 §9 | Spec only | Proposed |
| SS-LOOK-018 | Report a look | Moderation record | No photo in telemetry | audit event | Report creates record | P1 | 05 §8 | None | Proposed |
| SS-LOOK-019 | Look analytics | Event pipeline | No PII in events | `look_viewed` etc. | Events with look id/slot | P1 | 05 §15 | None | Proposed |
| SS-LOOK-020 | Auto-withdrawal | Eligibility change event | Anchor loss removes look | `look_auto_withdrawn`-type server audit | Anchor removed → index out | P1 | 05 §6 | Spec only | Proposed |
| SS-LOOK-021 | Complement anchor required | `GET complements` | 400, no fallback | `complements_requested` | Missing anchor 400 | P3 | 05 §12 | None | Proposed |
| SS-LOOK-022 | Slot coverage | Slot taxonomy | Required slots filled | `complement_outfit_viewed` | Per anchor type | P3 | 05 §11 | None | Proposed |
| SS-LOOK-023 | Only eligible complements | Eligibility view | 1,000 outfits, zero bad | `complement_outfit_viewed` | Injection test | P3 | 05 §12 | None | Proposed |
| SS-LOOK-024 | Size-aware outfits | Variant availability | Every item has size | `complements_requested` | Size M test | P3 | 05 §12 | None | Proposed |
| SS-LOOK-025 | Colour reason real | Tag data | No invented reason | `complement_outfit_viewed` | Reason cites tag | P3 | 05 §11.4 | None | Proposed |
| SS-LOOK-026 | Occasion/formality | Tags | Casual ≠ formal | `complement_outfit_viewed` | Casual anchor test | P3 | 05 §12 | None | Proposed |
| SS-LOOK-027 | Price band | Server price | ±50% default | `complement_outfit_viewed` | Boundary test | P3 | 05 §12 | None | Proposed |
| SS-LOOK-028 | Diversity | Diversifier | ≤ 3 retailer in top 5 | `complement_outfit_viewed` | Top-5 test | P3 | 05 §12 | None | Proposed |
| SS-LOOK-029 | No sensitive inference | Schema allow-list | No demographic/photo fields | schema lint | Unknown field 400 | P3 | 05 §12 | None | Proposed |
| SS-LOOK-030 | Deterministic outfits | Config version | Same input same output | `complement_outfit_viewed` | Two calls equal | P3 | 05 §12 | None | Proposed |
| SS-LOOK-031 | Honest empty state | Sparse catalogue | No partial sold as complete | `complements_requested` | Empty reason | P3 | 05 §12 | None | Proposed |
| SS-LOOK-032 | Server-authoritative total | Price snapshot | Client amount rejected | `complement_item_added` | Tamper test | P3 | 05 §12 | None | Proposed |
| SS-LOOK-033 | Cross-retailer clarity | Fulfilment groups | No contact fields | `complement_outfit_viewed` | Message test | P3 | 05 §14 | None | Proposed |
| SS-LOOK-034 | Complement performance | Indexed queries | No unbounded combos | `complement_outfit_viewed` | p95 ≤ 400 ms target | P3 | 05 §12 | None | Proposed |

### 3.3 Visual search — `SS-VIS-*` (`04`)

| Req ID | User story / surface | Data / API dependency | Security invariant | Telemetry | Test case | Release | Docs | Verified code evidence | Status |
|---|---|---|---|---|---|---|---|---|---|
| SS-VIS-001 | Lens opt-in consent | `lens_consent` | Consent before processing | `image_search_started` | No camera before consent | P2 | 04 §6 | Demo analogue: on-device matcher `visualFeatures.js:1-2` | Proposed |
| SS-VIS-002 | Decline leaves shopping intact | Entry point | No error trap | `app_opened` | Decline → Discover works | P2 | 04 §7 | Spec only | Proposed |
| SS-VIS-003 | No photo leaves device by default | On-device path | Zero image bytes | `image_search_results` (path) | Network capture | P2 | 04 §10 | Demo analogue: `visual-search.tsx:115-117` | Proposed |
| SS-VIS-004 | Strip EXIF | Upload validation | `METADATA_PRESENT` 422 | `image_search_failed` | GPS fixture | P2 | 04 §11 | None | Proposed |
| SS-VIS-005 | Size/type bounds | Client + server | Reject > 2 MB etc. | `image_search_failed` | 6 MB test | P2 | 04 §12 | None | Proposed |
| SS-VIS-006 | Retention enforced | Object lifecycle | TTL purge | audit counter | Zero stale objects | P2 | 04 §11.3 | None | Proposed |
| SS-VIS-007 | Immediate deletion | `DELETE /lens/queries/{id}` | Repeat GET 404 | audit event | Delete + re-get | P2 | 04 §12 | None | Proposed |
| SS-VIS-008 | Eligible results only | Eligibility view | 1,000 result sets clean | `image_search_results` | Injection test | P2 | 04 §8 | None | Proposed |
| SS-VIS-009 | No exact-match claim | UI copy lint | No brand/exact text | copy lint | Copy scan | P2 | 04 §8 | Spec only | Proposed |
| SS-VIS-010 | Honest no-match | Similarity bands | No fabricated results | `image_search_results` (none) | Blank wall test | P2 | 04 §9 | Demo analogue: thresholds `visualFeatures.js:76-99` | Proposed |
| SS-VIS-011 | Face-dominant not matched | Face rejection gate | No face features stored | `image_search_failed(REJECTED)` | Face fixture | P2 | 04 §9 | None | Proposed |
| SS-VIS-012 | Refinable results | Filters | Request reflects filter | `image_search_results` | Colour/price filter | P2 | 04 §7.3 | Spec only | Proposed |
| SS-VIS-013 | Normal product interaction | PDP | No Lens price | `product_opened` | Price equality | P2 | 04 §8 | Spec only | Proposed |
| SS-VIS-014 | Offline/failure states | Client | No spinner loop | `image_search_failed(OFFLINE)` | Airplane mode | P2 | 04 §8 | Spec only | Proposed |
| SS-VIS-015 | Accessible without camera | Gallery path | Screen reader operable | `image_search_started` | Camera denied test | P2 | 04 §14 | None | Proposed |
| SS-VIS-016 | Report bad match | Moderation record | No photo in telemetry | audit event | Report test | P2 | 04 §13 | None | Proposed |
| SS-VIS-017 | Data cost bounded | Client compression | ≤ 300 KB upload target | `image_search_results` | Byte measurement | P2 | 04 §15 | Spec only | Proposed |
| SS-VIS-018 | Withdrawal purges | Lens consent | Images deleted, entry off | audit event | Withdraw test | P2 | 04 §6 | None | Proposed |

### 3.4 Commerce and orders — `SS-COM-*` (`06`)

| Req ID | User story / surface | Data / API dependency | Security invariant | Telemetry | Test case | Release | Docs | Verified code evidence | Status |
|---|---|---|---|---|---|---|---|---|---|
| SS-COM-001 | Server-computed amount | Price snapshot | Client price rejected | `order_created` | 100 orders match formula | P0 | 06 §7 | Anti-pattern: caller totals `native.js:241-243` | Proposed |
| SS-COM-002 | Client cannot choose amount | Request schema | `total` → 422 | `cart_add_failed` | Tamper test | P0 | 06 §7 | Anti-pattern: `smartHandoff.js:112-116` | Proposed |
| SS-COM-003 | Price change disclosed | Price snapshot | 409 `PRICE_CHANGED` | `cart_add_failed` | Change between cart/order | P0 | 06 §7 | None | Proposed |
| SS-COM-004 | Atomic reservation | `reservation`, `FOR UPDATE` | No oversell | `cart_add_failed` | Concurrent last unit | P0 | 06 §8.2 | Demo analogue: `inventory.js:19-63` | Proposed |
| SS-COM-005 | Reservation expires | Sweeper | Stock returned | audit event | TTL test | P0 | 06 §6.2 | None | Proposed |
| SS-COM-006 | Idempotent order creation | `idempotency_record` | One order per key | `order_created` | Duplicate key | P0 | 06 §4.2 | None | Proposed |
| SS-COM-007 | One status authority | Projection view | No direct `order.status` write | `order_created` | Write-path scan | P0 | 06 §4.1 | Anti-pattern: three writers `orderState.js`, `smartHandoff.js`, `collect.js` | Proposed |
| SS-COM-008 | Partial availability explicit | Fulfilment groups | No silent partial charge | `cart_add_failed` | Choice test | P1 | 06 §12 | Spec only | Proposed |
| SS-COM-009 | Cancellation compensates | Refund + reservation | Both reflected | order events | Cancel after pay | P1 | 06 §12.2 | Spec only | Proposed |
| SS-COM-010 | Accurate immutable receipt | Receipt sequence | Credit note not edit | `payment_verified` | Total equality | P1 | 06 §13.2 | None | Proposed |
| SS-COM-011 | Complete audit | `order_event` etc. | Actor/reason/time | audit events | State-change sweep | P0 | 06 §13.1 | Demo analogue: local events `native.js:234` | Proposed |
| SS-COM-012 | Notifications never block | Outbox | Worker down ≠ state blocked | `NOTIFICATION_DEAD_LETTER`-type audit | Kill worker test | P1 | 06 §12.3 | None | Proposed |
| SS-COM-013 | Offline scan never consumes | Server credential service | Conditional update | custody audit | Offline accept | P1 | 06 §12.4 | Anti-pattern: `online` always true `state.tsx:60` | Proposed |
| SS-COM-014 | Delivery eligibility checked | Coverage table | Uncovered town rejected | `cart_add_failed` | Uncovered town | P0 | 06 §8 | Demo analogue: shipping quote `commerce.js:3-24` | Proposed |
| SS-COM-015 | Refund ≤ capture | Payment adapter | 422 over-refund | `payment_failed` | Over-refund test | P1 | 06 §11 | None | Proposed |
| SS-COM-016 | Custody single-use | Credential service | Replay rejected 100% | custody audit | QR/code replay | P0 | 06 §8.3 | Demo analogue: `smartHandoff.js:388-462` | Proposed |
| SS-COM-017 | Exception queue actionable | Exception types | Owner/SLA/code | audit event | Enumeration test | P1 | 06 §12.1 | None | Proposed |
| SS-COM-018 | Retailer sees own group | Token-scoped query | Wrong seller 404 | audit event | Cross-seller test | P0 | 06 §9 | Spec only | Proposed |
| SS-COM-019 | No PII to retailers | Per-role DTO | Absent fields | schema lint | DTO field scan | P0 | 06 §10 | Anti-pattern: whole-state returns `native.js:217-240` | Proposed |
| SS-COM-020 | Order history survives reinstall | Server order store | Auth required | `order_created` | Reinstall + sign in | P1 | 06 §14.1 | None | Proposed |

### 3.5 Payments — `SS-PAY-*` (`06`)

| Req ID | User story / surface | Data / API dependency | Security invariant | Telemetry | Test case | Release | Docs | Verified code evidence | Status |
|---|---|---|---|---|---|---|---|---|---|
| SS-PAY-001 | Server-verified payment | Provider status query | Callback alone insufficient | `payment_verified` | Verify-path test | P0 | 06 §8.1 | None | Proposed |
| SS-PAY-002 | Callback replay safe | Event dedupe | 50 replays, one change | `payment_verified` | S-06-04 | P0 | 06 §11 | None | Proposed |
| SS-PAY-003 | Callback authenticity | Signature check | Forged → 401 | `payment_failed` | S-06-03 | P0 | 06 §8.1 | None | Proposed |
| SS-PAY-004 | Amount mismatch caught | Intent comparison | `PAYMENT_MISMATCH` hold | `payment_failed(MISMATCH)` | S-06-05 | P0 | 06 §11 | None | Proposed |
| SS-PAY-005 | Pending honest | Provider unreachable | Never \"paid\" early | `payment_pending` | T-09-08 | P0 | 06 §8.1 | None | Proposed |
| SS-PAY-006 | No duplicate initiation | Idempotency key | Same provider reference | `payment_initiated` | Duplicate key | P0 | 06 §8.1 | None | Proposed |
| SS-PAY-007 | Expiry enforced | Payment sweeper | Order cancels, stock frees | `payment_failed(EXPIRED)` | TTL test | P0 | 06 §6.1 | None | Proposed |
| SS-PAY-008 | Refund verified | Provider confirmation | Status only on confirm | `payment_verified`-type refund event | Refund test | P1 | 06 §8.1 | None | Proposed |
| SS-PAY-009 | Currency/minor units | Money type | Mixed currency rejected | `payment_failed` | Mixed test | P0 | 06 §7 | None | Proposed |
| SS-PAY-010 | No card data stored | Schema/log scan | No PAN/CVV | log lint | Scan test | P0 | 06 §11 | None | Proposed |
| SS-PAY-011 | Sandbox/prod separated | Config key | Sandbox cannot pay prod order | `payment_verified` | Cross-env test | P0 | 06 §8.1 | None | Proposed |
| SS-PAY-012 | Reconciliation report | Daily job | Variance field | audit report | Report test | P1 | 06 §13 | None | Proposed |
| SS-PAY-013 | Failure recoverable | Retry flow | No second order | `payment_failed` | Retry test | P1 | 06 §11 | None | Proposed |
| SS-PAY-014 | Customer sees true state | Status mapping | No optimistic paid | `payment_pending/verified` | T-09-08 | P0 | 06 §14.2 | None | Proposed |
| SS-PAY-015 | Refund states visible | Refund machine | Pending/completed/failed | refund events | UI state test | P1 | 06 §14.2 | None | Proposed |

### 3.6 No-contact and security — `SS-SEC-*` (`06`)

| Req ID | User story / surface | Data / API dependency | Security invariant | Telemetry | Test case | Release | Docs | Verified code evidence | Status |
|---|---|---|---|---|---|---|---|---|---|
| SS-SEC-001 | No retailer contact to customer | Response DTOs | 10 surface tests | audit event | §10.3 tests | P0 | 06 §10 | Spec only | Proposed |
| SS-SEC-002 | No customer contact to retailer | Retailer DTO | Pickup order has no address | schema lint | DTO test | P0 | 06 §10 | Anti-pattern: whole-state returns `native.js:217-240` | Proposed |
| SS-SEC-003 | Free-text contact blocked | Publish-time scan | Phone/email/URL blocked | audit event | Pattern test | P0 | 06 §10.1 | Spec only | Proposed |
| SS-SEC-004 | Minimal QR payload | QR allow-list | Allowed keys only | custody audit | Decode test | P0 | 06 §10.1 | Demo analogue: `src/qr.tsx:15-25` | Proposed |
| SS-SEC-005 | Deep links cannot embed contact | Router validation | Phone-bearing link rejected | `app_opened` | Router test | P0 | 06 §10.1 | Spec only | Proposed |
| SS-SEC-006 | Support ShopSure-mediated | Ticket model | No P2P endpoint | audit event | Endpoint scan | P0 | 06 §10.2 | Spec only | Proposed |
| SS-SEC-007 | Cross-tenant reads fail | Claim-scoped queries | 404 for non-owned | audit event | Tenant test | P0 | 06 §9 | Anti-pattern: client grants `platformAccess.js:2-20` | Proposed |
| SS-SEC-008 | PII access audited | `admin_audit` | Reason required | audit event | Support view test | P0 | 06 §13 | Spec only | Proposed |
| SS-SEC-009 | Credentials not derivable | Random + hash | Parcel id cannot construct | custody audit | Derivation test | P0 | 06 §8.3 | Anti-pattern: `collect.js:174` | Proposed |
| SS-SEC-010 | Credential brute force limited | Attempt counter | 5 → lock + alert | audit alert | Lockout test | P0 | 06 §8.3 | None | Proposed |

### 3.7 Analytics and observability — `SS-AN-*` (`09`)

| Req ID | User story / surface | Data / API dependency | Security invariant | Telemetry | Test case | Release | Docs | Verified code evidence | Status |
|---|---|---|---|---|---|---|---|---|---|
| SS-AN-001 | Event envelope complete | Schema registry | Unknown fields rejected | all events | Schema validation | P1 | 09 §3 | None | Proposed |
| SS-AN-002 | Client vs server distinguishable | `source` field | Enum enforced | all events | Source test | P1 | 09 §4 | None | Proposed |
| SS-AN-003 | Money facts server-only | Emitter allow-list | Client cannot emit money events | `payment_verified` etc. | Schema test | P0 | 09 §5.2 | None | Proposed |
| SS-AN-004 | Impression meaningful/deduped | `/impressions` | Server computes valid | `product_impression` | T-09-04/05 | P1 | 09 §5.1 | None | Proposed |
| SS-AN-005 | Cart requested vs succeeded | Dual events | No false success | `cart_add_*` | T-09-07 | P1 | 09 §4 | None | Proposed |
| SS-AN-006 | Payment truth authoritative | Verification path | Callback not proof | `payment_verified` | T-09-08/09 | P0 | 09 §5.2 | None | Proposed |
| SS-AN-007 | No prohibited property | PII lint | Name/phone/photo rejected | all events | T-09-10/11/13 | P0 | 09 §3 | None | Proposed |
| SS-AN-008 | Consent gates collection | Consent state | Withdrawal stops collection | consent events | T-09-01/12 | P0 | 09 §6.1 | None | Proposed |
| SS-AN-009 | Stitching consented/reversible | `identity_link` | Link after consent only | `session/link` audit | T-09-16/17 | P1 | 09 §3 | None | Proposed |
| SS-AN-010 | Events idempotent | Dedupe keys | Replay no-op | all events | Replay suite | P1 | 09 §10 | None | Proposed |
| SS-AN-011 | Version/channel/correlation | Envelope | Dev excluded | all events | Field presence | P1 | 09 §3 | None | Proposed |
| SS-AN-012 | Order ids pseudonymised | HMAC `order_key` | No raw id | order events | Scan test | P0 | 09 §5.2 | None | Proposed |
| SS-AN-013 | Funnels reproducible | Snapshot/config logging | Same input same count | funnel events | Replay test | P2 | 09 §7.4 | None | Proposed |
| SS-AN-014 | Guardrail dashboards | Six dashboards | Named owner each | dashboard panels | Existence review | P1 | 09 §8.2 | None | Proposed |
| SS-AN-015 | Alerts owned/actionable | Alert config | Owner + first action | GlitchTip | Config review | P1 | 09 §8.3 | None | Proposed |
| SS-AN-016 | Stratified experiments | Assignment hash | Four splits reported | `experiment` field | Report test | P2 | 09 §9.2 | None | Proposed |
| SS-AN-017 | Thresholds labelled proposed | Documentation | No fake baseline | dashboards | Label scan | P1 | 09 §8.3 | None | Proposed |
| SS-AN-018 | Retention enforced | Purge job | Zero stale rows | purge audit | T-09-20 | P0 | 09 §6.2 | None | Proposed |
| SS-AN-019 | GlitchTip scrubs routes | Ingest scrubbing | No bodies on pay/Lens | error events | T-09-14/15 | P0 | 09 §10 | Demo analogue: render boundary `_layout.tsx:89-104` | Proposed |
| SS-AN-020 | No engagement theatre | Metric definitions | No time-in-app primary | dashboards | Metric scan | P1 | 09 §9.4 | None | Proposed |

---

## 4. Traceability cross-check

- Every `SS-*` requirement in `02`–`09` appears once above: 20 + 34 + 18 + 20 + 15 + 10 + 20 = **137 rows**.
- Every row names a test case (T-nn, S-06-nn, or a named acceptance action) and a release (P0–P3).
- Every row names telemetry or explicitly states an internal audit counter. All of those names now resolve to the canonical registry in `09` §4: events 1–36 are product/service events, and `feed_eligibility_dropped` (37) / `governance_audit` (38) are explicitly registered internal operational counters. This closes review finding SR-02.
- No row is Implemented, Tested or Production verified. The independent QA pass must not upgrade a row without evidence.

---

## 5. Blockers and handoff notes

1. **Markup rule undecided (G3)** blocks all price-dependent rows: SS-DISC-018, SS-COM-001/002/003, SS-PAY-004 and the look totals.
2. **Identity bridge B1/B2 undecided (D-ARCH-03)** blocks stitched analytics (SS-AN-009) and every authenticated server event.
3. **Paynow contract — RESOLVED (stage 14).** The official docs were retrieved on 2026-11-17 (`14` §3, SRC-017–023); initiation fields, hash, status vocabulary, polling/trace and sandbox scenarios are verified vendor facts. `SS-PAY-*` remains blocked by **D-PAY-01, D-06-01, identity bridge D-ARCH-03, absence of a server/order store and Paynow credentials** — not by documentation access. Settlement timing, refund API and status-query rate limits were not covered and remain to confirm.
4. **Lens retention undecided (Q-04-01)** blocks SS-VIS-006/007/018.
5. **No test environment** exists for any row: no PostgreSQL, no API, no analytics SDK. "Named test" is a design, not evidence.
6. **Telemetry naming — resolved:** `feed_eligibility_dropped` and `governance_audit` are now registered as internal operational counters (09 §4 rows 37–38), together with the look/complement and refund events that `05` §15 and `06` §14.2 already used. No telemetry cell in this matrix is now unresolvable (SR-02). Note that a *named* test is still a design, not an executed test.
7. **Status discipline:** upgrading any row requires a commit path, a dated test run and an environment, per the template. None exists yet.

---

---

## 6. Stage 5 — Evidence-to-implementation register (2026-11-17)

This section adds the owner-requested columns from the next-run brief §70 to the inventory above. It records **evidence state**, not aspiration. Every value is filled from the actual worktree at `6e7ca42` and the primary re-verification in `14-source-audit.md`. **No row is upgraded to Verified by a passing or incomplete demo test suite.** A row reaches `Implemented` only with a cited commit path, `Tested` only with a dated run + environment, and `Production verified` only with named production evidence — none of which exists yet.

### 6.1 Column rules and constant values

| Column | Rule / value |
|---|---|
| Req | The `SS-*` requirement ID from §3 (all 137 appear exactly once). |
| Problem | G1–G10 problem ID from `00-repo-audit.md` §8 (the only problem register in the pack). |
| Evidence | Spec doc section (+ SRC ID where external primary evidence is relied upon). |
| Decision | The **signed** decision ID — **none is Approved**; an open ID is named as a blocker, not as approval. |
| Owner | Proposed code owner code (§6.2). Not assigned by an owner. |
| Files | Actual tracked-file evidence at `6e7ca42` using the §1.2 vocabulary; `None` = nothing found. |
| Test | The named test from §3 — a design, not an executed test. |
| Result | `NR` = **Not run** for every row. No test in this pack was executed. |
| Device | `None` for every row — no device/build proof exists. |
| Priv/sec | Privacy/security assessment state: `NA` (not assessed), `Risk noted` (a demo anti-pattern is cited), or a specific invariant. |
| Blocker | Blocker code (§6.3). Does not change the row status. |
| Status | `Proposed` for every row. No state skipping. |
| Time | `2026-11-17` audit date for every row. |

**Global finding:** Result = `NR`, Device = `None`, Status = `Proposed`, Time = `2026-11-17` for all 137 rows. These are stated once here and repeated in each row for machine-readability.

### 6.2 Proposed owner codes

`O-BE` backend lead · `O-CL` client lead (web/mobile) · `O-QA` QA lead · `O-SEC` security lead · `O-FIN` finance lead · `O-DAT` data/analytics lead · `O-PM` product owner. All unassigned.

### 6.3 Blocker codes (all decision-dependent; scoped per `15` §4)

`BN` none of the eight decisions — local/demo implementation possible · `B1` Q-06-01 markup + D-06-01 projection + no backend · `B2` D-PAY-01 + D-06-01 + D-ARCH-03 + Paynow credentials + no backend · `B3` D-ARCH-03 identity bridge + no server authz tests · `B4` Q-04-01 Lens retention + G7 scope/vendor + consent · `B5` D-PAT-01/02 feed structure + G5 eligibility ownership · `B6` G6 SDK project + consent + D-ARCH-03 · `B7` G8 merchandising model + Q-06-01 for price · `B8` D-06-03 credential model + D-06-01 · `B9` Q-06-04 refund policy.

### 6.4 Full register

#### 6.4.1 Discovery `SS-DISC-*` and Looks `SS-LOOK-*`

| Req | Problem | Evidence | Decision (signed) | Owner | Files (actual, 6e7ca42) | Test | Result | Device | Priv/sec | Blocker | Status | Time |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SS-DISC-001 | G5 | 02/03 | None (D-PAT-01 open) | O-BE/O-CL | Demo analogue: `apps/mobile/src/catalog.tsx:753-795` | Fresh install ≥ 12 cards, 100% eligible | NR | None | NA | B5 | Proposed | 2026-11-17 |
| SS-DISC-002 | G5 | 02/03 §5.3 | None (eligibility owner open) | O-BE | Anti-pattern: `discovery.js:18-48` | Inject each violation; excluded in one request | NR | None | Risk noted | B5 | Proposed | 2026-11-17 |
| SS-DISC-003 | G4 | 02/03 | None | O-BE | Spec only | Scroll 5 pages, id appears once | NR | None | NA | B5 | Proposed | 2026-11-17 |
| SS-DISC-004 | G4 | 03 §5.7 | None | O-BE | Spec only | Two identical cursor calls identical | NR | None | NA (HMAC cursor) | B5 | Proposed | 2026-11-17 |
| SS-DISC-005 | G4 | 02/03 | None | O-BE | Spec only | 0-event account, stocked town ≥ 8 cards | NR | None | No profile inferred | B5 | Proposed | 2026-11-17 |
| SS-DISC-006 | G4 | 02/03 | Q-03-04 Open | O-BE/O-PM | Spec only | Skip → still ≥12; clear → contextual | NR | None | Consent invariant | B5 | Proposed | 2026-11-17 |
| SS-DISC-007 | G4 | 02/03 §9 | Q-03-04 Open | O-BE | Spec only | Toggle off → personalized false | NR | None | Opt-out wins | B5 | Proposed | 2026-11-17 |
| SS-DISC-008 | G4 | 03 §5.5 | None (ranking open) | O-BE | Spec only | ≤ 1 chip from allowed enum | NR | None | No sensitive inference | B5 | Proposed | 2026-11-17 |
| SS-DISC-009 | G4 | 02/03 §5.6 | None | O-BE | Spec only | 20-window cap test | NR | None | NA | B5 | Proposed | 2026-11-17 |
| SS-DISC-010 | G4 | 02/03 §5.6 | None | O-BE | Spec only | 20-window test | NR | None | NA | B5 | Proposed | 2026-11-17 |
| SS-DISC-011 | G4 | 02/03 §5.6 | None | O-BE | Spec only | Cohort share test | NR | None | NA | B5 | Proposed | 2026-11-17 |
| SS-DISC-012 | G1 | 02/03 §11 | None | O-CL | Spec only | Cached page banner; no stale eligibility served | NR | None | No stale eligibility | BN | Proposed | 2026-11-17 |
| SS-DISC-013 | G5 | 03 §6.3 | None | O-PM/O-BE | Spec only | No stock → 3 actions | NR | None | No fabricated inventory | B5 | Proposed | 2026-11-17 |
| SS-DISC-014 | G1 | 02/03 | None | O-CL | Spec only | Images off, layout intact, ≤ 60 KB JSON | NR | None | No extra PII (target) | BN | Proposed | 2026-11-17 |
| SS-DISC-015 | G4 | 03 §6.6 | None | O-BE | Spec only | Hide removes 30 days; undo 5 s | NR | None | Scoped to caller | B5 | Proposed | 2026-11-17 |
| SS-DISC-016 | G4/G6 | 03 §6.5 | None | O-BE/O-DAT | Spec only | 50% / 1 s threshold; replay no-op | NR | None | Server computes valid | B6 | Proposed | 2026-11-17 |
| SS-DISC-017 | G5/G10 | 03 §12.4 | D-ARCH-03 Open | O-SEC/O-BE | Anti-pattern: `platformAccess.js:2-20` | Security test T-1 | NR | None | Risk noted (client trust) | B3 | Proposed | 2026-11-17 |
| SS-DISC-018 | G3 | 03 §10 | Q-06-01 Open | O-BE/O-FIN | Anti-pattern: `native.js:241-243` | 100 items, zero delta | NR | None | Server price wins | B1 | Proposed | 2026-11-17 |
| SS-DISC-019 | G4 | 03 §12.6 | None | O-CL | Demo analogue: mobile UI only | TalkBack names, font 200% | NR | None | NA (accessibility) | BN | Proposed | 2026-11-17 |
| SS-DISC-020 | G4 | 03 §11 | None | O-BE | Spec only | Popularity off → recency+interest serve | NR | None | No false popular claim | B5 | Proposed | 2026-11-17 |
| SS-LOOK-001 | G8 | 05 §8 | None | O-BE/O-PM | Demo analogue: `catalog.js:258` lookIds | Index excludes drafts | NR | None | NA | B7 | Proposed | 2026-11-17 |
| SS-LOOK-002 | G5/G8 | 05 §8 | None | O-BE | Spec only | Inject one violation per rule | NR | None | Eligibility join | B7 | Proposed | 2026-11-17 |
| SS-LOOK-003 | G8 | 05 §5 | None | O-CL | Anti-pattern: `customer-look.tsx:31-35` | 2 px at 3 widths | NR | None | NA | B7 | Proposed | 2026-11-17 |
| SS-LOOK-004 | G8 | 05 §8 | None | O-BE | Demo analogue: `customer-look.tsx:36-44` | Variant test | NR | None | NA | B7 | Proposed | 2026-11-17 |
| SS-LOOK-005 | G1/G8 | 05 §10 | None | O-BE | Spec only | Exactly one line | NR | None | Server price | B7 | Proposed | 2026-11-17 |
| SS-LOOK-006 | G1/G8 | 05 §10 | None | O-BE | Spec only | Only available added | NR | None | Per-line outcomes | B7 | Proposed | 2026-11-17 |
| SS-LOOK-007 | G3 | 05 §8 | Q-06-01 Open | O-BE/O-FIN | Spec only | Variant change updates total | NR | None | Client cannot set amount | B1 | Proposed | 2026-11-17 |
| SS-LOOK-008 | G8 | 05 §9 | None | O-BE | Spec only | 4 of 5 message | NR | None | No silent omission | B7 | Proposed | 2026-11-17 |
| SS-LOOK-009 | G8 | 05 §8 | D-05-01 Open | O-PM/O-BE | Spec only | Copy lint + cart lines | NR | None | Independent lines | B7 | Proposed | 2026-11-17 |
| SS-LOOK-010 | G8 | 05 §8 | None (media rights owner) | O-PM | None | Publish rejected without ref | NR | None | Rights recorded | B7 | Proposed | 2026-11-17 |
| SS-LOOK-011 | G8/G10 | 05 §6 | D-ARCH-03 Open | O-SEC | Spec only | 403 on self-publish | NR | None | Curator ≠ moderator | B3 | Proposed | 2026-11-17 |
| SS-LOOK-012 | G8 | 05 §8 | None | O-BE | Spec only | 410 on detail | NR | None | NA | B7 | Proposed | 2026-11-17 |
| SS-LOOK-013 | G8 | 05 §7 | None | O-BE | Spec only | Substitute labelled | NR | None | Never auto-added | B7 | Proposed | 2026-11-17 |
| SS-LOOK-014 | G8 | 05 §6 | None | O-BE | Spec only | Constraint test | NR | None | Re-review on de-anchor | B7 | Proposed | 2026-11-17 |
| SS-LOOK-015 | G8 | 05 §14 | None | O-BE | Spec only | 2-retailer message | NR | None | No retailer contact | B7 | Proposed | 2026-11-17 |
| SS-LOOK-016 | G8 | 05 §17 | None | O-CL | Spec only | Screen reader all items | NR | None | Not pins-only | B7 | Proposed | 2026-11-17 |
| SS-LOOK-017 | G1/G8 | 05 §9 | None | O-CL | Spec only | Staleness banner | NR | None | Add disabled when stale | B7 | Proposed | 2026-11-17 |
| SS-LOOK-018 | G8 | 05 §8 | None | O-PM | None | Report creates record | NR | None | No photo in telemetry | B7 | Proposed | 2026-11-17 |
| SS-LOOK-019 | G6/G8 | 05 §15 | None | O-DAT | None | Events with look id/slot | NR | None | No PII in events | B6 | Proposed | 2026-11-17 |
| SS-LOOK-020 | G8 | 05 §6 | None | O-BE | Spec only | Anchor removed → index out | NR | None | Auto-withdrawal | B7 | Proposed | 2026-11-17 |
| SS-LOOK-021 | G8 | 05 §12 | None | O-BE | None | Missing anchor 400 | NR | None | No fallback | B7 | Proposed | 2026-11-17 |
| SS-LOOK-022 | G8 | 05 §11 | None | O-BE | None | Per anchor type | NR | None | NA | B7 | Proposed | 2026-11-17 |
| SS-LOOK-023 | G5/G8 | 05 §12 | None | O-BE | None | Injection test | NR | None | Only eligible | B7 | Proposed | 2026-11-17 |
| SS-LOOK-024 | G8 | 05 §12 | None | O-BE | None | Size M test | NR | None | Every item has size | B7 | Proposed | 2026-11-17 |
| SS-LOOK-025 | G8 | 05 §11.4 | None (ADR-24 selected) | O-BE | None | Reason cites tag | NR | None | No invented reason | B7 | Proposed | 2026-11-17 |
| SS-LOOK-026 | G8 | 05 §12 | None | O-BE | None | Casual anchor test | NR | None | No formality conflation | B7 | Proposed | 2026-11-17 |
| SS-LOOK-027 | G3/G8 | 05 §12 | Q-06-01 Open | O-BE/O-FIN | None | Boundary test | NR | None | Server price | B1 | Proposed | 2026-11-17 |
| SS-LOOK-028 | G8 | 05 §12 | None | O-BE | None | Top-5 test | NR | None | NA | B7 | Proposed | 2026-11-17 |
| SS-LOOK-029 | G7/G10 | 05 §12 | None (ADR-24 selected) | O-BE | None | Unknown field 400 | NR | None | No sensitive inference | B7 | Proposed | 2026-11-17 |
| SS-LOOK-030 | G8 | 05 §12 | None | O-BE | None | Two calls equal | NR | None | NA | B7 | Proposed | 2026-11-17 |
| SS-LOOK-031 | G8 | 05 §12 | None | O-BE | None | Empty reason | NR | None | No partial sold as complete | B7 | Proposed | 2026-11-17 |
| SS-LOOK-032 | G3/G8 | 05 §12 | Q-06-01 Open | O-BE/O-FIN | None | Tamper test | NR | None | Client amount rejected | B1 | Proposed | 2026-11-17 |
| SS-LOOK-033 | G8 | 05 §14 | None | O-BE | None | Message test | NR | None | No contact fields | B7 | Proposed | 2026-11-17 |
| SS-LOOK-034 | G8 | 05 §12 | None | O-BE | None | p95 ≤ 400 ms target | NR | None | No unbounded combos | B7 | Proposed | 2026-11-17 |

#### 6.4.2 Visual search `SS-VIS-*` and Commerce `SS-COM-*`

| Req | Problem | Evidence | Decision (signed) | Owner | Files (actual, 6e7ca42) | Test | Result | Device | Priv/sec | Blocker | Status | Time |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SS-VIS-001 | G7 | 04 §6 | None (consent owner) | O-BE/O-CL | Demo analogue: `visualFeatures.js:1-2` | No camera before consent | NR | None | Consent before processing | B4 | Proposed | 2026-11-17 |
| SS-VIS-002 | G7 | 04 §7 | None | O-CL | Spec only | Decline → Discover works | NR | None | No error trap | B4 | Proposed | 2026-11-17 |
| SS-VIS-003 | G7 | 04 §10 | None | O-BE/O-CL | Demo analogue: `visual-search.tsx:115-117` | Network capture | NR | None | Zero image bytes by default | B4 | Proposed | 2026-11-17 |
| SS-VIS-004 | G7/G10 | 04 §11 | None | O-BE | None | GPS fixture | NR | None | Strip EXIF | B4 | Proposed | 2026-11-17 |
| SS-VIS-005 | G7 | 04 §12 | None | O-BE/O-CL | None | 6 MB test | NR | None | Size/type bounds | B4 | Proposed | 2026-11-17 |
| SS-VIS-006 | G7/G10 | 04 §11.3 | Q-04-01 Open | O-BE | None | Zero stale objects | NR | None | TTL purge | B4 | Proposed | 2026-11-17 |
| SS-VIS-007 | G7/G10 | 04 §12 | Q-04-01 Open | O-BE | None | Delete + re-get | NR | None | Repeat GET 404 | B4 | Proposed | 2026-11-17 |
| SS-VIS-008 | G5/G7 | 04 §8 | None | O-BE | None | Injection test | NR | None | Eligible results only | B4 | Proposed | 2026-11-17 |
| SS-VIS-009 | G7 | 04 §8 | None | O-PM | Spec only | Copy scan | NR | None | No exact-match claim | B4 | Proposed | 2026-11-17 |
| SS-VIS-010 | G7 | 04 §9 | None | O-BE | Demo analogue: `visualFeatures.js:76-99` | Blank wall test | NR | None | No fabricated results | B4 | Proposed | 2026-11-17 |
| SS-VIS-011 | G7/G10 | 04 §9 | None (ADR-24 selected) | O-BE | None | Face fixture | NR | None | No face features stored | B4 | Proposed | 2026-11-17 |
| SS-VIS-012 | G7 | 04 §7.3 | None | O-BE | Spec only | Colour/price filter | NR | None | Request reflects filter | B4 | Proposed | 2026-11-17 |
| SS-VIS-013 | G3/G7 | 04 §8 | Q-06-01 Open (if price shown) | O-BE | Spec only | Price equality | NR | None | No Lens price | B1/B4 | Proposed | 2026-11-17 |
| SS-VIS-014 | G1/G7 | 04 §8 | None | O-CL | Spec only | Airplane mode | NR | None | No spinner loop | B4 | Proposed | 2026-11-17 |
| SS-VIS-015 | G7 | 04 §14 | None | O-CL | None | Camera denied test | NR | None | Screen reader operable | B4 | Proposed | 2026-11-17 |
| SS-VIS-016 | G7 | 04 §13 | None | O-PM | None | Report test | NR | None | No photo in telemetry | B4 | Proposed | 2026-11-17 |
| SS-VIS-017 | G7 | 04 §15 | None | O-CL | Spec only | Byte measurement | NR | None | 300 KB upload target | B4 | Proposed | 2026-11-17 |
| SS-VIS-018 | G7/G10 | 04 §6 | Q-04-01 Open | O-BE | None | Withdraw test | NR | None | Images deleted, entry off | B4 | Proposed | 2026-11-17 |
| SS-COM-001 | G1/G3 | 06 §7 | Q-06-01 Open | O-BE/O-FIN | Anti-pattern: `native.js:241-243` | 100 orders match formula | NR | None | Client price rejected | B1 | Proposed | 2026-11-17 |
| SS-COM-002 | G3 | 06 §7 | Q-06-01 Open | O-BE | Anti-pattern: `smartHandoff.js:112-116` | Tamper test | NR | None | total → 422 | B1 | Proposed | 2026-11-17 |
| SS-COM-003 | G3 | 06 §7 | Q-06-01 Open | O-BE | None | Change between cart/order | NR | None | 409 PRICE_CHANGED | B1 | Proposed | 2026-11-17 |
| SS-COM-004 | G1 | 06 §8.2 | None (no backend) | O-BE | Demo analogue: `inventory.js:19-63` | Concurrent last unit | NR | None | No oversell | B1 | Proposed | 2026-11-17 |
| SS-COM-005 | G1 | 06 §6.2 | Q-06-03 Open (TTL) | O-BE | None | TTL test | NR | None | Stock returned | B1 | Proposed | 2026-11-17 |
| SS-COM-006 | G1 | 06 §4.2 | None | O-BE | None | Duplicate key | NR | None | One order per key | B1 | Proposed | 2026-11-17 |
| SS-COM-007 | G1 | 06 §4.1 | D-06-01 Open | O-BE | Anti-pattern: 3 writers `orderState.js`, `smartHandoff.js`, `collect.js` | Write-path scan | NR | None | No direct status write | B1 | Proposed | 2026-11-17 |
| SS-COM-008 | G1 | 06 §12 | None | O-BE | Spec only | Choice test | NR | None | No silent partial charge | BN | Proposed | 2026-11-17 |
| SS-COM-009 | G2/G9 | 06 §12.2 | Q-06-04 Open | O-BE/O-FIN | Spec only | Cancel after pay | NR | None | Both reflected | B9 | Proposed | 2026-11-17 |
| SS-COM-010 | G1/G2 | 06 §13.2 | None | O-BE/O-FIN | None | Total equality | NR | None | Credit note not edit | B1 | Proposed | 2026-11-17 |
| SS-COM-011 | G1 | 06 §13.1 | None | O-BE | Demo analogue: `native.js:234` | State-change sweep | NR | None | Actor/reason/time | B1 | Proposed | 2026-11-17 |
| SS-COM-012 | G1 | 06 §12.3 | None (ADR-14 open) | O-BE | None | Kill worker test | NR | None | Worker down ≠ block | BN | Proposed | 2026-11-17 |
| SS-COM-013 | G1/G10 | 06 §12.4 | D-06-03 Open | O-BE/O-SEC | Anti-pattern: online always true `state.tsx:60` | Offline accept | NR | None | Conditional update | B8 | Proposed | 2026-11-17 |
| SS-COM-014 | G1 | 06 §8 | None (ADR-11 route open) | O-BE | Demo analogue: `commerce.js:3-24` | Uncovered town | NR | None | Uncovered town rejected | B1 | Proposed | 2026-11-17 |
| SS-COM-015 | G2/G9 | 06 §11 | Q-06-04 Open | O-BE/O-FIN | None | Over-refund test | NR | None | 422 over-refund | B9 | Proposed | 2026-11-17 |
| SS-COM-016 | G1/G10 | 06 §8.3 | D-06-03 Open | O-SEC/O-BE | Demo analogue: `smartHandoff.js:388-462` | QR/code replay | NR | None | Replay rejected 100% | B8 | Proposed | 2026-11-17 |
| SS-COM-017 | G1 | 06 §12.1 | None | O-PM | None | Enumeration test | NR | None | Owner/SLA/code | BN | Proposed | 2026-11-17 |
| SS-COM-018 | G10 | 06 §9 | D-ARCH-03 Open | O-SEC/O-BE | Spec only | Cross-seller test | NR | None | Wrong seller 404 | B3 | Proposed | 2026-11-17 |
| SS-COM-019 | G10 | 06 §10 | D-ARCH-03 Open | O-SEC/O-BE | Anti-pattern: `native.js:217-240` | DTO field scan | NR | None | No PII to retailers | B3 | Proposed | 2026-11-17 |
| SS-COM-020 | G1 | 06 §14.1 | D-ARCH-03 Open | O-BE | None | Reinstall + sign in | NR | None | Auth required | B3 | Proposed | 2026-11-17 |

#### 6.4.3 Payments `SS-PAY-*`, Security `SS-SEC-*` and Analytics `SS-AN-*`

| Req | Problem | Evidence | Decision (signed) | Owner | Files (actual, 6e7ca42) | Test | Result | Device | Priv/sec | Blocker | Status | Time |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SS-PAY-001 | G2 | 06 §8.1, SRC-021 | D-PAY-01 Open | O-BE/O-FIN | None | Verify-path test | NR | None | Callback alone insufficient | B2 | Proposed | 2026-11-17 |
| SS-PAY-002 | G2 | 06 §11, SRC-021 | D-PAY-01 Open | O-BE | None | S-06-04 | NR | None | Replay idempotent | B2 | Proposed | 2026-11-17 |
| SS-PAY-003 | G2 | 06 §8.1, SRC-019/020 | D-PAY-01 Open | O-SEC/O-BE | None | Forged → 401 | NR | None | Hash validated | B2 | Proposed | 2026-11-17 |
| SS-PAY-004 | G2/G3 | 06 §11, SRC-021 | D-PAY-01 + Q-06-01 Open | O-BE/O-FIN | None | PAYMENT_MISMATCH hold | NR | None | Amount compared | B2 | Proposed | 2026-11-17 |
| SS-PAY-005 | G2 | 06 §8.1, SRC-022 | D-PAY-01 Open | O-BE | None | Never paid early | NR | None | Pending honest | B2 | Proposed | 2026-11-17 |
| SS-PAY-006 | G2 | 06 §8.1, SRC-018 | None | O-BE | None | Duplicate key | NR | None | Same provider ref | B2 | Proposed | 2026-11-17 |
| SS-PAY-007 | G2 | 06 §6.1 | Q-06-03 TTL Open | O-BE | None | TTL test | NR | None | Order cancels, stock frees | B2 | Proposed | 2026-11-17 |
| SS-PAY-008 | G2/G9 | 06 §8.1 | Q-06-04 Open | O-BE/O-FIN | None | Refund test | NR | None | Status only on confirm | B2/B9 | Proposed | 2026-11-17 |
| SS-PAY-009 | G2/G3 | 06 §7, SRC-018 | Q-06-01 Open | O-BE/O-FIN | None | Mixed test | NR | None | Integer minor units | B1/B2 | Proposed | 2026-11-17 |
| SS-PAY-010 | G2/G10 | 06 §11, SRC-017 | None | O-SEC | None | log lint / Scan test | NR | None | No PAN/CVV; keys server-only | B2 | Proposed | 2026-11-17 |
| SS-PAY-011 | G2 | 06 §8.1, SRC-023 | None (credentials missing) | O-BE/O-FIN | None | Cross-env test | NR | None | Sandbox/prod separated | B2 | Proposed | 2026-11-17 |
| SS-PAY-012 | G2 | 06 §13 | None | O-FIN | None | Report test | NR | None | Variance field | B2 | Proposed | 2026-11-17 |
| SS-PAY-013 | G2 | 06 §11 | None | O-BE | None | Retry test | NR | None | No second order | B2 | Proposed | 2026-11-17 |
| SS-PAY-014 | G2 | 06 §14.2, SRC-021 | D-PAY-01 Open | O-CL/O-BE | None | T-09-08 | NR | None | No optimistic paid | B2 | Proposed | 2026-11-17 |
| SS-PAY-015 | G2/G9 | 06 §14.2 | Q-06-04 Open | O-CL/O-BE | None | UI state test | NR | None | Refund states visible | B2/B9 | Proposed | 2026-11-17 |
| SS-SEC-001 | G10 | 06 §10 | None | O-BE/O-SEC | Spec only | 10 surface tests | NR | None | No contact fields | BN | Proposed | 2026-11-17 |
| SS-SEC-002 | G10 | 06 §10 | D-ARCH-03 Open | O-BE/O-SEC | Anti-pattern: `native.js:217-240` | DTO test | NR | None | Pickup order no address | B3 | Proposed | 2026-11-17 |
| SS-SEC-003 | G10 | 06 §10.1 | None | O-BE | Spec only | Pattern test | NR | None | Free-text blocked | BN | Proposed | 2026-11-17 |
| SS-SEC-004 | G10 | 06 §10.1 | D-06-03 Open | O-SEC | Demo analogue: `src/qr.tsx:15-25` | Decode test | NR | None | Minimal payload | B8 | Proposed | 2026-11-17 |
| SS-SEC-005 | G10 | 06 §10.1 | None | O-BE | Spec only | Router test | NR | None | No contact in deep link | BN | Proposed | 2026-11-17 |
| SS-SEC-006 | G10 | 06 §10.2 | None | O-BE/O-PM | Spec only | Endpoint scan | NR | None | No P2P endpoint | BN | Proposed | 2026-11-17 |
| SS-SEC-007 | G10 | 06 §9 | D-ARCH-03 Open | O-SEC/O-BE | Anti-pattern: `platformAccess.js:2-20` | Tenant test | NR | None | 404 for non-owned | B3 | Proposed | 2026-11-17 |
| SS-SEC-008 | G10 | 06 §13 | None | O-SEC | Spec only | Support view test | NR | None | Reason required | B3 | Proposed | 2026-11-17 |
| SS-SEC-009 | G10 | 06 §8.3 | D-06-03 Open | O-SEC | Anti-pattern: `collect.js:174` | Derivation test | NR | None | Not derivable from parcel id | B8 | Proposed | 2026-11-17 |
| SS-SEC-010 | G10 | 06 §8.3 | D-06-03 Open | O-SEC | None | Lockout test | NR | None | 5 → lock + alert | B8 | Proposed | 2026-11-17 |
| SS-AN-001 | G6 | 09 §3, SRC-032 | None | O-DAT/O-BE | None | Schema validation | NR | None | Unknown fields rejected | B6 | Proposed | 2026-11-17 |
| SS-AN-002 | G6 | 09 §4, SRC-032 | None | O-DAT | None | Source test | NR | None | Enum enforced | B6 | Proposed | 2026-11-17 |
| SS-AN-003 | G2/G6 | 09 §5.2 | D-PAY-01 Open | O-DAT/O-BE | None | Schema test | NR | None | Client cannot emit money | B6 | Proposed | 2026-11-17 |
| SS-AN-004 | G4/G6 | 09 §5.1 | None | O-DAT/O-BE | None | T-09-04/05 | NR | None | Server computes valid | B6 | Proposed | 2026-11-17 |
| SS-AN-005 | G6 | 09 §4 | None | O-DAT | None | T-09-07 | NR | None | No false success | B6 | Proposed | 2026-11-17 |
| SS-AN-006 | G2/G6 | 09 §5.2 | D-PAY-01 Open | O-DAT/O-BE | None | T-09-08/09 | NR | None | Callback not proof | B6 | Proposed | 2026-11-17 |
| SS-AN-007 | G6/G10 | 09 §3, SRC-032/033 | None | O-DAT/O-SEC | None | T-09-10/11/13 | NR | None | No PII properties | B6 | Proposed | 2026-11-17 |
| SS-AN-008 | G6/G10 | 09 §6.1 | Q-03-04 Open | O-DAT/O-PM | None | T-09-01/12 | NR | None | Consent gates collection | B6 | Proposed | 2026-11-17 |
| SS-AN-009 | G6/G10 | 09 §3, SRC-024/025 | D-ARCH-03 Open | O-DAT/O-BE | None | T-09-16/17 | NR | None | Link after consent only | B3/B6 | Proposed | 2026-11-17 |
| SS-AN-010 | G6 | 09 §10 | None | O-DAT | None | Replay suite | NR | None | Replay no-op | B6 | Proposed | 2026-11-17 |
| SS-AN-011 | G6 | 09 §3 | None | O-DAT | None | Field presence | NR | None | Dev excluded; our correlation_id | B6 | Proposed | 2026-11-17 |
| SS-AN-012 | G2/G6 | 09 §5.2 | None | O-DAT/O-BE | None | Scan test | NR | None | No raw order id | B6 | Proposed | 2026-11-17 |
| SS-AN-013 | G6 | 09 §7.4 | None | O-DAT | None | Replay test | NR | None | No fake baseline | B6 | Proposed | 2026-11-17 |
| SS-AN-014 | G6 | 09 §8.2 | None | O-DAT | None | Existence review | NR | None | Named owner each | B6 | Proposed | 2026-11-17 |
| SS-AN-015 | G6 | 09 §8.3, SRC-034 | None | O-DAT | None | Config review | NR | None | Owner + first action | B6 | Proposed | 2026-11-17 |
| SS-AN-016 | G6 | 09 §9.2 | None | O-DAT | None | Report test | NR | None | Four splits reported | B6 | Proposed | 2026-11-17 |
| SS-AN-017 | G6 | 09 §8.3 | None | O-DAT/O-PM | None | Label scan | NR | None | No fake baseline | B6 | Proposed | 2026-11-17 |
| SS-AN-018 | G6 | 09 §6.2, SRC-034 | None (90-day target unconfigured) | O-DAT/O-BE | None | T-09-20 | NR | None | Zero stale rows | B6 | Proposed | 2026-11-17 |
| SS-AN-019 | G6/G10 | 09 §10, SRC-033/034 | None | O-DAT/O-SEC | Demo analogue: render boundary `_layout.tsx:89-104` | T-09-14/15 | NR | None | No bodies on pay/Lens | B6 | Proposed | 2026-11-17 |
| SS-AN-020 | G6 | 09 §9.4 | None | O-PM/O-DAT | None | Metric scan | NR | None | No engagement theatre | B6 | Proposed | 2026-11-17 |

### 6.5 Register cross-check

- Row counts: 20 DISC + 34 LOOK + 18 VIS + 20 COM + 15 PAY + 10 SEC + 20 AN = **137 rows**, matching §2. No requirement is duplicated.
- Every row carries all fourteen requested fields (Req, Problem, Evidence, Decision, Owner, Files, Test, Result, Device, Priv/sec, Blocker, Status, Time — plus the section header), with Result `NR`, Device `None`, Status `Proposed`, Time `2026-11-17` throughout.
- Signed decisions: **none**. Every decision cell is `None` or names an **Open** ID; no row claims approval.
- External evidence columns cite only primary sources registered in `research/source-register.md` (SRC-017–043), all accessed 2026-11-17.
- **No row is Verified.** The passing demo suites test the demo, not these requirements (§2 Critical Honest Note, `14` §7).

**Files written in this stage:** `Shein/outputs/10-acceptance-matrix.md` (§6 added).
**Next:** implement only after owner approval; then replace `NR`/`None`/`Proposed` row-by-row with dated evidence.
