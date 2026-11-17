# 00 — ShopSure repository audit

**Status:** Review needed — factual inventory only. No application code was changed.
**Owner / approver:** ShopSure product owner (audit acceptance); research author (draft).
**Updated:** 2026-11-17.
**Sources:** Direct read-only inspection of this repository at commit `85592fd` plus the working tree; `docs/*.md`; `README.md`; `packages/core`; `apps/mobile`; `apps/web`; `.github/workflows/ci.yml`. Public-source IDs are listed in `../research/source-register.md`.
**Dependencies:** None. This document precedes `01`–`12`.
**Open questions:** Listed at the end. The largest is whether "selected" in `DECISIONS.md` means *approved target architecture* or *already implemented* — the code proves the former, not the latter.

> **Path note:** the pack was delivered as `Shein/`, not `production-research/`. This audit treats the repository root as `C:\Users\User\Documents\aiDo\ShopSure` and the pack root as `Shein/`. The `production-research/...` paths inside the prompts map to `Shein/...`. This mismatch is itself recorded as a handover risk in `12-spec-review.md`.

---

## 1. Method and limits

Read-only inspection of:

- worktree, branch, recent commits and remote;
- root workspaces, scripts and lockfile;
- every mobile route (`apps/mobile/app/**`) and domain module in `packages/core`;
- the web workspaces (`apps/web/src/{operations,control,studio,courier,collect,screens}`);
- tests, CI, and the existing architecture/QA documents;
- static search across tracked source for backend, payment, analytics and vector dependencies.

**Not done in this audit:** no test suite was executed, no build was produced, no device was used, no service was contacted, and no dependency was installed. Therefore every "passes" claim below is a *documented claim*, not an independently reproduced result. Counts marked "static count" come from counting test blocks with text search, not from a run.

`frontend_base/` exists in the working tree but **zero files are tracked by Git** (`git ls-files frontend_base` → 0). It is a legacy local copy, not a source of truth. It should not be used for architecture decisions and should not be committed accidentally.

---

## 2. Worktree and release state

| Fact | Evidence |
|---|---|
| Branch | `feat/vps-web-workspaces` (`git rev-parse --abbrev-ref HEAD`) |
| HEAD | `85592fd Use dark logos in admin workspaces` |
| Remote | `https://github.com/blessingmedia/ShopSure.git` |
| Uncommitted, tracked modifications | 8 mobile files, e.g. `apps/mobile/app/index.tsx`, `apps/mobile/src/catalog.tsx`, `apps/mobile/src/studio-editor.tsx` (untracked) |
| Untracked | The whole `Shein/` pack; new dark logo asset; new verification screenshots |
| CI | `.github/workflows/ci.yml`: install, `npm test`, `npm run build:web`, mobile typecheck, native lint, native tests, Android Hermes export |

The working tree is **not clean**. Any later implementation work must not assume `HEAD` is the tested state. The research pack itself is untracked, which is why this work can be committed without touching application code.

---

## 3. Repository map

```
apps/mobile      Expo SDK 58 / React Native 0.88 / Expo Router / TypeScript
apps/web         React 18 / Vite / ReUI / Tailwind 3 (Operations, Control,
                 Studio, Courier, Collect, customer web screens)
packages/core    Shared pure domain rules + demo seed data + node:test suites
docs/            Architecture, backend readiness, QA and acceptance evidence
landing_page/    Public site + VPS packaging
frontend_base/   Untracked legacy copy — not authoritative
Shein/           This research pack (documentation only)
```

Runtime versions verified in `package.json` files: root React 19.3.0 for native; `apps/web` React 18.3.1; `apps/mobile` Expo `~58.0.25`, RN `0.88.1`, TypeScript `~6.0.3`; `apps/web` Vite `^6.3.6`, Tailwind `^3.4.17`. Node 22.13+ is required by the root README.

---

## 4. Status vocabulary used here

