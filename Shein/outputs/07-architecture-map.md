# 07 — Production architecture map

**Status:** Proposed. Describes a target system that does not exist. Current deployed state is documented separately in §2.
**Owner / approver:** Principal backend engineer (author); ShopSure owner (architecture approval); operations lead (hosting and on-call).
**Updated:** 2026-11-17.
**Sources:** `00-repo-audit.md`; `03`–`06`; `DECISIONS.md`; SRC-012 (Supabase third-party auth), SRC-013 (Better Auth JWT plugin), SRC-014 (PostHog), SRC-015 (Expo SQLite) in `../research/source-register.md`; repository versions from `package.json` files.
**Dependencies:** Owner decisions in `DECISIONS.md`. Open: ADR-11 mapping, ADR-12 search, ADR-13 cache, ADR-14 queue.
**Open questions:** §14.

> **Scope discipline.** This document does not choose a search engine, cache product, queue technology or mapping provider. Where those are needed it states the **required behaviour** and marks the choice open. It also does not claim any component is deployed.

---

## 1. Reading guide

Three states are kept strictly separate:

| State | Meaning | Where |
|---|---|---|
| **Deployed now** | What exists on a machine today | §2 |
| **Interim target** | Supabase-hosted interim architecture from ADR-02 | §4 |
| **Production target** | VPS PostgreSQL under ShopSure control, ADR-03/09 | §5–§13 |

"Selected" in `DECISIONS.md` means *approved direction*, not *implemented*. This document preserves every selected decision and proposes changes only through `08-adrs-open.md`.

---

## 2. Deployed now (verified)

```mermaid
flowchart LR
  subgraph Devices
    M["Expo Android app<br/>local SQLite JSON snapshot"]
    B["Browser SPA<br/>localStorage + IndexedDB"]
  end
  subgraph "Developer machine only"
    V["Vite dev/preview server<br/>/_shopsure/demo-state<br/>(no auth)"]
  end
  L["Static landing page<br/>(forms unsent)"]

  M -.->|"no product API"| V
  B -->|"same-origin GET/PUT"| V
  M -.->|"opens in browser"| B
```

Text alternative: the mobile app and the browser app each hold their own local data. A dev-only Vite middleware shares a JSON snapshot between browser tabs with no authentication. The landing page is static. There is no product backend.

| Component | Reality | Evidence |
|---|---|---|
| Mobile app | Expo 58, RN 0.88, one JSON snapshot in `expo-sqlite/kv-store`, bcrypt verification on device | `apps/mobile/src/state.tsx:63`; `packages/core/demo/repository.js:16`; `apps/mobile/src/auth.tsx:89-97` |
| Web app | React 18 + Vite 6 SPA, localStorage/IndexedDB | `apps/web/src/domain/commerce.js:2-16`; `apps/web/src/studio/persistence.js:5-19` |
| Dev state server | Unauthenticated `GET`/`PUT` Vite middleware, binds `0.0.0.0` | `apps/web/dev/sharedDemoStore.js:10-93`; `apps/web/vite.config.js:8-17` |
| Landing page | Static, `launchStatus: pilot-preparation`, empty form endpoints | `landing_page/src/site-config.json` |
| Database | None | No `.sql`, no ORM, no migrations |
| Auth | Local only; Google/Apple stubs | `apps/mobile/src/auth.tsx:33-44`; `packages/core/services/authMock.js:1` |
| Payments | None | `packages/core/demo/native.js:244` |
| Analytics / errors | None | Zero SDK matches |
| CI | Unit tests, web build, mobile typecheck/lint/test/export | `.github/workflows/ci.yml:24-43` |

**Deployment risk to record:** the dev state endpoint must never be exposed. It has no authentication and returns checkout PII. A release checklist item must assert it is absent from any deployed build.

---

## 3. Target architecture (production)

