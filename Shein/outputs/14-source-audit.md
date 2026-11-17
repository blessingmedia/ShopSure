# 14 — Source and claim audit (next-run reality check)

**Status:** Verification report. Replaces earlier "unretrieved" assumptions with checked primary evidence where obtained; no claim is upgraded to implemented or tested.
**Owner / approver:** Research author (audit); ShopSure owner (decisions in `15-owner-decision-brief.md`); security/finance reviewer (Paynow findings).
**Updated:** 2026-11-17.
**Sources:** Primary vendor pages listed in §3–§5 and registered in `../research/source-register.md`; actual filesystem and git at 2026-11-17; `00-repo-audit.md`; `10-acceptance-matrix.md`; `11-delivery-roadmap.md`; `06-commerce-journeys.md` §3; `prompts/09-source-reality-check.md`.
**Dependencies:** The existing research pack `00`–`13`. This document does not alter ADR-01…14 or any selected decision.
**Open questions:** §7. External items that remain unverifiable are recorded there, not guessed.

---

## 1. Worktree reality check (Stage 0)

User-reported checkpoint `9b03854` on `feat/vps-web-workspaces` was **true as reported but no longer current**. Verified locally at the start of this run:

| Check | Result |
|---|---|
| Repo root | `C:\Users\User\Documents\aiDo\ShopSure` |
| Branch | `feat/vps-web-workspaces` |
| Reported SHA `9b03854` | Present in history — `docs(research): add ShopSure production research and specification pack` |
| Actual HEAD | `6e7ca42` — two commits ahead of the reported checkpoint |
| Commits after checkpoint | `0233579 feat(mobile): complete retailer settings and verified handover paths`; `6e7ca42 feat(mobile): compact customer navigation and product selection` |
| Tracked working tree | Clean at start of run |
| Untracked items | `Shein/ShopSure_OpenCode_Production_Research_Pack.zip` (packaging artefact, ~39 KB); unrelated verification screenshots and mobile files noted in `13-session-handover.md` |
| Remote | `origin` → `https://github.com/blessingmedia/ShopSure.git` |
| Action taken | Read-only. No checkout, reset, stage, discard, push or deploy. The later mobile commits are treated as existing application work and are not overwritten. |

**Consequence:** all "current code" statements in this audit refer to `6e7ca42`, not `9b03854`. Any figure quoted from the earlier research pack is explicitly historical where the code has moved on.

---

## 2. Claim classification used in this document

| Label | Meaning |
|---|---|
| **Verified now** | Primary source retrieved in this run (2026-11-17) and the claim is directly supported. |
| **Changed / refined** | Source retrieved; earlier statement needs correction or added precision. |
| **Still unverified** | Source still does not expose the claim; confidence remains low. |
| **Contradicted** | New evidence shows an earlier statement was wrong. |
| **Verified repo** | Direct file:line evidence in the local worktree at `6e7ca42`. |
| **Not code** | Requirement is specified but no implementation path was found. |

Requirement IDs refer to `10-acceptance-matrix.md`. Problem IDs `G1`–`G10` refer to the gap/problem register in `00-repo-audit.md` §8, the only problem register in the pack (no separate file named "problem register" exists — recorded as an assumption).

---

## 3. Paynow: earlier HTTP 403 blocker resolved (Verified now)

All pages below were retrieved from the official Paynow Developer Hub on **2026-11-17** with high confidence. These are **documented vendor facts**, not evidence of a ShopSure integration.

