# ShopSure engineering loop

Pilot target 15 December 2026; handover target 24 December. Dates are not release
authorization. Read the [Linear project and contracts](https://linear.app/docbennyt/project/shopsure-c82de49dcc7f)
and [current continuation](staff-live-continuation.md). Preserve the accepted
Investor release and all unique work.

## Worktrees and identity

- One repository; target two permanent linked worktrees in aiDo: ShopSure
  (engineering, `integration/pilot-recovery-20261214` until explicitly approved
  promotion to main) and ShopSure-ui (`feat/mobile-ui-refinement`).
- Inventory Git identities, dirty/ignored/untracked work, unique commits,
  private configuration and evidence before any switch or retirement.
  Review ancestry and patch equivalence. Preserve remote reviewed checkpoints
  and private material separately. No reset, force-push or remote branch
  deletion; cleanup requires exact reviewed inventory, preservation and owner
  approval. Never remove a required checkout or running service.
- One primary engineering coordinator; use existing skills and temporary
  worktrees only for a bounded need. Independent review of security-sensitive
  changes is mandatory. Security-audit code execution requires its prescribed
  enforced isolation; otherwise mark needs-validation, do not claim a full audit.
- Canonical isolated Android QA target is `com.shopsure.pilotci` with its authorized
  stable signer, monotonically increasing versionCode and traceable source,
  backend and APK identity. Qualify the HTTPS test origin, distinct callback
  scheme and matching provider registration before Google tests. In-place
  upgrade only after verification; preserve data and accepted Investor V2.
  Never conflate QA with Google Play signing. Support Android and iOS; separate
  store, rollout and uninstall approvals.

## Iteration

1. Verify exact branch, source, dependencies, API/DB/deployment revision, device
   package, signer and origin. Select one incomplete Linear acceptance packet;
   capture role boundaries, journey, recovery, evidence and release gates.
2. Reproduce actual behavior. Add focused failing regression where applicable,
   implement smallest complete fix, verify targeted tests then relevant integrated
   tests. Keep source reviews independent for authorization, identity, money,
   privacy, concurrency and recovery. Use public competitor research only
   when actionable (at most five findings; no private APIs or copied assets).
3. Verify restricted PostgreSQL 18.7 with synthetic fixtures and independent
   state/audit checks, negative scopes, retry/concurrency, restore where relevant;
   verify actual installed Android user flow. Distinguish synthetic/API, connected
   device, hosted staff and production acceptance. No old acceptance transfer
   except exact source, artifact and environment equivalence.
4. Commit and push coherent reviewed changes. Verify remote exact commit; record
   test runs, review, deployment/rollback references, APK/source/signer/origin,
   limitations and next executable action in the existing continuation and
   Linear issue. If permissions/access fail, record precise blocker and continue
   independent tasks rather than fabricate evidence.
5. At a functional milestone sync frontend from qualified engineering using
   selective reviewed changes, not blind merges. Apply ReUI managed rules for
   UI edits; verify supported flows, themes, accessibility, error/empty/loading
   and correct authorization; integrate only better presentation. Build and
   install the next canonical signed QA APK in place; repeat focused and
   connected checks.
6. Resume next issue in the dependency queue: DR-184 wrong-centre and
   unauthorized assignment and connected acceptance, then DR-194; safe DR-214
   qualification in parallel when staff login blocks. DR-195/210/204/211
   safety gates apply throughout; DR-202 records connected device evidence.

No production migrations, grants, release changes, payment/provider activation,
public rollout, or destructive cleanup without established approvals. Paynow
paused; no fallback provider. Google gated; Apple deferred. NO-GO until exact
release gates pass.
