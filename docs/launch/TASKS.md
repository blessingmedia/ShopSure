# Living work board | 23 Dec 2026 CAT

Read [start](../../HANDOFF.md) first. This is the local source of truth. No production acceptance yet. Target 24 Dec is conditional. P0 means block the affected launch path until proven or explicitly removed and disabled. P1 means owner priority for handover, confirm whether launch blocking. These priorities are proposed sequencing. No silent scope cuts.

## Working agreement

- One coordinator serialises board edits in the source worktree. Before starting replace OPEN with CLAIMED and enter agent, branch, files, CAT timestamp and next check. In separate clones send the coordinator the same claim before touching shared files. Recheck current diff and latest claims. Ask before taking over a stale claim. Do not rewrite another agent's work.
- States OPEN → CLAIMED → REVIEW → VERIFIED (scoped) → DONE. BLOCKED needs reason, who can unblock and an independent next step. For partial success split out the done slice and keep the remainder open. On regression reopen with failing evidence. Move finished rows to history, leave no completed work among next actions.
- Completion entry format | ID | date CAT | agent and reviewer | branch and SHA | changed paths | environment and device | command or real steps and observed result | evidence location | rollback | remaining risk | Linear receipt or pending |. Never paste secrets or customer data. Commit code first then evidence so the SHA is stable. Update the continuation and root snapshot after reconciliation. A local test cannot close a production gate.
- Before mirroring to the outer folder compare each destination to the last mirrored Git blob using git show <previous-bridge-commit>:<path> and a text diff. Stop on independent edits and reconcile manually. Mirror HANDOFF.md and docs/launch only. Retain local AGENTS.md additions. Log the last mirrored SHA outside tracked files. Check hashes after copying. No mass checkout.
- Claims at creation • none. The following roles are lanes, not assigned personnel.

## Completed history