| Claim ID | Source (exact URL) | What the primary page states | Result | Impact on ShopSure |
|---|---|---|---|---|
| PAY-01 | https://developers.paynow.co.zw/docs/paynow/paynow_api/ | Integration keys and hashes must never appear in client-visible pages or URLs; keys should be stored encrypted or separately from the main database. | **Verified now** | Confirms server-only key custody; supports SS-PAY-010 and §4 of the architecture map. |
| PAY-02 | https://developers.paynow.co.zw/docs/paynow/initiate_transaction/ | `POST /interface/initiatetransaction`, `application/x-www-form-urlencoded`. Fields: `id`, unique `reference`, `amount` (two decimals, no currency symbol), `returnurl`, `resulturl`, optional `authemail` / `authphone` / `authname` / `tokenize` / `merchanttrace` (unique, ≤ 32 chars), `status=Message`, `hash`. Success: `browserurl`, `pollurl`, `status=Ok`, `hash`; hash **must** be verified before redirect. Error: `status=Error`, `error`. | **Verified now** | Replaces the placeholder field table in `06` §3; drives `payment_intent` columns and the initiate adapter. SS-PAY-006/009/011. |
| PAY-03 | https://developers.paynow.co.zw/docs/paynow/generating_hash/ | Concatenate raw values in message order (URL-decode inbound values first), exclude `hash`, append integration key, UTF-8, SHA-512, uppercase hex. | **Verified now** | Hash adapter is deterministic and testable with the published example. SS-PAY-003. |
| PAY-04 | https://developers.paynow.co.zw/docs/paynow/validating_hash/ | Inbound: split on `&` and `=`, URL-decode each value, join all values except `hash`, append integration key, SHA-512 uppercase hex, compare. The docs publish a worked example with a sample integration key. | **Verified now** | Forged callback detection is now specified, not assumed. SS-PAY-003. **Do not copy the published example key into code or config** — it is vendor documentation test data, and this audit deliberately does not reproduce its literal value. |
| PAY-05 | https://developers.paynow.co.zw/docs/paynow/status_update/ | `POST` to merchant `resulturl` with `reference`, `amount`, `paynowreference`, `pollurl`, `status`, `hash` plus optional token/instrument fields. Statuses: `Paid`, `Awaiting Delivery`, `Delivered`, `Created`, `Sent`, `Cancelled`, `Disputed`, `Refunded`. Merchant need not reply; on HTTP error Paynow resends **up to ten times**. Vendor recommends polling to confirm important updates; hash validation is "vital". | **Verified now; refines D-PAY-01** | Strongly supports the adopted rule: callback is a trigger, status query is truth. The ten-resend behaviour makes idempotency mandatory (SS-PAY-002). `Awaiting Delivery` / `Delivered` are provider custody states and must **not** be mapped to ShopSure handover completion. |
| PAY-06 | https://developers.paynow.co.zw/docs/paynow/polling_status/ | Poll by empty HTTP POST to `pollurl`; reply has the same fields as a status update. `merchanttrace` enables a trace via `POST https://www.paynow.co.zw/interface/trace` with `id`, `merchanttrace`, `status=Message`, `hash`; responses include `NotFound` and `Error`; a trace error does **not** mean the transaction was absent. | **Verified now** | Gives a recovery path when `pollurl` is lost. Do not treat `NotFound` as "not paid" — hold and investigate (SS-PAY-005/012). |
| PAY-07 | https://developers.paynow.co.zw/docs/paynow/test_mode/ | New integrations start in test mode; only the creating merchant account can fake a payment; `authemail` must match a merchant login. Express Checkout scenarios: mobile money `0771111111` success (5 s), `0772222222` delayed success (30 s), `0773333333` cancelled (30 s), `0774444444` insufficient balance at initiation; equivalent token sets for `vmc` and `zimswitch`. Going live requires at least one successful test transaction. | **Verified now** | Sandbox can exercise success, delay, cancellation and failure. Duplicate-callback tests must be simulated locally by replaying stored callbacks; the vendor does not document a dedicated "duplicate" test number. |

### 3.1 What this changes in the existing pack