```mermaid
flowchart TD
  subgraph Clients
    APP["Expo Android app"]
    WEB["Web admin / Operations / Control"]
  end

  subgraph Edge
    CDN["CDN + image transforms"]
    WAF["TLS termination, WAF, rate limits"]
  end

  subgraph Identity
    BA["Better Auth<br/>Google + Apple OIDC"]
    JWKS["JWKS endpoint"]
  end

  subgraph Application
    API["Protected business API<br/>(orders, catalog, feed, payments)"]
    RLSAPI["Read API / BaaS read path<br/>(RLS-scoped)"]
  end

  subgraph Data
    PG[("PostgreSQL<br/>catalog, orders, payments, feed")]
    OS[("S3-compatible object storage<br/>product media, custody photos")]
  end

  subgraph Integrations
    PN["Paynow"]
    SMS["SMS / email / push provider"]
    PH["PostHog"]
    GT["GlitchTip"]
  end

  subgraph Ops
    JOBS["Job runner / outbox drain<br/>(technology open)"]
    BACKUP["Offsite backups + restore drills"]
    MON["Metrics, logs, alerts"]
  end

  APP --> WAF
  WEB --> WAF
  WAF --> CDN
  WAF --> API
  WAF --> RLSAPI
  APP --> BA
  WEB --> BA
  BA --> JWKS
  API -->|"verify JWT via JWKS"| JWKS
  RLSAPI -->|"JWT claims -> RLS"| PG
  API --> PG
  API --> OS
  CDN --> OS
  API --> PN
  PN -->|"callback"| WAF
  API --> JOBS
  JOBS --> SMS
  APP --> PH
  API --> PH
  APP --> GT
  API --> GT
  PG --> BACKUP
  API --> MON
  JOBS --> MON
```

Text alternative: clients reach a TLS/WAF edge. A CDN serves and transforms images from object storage. Better Auth brokers Google/Apple and publishes JWKS. The protected business API verifies tokens against JWKS and owns writes. A narrower read path exposes RLS-scoped reads directly. Paynow calls back through the edge. A job runner drains the outbox for notifications. PostHog and GlitchTip receive telemetry. Backups and monitoring are operational, not optional.

### 3.1 Why two read paths

ADR-06 selects "BaaS reads, protected server-side critical writes". That is sound only if the read path cannot become a write path and cannot leak other tenants' data. The rule:

- **Read path (RLS):** published catalogue, product detail, public lookboards, storefront display fields. No orders, no payments, no customer PII beyond the caller's own rows.
- **Business API:** cart, checkout, orders, payment, fulfilment, approval, moderation, admin actions, feed personalisation.

The feed is deliberately on the business API even though it is a read, because eligibility requires joins across approval, stock, coverage and price, and because personalisation must not be expressible as an RLS policy.

### 3.2 Component responsibility matrix

| Component | Responsibility | Owner | Status |
|---|---|---|---|
| Mobile app | Customer, retailer, courier, collect surfaces; offline cache; consent UI | Mobile lead | Exists as local demo |
| Web app | Operations, Control, Studio moderation | Web lead | Exists as local demo |
| Better Auth | Identity, Google/Apple OIDC, sessions, JWKS | Backend lead | Selected, not built |
| Business API | All writes; feed; pricing; payment; fulfilment | Backend lead | Missing |
| Read API / RLS | Public catalogue reads scoped by policy | Backend lead | Missing |
| PostgreSQL | System of record | Backend lead + ops | Missing |
| Object storage | Product media, custody photos | Backend lead + ops | Missing |
| CDN / transforms | Image delivery and resizing | Ops | Missing |
| Paynow adapter | Payment initiation and verification | Backend lead + finance | Selected sandbox, not built |
| Outbox / jobs | Notifications, expiry sweeps, reconciliation | Backend lead | Missing; technology open |
| PostHog | Product analytics | Product + backend | Selected, not built |
| GlitchTip | Error tracking | Backend + ops | Selected, not built |
| Backups / DR | Restore capability | Ops | Missing |
| Monitoring / on-call | Detection and response | Ops | Missing |