| ID | Status and scope | Evidence |
|---|---|---|
| B0 | DONE historical isolated demo shared API, seed, scoped pickup and demo release only | DR-180 through 183. Requalify production permissions |
| B100 | DONE signed Studio product and stock QA including sampling and restart | 75de6639 and earlier builds, 178 tests |
| B102 | DONE touch editor, backgrounds and private three-view round trip | 0ce98b68, follow-up e01ae05b, 183 tests |
| B103–105 | DONE scoped promotion reversal, discovery refresh, outfits, archive and Bag | b5cac7fe, ef62df4d, build 105 run in continuation |
| B106 | DONE installed upgrade, workspace retention, counts and promotion quote reversal | 036d5fdb, DR-218, [evidence](RELEASE.md) |
| D1 | DONE local launch bridge and first policy drafts, Linear QA milestone | 23 Dec documentation only. See [mapping](LINEAR.md). Legal approval remains L1 |
| R1 rehearsal | DONE for unseeded numbered migrations, replay, archive restore and source inventory | `eb33bf8b`, [PG18.7 run](https://github.com/blessingmedia/ShopSure/actions/runs/51437059692), [source IDs](RELEASE.md#source-inventory-for-backend-readiness-review) |
| A1 cancellation | VERIFIED for the isolated API and restricted database | `9f8349e3`, [PG18.7 run](https://github.com/blessingmedia/ShopSure/actions/runs/51438086405). Independent review and connected staff acceptance remain in A1 |
| S1 mapping | DONE for current order, stock, fulfilment and prototype contract review | [Mapping and database acceptance cases](OPERATIONS.md#s1-source-mapping-for-schema-review). Schema and transaction tests remain open |
| Q2 device baseline | VERIFIED on signed Samsung 106 for Shop, Bag, checkout preview and approved Studio with existing orders | [23 Dec tap-through](../staff-live-continuation.md#23-december---samsung-tap-through-and-courier-shift-close). Same-release cross-role acceptance remains open |
| A2 shift close | VERIFIED in restricted PostgreSQL and native component tests | `a50d72fd` and `d50c8fbf`. [PG18.7 run](https://github.com/blessingmedia/ShopSure/actions/runs/51440886667) |

## Remaining work only

| ID | State | Lane and dependency | Exit test or next deliverable | DR |
|---|---|---|---|---|
| R1 | OPEN P0 | Integrator first | Compare authorized QA schema, effective grants, media, API and dashboard deployment IDs to the clean baseline. Rehearse off-host recovery | 195,206 |
| A1 | OPEN P0 | Identity in parallel | Review and verify pending invite cancellation on the connected staff environment. Bootstrap first Superadmin securely on clean DB and verify Ops recovery, last admin and staff permission lifecycle | 189,193 |
| A2 | OPEN P0 | Identity after A1 | Invite-only deliverer and centre employee, location assignment, shift start/end, revoke during pending work, no shared sign-ins | 188,219 |
| S1 | OPEN P0 | Fulfilment schema with R1 | Implement normalized fulfilment and parcel allocation, route snapshot, custody receipt and scoped replay from the source mapping. Prove database constraints and races | 184,219 |
| S2 | OPEN P0 | Fulfilment after S1,A2 | Retailer packing, inspection and acknowledgment, stock once, courier manifest, partial offload and audit on Ops | 186,219 |
| S3 | OPEN P0 | Release after S2 | All shops ready and one-use customer QR, alternate recipient, direct delivery mode, two concurrent scanners and failed final scan | 183 historical,219 |
| S4 | OPEN P0 | Reliability with S2,S3 | Kill and restart on every handoff, loss before and after commit, stale shift, reconciliation queue, no duplicate transfer | 198,203,219 |
| M1 | OPEN P0 | Customer mobile | Fresh install on separate device, guest and account transitions, Bag merge once, onboarding skip/back/restore, reset, sign-out, deletion, accessible error recovery | 199,201,205,217 |
| M2 | OPEN P0 | Studio and staff | Submit real QA retailer documents, rejection/retry/approval and permission refresh. Validate multiple accurate photos, draft replay, staff CRUD, variants and moderation to public visibility | 185,187,207,208 |
| M3 | OPEN P0 | Discovery and media | Multiple active deals, storewide preview/apply/end in authorised disposable environment, stale edits, refresh and expiry. Publish unique approved QA look, verify rights, pins, archive, sharing and privacy across roles | 191,202,208 |
| M4 | OPEN P0 | Checkout after C1 | Quote and order self and alternate, address/rate expiry, unavailable stock, reservations, cancellation and order history. Confirm server payment gate via UI, deep links and direct API | 186,204,209 |
| C1 | OPEN P1 | Pricing contract before M4 | Owner rules for bulk and repeat discounts, promotion stacking and refunds. Verify boundaries and audit on quote, order and invoice. Disabled until configured | 220 |
| C2 | OPEN P0 | Finance after C1 | Retailer application and customer order invoices, credit and void history, scoped PDF, reconciliation. Confirm issuer, tax and no-money states | 220,204 |
| O1 | OPEN P0 | Ops and Control | Live scoped KPIs, health, audit, centre and delivery policy, currency changes, stale fallback and dual-session conflict tests | 190,192,193,213,222 |
| O2 | OPEN P1 | Reports after O1,C2 | Period PDF reconciles to database with zero activity, refunds and mixed currencies. Test download expiry, denied scope and exports audit | 222 |
| L1 | BLOCKED P0 | Owner and counsel | Fill [draft register](POLICIES.md), settle legal identity, lawful processing, charges, retention, liability and support. Meanwhile implement version registry locally | 221 |
| L2 | OPEN P0 | Web and mobile with L1 | Public legal hub and correct in-flow links, optional consent separated, immutable receipts, cached version mismatch and refusal tests. Publication requires approval | 221 |
| E1 | OPEN P0 | Mail and messaging | Qualify domain, inbox delivery and retries for signup, recovery, invitations, retailer decisions, order and receipt. Accessible feedback on web and phone. No unauthorised sends | 197,200,217 |
| E2 | OPEN P1 | Engagement after L2,E1 | Build consent, opt-out, lead source, suppression and campaign preview. Owner to confirm broadcast timing and processor. Dry run only | 221,223 |
| Q1 | OPEN P0 | Independent review after integration | Role isolation, private media, load, weak network, pagination, telemetry redaction, no dead or demo routes. Resolve high and critical findings, document retest | 191,194,198,203,206,210 |
| Q2 | OPEN P0 | One QA driver after Q1 | Same signed release, dashboards, inbox, API and independent DB evidence across every role. Test new courier shift guard, clean onboarding and guest transitions on the candidate. Resolve catalogue photo mismatch | 196,202,211,217 |
| R2 | BLOCKED P0 | Owner after R1,Q2,L1 | Record sign-offs and exact infrastructure approval. Clean provision, owner-controlled invitations, recovery verification and supervised cutover only within approval | 195,211 |
| R3 | BLOCKED P0 | Release after R2 | Confirm package and signing ownership, signed AAB and disclosures, track entitlement and review status. Explicit authorisation per submission and rollout | 215 |

## Held and decisions

- **HOLD** Paynow merchant account and exact approval outstanding. Preserve interfaces and denial tests. No alternate provider, charges, manual paid flags or simulated revenue. Owner must decide what ordering is allowed meanwhile. Safest default is browse and quote only in production until approved. QA no-money orders remain isolated.
- **EXPANSION** Shop by Image freemium DR-223, GPS tracking and Apple sign-in. Preserve prototype assets. No promise of Premium access. GPS quotes and priority delivery are separate owner decisions. No GPS needed for custody.
- **SEPARATE** Google sign-in DR-214 stays gated. iOS DR-216 remains required separately. DR-212 business value, optional product decisions and ROI require owner review. Campaign sending and AI are pending decisions. No assumption that all these are Android launch blockers.
- **OWNER QUEUE** Decide operating entities, jurisdiction review, support, collection sites and hours, route modes, hold deadlines, missing parcels, return cost handling, rate approver and expiry, invoice triggers, fee schedule, eligible order history and discount caps, pilot audience, store identity and incident contacts. Record each decision with date, scope, owner and superseded rule. Never hardcode an example.

## Checkpoint log

| Date CAT | ID | Result | Next |
|---|---|---|---|
| 23 Dec 2026 | D1 | Codex on feat/studio-looks-discovery verified the downloaded 106 APK SHA-256 against the continuation, 55 changed paths, 44 connector issues and relative links. No new application tests or runtime changes. Find this commit with git log -1 --diff-filter=A -- HANDOFF.md | Integrator claims R1. C1 must settle a disabled-by-default contract for M4 even if tiers are deferred. |
| 23 Dec 2026 | R1 rehearsal | Codex on `feat/backend-launch-readiness` at `eb33bf8b` added the runtime workflow check and `.github/scripts/assert-clean-migration.sql`. Two pristine PG18.7 databases and one restore matched their schema and ledger. Branch rollback is a revert of the workflow and assertion. | R1 needs authorized QA schema and grants comparison, deployed artifact IDs and off-host recovery evidence. DR-195 receipt `4a6eff7b-e9f2-4eb0-a8d3-e73bfed368f6`. |
| 23 Dec 2026 | A1 cancellation | Codex claimed the API and integration test slice at 23:01 CAT. Control may cancel a pending invite. Operations may cancel its own pending worker invite. `d945324e` and `9f8349e3` update `app.js`, `staff-invitations.js` and `commerce.integration.test.js`. Restricted PG18.7 passed 29 commerce and 25 marketplace tests, including cancellation versus redemption. Revert the two API commits to remove the endpoint. | Independent access review and connected staff acceptance are pending. Bootstrap, recovery and active staff revocation remain in A1/A2. DR-189 receipt `561fec13-6e8e-4ddf-b610-0acc8f5c14ed`. |
| 23 Dec 2026 | S1 mapping | Codex claimed the contract mapping at 23:04 CAT. Compared checkout, fulfilment and Studio sources with courier and centre prototype contracts. The installed APK hash matched the preserved build 106 artifact. The mapping in `OPERATIONS.md` can be reverted independently. | Implement parcel allocation and custody receipt on isolated PostgreSQL first. Keep role onboarding in A2 and Ops management in O1. DR-219 receipt `c50f1450-71a4-4c92-b55d-24b722c03244`. |
| 23 Dec 2026 | Readiness import | Merged Helium's five local commits with history preserved in `82d8f242`. Formatting checkpoint `9980b9e5` passed full CI and PG18.7. Ran 19 focused API checks and 83 focused native checks, including the previously timed-out marketplace suite. | Connected guest Bag merge, owner-approved policy versions and real inbox delivery remain open. |
| 23 Dec 2026 | Q2 device baseline | Codex tapped through signed build 106 on the physical Samsung with the existing synthetic seller session. Reached a Harare quote of US$11.00 with the no-payment notice. Exited before confirmation, removed the test line, verified the empty Bag and opened approved Studio and its existing order queue. | Q2 remains open. The latest source needs separate signed acceptance. DR-202 receipt `6744bd15-92d7-4ebd-8e37-89e3aa33a441`. Red T-Shirt photo mismatch DR-208 receipt `a02eb772-c502-49f9-a19c-0935a4183374`. |
| 23 Dec 2026 | A2 shift close | `a50d72fd` and `d50c8fbf` update `staff-shifts.js`, the fresh marketplace integration test and the native fulfilment screen and test. PG18.7 confirmed an assigned or in-transit order blocks courier shift close. An employee can end a shift while the centre retains custody. Three native component tests passed. Revert both commits to remove this behavior. | Independent review, signed acceptance, reassigning pending work and parcel custody remain open. DR-219 receipt `9d4bc706-8676-486c-b241-6f71bcd5b0da`. |
