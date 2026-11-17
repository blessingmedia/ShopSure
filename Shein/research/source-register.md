# Source register — initial authoritative sources

**Date initially checked:** 2026-11-17. **Status:** Initial sources only; OpenCode must reconfirm currency before production implementation. Do not claim these sources reveal SHEIN's private software or exact ranking weights.

| ID | Source | Evidence type | Supported observation and bounds |
|---|---|---|---|
| SRC-001 | https://youtu.be/ihElfZhR-eI | YouTube video, title verified / secondary summaries of content | Outskill demo uses REA + coding agent, feature inventory, AGENTS.md, SPEC.md and self-check. No full verbatim transcript independently verified. |
| SRC-002 | https://yt-assist.com/v/ihElfZhR-eI/deepseek-rea-cloned-claude-code-for-free-full-build | Secondary summary | Describes REA investigation, feature spec, tests and missed features discovered by comparing against original list. |
| SRC-003 | https://github.com/morluto/rea | REA tool public README | REA inspection tools, setup, lawful use warning. Do not copy competitor binaries. Official project is linked directly from rea.tools; check package source before any installation. |
| SRC-004 | https://opencode.ai/docs/instructions/ | Official OpenCode | `AGENTS.md` scoped instruction behavior; nested instructions discovery and workspace scope. |
| SRC-005 | https://opencode.ai/docs/commands | Official OpenCode | Optional project `.opencode/commands/*.md` custom command system. |
| SRC-006 | https://m.shein.co.uk/ranking-policy-a-1979.html | Official SHEIN policy (may be region-specific) | Public factors affecting ranking can include purchases, search history, stated preferences, location, interactions and promotions. No private model/weights. |
| SRC-007 | https://us.shein.com/faq/detail?id=161960 | Official SHEIN FAQ | App camera icon enables visual search. Not proof of model design. |
| SRC-008 | https://webinars.seller-us.shein.com/shein-channel-engine | Official marketplace seller webinar | SHEIN describes discovery-first, visual merchandising and recommendation orientation. Marketing material, not engineering specification. |
| SRC-009 | https://opencode.ai/docs/agents | Official OpenCode | Optional agents for distinct review responsibilities. |

## Evidence entry template

- Source ID and exact URL:
- Publication/update time (if confirmed):
- Date accessed:
- First-hand behaviour or official statement (paraphrase only):
- Evidence status: Observed / Documented / Inferred / Proposed / Verified repo
- Confidence: High / Medium / Low, rationale:
- Applies to ShopSure because:
- Unknown or not implied by source:
- Screenshots and rights, if any:
- Related requirement IDs:

---

## Additional sources registered 2026-11-17 (stage 01)

| ID | Source | Evidence type | Supported observation and bounds |
|---|---|---|---|
| SRC-010 | https://shopify.dev/docs/api/ajax/reference/product-recommendations | Official API reference | Two intents, `related` and `complementary`; 1–10 results; `pr_prod_strat`/`pr_rec_pid`/`pr_ref_pid` tracking parameters; 404/422 error semantics. Access 2026-11-17. High confidence for Shopify behaviour only. |
| SRC-011 | https://help.shopify.com/manual/online-store/search-and-discovery/product-recommendations | Official merchant documentation | Recommendation eligibility: Active, not Unlisted, price > 0, not a gift card, published, not in cart; complementary requires stock > 0. Auto strategies: purchase history → description → related collections. Access 2026-11-17. High confidence; merchant docs, not a universal algorithm. |
| SRC-012 | https://supabase.com/docs/guides/auth/third-party/overview | Official documentation | First-class third-party providers are Clerk, Firebase Auth, Auth0, AWS Cognito, WorkOS and Custom OIDC. Requires asymmetrically signed JWTs with a `kid`; keys refreshed up to 30 minutes; Supabase Auth cannot be disabled. **Better Auth is not listed first-class.** Access 2026-11-17. High confidence, version-sensitive. |
| SRC-013 | https://www.better-auth.com/docs/plugins/jwt | Official documentation | JWT plugin exposes `/token` and `/jwks`; default issuer/audience = `BASE_URL`; default expiry 15 minutes; EdDSA/Ed25519 default; key rotation with grace period; `definePayload` controls claims. Access 2026-11-17. High confidence, version-sensitive. |
| SRC-014 | https://posthog.com/docs/product-analytics/best-practices | Vendor guidance | Naming conventions, distinct-ID design, anonymous→identified linking, prefer backend events, mobile events can arrive out of order, filter internal users. Access 2026-11-17. High confidence as guidance, not a standard. |
| SRC-015 | https://docs.expo.dev/versions/latest/sdk/sqlite/ | Official documentation | `expo-sqlite/kv-store` persists across restarts; FTS and `sqlite-vec` are config-plugin options requiring prebuild; prepared statements for injection safety. Access 2026-11-17. High confidence, SDK 58. |
| SRC-016 | https://digital-strategy.ec.europa.eu/en/policies/dsa-brings-transparency | Official EU Commission explainer | Transparency obligations for platforms, including moderation and recommender-system transparency themes. Access 2026-11-17. Used only as a design-principle reference; ShopSure's legal obligations are Zimbabwean and require local counsel. |

