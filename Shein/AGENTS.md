# Research workspace instructions for OpenCode

## Scope, authority, and safety

You are in a **ShopSure production specification research** subfolder. Your job is to inspect existing ShopSure code read-only, research lawful public behaviour of e-commerce products, synthesize independent designs, and create documentation **inside this directory only**. Do not modify application or backend source, repository root instructions, environment variables, migrations, service configuration, deployed infrastructure, payment settings or credentials without a new explicit user instruction.

Do not run destructive commands, install heavy toolchains, fetch/download/reverse-engineer a competitor's proprietary binaries, bypass authentication, scrape protected endpoints, run browser automation against accounts, capture private APIs or collect other users' data. REA is optional; use it only on ShopSure-owned code or public pages you are permitted to inspect, with approved tooling and normal website access. Default to official docs, public UX observations, product support pages, original research and lawful comparative analysis.

## Order of operations

1. Confirm worktree state and identify actual repo root, folders, existing docs, app, API, auth, data layer, tests, analytics and release setup. Read; do not mutate.
2. Read `DECISIONS.md`, then any relevant ADRs already in the repository. When existing decisions conflict, flag and reconcile; never silently overwrite.
3. Produce `outputs/00-repo-audit.md` with file-path evidence, actual run commands and meaningful gaps. If access to the repository is insufficient, record limitations explicitly.
4. Investigate competitor behaviour only to understand user problems and public design patterns. Capture source, date, confidence and distinction from proprietary implementation.
5. Produce original ShopSure designs from verified constraints. Score impact, effort, operational cost, business risks and evidence quality.
6. Produce per-feature requirements, contracts, schemas, privacy/security threat scenarios, test plans and release stages in `outputs/`.
7. Run the `prompts/07-independent-qa.md` checklist against the finished documents. Revise until each requirement is traced to an outcome.

## Architecture fixed or already chosen by owner

- React Native + Expo Android application; local Gradle Android distribution selected.
- Better Auth (Google + Apple), managed native tokens, secure cookie sessions for web.
- PostgreSQL; Supabase is interim; production intent is VPS PostgreSQL under ShopSure control, with minimized provider lock-in.
- Read-safe BaaS endpoints may be used where RLS is correct; privileged mutations use protected server-side functions.
- Paynow sandbox; PostHog + GlitchTip; risk-first vertical slices + Kanban.
- Mapping, product search platform, dedicated cache and background processing implementation remain undecided. Do not write them as approved selections.
- Clear distinction between verified working, mock/demo, designed, and proposed functionalities.

## Product invariants

No direct retailer/customer contact, no retailer phone/social/profile exposure or link bypassing ShopSure fulfilment. No order is considered paid just because the client says so; payment status is reconciled server-side. No unapproved/hidden/out-of-stock products in discoverable feed; no cross-tenant data leakage. Pricing/markup, stock, entitlement and order status are server-authoritative. QR redemptions single-use and verified. Customer interests never override explicit privacy opt-out.

## Output quality contract

- Use UK English. Use concise but sufficiently detailed prose. Cite sources with URL + access date and confidence in the `research/source-register.md` document.
- Distinguish observation, inference, proposal and verified code.
- Include Mermaid diagrams where they genuinely clarify, plus textual alternatives.
- Define API inputs/outputs/error semantics, role matrix, data provenance, lifecycle, edge cases, accessibility, loading/empty/offline/error states, telemetry and tests.
- Consider Zimbabwe's connectivity, bandwidth/data expense, mixed Android hardware, payment reliability and real logistics operations.
- Never invent benchmarks or label a target as measured; set explicit measurement plans.
- Do not auto-generate facial similarity, sensitive inferred identity or demographic profiling. Style preferences should be explicitly user-controllable, and photo uploads require consent, deletion controls and moderation.
- Give each document a header: Status, Owner/approver, Updated date, Sources, Dependencies, Open questions.
- End each run with files written, findings, assumptions, blocked items, user decisions requested and next recommended investigation. Never falsely claim implementation/test completion.