| Earlier statement | Status now | Correction applied in this run |
|---|---|---|
| `06-commerce-journeys.md` §3: "On 2026-11-17 ... returned HTTP 403 ... No Paynow field name ... asserted as verified." | **Contradicted by this run** | ✅ §3 now carries a resolution banner pointing to `14` §3 and SRC-017–023; the adapter contract is retained. |
| `10-acceptance-matrix.md` §5 item 3: "Paynow contract unretrieved (403) blocks all `SS-PAY-*` ..." | **Contradicted by this run** | ✅ Item 3 now records the documentation blocker as resolved and restates the real blockers (D-PAY-01, D-06-01, D-ARCH-03, no backend, no credentials). |
| `11-delivery-roadmap.md` SL-04: "Effort XL — external contract currently unretrieved (403)" and "Hard stop do not start ...". | **Partially resolved** | ✅ SL-04 effort/risk/dependencies/hard-stop and risk R1 now reflect a retrieved contract with decision/credential gates. Effort stays XL (no server/order store). |
| `13-session-handover.md` §7: Paynow 403 listed as a blocker. | **Resolved in this run** | Historical snapshot; intentionally left unchanged and superseded by this document. |

**No payment integration was built, no sandbox account was created, and no callback was tested.** Only public documentation was read.

---

## 4. Vendor and platform claims

*Verification detail for Better Auth, Supabase, Expo, PostHog, GlitchTip and reuse candidates is recorded in this section as returned by the current primary documentation check. Each row states what was actually retrieved; nothing here is an implementation claim.*

All rows below were checked against **primary official documentation on 2026-11-17**. None is evidence that ShopSure has integrated the product.

### 4.1 Identity and data — confirmed, refined and corrected

| Claim ID | Source (exact URL) | What the primary page states | Result | Impact on ShopSure |
|---|---|---|---|---|
| AUTH-01 | https://supabase.com/docs/guides/auth/third-party/overview | First-class third-party providers are Clerk, Firebase Auth, Auth0, AWS Cognito, WorkOS and **Custom OIDC**. Better Auth is **not** listed. Asymmetric JWTs with `kid` are required; symmetric JWTs are not possible; key changes may take up to 30 minutes; Supabase Auth cannot be disabled. | **Verified now; confirms SRC-012** | D-ARCH-03 remains open. Do not describe Better Auth as first-class. |
| AUTH-02 | https://supabase.com/docs/guides/auth/third-party/custom-oidc | HTTPS issuer URL; signing keys read from `jwks_uri`; `sub` identifies the user and `auth.uid()` casts it to `uuid` (fails for non-UUID subjects — use `auth.jwt()->>'sub'` instead); the literal **`role`** claim selects the Postgres role; without it requests run as `anon`; `iss` should be checked by restrictive policies when issuers can collide. | **Verified now; material refinement** | Earlier pack wording that `aud` maps to `authenticated` is **not supported** by the current docs. Any B1 bridge must emit `role: "authenticated"`, a UUID `sub` (or use the text path), a valid `exp` and a matching `iss`. Affects D-ARCH-03, SS-SEC-007, SS-AN-009. |
| AUTH-03 | https://www.better-auth.com/docs/plugins/jwt | `/token` and `/jwks` endpoints; default issuer and audience both `BASE_URL`; default expiry 15 minutes; default EdDSA/Ed25519; `kid` in the header; rotation **disabled by default**, grace period 30 days when enabled; `definePayload` customises claims. Page `lastmod` 2026-11-14. | **Verified now; refines SRC-013** | The earlier "rotation with grace period" statement must say "rotation opt-in; 30-day grace if enabled". `definePayload` is where ShopSure would add `role`. |
| AUTH-04 | https://better-auth.com/docs/plugins/oauth-provider/openid-connect; https://better-auth.com/docs/guides/supabase-migration-guide; https://better-auth.com/sitemap.xml | Better Auth can serve OIDC metadata at `{issuer}/.well-known/openid-configuration`; protocol claims `iss`/`sub`/`aud` are owned by Better Auth. The Supabase-named official page is a **migration guide** that explicitly does not cover RLS, and no live Supabase integration page was found in the sitemap (the guessed URL returns 404). | **Verified now; corrects an assumption** | A Custom OIDC bridge is plausible but **unproven in ShopSure's environment**; there is no turnkey official integration. D-ARCH-03 stays open and requires a spike. |
| AUTH-05 | Official Supabase third-party docs + Better Auth JWT docs (URLs above) | No primary source states that Better Auth tokens automatically authorise Supabase Data API or RLS. Correct paths are: Custom OIDC registration, imported signing key, or a trusted server proxy that verifies the JWT and uses server-side credentials. | **Verified now (absence of claim in checked indexes)** | Confirms `07` §4 and `DECISIONS.md` "high-impact integration caution". Never place a service-role key in a client. |

