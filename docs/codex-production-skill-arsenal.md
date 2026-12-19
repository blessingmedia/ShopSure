# ShopSure — Codex Production Skill Arsenal

Status: curated engineering guidance, NOT a claim that dependencies, skills, features or tests are installed/passing.
Source: https://github.com/finsilabs/awesome-ecommerce-skills (MIT; inspect each upstream SKILL.md before use).
Project: Zimbabwe fashion marketplace, Android-first, retailer, courier, collection, Operations and Control.

## Precedence and installation
1. Read root AGENTS.md, .agents/skills/github-checkpoint/SKILL.md, docs/engineering-loop.md, docs/staff-live-continuation.md, the actual branch and the implementation. Existing product contracts, security rules, and the ReUI skill outrank generic third-party guidance.
2. Review upstream skill content and license before vendoring; pin an exact commit. Skills are instructions, not executable verified software. Never pipe an unreviewed install script into a shell or add arbitrary agent instructions to a privileged workspace.
3. Put reviewed skill files in the repo's actual Codex-discoverable skill directory (inspect the installed convention; do not assume .claude/skills works for Codex). Document each source path, revision, license, applicability and deviations. Load only relevant skills per task, not all 181 into context.
4. Do not replace Better Auth, PostgreSQL, protected server functions, Paynow sandbox, Resend, RBZ source, current mobile stack or dashboards merely because a skill mentions Shopify, Stripe, PayPal, US carriers or a different framework.
5. No production payments, migration, deployment or secret handling without approved gates. Preserve main-house architecture and existing working flows.

## Curated upstream skills — locate by slug in CATALOG.md
P0 transaction correctness:
- product-data-modeling; variant-matrix; inventory-tracking; cart-logic; checkout-flow-optimization; order-processing-pipeline; order-management-system; secure-checkout; webhook-architecture; multi-currency; payment-reconciliation-automation; returns-management.
P0 marketplace and fulfilment:
- marketplace-building; vendor-management; order-fulfillment-workflow; same-day-delivery; shipment-tracking; shipping-rate-calculator (ADAPT to actual Zimbabwe distance/zone model, never UPS/FedEx defaults); fraud-detection.
P0 reliability and security:
- account-security; bot-protection; data-retention-policies; monitoring-alerting-commerce; load-testing-commerce; database-optimization-commerce; ecommerce-caching; flash-sale-scaling; email-service-integration.
P1 fashion catalogue and mobile shopping:
- product-categorization; product-content-enrichment; image-optimization-cdn; product-page-design; faceted-navigation; search-autocomplete; responsive-storefront; accessibility-commerce; wishlist-save-for-later; recently-viewed-products; product-reviews-ratings.
P1 discovery and recommendations:
- personalization-engine; predictive-personalization; merchandising-rules; customer-segmentation; first-party-data-collection; product-analytics; ab-testing-ecommerce; cross-sell-upsell-engine; customer-analytics.
P2 growth:
- conversion-rate-optimization; analytics-integration; cart-abandonment-recovery; customer-retention-engine; sales-reporting-dashboard.

Explicit exclusions unless requirements change: stripe-integration, paypal-integration, subscription-billing, Shopify/WooCommerce/Magento/SFCC skills, dropshipping-integration, international-shipping, US tax engines, TikTok Shop integration. TikTok-like ranking does NOT require TikTok API.

## ShopSure-specific skills that MUST be authored locally
Third-party catalogue is insufficient for these:
1. shopsure-role-contracts: customer/retailer/courier/collector/Operations/Control RBAC, least privilege, tenant isolation, 401/403 and audit tests.
2. shopsure-order-lifecycle: order state machine, split fulfilment where approved, transaction isolation, inventory reservation TTL, idempotency, retries, outbox, refunds and impossible-transition tests.
3. shopsure-delivery-collection: dispatch, location privacy, handoff evidence, one-time QR collection, replay resistance, courier assignment and exception handling.
4. shopsure-zimbabwe-payments-fx: USD/ZiG decimal arithmetic, authoritative RBZ rates with timestamp/source, stale-rate fallback policy, no invented rates, Paynow sandbox only and reconciliation.
5. shopsure-identity-comms: Better Auth, real Google OAuth Testing, OTP expiry/attempt limits, Resend verified sender and actual delivery, password reset, email privacy and recovery.
6. shopsure-fashion-catalogue: at least three distinct valid product images before publication; front/back/side or mannequin; variant sizes/colours, size guide, moderation, Operations CRUD and retailer review.
7. shopsure-recommendation-ranking: consented first-party event schema, deduplication, time decay, cold-start popularity/category/locale, collaborative/content retrieval when justified, ranking and diversity, in-stock/size/location filters, negative signals, exploration, evaluation, feedback loops, abuse and privacy controls. No invented engagement data.
8. shopsure-mobile-release: real Expo/React Native production configuration as found in code, Android lifecycle, low-memory and slow-network tests, accessibility, deep links, signing, update compatibility and Google Play policy checks.
9. shopsure-six-month-support: backup + restore drills, incident severity/on-call, rollback, SLOs, alert ownership, warranty exclusions and maintenance log.

## Definition of done for EVERY slice
- Trace customer or staff action through UI -> authenticated API -> database -> side effects -> role-specific UI -> audit.
- Unit + integration + real PostgreSQL transaction/concurrency tests; Playwright dashboard tests; Android emulator tests when available; physical Samsung acceptance deferred until available.
- Test happy path, denial, timeout, duplicate request, stale stock, offline/retry, partial failure, cancellation, accessibility, responsive layout and slow device.
- No fake success UI, silent fallback, hardcoded prices, demo-only auth presented as real, or invented revenue/order records.
- Verify rate limits, input validation, secrets, audit logs, backups, rollback, CI and observability.
- Produce traceable evidence: test command, pass/fail count, commit SHA, environment, known gaps, Linear issue and release decision.
- Prioritise one working vertical slice over many disconnected features.

## Six-month warranty engineering contract
A promise of 'nothing will break' is not technically defensible. Define measurable availability and response targets with the owner; track checkout success, order loss/duplication, auth success, API latency, delivery transitions, error budgets, crash-free sessions, recovery time (RTO) and acceptable data loss (RPO). Run restore drills and release rollback rehearsals before launch. Maintain a 6-month defect triage, patch, security update and incident-response process. Never mark warranty readiness without observed evidence.

## Suggested first implementation order
1. Audit current repo and map all documented use cases to verified tests, including gaps.
2. Install/review only the P0 skills relevant to the current code, pin versions and record exceptions.
3. Close live OTP/recovery + account security; then checkout/inventory/payment state; then retailer/Operations/courier/collector; then USD/ZiG and resilience.
4. Implement recommendation event instrumentation only after core catalogue, consent and transactions are reliable; launch deterministic baseline, then offline evaluation/A-B tests before ML complexity.
5. Polish production UI on top of real state; complete PC QA and signed APK preparation; verify on Samsung later.