---

## 4. Identity bridge (the highest-risk integration)

`DECISIONS.md` warns explicitly: **Better Auth sessions do not automatically authorise Supabase Data API access**, and a service-role key must never be in a mobile client.

### 4.1 Verified facts

| Fact | Source | Confidence |
|---|---|---|
| Supabase first-class third-party providers are Clerk, Firebase, Auth0, Cognito, WorkOS and **Custom OIDC** | SRC-012 | High |
| Third-party auth requires asymmetrically signed JWTs with a `kid`; keys refresh up to 30 minutes; Supabase Auth cannot be disabled | SRC-012 | High |
| Better Auth's JWT plugin exposes `/token` and `/jwks`; default issuer/audience = `BASE_URL`; default expiry 15 minutes; EdDSA/Ed25519 default; rotation with grace period; `definePayload` controls claims | SRC-013 | High |
| **Better Auth is not a first-class Supabase provider** | SRC-012 (absence) | High |

### 4.2 Two viable bridges

| Option | Mechanism | Pros | Cons |
|---|---|---|---|
| **B1. Custom OIDC** | Register Better Auth's issuer/JWKS as a Supabase Custom OIDC provider; Supabase validates the JWT for the Data API and maps claims to `auth.uid()`/role | Keeps ADR-06 read path; no proxy hop | Requires exact claim mapping, `kid` handling, audience match, and testing that RLS sees the right `sub`; Supabase Auth remains enabled and must be unused |
| **B2. API-only reads** | All reads go through the business API; Supabase Data API is not used by clients at all | Single authorisation model; no dual identity; simplest to reason about | Loses the BaaS read benefit; API must scale reads; contradicts the letter of ADR-06 |

**Recommendation:** B1 for the interim, with B2 as the fallback if claim mapping cannot be proved. This is a **proposal**, not a decision (D-ARCH-03).

### 4.3 Token contract

| Claim | Value | Why |
|---|---|---|
| `iss` | ShopSure auth base URL | Must match the configured issuer exactly |
| `aud` | `shopsure-api` (API) and the Supabase project ref (if B1) | Prevents a token minted for one audience being accepted by another |
| `sub` | Internal user id (UUID), stable across providers | The only identity key used for ownership |
| `role` | `customer` \| `retailer` \| `courier` \| `collect` \| `admin` \| `superadmin` | Coarse role; fine-grained grants live server-side |
| `retailer_id`, `centre_id`, `courier_org_id` | Present only for the relevant role | Scope, never trusted from the request body |
| `exp` | ≤ 15 minutes | Matches the Better Auth default |
| `jti` | Unique token id | Enables revocation lists without revoking a session |

**Rules:**
- The API verifies signature, `iss`, `aud`, `exp`, `nbf` and `jti` on every request. It does not trust `role` alone for privileged actions; it re-reads the grant from the database.
- Role and scope changes take effect within one token lifetime or immediately if a revocation list is checked. Privileged actions (approval, refund, credential issuance) **always** re-check the database, never only the token.
- Sign-out revokes the session and adds the `jti` to a short-lived deny list.
- Key rotation follows the Better Auth grace period; the API refreshes JWKS on `kid` miss, with a cache and a hard timeout.

### 4.4 Web cookie sessions

- Web uses an `HttpOnly`, `Secure`, `SameSite=Lax` cookie.
- State-changing requests require a CSRF token bound to the session, or an `Origin` check plus a custom header. Both is better.
- The cookie session and the native bearer token resolve to the same internal user id.
- No session token is ever placed in a URL.

### 4.5 MFA and privileged actions

- MFA (TOTP or passkey) is required for `admin` and `superadmin`, and for refunds above a threshold.
- Step-up authentication is required for: markup policy change, retailer suspension, credential override, bulk export.
- Break-glass access is time-boxed, reason-required and audited.

---

## 5. Data architecture

### 5.1 Ownership