**Fetch failures logged (not hidden):** websearch returned HTTP 402 for two `site:` queries; `https://www.better-auth.com/docs/integrations/supabase` and `https://supabase.com/docs/guides/auth/custom-tokens` returned 404; a search for an official `auth.role()` mapping found no primary page, so that mapping is recorded as **unverified**, not as false.

### 4.2 Mobile build, deep links and local data — confirmed

| Claim ID | Source (exact URL) | What the primary page states | Result | Impact on ShopSure |
|---|---|---|---|---|
| EXPO-01 | https://docs.expo.dev/versions/latest/ | Latest SDK page lists SDK 58.0.0, React Native 0.88, React 19.3.0, compileSdk 37, targetSdk 36, Android 7+, Node ≥ 22.13.x. | **Verified now** | Pin SDK/RN/Node deliberately; current CI Node images must be checked before any build work. |
| EXPO-02 | https://docs.expo.dev/build/introduction/; https://docs.expo.dev/build/setup/; https://docs.expo.dev/build/building-on-ci/; https://docs.expo.dev/build-reference/local-builds/; https://docs.expo.dev/build-reference/android-builds/; https://docs.expo.dev/build-reference/limitations/ | EAS Build is the documented hosted path. `eas build --platform android --local` exists but Windows is not officially supported (WSL is described); local builds do not support software-version fields or caching. Fresh build environment; Gradle `:app:bundleRelease`; signing injected via `android/app/eas-build.gradle`. | **Verified now; refines D-ARCH-07** | ADR-09 says local Gradle distribution is the production direction. This is compatible only if the owner accepts WSL/Linux build hosts or a non-EAS Gradle pipeline; do not claim plain Windows local EAS builds are supported. |
| EXPO-03 | https://docs.expo.dev/guides/deep-linking/; https://docs.expo.dev/versions/latest/sdk/auth-session/ | Auth deep links require `"scheme"` in `app.json` and a **native rebuild** after a scheme change; without a scheme the flow can end cancelled. `makeRedirectUri()` uses the app scheme in CNG apps and `native` for existing RN/production apps. | **Verified now** | Google/Apple auth (ADR-04) cannot be validated by OTA update alone; redirect behaviour depends on ShopSure's actual build type. |
| EXPO-04 | https://docs.expo.dev/versions/latest/sdk/sqlite/ | Recommended `expo-sqlite ~58.0.18` for SDK 58; plugins `enableFTS`, `useSQLCipher`, `withSQLiteVecExtension`. SQLCipher is unavailable in Expo Go; without it `PRAGMA key` silently does nothing — verify with `PRAGMA cipher_version`. Prepared statements are recommended. | **Verified now; refines SRC-015** | Any local cache must use parameterised queries. Do not describe `PRAGMA key` alone as encryption. |

### 4.3 Observability — confirmed with precision limits