| Status | Meaning |
|---|---|
| **Functional (local)** | Works in the local demo, with real domain logic, but only on one device/localStorage/SQLite. |
| **Functional (demo)** | Reproducible demo behaviour whose security or persistence is explicitly simulated. |
| **Partial** | Some real logic, but a material part of the production path is absent. |
| **Mock only** | UI or fixture exists; the underlying capability does not. |
| **Missing** | No implementation found after searching tracked source. |
| **Unknown** | Cannot be established from this repository. |

---

## 5. Feature inventory (verified)

### 5.1 Customer discovery and shopping

| Area | What actually exists | Evidence | Status |
|---|---|---|---|
| Home feed | Editorial hero + "Trending right now" (first 6 catalog items) + static "Men Picks"/"Women Picks" (4 each). No personalization, no ranking score, no pagination. | `apps/mobile/src/catalog.tsx:634-692`, `:753-782`; `apps/mobile/src/catalog.tsx:763` (`slice(0,6)`) | **Partial** |
| "Featured" sort | Falls through to `0`, i.e. preserves seed/catalog order. | `packages/core/domain/discovery.js:49-59` | **Mock only** (label implies curation it does not perform) |
| Search | Case-insensitive substring over name/category (mobile pre-filter adds name+category only). No typo tolerance, synonyms, ranking or learned relevance. | `apps/mobile/src/catalog.tsx:318-332`; `packages/core/domain/discovery.js:18-48` | **Partial** |
| Filters/sort | Category, new-only, price range, colour, size, in-stock; price/name/newest sort. | `discovery.js:1-9`, `:18-59` | **Functional (local)** |
| Categories | Six photographic tiles → filtered listing. | `apps/mobile/src/catalog.tsx:344-405`; categories in `packages/core/data/catalog.js:3-10` | **Functional (local)** |
| Product detail | Gallery, zoom/pan, variant selection, size guide cm/in, stock-aware add to bag. | `apps/mobile/app/product/[id].tsx`; verification in `docs/CUSTOMER_E2E_ACCEPTANCE.md:96` | **Functional (local)** |
| Wishlist | Account-keyed, filtered-empty recovery. | `apps/mobile/app/wishlist.tsx`; `catalog.tsx:306-308` | **Functional (local)** |
| Bag | Variant editing, quantity, stock revalidation, account/guest merge policy. | `apps/mobile/src/shopping.tsx:42-223`; `docs/CUSTOMER_E2E_ACCEPTANCE.md:74-77` | **Functional (local)** |
| Reviews/ratings | No customer review model found in `packages/core`. | Search of `packages/core` | **Missing** |
| Recommendations | No per-customer recommendation, affinity, impression or feedback model. | No event tables in `models.d.ts`; `customerAnalytics.js` records only signup/login | **Missing** |

### 5.2 Visual and outfit shopping

| Area | What actually exists | Evidence | Status |
|---|---|---|---|
| Image search | On-device colour/histogram/grid/edge descriptor, nearest-neighbour over bundled catalog descriptors, threshold `0.4`, max 8 results. Explicitly "NOT semantic AI recognition". | `packages/core/services/visualFeatures.js:1-99`; `docs/BACKEND_INTEGRATION_READINESS.md:31-32` | **Functional (local, honest baseline)** |
| Try-on | Local side-by-side comparison of a user photo with a product image; no body inference, no upload, no fit prediction. | `docs/CUSTOMER_E2E_ACCEPTANCE.md:178-182` | **Mock only** (deliberately honest) |
| Curated look | One editorial "Shop the Look" with three shoppable markers; variant selection; add-all with atomic stock recheck. | `apps/mobile/app/look.tsx`, `src/customer-look.tsx`; `docs/CUSTOMER_E2E_ACCEPTANCE.md:192-197` | **Functional (local)** |
| Look data model | Look is a hard-coded id list (`lookIds`), not a first-class lookboard entity with slots, rights, publication state or expiry. | `packages/core/data/catalog.js` (`lookIds`); `catalog.tsx:323` | **Partial** |
| Complementary-item engine | None. No category-slot, occasion, colour-harmony or formality logic. | Search of `packages/core` | **Missing** |

### 5.3 Commerce, fulfilment and trust

