<!-- BEGIN:reui-agent-rules -->
## ReUI design rules (every UI edit, follow-ups included)

This project uses an existing design system: ReUI on shadcn/ui. Keep its look. Generic frontend advice (vary fonts or themes, gradients, page-load or staggered reveals, "2-3 intentional motions", Framer Motion) does not apply here, and other design skills lose where they disagree.

1. Use installed components first (`components/ui`, `components/reui`): tables `data-grid`, filtering `filters`, boards `kanban`, modals `Dialog` or `AlertDialog`, toasts `sonner`. Never set height, radius, padding, shadow or motion on them; use `size`, `variant`, `spacing`.
2. Color: semantic tokens. State: `<Badge variant="success-light">` from `@/components/reui/badge` at default size, or Alert variants. Raw palette only for categorical identity, with its `dark:` pair.
3. Spacing: `gap-*` on the parent: `gap-1` to `gap-2` in a row, `gap-3` to `gap-4` between groups, `gap-6` to `gap-8` between sections. Type: `text-sm` body, `text-xs` meta, nothing smaller; never resize FrameTitle or CardTitle.
4. Motion: installed parts already animate; never retime them. Yours: hover `transition-colors`; reveal `duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]`; transform and opacity only; never `transition-all`, bounce, or a stagger on table rows or lists of 20+; at most 1 entrance per view; `MotionConfig reducedMotion="user"` plus `motion-reduce:`.
5. Every data region: empty state with an action, `Skeleton` loading, inline error with Retry.
6. Before UI code, write the plan from `.agents/skills/reui/SKILL.md` in your reply. Before you finish, run its self-check on the files you changed and fix every hit (2 rounds at most). Full rules: `.agents/skills/reui/SKILL.md`. If that folder is missing, call the `reui` MCP tool `get_agent_skill`.

Managed by the ReUI installer. Edits between the markers are replaced on the next run.
<!-- END:reui-agent-rules -->

## Storefront and staff acceptance

- Home Hot Deals rotates while Shop is active with reduced motion and screen-reader support. Keep its pause button and navigation controls out of the layout. Product colour choices are circular swatches from real variant records. Reveal names on selection or long press, support wrapping, and give every swatch an accessible name.
- Use the latest `feat/mobile-ui-refinement` Expo Screen Lab and prototype as
  the visual reference for connected mobile screens. Retain the approved
  layout in shopping, Categories, Bag, Me, product detail and image search.
  Carry presentation across selectively and keep the server authoritative.
- Each published product needs at least three distinct, accurate photos.
  Prefer front, back and side or on-mannequin views. In isolated QA, identify
  synthetic mockups as such. Only offer colours and sizes with real variant
  records. Exercise three-colour and overflow cases in acceptance.
- Product detail keeps one sticky purchase button. A confirmed addition replaces
  Add to bag with outlined View Bag. Use an underlined Size guide beside the
  size heading, a bottom drawer with supplied measurements, and the product
  description directly under sizes.
- Show transient action confirmation in toasts. Keep recoverable failures
  and their retry actions near the affected region. Keep rate freshness in
  currency details. Skeletons mirror content. Load catalogue pages on scroll,
  retain loaded items through failures and label the end of the list. Hot Deals
  shows up to three ranked eligible products and respects reduced motion.
- Me shows signed-in identity and the current retailer application state.
  Apply, status and Studio entry follow the server lifecycle. Verify customer,
  retailer and staff views together.
- Staff dashboards start with operational KPIs and keep management tables in
  their own workspace. Test-only records and controls belong in isolated
  testing surfaces. Staff catalogue actions must reflect actual privileges.
  Verify catalogue, checkout, notifications and role handoffs on the same
  signed Samsung build and record evidence in Linear.

## ShopSure engineering contract