| Claim ID | Source (exact URL) | What the primary page states | Result | Impact on ShopSure |
|---|---|---|---|---|
| OBS-01 | https://posthog.com/docs/libraries/react-native | Expo install uses `posthog-react-native@4` plus `expo-file-system`, `expo-application`, `expo-device`, `expo-localization`. `before_send` can modify/filter events; `ph-no-capture` suppresses touch autocapture; `identify()` links anonymous history, `reset()` on logout; `addTracingHeaders` sends `X-POSTHOG-DISTINCT-ID` / `X-POSTHOG-SESSION-ID`. | **Verified now; updates SRC-014** | Gives concrete PII masking and identity-reset mechanisms for SS-AN-007/008/009. ADR-08 is selected but not installed. |
| OBS-02 | https://posthog.com/docs/session-replay/privacy | RN replay masks all text, inputs and images by default; passwords always masked. `PostHogMaskView` and `ph-no-capture` exist; `ph-no-mask` needs posthog-ios ≥ 3.71.0 / posthog-android ≥ 3.33.0. | **Verified now** | Favours keeping replay defaults; do not unmask without native version proof. |
| OBS-03 | https://posthog.com/docs/error-tracking/upload-source-maps/react-native; https://posthog.com/docs/error-tracking/installation/react-native | Source-map upload is documented via `getPostHogExpoConfig()`, the Expo plugin, and explicit EAS Update Hermes upload (`posthog-cli hermes upload --directory dist`); native symbol upload is opt-in. | **Verified now** | Release automation must include the EAS Update step; automatic native upload does not cover it. |
| OBS-04 | PostHog privacy pages: https://posthog.com/docs/privacy; /privacy/data-storage; /privacy/data-collection | Official privacy hub and data storage/collection pages exist. A dedicated retention value was **not** obtained; `https://posthog.com/docs/privacy/retention` and `/privacy/data-management` return 404. | **Partially verified** | The 90-day figure in `09` §6.2 remains a proposed configuration, not a vendor-stated default. Keep it labelled as a target. |
| OBS-05 | https://glitchtip.com/sdkdocs/react-native; https://glitchtip.com/documentation/error-tracking | React Native uses `@sentry/react-native`; `autoSessionTracking: false` is required because GlitchTip does not support sessions. | **Verified now** | Corrects any assumption that Sentry session features work on GlitchTip. |
| OBS-06 | https://glitchtip.com/documentation/cli; https://glitchtip.com/documentation/install; https://glitchtip.com/documentation/performance; https://glitchtip.com/documentation/frequently-asked-questions | `glitchtip-cli sourcemaps inject/upload` and `debug-files upload` are documented. Self-host requires PostgreSQL 14+; defaults include `GLITCHTIP_RETENTION_DAYS=90` and `GLITCHTIP_EVENT_HOT_DAYS=30`. Performance uses transactions/spans; FAQ states no AI training and DPA applies, with billing/backups possibly retained longer. | **Verified now** | Supports SS-AN-015/018/019; the 90-day retention target is plausible but must be configured and verified, not assumed. |
| OBS-07 | PostHog RN docs (OBS-01) | Tracing headers and transactions/spans are documented, but an official generic field literally named "correlation ID"/"trace ID" was **not** verified. | **Unverified wording** | Keep ShopSure's own `correlation_id` as an application envelope field (`09` §3), not a claimed PostHog field name. |

**Fetch failures logged:** websearch HTTP 402 for vendor queries; PostHog `/docs/privacy/retention` and `/docs/privacy/data-management` returned 404.

---

## 5. Open-source reuse candidates

No package was installed. Only official GitHub/npm/docs pages were consulted on **2026-11-17**; licence and activity facts are recorded for the owner's approval before any dependency is added. Versions are volatile and must be re-pinned at implementation time. These are **reuse candidates only** — no row grants permission to add a dependency.

### 5.1 Comparison