| Area | What actually exists | Evidence | Status |
|---|---|---|---|
| Listing lifecycle | `Draft → Submitted for Review → Published / Changes Required / Rejected / Archived`, enforced in shared code. | `packages/core/studio/domain.js:2-9`, `:38-45`, `:90-94` | **Functional (local)** |
| Admin approval | Web Studio moderation approves submitted listings; published-only filter feeds shopping. | `apps/web/src/studio/StudioModeration.jsx:15-33`; `catalog.tsx:320-321` | **Functional (local)** |
| Feed eligibility | Only `status === "Published"`; no explicit check for retailer suspension, deliverability or moderation expiry at feed time. | `apps/mobile/src/catalog.tsx:319-330` | **Partial** |
| Price calculation | Integer USD cents; subtotal + straight-line demo shipping. **No admin markup field or calculation anywhere.** Order line prices are re-read from the published catalog, but `subtotalCents`/`totalCents`/`quote` are accepted from the caller's input and never recomputed. | `packages/core/domain/commerce.js:80-85`; `packages/core/domain/smartHandoff.js:88-116`; `packages/core/demo/native.js:241-243`; `packages/core/data/config.js:3-14`; grep for `markup` → 0 hits | **Missing** (business rule unimplemented; total not yet server-authoritative) |
| Stock reservation | `onHand`/`reserved`/`available`; reserve/finish; refusal below zero; variants with reservations cannot be deleted. | `packages/core/domain/inventory.js:1-147` | **Functional (local)** |
| Checkout | Validates cart, quotes shipping against a fixed 6-town corridor at "approximately $0.029/km", creates order with `payment: "DEMO_NO_PAYMENT"`. | `packages/core/demo/native.js:190-268`, `:244` | **Functional (demo)** |
| Payment | No Paynow, no gateway, no webhook, no reconciliation, no payment state machine. | Static search for `paynow` in tracked source → 0 hits; `native.js:244` | **Missing** |
| Shipping quote honesty | Comment states route positions are illustrative, not GPS or a verified tariff. | `packages/core/data/config.js:1-3` | **Functional (demo, correctly labelled)** |
| Order state | Customer timelines for pickup/home; `transitionOrder` refuses non-adjacent transitions; collection requires verification. | `packages/core/domain/orderState.js:1-79` | **Functional (local)** |
| SmartHandoff | 905-line domain: pickup batches, expiring single-use credentials, courier verification, retailer acknowledgement, custody events, exception/discrepancy reporting. | `packages/core/domain/smartHandoff.js:334-439`, `:553-663`, `:703-780` | **Functional (local)** |
| Collect | Distinct customer credential + PIN, assigned centre, storage shelf, single-use release, receipts. **Weakness:** the customer collection code is derived from the parcel id (`COLLECT-<parcelId>`), and the parcel id is printed in staff notifications, so it is single-use but not unguessable. | `packages/core/domain/collect.js:174`, `:655-700`, `:894`; `docs/CUSTOMER_E2E_ACCEPTANCE.md:124-141` | **Functional (local), security gap** |
| No direct contact | No retailer phone/social fields in the product model; support is a recorded ShopSure request. | `packages/core/domain/models.d.ts:14-30`; `native.js:164-188`; `docs/CUSTOMER_E2E_ACCEPTANCE.md:98` | **Functional (policy-level)** |
| Refunds/returns | No money exists to refund; cancellation releases reservations. No return/refund state machine. | `packages/core/domain/inventory.js:65-110`; `shopping.tsx:565` | **Missing** |

### 5.4 Identity, platform and operations