| Schema | Owner | Access |
|---|---|---|
| `catalog` | Catalogue service | Read API (RLS), business API |
| `commerce` | Commerce service | Business API only |
| `payments` | Payment service | Business API + finance reporting |
| `fulfilment` | Logistics service | Business API + courier/collect apps |
| `identity` | Auth service | Auth service only; projections for display |
| `analytics_agg` | Analytics | Read-only reporting; no PII |

Application roles: `app_read` (SELECT on published views), `app_write` (DML on owned tables), `migrator` (DDL, deploy-time only), `reporting` (SELECT on aggregates). No application role owns tables; no application role has `SUPERUSER`.

### 5.2 RLS policy set and tests

| Table | Policy | Test |
|---|---|---|
| `product` | `SELECT` only when `listing_status='Published'` and retailer approved | Unpublished row returns 0 |
| `media` | `SELECT` only when approved and parent product published | Pending asset returns 0 |
| `look` | `SELECT` only when `state='Published'` and not expired | Draft look returns 0 |
| `order` | `SELECT` only when `customer_id = auth.uid()` | Other customer's order returns 0 |
| `order_line` | Via parent order ownership | Same |
| `retailer_order_view` | `SELECT` only when `retailer_id` matches the caller's claim **and** only allowed columns | Wrong retailer returns 0; contact columns absent |
| `parcel` | `SELECT` only for the assigned courier or the owning centre | Other centre returns 0 |
| `feed_*` | **No client access** | Direct query denied |
| `payment_intent` | **No client access** | Direct query denied |

**RLS test requirement:** an automated suite runs every policy as three identities (owner, other tenant, anonymous) and asserts row counts. A policy without a test is treated as absent.

**Known trap:** RLS protects rows, not columns. The retailer view must be a **view with an explicit column list**, not `SELECT *` with a policy, because a future column addition would silently expose it.

### 5.3 Storage

- Object storage is S3-compatible; the vendor is not chosen here.
- Buckets: `product-media` (public-read via CDN with signed transforms), `custody-evidence` (private, signed URLs, 5-minute expiry), `lens-queries` (private, TTL lifecycle rule).
- Uploads go through the API or a presigned PUT with content-type and size constraints; never a public write bucket.
- Image validation: decode, check dimensions, re-encode, strip metadata, reject polyglot files.
- Virus/malware scanning is required for any file that is not a re-encoded image.

### 5.4 Migrations

- SQL files are versioned in the repository, numbered, forward-only, with a separate down script for emergency use.
- Migrations are portable: standard PostgreSQL, no Supabase-only constructs outside a clearly marked `supabase/` folder.
- RLS policies live in migrations so they are reviewed like code.
- A migration is applied to a staging clone and timed before production.

---

## 6. Operational architecture

### 6.1 Environments

| Environment | Purpose | Data |
|---|---|---|
| Local | Developer | Seeded fixtures |
| Staging | Integration, Paynow sandbox, load tests | Synthetic only |
| Production | Real customers | Real, protected |

No production data is copied to staging. If realistic data is needed, it is generated or irreversibly anonymised.

### 6.2 Backups and restore

| Requirement | Target |
|---|---|
| Full backup | Daily |
| Point-in-time recovery | ≤ 15 minutes of loss |
| Offsite copy | Separate provider or region |
| Restore drill | Quarterly, timed, documented |
| Object storage | Versioning + lifecycle; deletion protection on product media |
| Runbook | Restore, verify, and reconcile orders created after the restore point |

Backups are not "done" until a restore has been performed and the result verified. The restore drill is an acceptance gate for production.

### 6.3 Zero-downtime cutover and rollback

Proposed sequence for Supabase → VPS PostgreSQL:

1. Freeze schema changes; run the migration set on the target.
2. Enable logical replication from Supabase to the target; verify row counts and checksums per table.
3. Deploy the API pointed at both (read from target, write to Supabase) behind a flag — or run a maintenance window if dual-write is judged too risky.
4. Run a shadow-read comparison for 48 hours; investigate every mismatch.
5. Switch writes to the target in a low-traffic window; keep Supabase read-only for 7 days.
6. Roll back by switching the connection string back; the target's writes during the window are replayed by a documented script.
7. Decommission only after the rollback window closes.

**Honest caveat:** this is a plan, not a drill. Until it is rehearsed on staging, zero-downtime is an aspiration. A maintenance window is an acceptable fallback for a pilot.

### 6.4 What a VPS actually costs you

| Responsibility | Consequence if unowned |
|---|---|
| OS and PostgreSQL patching | Known CVEs accumulate |
| Backups and restore | Data loss becomes permanent |
| HA / failover | A single disk or host failure is an outage |
| DNS and TLS renewal | Expiry is a full outage |
| Monitoring and alerting | Failures are discovered by customers |
| On-call | Incidents go unhandled overnight |
| DDoS protection | A small attack is a full outage |
| Capacity planning | Traffic growth causes avoidable failure |

**Ownership is a trade-off, not free reliability.** A VPS gives control and portability; it does not give you uptime. The owner must name a person responsible for each row before production.

---

## 7. Three evolution options

Costs are **scenarios to price**, not estimates. Each option has the same functional requirements; they differ in where responsibility sits.

### Option A — Staged managed → VPS PostgreSQL (recommended)

| Phase | Hosting | Duration |
|---|---|---|
| A1 | Supabase interim (DB, storage, RLS read path) + business API on a small VPS | Until pilot traction |
| A2 | PostgreSQL on VPS; Supabase storage/functions retained temporarily | Migration window |
| A3 | Fully self-hosted PostgreSQL, storage, API; Supabase removed | Target |

**Pros:** fastest to a working pilot; the team learns the domain before owning infrastructure; migration path is exercised once, deliberately.
**Cons:** two migrations; lock-in must be actively avoided; Supabase-specific features must be quarantined.
**Cost lines to price:** Supabase plan; VPS compute; object storage + egress; backups; monitoring; TLS; engineering time for two migrations.

### Option B — VPS from earliest production

| Phase | Hosting |
|---|---|
| B1 | PostgreSQL + API + storage on one VPS (or two for separation) |
| B2 | Add a replica, then a managed load balancer |

**Pros:** one migration only; full control from day one; no provider-specific code.
**Cons:** the team owns patching, backups, TLS, monitoring and on-call immediately; a small team can be overwhelmed before product-market fit.
**Cost lines:** VPS(s), block storage, snapshot storage, offsite backup, monitoring, TLS, engineering time for operations.

### Option C — Hybrid

| Component | Where |
|---|---|
| Auth | Better Auth self-hosted |
| Database | VPS PostgreSQL |
| Storage | Managed object storage |
| Analytics / errors | PostHog / GlitchTip managed |
| Search / cache / queue | Undecided |

**Pros:** keeps the hardest operational surface (storage durability) managed while owning the data.
**Cons:** more integrations and more places for credentials; data residency must be checked for every managed component.

**Recommendation:** A, with the migration rehearsed at A2 as if it were production. This preserves `DECISIONS.md` (ADR-02 interim, ADR-03 target, ADR-09 self-hosted direction) without pretending the VPS is free.

---

## 8. Capacity planning method (no invented numbers)

Do not state a capacity. State the variables and measure.

```
peak_rps = DAU × sessions_per_user × requests_per_session ÷ 86_400 × peak_factor
```

| Variable | How to obtain |
|---|---|
| DAU | Pilot measurement after launch |
| Sessions per user | Analytics |
| Requests per session | Analytics + server logs |
| Peak factor | Observed maximum / mean |
| Database connections per request | Measured under load |
| Working set | Catalogue size × average row width |

**Illustrative arithmetic only** (not a forecast): 1,000 DAU × 5 sessions × 12 requests = 60,000 requests/day ≈ 0.7 requests/s average; with a peak factor of 10, ≈ 7 requests/s. That is a load test scenario, not a capacity claim.