| Candidate | Official source | Version visible | Exact licence | Activity signal | Security / operational note | Recommendation |
|---|---|---|---|---|---|---|
| PapaParse | https://github.com/mholt/PapaParse; https://registry.npmjs.org/papaparse/latest | npm 5.7.1 (2026-11-11); GitHub 5.7.0 | **MIT** | Push 2026-11-12; 13,597★ | No published advisories; cap untrusted CSV size to avoid memory exhaustion | **Use for CSV import/export** (client + back office), with input-size limits |
| ExcelJS | https://github.com/exceljs/exceljs; https://registry.npmjs.org/exceljs/latest | 4.4.0 (npm 2023-10-19) | **MIT** | Last release 2023-10-19; 829 open issues | No published advisories, but >3 years without a release and no provenance attestation | Acceptable for `.xlsx`, pinned; isolate untrusted-workbook parsing and re-audit |
| SheetJS / `xlsx` | https://github.com/SheetJS/sheetjs; https://cdn.sheetjs.com; https://cdn.sheetjs.com/advisories | npm `xlsx` 0.18.5 (2022); git tag v0.20.3 | **Apache-2.0** (attribution/NOTICE required) | Repo push 2024-04-18 | Official advisories list **CVE-2023-30533** and **CVE-2024-22363** (High, ReDoS); fixed in 0.20.2+ but npm `xlsx` is stuck at 0.18.5 | **Do not `npm install xlsx`** — it ships a known-vulnerable build; use official CDN ≥ 0.20.2 or ExcelJS |
| Sharp | https://github.com/lovell/sharp; https://sharp.pixelplumbing.com; https://github.com/lovell/sharp/security/advisories | 0.35.5 (2026-09-27) | **Apache-2.0** | Push 2026-11-16; provenance attested | Advisory page lists CVE-2023-4863 and others; native image decoder needs prompt patching | Use for **server-side** image resize/optimisation, pinned, with strict upload type/size limits |
| FlashList `@shopify/flash-list` | https://github.com/Shopify/flash-list; https://shopify.github.io/flash-list | 2.3.3 (2026-10-01) | **MIT** | Push 2026-10-01; provenance attested | No published advisories; view recycling improves long-list performance | Adopt for long product/order lists in the Expo app |
| TanStack Query `@tanstack/react-query` | https://github.com/TanStack/query; https://tanstack.com/query | 5.108.0 (2026-11-17) | **MIT** | Push 2026-11-17; provenance attested | CVE-2024-24558 (High XSS) is in the **optional streamed-hydration** package, not core; peers React 18/19 | Use for server-state/caching in Expo; do not pass untrusted serialised state to streamed hydration |
| pg-boss | https://github.com/timgit/pg-boss; https://pgboss.io | 12.38.2 (2026-11-10) | **MIT** | Push 2026-11-17; provenance attested | No published advisories; adds schema/tables to existing PostgreSQL, needs least-privilege roles and retention | **Preferred queue** if ADR-14 is approved — no extra service beyond PostgreSQL already in the stack |
| PostgreSQL full-text search | https://www.postgresql.org/docs/current/textsearch.html; https://www.postgresql.org/support/security/ | PostgreSQL 18.7 current (2026-11-12 release) | **PostgreSQL License** | Active security releases | CVE-2026-6467/6469 visible; patching mandatory; no typo tolerance/ranking DSL of a dedicated engine | **Start here for ADR-12** (GIN index) on a patched release; add a search service only if measured relevance/typo needs demand it |
| Meilisearch | https://github.com/meilisearch/meilisearch; https://www.meilisearch.com/docs | v1.57.0 (2026-11-16) | **Mixed — MIT AND OpenLDAP AND BUSL-1.1** (NOT fully permissive) | Push 2026-11-17 | Enterprise Edition files are BUSL-1.1: **non-production use only** without a commercial licence; README badge says "MIT" but LICENSE is authoritative; adds a separate service | Avoid unless ADR-12 demands it; if used, MIT-only build and budget for a commercial licence before production |

Only Meilisearch is **not** fully permissive among the candidates. SheetJS CE is Apache-2.0 with attribution duties; its npm `xlsx` artifact is a separate, stale, vulnerable build. All others are MIT, Apache-2.0 or PostgreSQL License.

### 5.2 Relevance to the proposed first slice

The Catalog Studio import slice (`17-vertical-slice-plan.md`) needs CSV parsing and image handling: **PapaParse** (CSV) and **Sharp** (server-side image resize) are the only candidates directly implicated, and both require owner approval before they become dependencies. FlashList, TanStack Query, pg-boss and PostgreSQL FTS belong to later slices; their licences are recorded now so ADR-11…14 can be decided with evidence rather than rediscovered.

---

## 6. Competitor and public-pattern assertions