| Area | What actually exists | Evidence | Status |
|---|---|---|---|
| Customer auth (native) | Local signup/sign-in; bcrypt verifier with per-account salt; session in local SQLite snapshot. | `apps/mobile/src/auth.tsx:48-116`; `packages/core/demo/native.js:76-140` | **Functional (demo)** |
| Google/Apple | Buttons exist and honestly say the providers are not connected. | `apps/mobile/src/auth.tsx:34-44`, `:171-179` | **Mock only** |
| Better Auth | No dependency, no server, no session/JWT code. | Static search → 0 hits | **Missing** |
| Authorization | Shared role checks and platform grants; explicitly browser-demo grants that production must enforce server-side. | `packages/core/domain/platformAccess.js:1-27` | **Partial** |
| Persistence | One serialized JSON snapshot through `expo-sqlite/kv-store`; failed save never publishes. Single device only. | `packages/core/demo/repository.js:1-62`; `docs/MOBILE_ARCHITECTURE.md:26-30` | **Functional (local)** |
| Supabase / PostgreSQL | No client, no schema, no migrations, no SQL files in tracked source. | Static search → 0 hits; no `.sql`/`prisma`/`drizzle` files | **Missing** |
| Server API | No product API, no authentication service, no business API. One **dev/preview-only** Vite middleware exists at `/_shopsure/demo-state` (`GET`/`PUT`) that shares a JSON snapshot between tabs. It has no authentication — only a same-origin `Origin` check — and returns the entire snapshot including checkout PII. | `apps/web/dev/sharedDemoStore.js:10-93`; `apps/web/vite.config.js:8-15`; `apps/web/docs/SHARED_DEMO_SERVER.md` | **Missing for production; local dev server present** |
| PostHog / GlitchTip | No SDK, no init, no event code. `customerAnalytics.js` is a local signup/login counter, not product analytics. | Static search → 0 hits; `packages/core/domain/customerAnalytics.js:1-2` | **Missing** |
| Operations / Control | Real workspace UI over demo grants: retailers, invitations, centres, records, governance pages, administrators. | `apps/web/src/operations/*`, `apps/web/src/control/*` | **Functional (demo)** |
| Courier / Collect web | Manifest checks, custody, centre intake/release screens. | `apps/web/src/courier/*`, `apps/web/src/collect/*` | **Functional (demo)** |

---

## 6. Backend-absence proof

A static scan of every tracked `.ts/.tsx/.js/.jsx/.sql` file under `apps/`, `packages/`, `docs/` and `.github/` for `supabase`, `posthog`, `glitchtip`, `paynow`, `better-auth`, `drizzle-orm` and `prisma` returned **zero matches**. The only occurrences in the repository are inside `Shein/` research prompts and templates.

This matters because `DECISIONS.md` lists these as *selected*. The correct reading is: **selected target architecture, not implemented capability**. Several existing documents already say so honestly (`docs/BACKEND_INTEGRATION_READINESS.md:3-4`, `README.md:36`). Any research output that treats Supabase, Paynow, PostHog or Better Auth as present in code would be false and is rejected in `12-spec-review.md`.

---

## 7. Documentation claim reconciliation

| Claim in existing docs | Verification | Verdict |
|---|---|---|
| "Authentication, orders and payment are local demonstrations." `README.md:36` | Matches `auth.tsx` + `native.js:244`. | **Supported** |
| "Google/Apple OAuth and production payments are not connected." `README.md:36` | Matches provider stubs. | **Supported** |
| "No production synchronization service." `docs/BACKEND_INTEGRATION_READINESS.md:3-4` | No API/server code. | **Supported** |
| "Visual search uses local color/texture features, not semantic AI recognition." `docs/BACKEND_INTEGRATION_READINESS.md:31-32` | Matches `visualFeatures.js`. | **Supported** |
| "113 web / 13 core / 38 native tests" `docs/MOBILE_QA.md:25` | Static count: **113** web, **13** core, **43** native `test()` blocks, plus **97** Playwright tests across 33 specs. Only web and core match. | **Partially supported** (native count wrong; nothing executed) |
| Counts elsewhere in docs: 8, 10, 11, 12, 22, 27, 52, 58, 62, 74, 97 | Each predates catalogue/test growth; no document is current. | **Stale** |
| Physical Android acceptance journeys | Documented with screenshot paths that exist in `docs/verification/`. | **Documented, not re-verified** |
| "Dashboard A is not certified complete." `docs/MOBILE_QA.md:259` | Consistent with uncommitted mobile updates. | **Supported** |
| Expo Doctor 20/20 vs 19/20 | Both numbers appear in the log with a documented TLS failure. | **Supported as inconsistent history** |