## Correction to SRC-006 (2026-11-17)

SRC-006 asserted a list of ranking factors ("purchases, search history, stated preferences, location, interactions and promotions"). On 2026-11-17 the page returned only its title through the fetch tool, and browser rendering timed out. **The factor list is downgraded to uncorroborated** until the policy body is read manually. Do not cite those factors as verified, and never treat them as model weights. Re-fetched in the stage-14 run: still title/metadata only; the downgrade stands.

---

## Additional sources registered 2026-11-17 (stage 14 — primary re-verification)

All URLs below were fetched on **2026-11-17** unless noted. Vendor facts are version-sensitive; re-check before implementation. Full claim-by-claim interpretation is in `../outputs/14-source-audit.md` §3–§5.

### Paynow official Developer Hub (previously blocked, now accessible)

| ID | Source | Evidence type | Supported observation and bounds |
|---|---|---|---|
| SRC-017 | https://developers.paynow.co.zw/docs/paynow/paynow_api/ | Official docs | Keys and hashes must never appear in client-visible pages/URLs; store keys securely. High. |
| SRC-018 | https://developers.paynow.co.zw/docs/paynow/initiate_transaction/ | Official API reference | `POST /interface/initiatetransaction`, form-urlencoded; fields `id`, unique `reference`, `amount` (2 dp), `returnurl`, `resulturl`, `authemail`, `authphone`, `authname`, `tokenize`, `merchanttrace` (≤32, unique), `status=Message`, `hash`; success returns `browserurl`, `pollurl`, `status=Ok`, `hash`, which must be verified before redirect. High. |
| SRC-019 | https://developers.paynow.co.zw/docs/paynow/generating_hash/ | Official docs | Concatenate raw values in order (URL-decode inbound), append integration key, UTF-8, SHA-512 uppercase hex. Published example key is test data only — never use in code. High. |
| SRC-020 | https://developers.paynow.co.zw/docs/paynow/validating_hash/ | Official docs | Inbound validation: split `&`/`=`, URL-decode values, join all except `hash`, append integration key, SHA-512 uppercase hex, compare. High. |
| SRC-021 | https://developers.paynow.co.zw/docs/paynow/status_update/ | Official docs | Callback POST to `resulturl` with `reference`, `amount`, `paynowreference`, `pollurl`, `status`, `hash`; statuses Paid / Awaiting Delivery / Delivered / Created / Sent / Cancelled / Disputed / Refunded; retry up to 10 times on HTTP error; hash validation vital; polling recommended to confirm important updates. High. |
| SRC-022 | https://developers.paynow.co.zw/docs/paynow/polling_status/ | Official docs | Poll by empty POST to `pollurl`; trace via `POST /interface/trace` with `id`, `merchanttrace`, `status=Message`, `hash`; `NotFound` and `Error` responses; a trace error does not mean absence. High. |
| SRC-023 | https://developers.paynow.co.zw/docs/paynow/test_mode/ | Official docs | Test mode scenarios for mobile money, vmc and zimswitch (success, delayed success, cancel, insufficient balance); only the creating merchant account can fake payment; `authemail` must match merchant login; live requires one successful test transaction. High. |

### Identity and data

| ID | Source | Evidence type | Supported observation and bounds |
|---|---|---|---|
| SRC-024 | https://supabase.com/docs/guides/auth/third-party/overview | Official docs | First-class providers: Clerk, Firebase Auth, Auth0, AWS Cognito, WorkOS, Custom OIDC; Better Auth not listed; asymmetric JWT + `kid`; key change up to 30 min; Supabase Auth cannot be disabled. High. |
| SRC-025 | https://supabase.com/docs/guides/auth/third-party/custom-oidc | Official docs | HTTPS issuer + `jwks_uri`; `sub` → `auth.uid()` only if UUID (else `auth.jwt()->>'sub'`); literal `role` claim selects Postgres role; without it `anon`; restrictive `iss` policies when issuers collide. High. |
| SRC-026 | https://www.better-auth.com/docs/plugins/jwt | Official docs | `/token` and `/jwks`; issuer/audience default `BASE_URL`; 15-minute expiry; EdDSA/Ed25519 default; rotation disabled by default, 30-day grace if enabled; `definePayload` customises claims; page lastmod 2026-11-14. High. |
| SRC-027 | https://better-auth.com/docs/plugins/oauth-provider/openid-connect; https://better-auth.com/docs/guides/supabase-migration-guide | Official docs | OIDC metadata at `{issuer}/.well-known/openid-configuration`; Better Auth owns `iss`/`sub`/`aud`; the Supabase page is a migration guide that does not cover RLS. No live integration page found. High for absence in checked indexes. |