**Required load tests before production:**
1. Feed: 200 concurrent sessions × 10 pages (from `03` §12.5).
2. Checkout: 50 concurrent checkouts on the same hot SKU; assert no oversell.
3. Payment callbacks: 100 concurrent duplicate callbacks; assert one state change each.
4. Custody: 20 couriers scanning simultaneously.
5. Sustained: 30 minutes at the measured peak, watching connection pool and p95.

---

## 9. Security architecture

| Area | Requirement |
|---|---|
| Transport | TLS 1.2+ everywhere; HSTS on web |
| Secrets | Environment/secret manager only; never in the repo; rotation documented; no secrets in mobile bundles (anything shipped to a phone is public) |
| Least privilege | Separate DB roles; no `SUPERUSER` for apps; scoped storage credentials |
| Tenant isolation | Every query scoped by a claim, never by a request parameter; 404 rather than 403 for non-owned ids |
| Rate limits | Per session, per IP, per endpoint; tighter on auth and payment |
| Upload safety | Re-encode, strip metadata, size and pixel caps, malware scan, no SVG |
| Audit | Append-only; actor, action, target, reason, timestamp, request id |
| Supply chain | Lockfile committed; `npm ci`; dependency review on upgrade; no postinstall scripts from untrusted packages; SBOM for release |
| Web | CSRF token + Origin check; `HttpOnly` cookies; CSP; no inline script |
| Mobile | No service-role key; certificate pinning optional (evaluate cost); secure storage for tokens (Keychain/Keystore) |
| Admin | MFA; step-up for destructive actions; dual control for markup and refunds |
| Logging | No PII, no tokens, no card data, no photo URLs in logs |

**Threat model summary (P0):**

| Threat | Impact | Primary control |
|---|---|---|
| Forged payment success | Free goods | Server-side status query; amount comparison |
| Credential replay | Theft of goods | Random hashed code; conditional update; rate limit |
| Retailer impersonation | Unauthorised fulfilment | Token claims + DB re-check |
| Cross-tenant read | PII leak | RLS + DTO scoping + 404 |
| Price manipulation | Revenue loss / customer harm | Server price; ignore client money |
| Admin abuse | Policy breach | MFA, dual control, audit |
| Supply-chain compromise | Full system | Lockfile, review, SBOM, least privilege |
| Dev endpoint in production | Full data exposure | Release checklist + config assertion |

---

## 10. Observability

| Signal | Tool | Requirement |
|---|---|---|
| Errors | GlitchTip | Release-tagged, source-mapped, PII-scrubbed |
| Product events | PostHog | Server events for money/stock/consent; client events for intent |
| Metrics | Undecided (Prometheus-class or host metrics) | Request rate, error rate, p50/p95, queue depth, DB connections, replication lag |
| Logs | Structured JSON, correlation id | No PII |
| Traces | Optional at first | If added, sample and scrub |
| Alerts | Undecided tool | Payment mismatch, stock negative, credential brute force, queue dead-letter, backup failure, TLS expiry |

PostHog and GlitchTip are **selected** (ADR-08) but not installed. GlitchTip must be configured to drop request bodies on payment and Lens endpoints.

---

## 11. Release and developer builds

| Item | Current | Target |
|---|---|---|
| Mobile builds | Expo Go / `expo export` | EAS development + local Gradle Android distribution (ADR-09); signed APK/AAB |
| Versioning | Unversioned | Semantic version + build number; API version in the path |
| Web | `vite build` | Same, with CSP and asset hashing |
| CI | Unit + build + native checks | Add: integration tests against a disposable PostgreSQL, RLS tests, migration check, dependency audit, SBOM |
| Environments | Local only | Local, staging, production |
| Rollback | None | Previous container image + migration rollback script |