| Claim | Source | Result | Bounds |
|---|---|---|---|
| SHEIN marketplace ranking policy exposes a list of ranking factors | SRC-006 `https://m.shein.co.uk/ranking-policy-a-1979.html` | **Still unverified** | Re-fetched 2026-11-17: the page returned its title and marketing metadata only ("SHEIN'S MARKETPLACE USER RANKING POLICY"); the body was not returned. The previously recorded factor list remains **uncorroborated**. Do not state those factors as fact. |
| Camera icon and album option exist in the SHEIN app | SRC-007 official FAQ | **Observed earlier, still limited** | Help copy only; no app inspection, no model internals. |
| Shopify `related` / `complementary` recommendation intents and eligibility | SRC-010, SRC-011 | **Verified earlier** | Platform behaviour only, not a fashion competitor's algorithm. |
| Ranking weights, candidate sources, embeddings or cache design of any competitor | None | **Unknowable / not asserted** | An APK would not reveal server-side ranking. Any ShopSure weighting is a labelled proposal, never a competitor fact. |

---

## 7. Repository claims and the 137 requirements (Stage 0 / Stage 5)

| Claim | Check | Result |
|---|---|---|
| All 137 `SS-*` requirements are Proposed, none implemented or tested | `10-acceptance-matrix.md` §2/§3 read in full; status column on all 137 rows | **Supported as documentation state**. Code evidence column is a mix of `Spec only`, `Demo analogue` and `Anti-pattern`; none is an implemented path. |
| "Demo analogue" means production capability | Actual source inspection of the cited files | **False by definition** in `10` §1.2. These are local prototypes; they are evidence that a problem is understood, not that a requirement is met. |
| Gaps G1–G10 describe the problem register | `00-repo-audit.md` §8 | **Supported**. No separate problem-register file exists in the pack; this audit uses G1–G10 and records the interpretation. |
| A passing existing test proves a requirement | Root `package.json` scripts, CI workflow, module inventory | **Not supported**. Existing tests cover the demo; no `SS-*` requirement has a test run. Static test counts in legacy docs are stale and mutually contradictory (`00` §8A). |
| Paynow documentation is unavailable | This run | **Contradicted** — see §3. |
| Identity bridge is proven | `07` §4, `08` D-ARCH-03, `09` §7 | **Not proven**. Better Auth tokens are not assumed to authorise Supabase RLS. |

The Stage 5 evidence-to-implementation register in `10-acceptance-matrix.md` §6 carries these classifications per requirement with a 2026-11-17 timestamp.

---

## 8. Unresolved external access failures and unknowns

1. SHEIN ranking-policy body (SRC-006) — title only; factor list uncorroborated.
2. Vendor-specific processing region / data-residency terms for PostHog and GlitchTip — not re-verified in this run; must be confirmed before launch.
3. Paynow live merchant onboarding, integration keys, settlement timing and trace ID — no account or credentials; public docs only. Sandbox field names are documented, but no request was sent.
4. Any claim about competitor server-side ranking, embeddings or model internals — not publicly observable; deliberately not investigated.
5. Actual device/build proof for the two new mobile commits — not run in this research session.

---

## 9. End-of-audit report

- **Files written this stage:** `Shein/outputs/14-source-audit.md`.
- **Evidence used:** official Paynow Developer Hub pages (§3, accessed 2026-11-17), local git and filesystem, and the existing research pack; plus the primary-documentation checks recorded in §4–§5.
- **Findings:** the Paynow 403 blocker is resolved and one status claim is materially refined (callbacks may be resent up to ten times; polling is vendor-recommended confirmation). SRC-006 remains uncorroborated. No requirement status changes.
- **Assumptions:** problem register = `00` §8 G1–G10; `6e7ca42` is the code baseline.
- **Blocked items:** none for the audit; implementation remains gated by owner decisions and the absence of a server/test environment.
- **User decisions requested:** see `15-owner-decision-brief.md`; no decision is marked Approved.
- **Next recommended investigation:** owner sign-off on the decision-scoped gates, then the vertical slice in `17-vertical-slice-plan.md`. No application code changed.