ShopSure is one monorepo: React Native/Expo (Android and iOS), React/Vite
Operations and Control workspaces, shared contracts, Hono and Better Auth,
and PostgreSQL 18.7. Connected functionality and isolated acceptance exist;
real-user pilot and production qualification remain NO-GO. Demo/test states
must be explicit; never invent signups, revenue, payments or successful writes.

- Canonical candidate: `integration/pilot-recovery-20261214`. Do not advance
  `main` until candidate qualification, deployment/protection review and
  explicit owner authorization. No force-push or remote branch deletion.
- Treat the owner demo installed on Samsung as the working demo baseline. Pin the APK, source, signer, API and evidence in the continuation. Develop from that exact checkpoint on a feature branch or separate worktree. Replace the baseline only after the signed in-place upgrade and connected checks.
- Target permanent worktrees under the existing aiDo development parent:
  `ShopSure` (full engineering) and `ShopSure-ui` (linked worktree,
  `feat/mobile-ui-refinement`). Preserve unrelated changes and unique work;
  the current physical consolidation is not yet complete.
- Engineering owns authorization, data, integrations, contracts and functional
  wiring; frontend refinement owns presentation. Sync at checked functional
  milestones. Preserve green customer, blue Studio, Orders/collection codes,
  accessible light/dark, no Shop delivery banner, Me delivery preferences,
  self-purchase default and scoped alternate-recipient snapshot. All commerce
  remains mediated by ShopSure; no direct customer–retailer contact.
- QA identity target: `com.shopsure.pilotci` with its authorized test signer
  and increasing versionCode; retain accepted Investor V2 separately. Verify
  backend origin, callback scheme, signing and source before any in-place
  upgrade. Google Sign-In remains gated under DR-214; Apple deferred. Android
  and iOS support and Google Play publication are required, subject to gates.
- Read [engineering loop](docs/engineering-loop.md), [current continuation](docs/staff-live-continuation.md)
  and the existing [Linear project](https://linear.app/docbennyt/project/shopsure-c82de49dcc7f)
  and contracts. Apply `.agents/skills/github-checkpoint/SKILL.md` for every
  coding task. Use focused tests, independent security review as required,
  exact PostgreSQL/device/deployment evidence, scoped commits/pushes and
  issue-specific Linear updates. Use existing code and skills first.
- Use the [production skill arsenal](docs/codex-production-skill-arsenal.md) to
  choose relevant project skills. ShopSure role, release, and UI contracts
  take precedence over vendor examples.
- Access Linear only through its connector, using the linked Dr BennyT
  workspace. Keep Linear work out of browser and computer automation.
- No secrets, private identity records, signing keys, backups or runtime
  configuration in public Git. No destructive cleanup before preservation
  and consolidated approval; no broad recursive Git clean. No production DDL,
  grants, deployment, public rollout, payments or other provider substitution
  without exact approval. Paynow remains paused. No bypass of sandbox or
  permissions. Record unavailable gates and proceed with independent work.

## Mobile commerce
- Follow SPEC.md. Use FlashList for product grids and expo-image with disk caching and stored BlurHash placeholders. Keep server photo keys on bag lines.
- Resolve SKU stock, prices, discounts, conversion and currency formatting on the server. Confirm orders with idempotency keys.
- Flag native dependencies before adding them and rebuild the dev client or Gradle app when native code changes.
- Run npm run typecheck:mobile, npm test -w @shopsure/mobile, npm test -w @shopsure/api and (in apps/mobile) npx expo-doctor. Run adb devices and adb reverse tcp:8081 tcp:8081 before device smoke checks.
- Review session storage, authorization, payment callbacks and public configuration separately.

## ShopSure local continuity

Read [HANDOFF.md](HANDOFF.md) and [the shared task board](docs/launch/TASKS.md) before changing code. On the owner PC use the feature worktree identified there for the latest board. Claim a scoped task, preserve other work and record verified results and remaining gaps at every checkpoint. Keep the local bridge usable without Linear. A QA milestone never authorises production.
