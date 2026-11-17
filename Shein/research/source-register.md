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

SRC-006 asserted a list of ranking factors ("purchases, search history, stated preferences, location, interactions and promotions"). On 2026-11-17 the page returned only its title through the fetch tool, and browser rendering timed out. **The factor list is downgraded to uncorroborated** until the policy body is read manually. Do not cite those factors as verified, and never treat them as model weights.

