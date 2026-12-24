# Release and incident runbook | 24 December 2026

## Last evidenced system

Historical observations from [continuation](../staff-live-continuation.md). Recheck before changing any environment. No new device run or deployment during bridge preparation.

| Item | Recorded identity |
|---|---|
| Phone | Samsung SM-S928N Android 17 arm64, in-place upgrade, original login and app data retained |
| QA | com.shopsure.pilotci, shopsure-pilotci callback, isolated HTTPS service. Keep Investor V2 separate |
| Build | [106](https://github.com/blessingmedia/ShopSure/actions/runs/51405884341) source 036d5fdb05153599f9a62e972502847d8d2b961e, ancestor of feat/studio-looks-discovery 5d77e394 |
| APK SHA-256 | bd59348e574b3baf066b60f669131a606db4ab24de3f47972fc78ac14539cf2e |
| QA signer SHA-256 | fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c |
| API | QA change 590247dc over e5e452f3 over aa09cd78. Record actual running image digest before use. No dashboard deployment in this sprint |
| DB | PG 18.7 isolated QA, backup and rollback rehearsal, apps/api/tools/pilot-promotions.sql and scoped column grant. Last check nine active pilot products, two published looks, zero promotions |
| Tests | [CI](https://github.com/blessingmedia/ShopSure/actions/runs/51405883729) API 84 pass, 2 skipped. Local mobile 208 passing, typecheck and lint passed. [Runtime rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/51367788908) 28 commerce and 25 marketplace. Disposable PG promotion scope, rounding, replay and cart tests |
| Evidence outside Git | Downloads/ShopSure-Looks-QA with ShopSure-QA-106.apk, verified-106.txt, installed-106.txt, results.txt, index.html, Samsung-QA.zip. Earlier ShopSure-Touch-QA and ShopSure-V2-100. Verify files before relying on them. Never upload raw private evidence |

Build 100 retained original 50-unit listing. Separate private listings showed 15 and 75 units. Camera sampling froze a still. 102 covered six tools, guides, pinch, gallery and custom backgrounds, undo/redo and three saves. 103–105 tested draft reversal, published Sunlit three pins and USD 71 Bag, substitution to 57 or second shop total 96 then reversed. Archived private draft and inaccessible public paths including photo. No duplicate publication. 106 cold starts restored both workspaces, six server cities, zero and one-photo guidance, Create and notification refresh. Eight-item preview, single QA top 5% from USD 18 to 17.10 through Deals, Home, detail, Bag and checkout preview. End restored 18. Test Bag lines removed. **No order submitted in this check.** Never use these values as application defaults.

## Reconstruct the source

- Run git worktree list and inspect each branch's status, merge base, unique commits and diff before integrating. The outer landing checkout contains unrelated edits. Snapshot at bridge creation included ShopSure-ui at 11433b1b (presentation), ShopSure-mail 433778be, ShopSure-landing-samsung 6c3c48a5, ShopSure-outfit-ui and ShopSure-trends-editor-ops 7f75da3e, ShopSure-qa-km-shipping fb068555, ShopSure-retailer d4218ca7, ShopSure-trends-editor 78af1c4e and ShopSure-trends-editor-integration 36953bac. These are discovery hints, not a cherry-pick list. Preserve detached and untracked work too.
- Compare integration/pilot-recovery-20261214 to the feature source. Previous merge-tree rehearsal had no conflicts. Repeat against current refs and verify behaviour separately. Record source, lockfile, generated bundle identity, schema revision, grant plan, media store, policy version and runtime digest for every component, including landing, Ops and Control.
- Run npm run typecheck:mobile, npm run lint -w @shopsure/mobile and npm test -w @shopsure/mobile from the monorepo with its locked dependencies. Root npm test covers web and core only. Inspect CI jobs and apps/api/package.json for API and runtime-role suites. Use disposable PG18.7 with verified target and no production credentials. Investigate all skips and rerun Expo dependency checks. Build 100 reported 14 version differences, current status needs recheck.

## R1 | Clean-room rehearsal

The baseline rehearsal on PostgreSQL 18.7 rebuilt two databases from `template0`, replayed numbered migrations without ledger changes, restored an archive into a third database and compared schema and migration checksums. It checked that application tables were empty except for the existing exchange-rate settings singleton, which had no active rate or sync history. The separate seeded runtime-role and fresh marketplace exercises also passed. QA schema and grant parity, actual deployed IDs and media, and off-host recovery still need independent evidence. [GitHub run 51437059692](https://github.com/blessingmedia/ShopSure/actions/runs/51437059692)

### Source inventory for backend readiness review

`106314f52575af7ff2dc4e4f50c227c2030bdf6f` is the current implementation and test checkpoint for owner bootstrap, parcel checkout capture, release recovery and RBZ review. The canonical candidate `3d66262f432dd5ba4a6ba453ba640df059d517eb` was an ancestor at comparison. Obtain the source object IDs with `git rev-parse <commit>:<path>`.

| Component | Source path | Git object |
|---|---|---|
| API, numbered migrations and candidate SQL | `apps/api` | `7b7b2dce9159fc0c2f7cea14ad4692f835c6b2d4` |
| Shared contracts | `packages/core` | `131a2ff170aff311093b27765a506a6b0d8eee2f` |
| Android and iOS | `apps/mobile` | `961cc70c699a50d0e71daee0d2af4ae3ad78c3b7` |
| Operations and Control | `apps/web` | `43dcffc9b11df6a09aafd35e70c42c872145e8eb` |
| Landing | `landing_page` | `5cf62923ac81f84801a9f1804fa81d133bc3d563` |
| Dependencies | `package-lock.json` | `083e23559d59aa3e56dec2ff9d49c7b04ef72d47` |

Record build digests and apply the following checks against the actual rollout candidate separately. Keep 106 on the owner device pending same-release acceptance.

1. Compare authorised schema-only inventories with apps/api/tools, migrations and role tests. Include extensions, functions, views, policies, indexes, constraints, triggers, storage access, jobs, outbox and grants. Review scripts for demo inserts, grants or destructive statements before use. Document dependency order and checksums. Do not replay all SQL files alphabetically.
2. Provision an empty disposable target with separate migration and least-privilege runtime identities. Rebuild from reviewed versioned scripts. Rehearse upgrades separately. Test repeatability, runtime reads and writes, forbidden access and rollback. Compare effective privileges and row visibility, not only table names.
3. Allowlist only reviewed reference definitions such as currency metadata and taxonomy. Owner must approve actual rates, fees, centres, service areas, operator identity and rules. No QA accounts, sessions, staff, orders, products, pictures, samples, invitations, secrets, notification history or business transactions. Use fresh private storage and keys. Seed no default passwords. Check zero counts before bootstrap. Validate helpful empty states without generating fake offers.
4. Rehearse owner invitation then Ops, employee and retailer lifecycle with isolated identities. Prove different scopes on the same records. Start a second pristine environment for actual cutover. Keep rehearsal records out of it.
5. Prove encrypted off-host backup and restricted restore into a separate target. Record recovery time, restore point, dependency versions, row and constraint reconciliation, media retrieval, who can recover and how keys are recovered privately. Agree loss and downtime limits. Missing proof blocks release.

### First-owner bootstrap rehearsal

The isolated candidate adds `apps/api/tools/staff-owner-bootstrap.sql` after the numbered migrations. It uses a provisioning identity and a private owner console. The API runtime receives no bootstrap grants. With the candidate table present, the regular provisioning CLI refuses direct staff creation. Keep the owner, Ops and worker invitation lifecycle separate from fixture provisioning.

On a target approved for this action, first verify the owner’s identity and address out of band. With public signup closed, the operator supplies `PROVISION_EMAIL` through protected input and runs `node apps/api/src/bootstrap-owner.js issue` in the private terminal. The operator hands the 15-minute code to the verified owner over the approved channel. The owner supplies `PROVISION_EMAIL`, `PROVISION_NAME`, `PROVISION_PASSWORD` and `PROVISION_BOOTSTRAP_CODE` through protected input and runs `node apps/api/src/bootstrap-owner.js redeem`. Use `node apps/api/src/bootstrap-owner.js revoke` for a pending invitation that must be withdrawn. Keep codes and passwords out of histories, transcripts and deployment settings.

Activation commits the Better Auth credential, Superadmin membership, audit event and consumed marker together. Verify exactly one activated owner, a single audit event and no bootstrap session. Verify the owner can enter Control and invite a scoped Ops identity before enabling other access. For a rollback rehearsal, restore a copy into a separate target and confirm the same membership, audit event and consumed bootstrap marker. Retain the marker across rollback to prevent another first-owner activation. The isolated archive rehearsal passed. An independently stored production recovery copy and the connected owner and Ops acceptance remain open. [PG18.7 owner restore](https://github.com/blessingmedia/ShopSure/actions/runs/51443579058)

## Q2 | Same-release acceptance

Capture CAT and UTC time, test ID, role and scope, expected and actual state, build and signer, API version, redacted request ID, DB assertion, screenshot, cleanup and reviewer. Use real routes and controlled inboxes only under approval. Compare reference and observed screenshots at matching scale. Keep private identifiers off Git and Linear.

The isolated workflow built a test-signed `com.shopsure.pilotci` x86_64 APK, version code `2`, from `e65c81ba1bb046604cff5d0cab32fea51c759843`. The loopback fixture API runs at `http://127.0.0.1:38417`. Verified APK SHA-256 `dcd128721e975d85a2186f610e974f286e38db30207e6c3feb36781863a32bbd` and signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. The Android source tree matches the implementation checkpoint above. Smoke source `71313ff4` passed the emulator replay against PG18.7 after switching to the visible Welcome sign-in action. [Isolated APK build](https://github.com/blessingmedia/ShopSure/actions/runs/51443826336) · [Passing emulator replay](https://github.com/blessingmedia/ShopSure/actions/runs/51448050133)

On 24 December 2026, the isolated Android workflow built signed physical Samsung ARM64 build `111` from `a9f812bb4f5507fc828c7c7efdae2a4b60cd4741` (package `com.shopsure.pilotci.acceptance`, scheme `shopsure-acceptance`, loopback API `http://127.0.0.1:38417`, Google Sign-In off). Verified APK SHA-256 `6674dbff76ac23e2f673ba7f284e90d5a32311b0e126ff0de96976ca2d0991f9` and signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. On Samsung SM-S928N, cold start showed the connection-error recovery screen and Retry returned to it because execution policy blocked launching the matching local API. Both workspace bundles rendered offline recovery in Chrome, and disposable PG18.7 ran clean migrations with zero products, orders and demo orders. No synthetic order was placed. Separate baseline `com.shopsure.pilotci` build `106` (SHA-256 `bd59348e574b3baf066b60f669131a606db4ab24de3f47972fc78ac14539cf2e`) remained installed untouched. [Build 111 artifact](https://github.com/blessingmedia/ShopSure/actions/runs/51524704650) · [CI](https://github.com/blessingmedia/ShopSure/actions/runs/51525636962) · [PG18.7](https://github.com/blessingmedia/ShopSure/actions/runs/51524695045)

### Existing QA 106 screenshot labels and handover audit (24 December 2026)

- **`shopsure-human-106/03-shop.png`, `04-product.png`, `05-size-guide.png` (`Red T-Shirt`, US$2.00):** All three gallery photos show a woven straw tote bag with brown leather handles and corners alongside three colour swatches (red/burgundy, black, brown), sizes `L`/`XL`, and size guide measurements (`L`: Chest 40 cm, Length 60 cm; `XL`: Not supplied). Confirmed QA catalogue record/media mismatch (DR-208); left unchanged for coordinator record remediation and re-verification.
- **`shopsure-human-106/06-ivory.png` (`QA sample | Ivory button-front shirt`, US$11.00):** Three accurate front/back/angled views with horizontal colour-swatch overflow (7 visible, 8th peeking).
- **DR-208 source hardening:** Integrated `24cecaf7` in `b275a2e1` with support for the base Trends schema before the editor archive column. Public outfit detail, photos and saves exclude archived looks. A stale pin falls back to the listed product's cover. The local PG18.7 suite passed 26 checks and the focused catalogue, search, Studio and fixture mail suite passed 18. A read-only recheck of the hosted QA Red T-Shirt gallery confirmed the three woven-tote photos against the L/XL listing. An authorized catalogue correction using approved photos and signed-device verification remain open. [PG18.7 workflow](https://github.com/blessingmedia/ShopSure/actions/runs/51528871121)
- **Email and policy handover:** Transactional mail checks used fixtures. Live inbox delivery and authentication, bounce handling and Operations retry visibility remain open. Current mail and landing routes use `/terms` and `/privacy`. Mobile and staff policy links, approved canonical routes and consent receipts remain in L1/L2 under the [draft policy register](POLICIES.md).
- **Documentation link check:** Verified `HANDOFF.md` and all six files under `docs/launch/*.md` — `0` broken relative links and `0` broken anchor links. All release gates remain **NO-GO**.

- On separate authorised device or profile exercise fresh start, decline permissions, screen reader, large text, both themes, slow link, guest to account, interrupted verification, reset and deletion. Never wipe the owner's phone. Preserve drafts on back and retry. Check true sign-out does not expose another user's state.
- Studio must explain three accurate views before intake, support adding missing views in place, prevent duplicate publication and recover after process death. Check camera denial, segmentation failure, gesture bounds, saved crop and all ten Add Outfit references. Test stale edits on two devices.
- Verify Shop and Trends refresh changes order without duplicates or blanking loaded pages. Home uses up to three distinct active eligible deals, no fake sale labels when empty. Test one, two, four, expiry, reduced motion and TalkBack. Check original price, percentage, variants, colour overflow, purchase CTA, Bag, quote and recorded order against the same API.
- Follow one authorised isolated order through staff, retailer, courier, centre, customer and Ops, then direct route. Run [failure scenarios](OPERATIONS.md). Verify inbox, notifications, audit, reports and denied cross-role requests. Restore test discounts and remove only owned disposable lines. Report unresolved discrepancies.

## R2–R3 | Approval and recovery

### 24 December candidate artifacts

| Component | Identity and status |
|---|---|
| Samsung QA | Build 112, source `27594b10eded9ab190dfd8ba42e20779a67349bd`, Android test signer and acceptance package. [Build plus metadata](https://github.com/blessingmedia/ShopSure/actions/runs/51534642497). Physical initial role and shopping settings verified after clearing acceptance app data. |
| QA API | Source `a2869136af4524f9849c335c66e1b47c77ad0b77`. Runtime image ID `sha256:0e45922c2086a6de5254beedffc4e00bd375dea564c158ae4878aa4e38899d69`. Runs only on the existing QA service. QA migration ledger through `011`. |
| QA staff bundles | Both built from `a2869136` against the QA origin. [Operations and Control artifacts](https://github.com/blessingmedia/ShopSure/actions/runs/51535188539). Existing hosted bundles use the same QA API. Authenticated browser qualification remains open. |
| Production Operations bundle | Source `9262c39429b38aa47012908306c51725572511ca`. `ShopSure-production-operator-9262c394.zip` SHA-256 `4669078369554bca799d5413fb794132c8d5dee709fff8a37827c310cedf9d5f`. Built for `ops-admin.shopsure.co.zw` and `api.shopsure.co.zw`. |
| Production Control bundle | Same source. `ShopSure-production-control-9262c394.zip` SHA-256 `784131ccb8411bffccd5267b24c288ffb51efd07c471ab637737c843fd1d4fd8`. Built for `control.shopsure.co.zw` and `api.shopsure.co.zw`. |
| API image archive | `ShopSure-API-a2869136.tar.gz` SHA-256 `fcf052b91acccd1acd1c1b193323455de902125a1c70d38f8cd2e2b021b6f653`. Verified the transfer and image manifest. The same image is live in QA. Production use requires the approved migrations, grants and reviewed runtime configuration. |
| Production Android AAB | Owner supplied intended package `com.shopsure.app` and initial version code `1`. The local config resolves both with the `shopsure` callback and `https://api.shopsure.co.zw`. Play registration, version history, Expo project and approved upload signer require verification before build. The production build guard rejects both QA and live Google sign-in flags for this qualification. |

Both production staff archives are local to the owner PC under `Downloads/ShopSure-Main-House-20261224`. Their builds used the production Turnstile widget scoped to both staff domains. The candidate lockfile SHA-256 is `40bfd47c68138282653b6a6b27076a33476e437c475fb6ee89e0d5d8e4924b16`. The [current continuation](../staff-live-continuation.md#24-december---https-qa-and-release-identity) records deployment, clean recovery evidence and the production migration gap.

Record exact target, reviewed changes, backup evidence, rollback point, operator, reviewer, time window, stop criteria and written owner approval per migration, grant, deploy and release. Prior approval covered isolated QA only. Keep payments paused. Do not invite real users without authority.

Check apps/mobile/app.config.js, app.json and eas.json. Verify EXPO_PUBLIC_API_URL, SHOPSURE_PLAY_PACKAGE, SHOPSURE_PLAY_VERSION_CODE, registered signing custody, production callback and update channel in approved environment. Reject demo defaults, QA origins and test signers. Verify signed AAB contents, version increase, permissions, privacy and deletion links, store disclosures, testing eligibility and actual review status. Record internal track outcome before any wider approval. Do not promise a review date.

Stop for any access leak, lost custody, duplicate write, incorrect totals, failed recovery or incompatible client. Freeze affected writes, retain audit and correlation IDs, notify authorised operator, reconcile in-flight operations and queues. For QA promotions end active discounts before reverting service. Old clients lack the required snapshot revision. Prefer compatible rollback or forward repair. Never restore over later legitimate transactions without reconciliation and explicit approval. Retest affected roles and document incident, resolution and prevention.

**Owner pack** must include signed artefact hashes and source map, environment and account ownership register without secrets, access recovery contacts, deployment and restore proof, role walkthroughs, known risks, policy versions, charge status, incident procedures and next review date. Keep a dated go/no-go decision with actual approvers.