### Mobile, observability and reuse candidates

| ID | Source | Evidence type | Supported observation and bounds |
|---|---|---|---|
| SRC-028 | https://docs.expo.dev/versions/latest/ | Official docs | SDK 58.0.0 / RN 0.88 / React 19.3.0 / Node ≥22.13.x / Android 7+. High, version-sensitive. |
| SRC-029 | https://docs.expo.dev/build-reference/local-builds/; https://docs.expo.dev/build-reference/android-builds/; https://docs.expo.dev/build-reference/limitations/ | Official docs | Local EAS builds do not officially support Windows (WSL usable); no version fields or caching locally; Gradle `:app:bundleRelease`, signing injected by EAS. High. |
| SRC-030 | https://docs.expo.dev/guides/deep-linking/; https://docs.expo.dev/versions/latest/sdk/auth-session/ | Official docs | Auth scheme needs native rebuild; `makeRedirectUri()` differs for CNG vs existing RN apps. High. |
| SRC-031 | https://docs.expo.dev/versions/latest/sdk/sqlite/ | Official docs | expo-sqlite ~58.0.18 for SDK 58; FTS/SQLCipher/vec plugins; SQLCipher not in Expo Go; `PRAGMA key` ineffective without it; prepared statements recommended. High. |
| SRC-032 | https://posthog.com/docs/libraries/react-native | Official docs | RN v4 Expo install set; `before_send`, `ph-no-capture`, identify/reset, tracing headers. High. |
| SRC-033 | https://posthog.com/docs/session-replay/privacy; https://posthog.com/docs/error-tracking/upload-source-maps/react-native | Official docs | Replay masks text/inputs/images by default; explicit source-map/EAS Update upload commands; native symbol upload opt-in. High. |
| SRC-034 | https://glitchtip.com/sdkdocs/react-native; https://glitchtip.com/documentation/cli; https://glitchtip.com/documentation/install | Official docs | Uses `@sentry/react-native`; `autoSessionTracking: false`; CLI sourcemap/debug-file upload; PostgreSQL 14+; retention defaults 90/30/7/365 days. High. |

**Fetch failures logged in stage 14:** websearch HTTP 402 for several `site:` queries; `https://www.better-auth.com/docs/integrations/supabase` 404; `https://supabase.com/docs/guides/auth/custom-tokens` 404; `https://posthog.com/docs/privacy/retention` and `/privacy/data-management` 404; SHEIN SRC-006 body still unavailable.

### Open-source reuse candidates (official package/repo pages, checked 2026-11-17)

No package was installed. Versions are volatile; re-pin at implementation. Full comparison in `../outputs/14-source-audit.md` §5.

| ID | Source | Evidence type | Supported observation and bounds |
|---|---|---|---|
| SRC-035 | https://github.com/mholt/PapaParse; https://registry.npmjs.org/papaparse/latest | Official repo/npm | PapaParse npm 5.7.1, MIT, actively maintained; cap untrusted CSV size. High. |
| SRC-036 | https://github.com/exceljs/exceljs; https://registry.npmjs.org/exceljs/latest | Official repo/npm | ExcelJS 4.4.0, MIT, last release 2023-10-19; no published advisories but stale. High. |
| SRC-037 | https://cdn.sheetjs.com/advisories; https://github.com/SheetJS/sheetjs | Official advisories/repo | Apache-2.0; CVE-2023-30533 and CVE-2024-22363 (High ReDoS) affect npm `xlsx` 0.18.5; fixed in CE 0.20.2+ via official CDN. Do not `npm install xlsx`. High. |
| SRC-038 | https://github.com/lovell/sharp; https://github.com/lovell/sharp/security/advisories | Official repo/npm/advisories | Sharp 0.35.5, Apache-2.0, provenance attested; CVE-2023-4863 and others — patch promptly; server-side only. High. |
| SRC-039 | https://github.com/Shopify/flash-list | Official repo/npm | @shopify/flash-list 2.3.3, MIT, provenance attested, active. High. |
| SRC-040 | https://github.com/TanStack/query | Official repo/npm | @tanstack/react-query 5.108.0, MIT, provenance attested; CVE-2024-24558 XSS is in optional streamed-hydration package, not core. High. |
| SRC-041 | https://github.com/timgit/pg-boss; https://pgboss.io | Official repo/npm | pg-boss 12.38.2, MIT, provenance attested; uses existing PostgreSQL, needs least-privilege roles. High. |
| SRC-042 | https://www.postgresql.org/docs/current/textsearch.html; https://www.postgresql.org/support/security/ | Official docs | Built-in FTS, PostgreSQL License; CVE-2026-6467/6469 — patch mandatory; start here for ADR-12. High. |
| SRC-043 | https://github.com/meilisearch/meilisearch | Official repo/licence | v1.57.0; mixed MIT AND OpenLDAP AND BUSL-1.1 — Enterprise Edition non-production only without commercial licence; NOT fully permissive. High. |

