# ShopSure Decisions and Open Items

**Status:** Owner decisions transcribed from November 2026 conversation; OpenCode must cross-check newer ADRs in the actual repository.

| ID | Decision | State |
|---|---|---|
| ADR-01 | React Native + Expo | Selected |
| ADR-02 | Supabase + protected server-side functions as interim architecture | Selected; portable interfaces required |
| ADR-03 | PostgreSQL | Selected; target VPS hosting |
| ADR-04 | Better Auth + Google and Apple sign-in | Selected |
| ADR-05 | Managed native tokens + secure web cookie sessions | Selected |
| ADR-06 | BaaS reads, protected server-side critical writes | Selected |
| ADR-07 | Paynow sandbox | Selected for testing |
| ADR-08 | PostHog + GlitchTip | Selected |
| ADR-09 | Self-hosted infrastructure + Android Gradle distribution | Selected production direction; staging detail to inspect |
| ADR-10 | Risk-first vertical slice + Kanban | Selected |
| ADR-11 | Mapping/tracking solution | Open |
| ADR-12 | Product search engine | Open |
| ADR-13 | Dedicated caching | Open |
| ADR-14 | Background job/queue technology | Open |

## High-impact integration caution

Better Auth sessions **do not automatically authorize** Supabase Data API access. The agent must document the actual identity bridge, trusted claims/JWKS or proxy pattern, JWT audience/issuer/expiry, Supabase RLS testing, sign-out/rotation/revocation and data ownership. Never expose a service role key in a mobile client. For eventual VPS migration, explicitly list replacements for Supabase data API, storage, functions, realtime and RLS assumptions.

## Commerce policy

- Platform-only customer-retailer commerce and fulfilment; no direct messaging between them, no phone links or shop visit reservations.
- Admin approves retailer products before listings become visible.
- Customer-visible price may be retailer base + **admin-defined markup**; the backend calculates total and captures price snapshots in orders.
- ShopSure coordinates pickup, courier, collection centre handoffs and QR evidence.
- Physical goods, category, pricing and legal compliance are subject to product approval.

## Change control

To alter a selected decision: create an ADR proposal with motivation, measurable trade-offs, migration cost, alternatives, operational ownership, security consequences and an **explicit owner approval checkbox**. Do not silently switch stack components to simplify a prompt.
