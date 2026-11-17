# ShopSure Production Research Lab

**Purpose:** Produce evidence-backed, independent production specifications for ShopSure, starting with discovery ranking, image-based shopping, outfit commerce, and cross-workspace order reliability. This folder is a documentation workstream, **not** a replacement mobile application and **not** a SHEIN clone.

## How to use in OpenCode

1. Copy the entire `production-research` folder into your existing ShopSure repository. Do not overwrite the current app, backend, root `AGENTS.md`, or existing `.opencode` configuration.
2. Open the ShopSure project in OpenCode. Point it at `production-research/AGENTS.md` and `production-research/prompts/00-master-orchestrator.md`; explicitly ask it to read both.
3. Paste the master prompt from `prompts/00-master-orchestrator.md` into a **planning/research** session. It should inspect the repository read-only before writing research documents **only inside this folder**.
4. After its audit, run the topic prompts in order. Each topic has a deliverable and acceptance gates. Use `prompts/07-independent-qa.md` after every research document.
5. Don't let the research run automatically ship code, run production migrations, provision paid services, modify credentials, or investigate third-party binaries. Those are separate authorizations.

The video inspiring the method was Outskill's *DeepSeek + REA Cloned Claude Code for FREE (Full Build)* (https://youtu.be/ihElfZhR-eI). Available summaries identify a sequence of reconnaissance → `AGENTS.md` → feature inventory → specification → implementation → independent self-check. We adapt it to **publicly observable behaviour and ShopSure-specific product design**, not copying proprietary code, hidden ranking parameters, branding or assets. No full verified video transcript was available when this pack was authored; prompts here are independently written, not quotations.

## Directory map

- `AGENTS.md`: scoped instructions and evidence rules.
- `prompts/`: ready-to-run OpenCode investigations.
- `templates/`: specification scaffolds and an initial design proposal to challenge.
- `research/`: source register and observation protocol.
- `outputs/`: expected documents OpenCode must create based on observed repository and cited evidence.
- `DECISIONS.md`: decisions, unresolved trade-offs and non-negotiable business constraints.
- `ROADMAP.md`: proposed research and implementation gates.

## Evidence statuses

Every statement about another platform or ShopSure implementation must be labelled **Observed** (publicly seen, URL/date), **Documented** (primary documentation), **Inferred** (reasoned hypothesis, not confirmed), **Proposed** (our independent design), or **Verified in ShopSure repo** (file path / code lines / test). Unknowns remain explicit. Never pass a hypothesis off as the competitor's real architecture.

## Non-negotiable ShopSure product facts

- Android-first fashion and product discovery, React Native + Expo.
- Better Auth Google and Apple sign-in; native tokens and secure web cookies, with role-aware authorization.
- PostgreSQL; Supabase interim backend (Data API for permitted reads and secure server functions for critical writes); eventual own-VPS PostgreSQL and portable services.
- Paynow sandbox initially; PostHog product analytics; GlitchTip errors.
- Customer, retailer, deliverer, collection centre, administrator and superadmin roles.
- Retailers and customers **must never get direct contact or direct off-platform booking/referral via ShopSure**. ShopSure mediates commerce, fulfilment and communications.
- ShopSure-managed pickup/shipping and verified handover; admin-configurable customer markup; published products require approval.
- USD/ZiG compatibility where applicable; confirm actual pricing, conversion and settlement rules with project owners rather than assuming them.

## Run contract

- First inspect, then document. Do not redesign or alter working app features merely because a competitor differs.
- User accepts/rejects proposed architecture decisions; the agent does not choose production cloud vendor, search engine, caching solution, map provider or job queue unilaterally.
- Every deliverable includes acceptance criteria, test cases, unknowns, dependency assumptions, rollout/rollback and security/privacy notes.
- Document implementation facts by linkable repository paths; if absent, say **not implemented/unknown**, not `done`.