**Gap:** the CI does not run Playwright, `expo-doctor`, or any device test, and the Playwright config hardcodes a Windows Chrome path. That is a verified limitation, not a claim of coverage.

---

## 12. Dependency map (versioned)

| Dependency | Current | Target | Note |
|---|---|---|---|
| Node | 22.13+ | 22 LTS | Root README |
| Expo | ~58.0.25 | 58.x | ADR-01 |
| React Native | 0.88.1 | 0.88.x | Expo-pinned |
| React (native root) | 19.3.0 | 19.x | Root devDependency |
| React (web) | 18.3.1 | 18.x | Hoisting risk noted in audit |
| Vite | ^6.3.6 | 6.x | Web |
| Tailwind | ^3.4.17 | 3.x | ReUI constraint |
| PostgreSQL | not installed | 16+ (proposal) | ADR-03; version is an owner decision |
| Better Auth | not installed | latest pinned | ADR-04; verify JWT plugin behaviour at install time |
| Paynow | not integrated | sandbox | ADR-07; contract unverified |
| PostHog | not installed | managed | ADR-08 |
| GlitchTip | not installed | managed | ADR-08 |
| pgvector | not installed | optional | Only if Lens Option B is approved |
| Search engine | none | **open** | ADR-12 |
| Cache | none | **open** | ADR-13 |
| Queue | none | **open** | ADR-14 |
| Mapping | none | **open** | ADR-11 |

Pinning policy: exact versions in production, lockfile committed, upgrade reviewed with a changelog check.

---

## 13. Operational ownership

| Responsibility | Named owner required before production | Current |
|---|---|---|
| Database and backups | Yes | Unassigned |
| API on-call | Yes | Unassigned |
| Payment reconciliation | Yes | Unassigned |
| Security incidents | Yes | Unassigned |
| Data protection requests | Yes | Unassigned |
| Release approval | Yes | Unassigned |
| Vendor accounts and billing | Yes | Unassigned |

An architecture without named owners is a diagram, not a plan.

---

## 14. Open questions and decisions

| ID | Question | Options | Recommendation |
|---|---|---|---|
| Q-07-01 | PostgreSQL major version | 16 / 17 | 16 initially, upgrade path documented |
| Q-07-02 | Interim read path | Supabase Data API with Custom OIDC / API-only | try Custom OIDC, fall back to API-only |
| Q-07-03 | Object storage | Supabase Storage / S3-compatible managed / self-hosted MinIO | S3-compatible managed for portability |
| Q-07-04 | Job runner | pg-boss / Graphile Worker / managed queue / cron + outbox | decided in ADR-14, not here |
| Q-07-05 | Cache | none initially / managed Redis / in-process | none initially; revisit with measurements |
| Q-07-06 | Hosting region | nearest to Zimbabwe with acceptable latency | measure before choosing |
| Q-07-07 | MFA method | TOTP / passkey | passkey preferred, TOTP as fallback |
| Q-07-08 | Backup retention | 7 / 30 / 90 days | 30 days + monthly archive |
| D-ARCH-01 | Adopt the three-state model (deployed / interim / target) as the documentation standard | approve / reject | approve |
| D-ARCH-02 | Adopt the outbox pattern for notifications regardless of queue choice | approve / reject | approve |
| D-ARCH-03 | Choose B1 (Custom OIDC) or B2 (API-only) for the interim read path | B1 / B2 | B1 with B2 fallback |
| D-ARCH-04 | Require MFA for admin and superadmin before production | approve / reject | approve |

---

## 15. Blocked items

- No server, database or storage exists to test against.
- The Supabase Custom OIDC bridge is documented but **not proven** with Better Auth in this repository.
- Paynow's contract is unretrieved (403), so the payment component is a shape without a wire format.
- Queue, cache, search and mapping are open by owner decision and are deliberately not chosen.
- No load test has been run, so every capacity figure is a scenario.

---

**Files written in this stage:** `Shein/outputs/07-architecture-map.md`.
**Next:** `08-adrs-open.md`.