No document found claims production readiness. The existing documentation is unusually honest; the risk lies in *readers* conflating "demo verified" with "production ready".

---

## 8. Gap analysis (ranked by production consequence)

| # | Gap | Consequence | Owner decision needed |
|---|---|---|---|
| G1 | No backend, no authoritative server, no multi-device state | Every order, payment, stock and approval is device-local; cannot operate a marketplace | Backend service boundary and hosting |
| G2 | No payment integration or reconciliation | Orders are recorded without money; no idempotency, webhook or refund path | Paynow merchant onboarding and status contract |
| G3 | No admin markup rule in code | Customer-visible price cannot implement the stated business model | Markup governance and rounding policy |
| G4 | Feed has no ranking, personalization, events or pagination | "Trending" is catalog order; no basis for discovery quality | Ranking scope and consent semantics |
| G5 | No catalogue/seller eligibility filter beyond `Published` | Suspended retailer or undeliverable item could remain visible | Eligibility predicate ownership |
| G6 | No analytics/crash SDK | No funnel, no quality guardrails, no production diagnosis | PostHog/GlitchTip project + consent |
| G7 | Image search is 99-line colour matching over bundled assets | Cannot match a real customer photo to a growing catalogue at scale | P2 scope and vendor/cost decision |
| G8 | Look is a hard-coded id list | No curator workflow, rights, scheduling, substitution or expiry | Merchandising operating model |
| G9 | No returns/refunds/disputes | Trust gap for prepaid commerce | Policy and state machine |
| G10 | No server-side authorisation tests; grants are client-side | Privilege escalation risk if lifted to production | Identity bridge and RLS model |

---

## 8A. Deeper module findings that change the design brief

These are verified in `packages/core` and matter directly to later specifications.

| Finding | Evidence | Consequence |
|---|---|---|
| Three writers to `order.status` (legacy timeline, SmartHandoff synchronise, Collect synchronise) | `orderState.js:38-79`; `smartHandoff.js:187-206`; `collect.js:147-170` | A server design must have one order aggregate and one transition authority, not three projections |
| Two independent collection-token systems | `commerce.js:88-119`; `collect.js:634-736` | Consolidate into one credential service with one expiry/replay model |
| Collect customer code is derivable from the parcel id | `collect.js:174`, `:231` | P0 security finding: must be replaced by a random, hashed, short-lived credential |
| Caller-supplied totals are trusted | `native.js:241-243` → `smartHandoff.js:112-116` | Checkout spec must recompute every amount server-side and ignore client money fields |
| `filterCatalog` has no publication/inventory gate | `discovery.js:18-48`; default `inStock: false` | Feed eligibility must be a server predicate, never a client filter |
| Retailer mutators return whole state including customer address | `native.js:217-240`; `courier.js:724-729` | Response shaping/masking is required, not just field omission in UI |
| `collectCredentials.js` ships 15 fixture PINs | `collectCredentials.js:3-19`; comment "No secret is calculated from an order reference." | Demo-only; production PINs must be generated, hashed, rate-limited and never fixture-backed |
| Contracts in `.d.ts` drift from JS facades (async HTTP vs sync functions, missing methods) | `smartHandoff.contracts.d.ts:247-280` vs `smartHandoff.js:804-826` | Treat contracts as intent; re-derive them in `06`/`07` |
| Root test command skips the mobile suite | `package.json:12` runs web + core only; 46 mobile tests live in `apps/mobile/tests` | CI does run mobile tests separately (`.github/workflows/ci.yml:39-40`), but a local `npm test` is not "all tests" |
| `online` is hard-coded `true` on mobile | `apps/mobile/src/state.tsx:58-62` | Every `online()` guard in courier/collect is permanently satisfied; offline behaviour is untested |
| One JSON snapshot rewritten per mutation | `packages/core/demo/repository.js:56` | Architectural ceiling; not a base for a multi-user service |
| Duplicate Insights render on mobile Studio | `apps/mobile/src/studio.tsx:56-87` and `:96-121` | Cosmetic defect, not a blocker, but shows the worktree is mid-refactor |
| `onboarded: false` written but never read | `packages/core/demo/native.js:30` | There is no first-run onboarding route despite the field |
| Privileged identity is a storage record shaped like a seed profile | `apps/web/src/App.jsx:309-346`; `packages/core/data/config.js:26-38`; `packages/core/domain/platformAccess.js:2-20` | Writing a matching localStorage record reaches `/control`; production authz must be server-side |
| Dev state endpoint is unauthenticated and returns whole-snapshot PII | `apps/web/dev/sharedDemoStore.js:26-93`; `apps/web/vite.config.js:16-17` binds `0.0.0.0` | Must never be deployed; release-blocking check, not a "backend" |
| CI does not run the 97 Playwright tests, `expo-doctor`, or any device check, and the Playwright config hardcodes a Windows Chrome path | `.github/workflows/ci.yml:24-43`; `apps/web/playwright.config.js:11-13` | "CI green" means unit + build + native checks only |
| Existing document test counts are stale and mutually contradictory (8, 10, 11, 12, 22, 27, 52, 58, 62, 74, 97, 113 across nine docs; native quoted 26–41 vs 43 static) | `apps/web/QA.md:7-8,29`; `docs/MOBILE_QA.md:25-34`; `apps/web/docs/*` | Treat every number in existing docs as historical, not current |
| Catalogue count is 18, not the 17 repeated in docs | `packages/core/data/catalog.js:232-257`; `apps/web/README.md:33,52` | Minor drift, but confirms docs are not maintained as a single source |

