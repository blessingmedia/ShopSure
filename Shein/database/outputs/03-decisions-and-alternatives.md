# Architecture decisions and alternatives

**Status:** Fixed choices preserved. Proposed choices gated. **Owner / approver:** Engineering / owner, finance and privacy. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Shein DECISIONS, open ADRs and owner brief. **Dependencies:** Scope and recovery evidence. **Open questions:** Decision board.

| ADR | Proposal and why | Alternative and switch evidence | Acceptance |
|---|---|---|---|
| DB-A1 | One PostgreSQL 18 primary, modular API and worker; private direct SQL and Better Auth/Expo | Separate database/services when isolation, resource or ownership tests justify it | Separate pools; retain DTOs and test Supabase retirement per capability |
| DB-A2 | Single retailer per checkout, preserving current API behaviour | Parent checkout and merchant orders after owner approval of mixed baskets, split shipping and refund allocation | Keep stable order IDs; verify penny allocation before new payment contract |
| DB-A3 | Typed colour and size, stable retailer SKU, bounded JSONB specs | Generic attribute axes with canonical combination once real categories require more dimensions | Explicit null semantics and collision reports; stable stock identity |
| DB-A4 | Location balance + reservations + durable movement journal | Ledger-derived availability with serialisable predicate; higher read cost and contention | Concurrent checkout and movement-to-balance reconciliation |
| DB-A5 | Scoped relational grants, authorisation in verified API, separated SQL service privileges | Protected RLS context or one DB principal per tenant when direct SQL reads are needed | Revoke and cross-tenant tests at API and database boundaries |
| DB-A6 | Narrow paired-transfer subledger and independent receipts | Event-only accounting needs repeated re-derivation and manual payout controls | Trial balance, receipt and payout reconciliation, finance policy |
| DB-A7 | Keyset canonical reads; bounded candidate eligibility per browse request | Transactional projection or search infrastructure after sparse-feed/store workload evidence | Compare exactness, tail latency and write amplification |
| DB-A8 | PostHog and GlitchTip external to DB disk budget, short diagnostic retention | Self-host analytics on separate budgeted storage | Capacity measurements, privacy approval and data-deletion evidence |
| DB-A9 | Durable PostgreSQL jobs with fencing and at-least-once handling | Dedicated queue when pooling/lock/churn limits are demonstrated | Crash/lease/fenced acknowledgement tests; ADR-14 remains open |
| DB-A10 | Explicit single order currency; pilot activation proposal USD only, ZWG represented | Separate ZWG merchant/account configuration and sandbox evidence, no implicit FX | Finance signs currency exponent, limits, rounding and markup policy |

PostgreSQL, Better Auth, React Native + Expo, VPS hosting, PostHog + GlitchTip and platform-only commerce carry forward. Mapping, search, cache and queue implementation remain open. Inventory live Supabase dependencies before retirement. Replace any active PostgREST reads with scoped API routes, Storage with object metadata and adapter, functions with protected commands and realtime with status polling until a push need is verified. Transfer any identity links with Better Auth-supported procedures and account reconciliation. Roll out per capability behind reversible API flags.