---

## 9. What this audit establishes for later documents

1. **Verified present and reusable:** shared domain rules for approval, inventory, order transitions, SmartHandoff, Collect, QR single-use, and a working local visual descriptor. New specs should extend these concepts, not replace them.
2. **Verified absent:** server, database schema, auth provider, payments, analytics, ranking, markup, returns, lookboard entities, complementary recommendations.
3. **Design implication:** all of `02`–`11` must specify *contracts and migration*, not describe existing capabilities. Every requirement that depends on G1–G6 stays **Proposed / Blocked** until implementation evidence exists.
4. **Evidence discipline:** the repository contains excellent demo documentation; it must never be quoted as production verification. `10-acceptance-matrix.md` records this distinction per requirement.

---

## 10. Assumptions

- `Shein/` is the authoritative research pack location for this session.
- `DECISIONS.md` is the owner's current decision register; repository ADRs outside the pack were searched for and none exist (`docs/` contains architecture prose, not ADRs).
- The uncommitted mobile edits are user work in progress and are out of scope; they are neither reviewed nor modified here.

---

## 11. Blocked items

- Cannot verify test results or device acceptance without executing suites and using hardware; deliberately not done in a documentation session.
- Cannot verify Paynow's current sandbox contract: `https://developers.paynow.co.zw/docs` returned HTTP 403 to this session (2026-11-17). Marked unverified until retrieved manually.
- Cannot verify SHEIN's ranking-policy body: the official page returned only its title through the fetch tool, and browser rendering timed out. Only the page's existence and title are asserted.

---

## 12. Decisions requested from the owner

| ID | Decision | Options | Recommendation |
|---|---|---|---|
| D-AUD-01 | Confirm that "selected" stack items are targets, not implemented | (a) yes, target-only; (b) some are implemented elsewhere | (a) |
| D-AUD-02 | Confirm research pack root naming | keep `Shein/`; rename to `production-research/` | rename before handover to match prompts |
| D-AUD-03 | Authorise execution of tests/builds in a later session | yes/no | yes, in a separate verification session |
| D-AUD-04 | Decide whether `frontend_base/` is deleted or archived | delete / archive / leave | archive outside the repo |

---

**Files written in this stage:** `Shein/outputs/00-repo-audit.md` only.
**Next stage:** `01-pattern-evidence-matrix.md`.
