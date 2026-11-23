# Staff dashboard live data checkpoint

**Date:** 2026-11-23 (Africa/Harare)

The deployed Operations and Control Pages bundles target the same Easypanel ShopSure API. The Operations bundle reads orders from `GET /api/orders`. The Staff invitations screen displayed a static message and the deployed source has no invitations endpoint. The API readiness endpoint returned 200. Anonymous probes of orders and audit returned 401; these probes did not verify a staff session.

Read-only DbGate queries verified `shopsure_db` on PostgreSQL 18.7, writable primary: 0 orders, 1 retailer, 1 pickup site, 0 administrator memberships, 1 superadmin membership and 3 audit events. `ss_next` is absent. Zero orders are consistent with the empty Operations overview. No demo commerce records were inserted. Real Operations admin sign-in needs an owner-approved admin account.

This candidate adds read-only retailer and pickup site directories for administrators and a role assignment summary for superadministrators. Existing order, audit, account and session endpoints stay in place. The directories return at most 100 records; the role summary reports grouped assignment counts. Unimplemented routes, including invitations and partner approvals, are excluded from live navigation until their workflows are backed by real data and permissions.

Staff workspace routing is aligned on both sides: admin, retailer and pickup operator use Operations; superadmin uses Control. The Better Auth tables and session configuration are unchanged. Coordinate the API and both Pages deployments so a client with the old workspace mapping is not left running against the new server mapping.

Verification: both Vite workspace builds passed. Four targeted Chromium Playwright cases passed against mocked API responses (workspace handoff and navigation in both variants). The API commerce integration suite passed on a fresh loopback PostgreSQL 18.7 database with synthetic data and a stubbed Paynow provider; it exercises Better Auth handoff, directory access, denial for pickup operators, and the superadmin-only assignment summary. No production changes were applied.

Deploy the API and both Pages bundles in a coordinated release. Verify both staff roles against their own workspace, compare directory and order results with database aggregates, and check that a pickup operator cannot open the administrator directories. No schema changes are needed for these panels. The checkout recovery candidate has a separate release gate. The previously recorded VPS-local Restic rehearsal does not establish a fresh independent recovery point, and the offsite repository has not been confirmed.

## Subsequent live role and sample catalogue work

The owner approved replacing the scoped pickup operator role with Operations admin on the existing Operations identity. The live transaction updated one membership and recorded one audit event. The Control identity remains superadmin. The follow-up role check found no scoped pickup operator assignments, so the pickup walkthrough still requires a separate provisioned identity.

`apps/api/demo/marketplace-catalogue.sql` adds a transactional, insert-only sample catalogue on the legacy schema. A fresh isolated PostgreSQL 18.7 test applied migrations 001–005 and ran the seed twice: 3 retailers, 2 pickup centres, 24 unpublished products, 72 variants, 1 seed audit event, and 0 orders. Editing one variant between executions preserved its new stock of 31. The seed never writes authentication or payment records. This is separate from the tested Phase 1 release commit and has not been applied to the live database.

## Pages release staging

Both previews are built from the web source at `4c1dde5d92a728eda50b1a00eb7b7c677eba35f6`, using the existing public Turnstile key, live API base URL and production workspace origins. Both preview pages and their JavaScript asset SHA-256 hashes were independently verified over HTTPS.

| Workspace | Verified preview | Prior production rollback deployment |
|---|---|---|
| Operations | https://224ffbc0.shopsure-operator.pages.dev | `f3287bdc-be9f-4254-8c40-02ea32649a58` (`94973ec`) |
| Control | https://f7f41e97.shopsure-control.pages.dev | `c46daeda-7ef1-4df2-bc71-760de0b27a5e` (`94973ec`) |

The public workspaces still serve the prior bundles. The live API returned 200 for readiness, 401 for unauthenticated orders, and 404 for the candidate retailer route. SSH rejected the local key and Easypanel/DbGate access was requested through the browser. Promoting either Pages preview before releasing its matching API would break parts of the staff workflow; the previews are staging evidence only. No authenticated production test or sample data write took place in this release attempt.

## Production release

Easypanel access was restored. The existing `shopsure/api` service built the verified `ops/staff-live-data-20261123` branch at `d4338073944d9031b06a237789b9be288eb6601a`, using the repository root and `apps/api/Dockerfile`. The API runtime and web source are unchanged from `4c1dde5`. The build log recorded manifest `sha256:a74ee7ae318b774273df5300e3b9d84365a1a29f8eabcc14710dc822387b951b`. The prior image source remains the rollback reference: `127.0.0.1:5001/shopsure-api:94973ec`.

After readiness returned 200 and the new protected API routes returned 401 with the expected credentialed CORS origin headers, both previously verified Pages bundles were promoted. The production Operations and Control hostname responses both served the expected JavaScript asset and passed SHA-256 comparison. Deployments: `5e69958e` (Operations), `b0657ea6` (Control). Both are labelled with web source `4c1dde5`.

DbGate confirmed the live database was the PostgreSQL 18.7 writable `shopsure_db` before running the exact transactional catalogue seed. Subsequent read-only checks confirmed 3 sample retailers, 2 sample pickup centres, 24 sample products, 72 sample variants, zero published sample products and one seed audit event. Database totals were 4 retailers, 3 pickup centres, 0 orders, 1 admin, 1 superadmin and 0 scoped pickup operators. No schema change or Paynow call was made. Authenticated dashboard sign-in and browser-to-database comparison remain to be verified.

A read-only check from the running API container used the application's actual configuration and pool. It returned `shopsure_db`, server version number `180007`, 4 retailers, 3 pickup centres and 0 orders, matching DbGate. Both dashboards' production bundles target this API.

## Authenticated production acceptance

The owner signed in on both production origins. Operations opened the Operations overview as `admin`; Control opened the Platform overview as `superadmin`. Both sessions survived a browser reload. Both authenticated API sessions read 4 retailers and 0 orders. Operations read 3 pickup centres and received 403 for the Control role summary. The superadmin received 200 on that summary, which reported one admin assignment and one superadmin assignment, and on audit, which returned 5 events at the time of the check. The existing sessions were left intact for live workflow verification.

## Sample retailer edit contract

`POST /api/admin/retailers/:id/name` accepts only `name` and `expectedName`. It is available in both staff workspaces to admin and superadmin, and only for the three catalogue seed retailer identifiers while they carry the Sample label. The server preserves the sample prefix. PostgreSQL serialises competing edits to the same row; a stale edit receives 409 and an identical retry adds no audit event. A committed change records `sample_retailer_renamed` with the authenticated actor and target. This code uses the existing schema.

The PostgreSQL 18.7 API suite and four Chromium cases passed for `5dd2e13188c2638bb73afa50313340f0ca381d49`. Through the signed-in Control UI, the sample Jacaranda Streetwear retailer was renamed to **Sample | Jacaranda Streetwear, Harare**. Operations displayed it after reload. An identical live retry returned 200, and a stale edit returned 409. Direct DbGate verification found the saved name, one matching rename event and one recorded actor.

The API is running the `5dd2e13` source. After a later Pages upload omitted the retailer screen, both production bundles were rebuilt directly from `444a03b1e39641083549332688c976c542e1e5e8`. This commit includes the retailer workflow and the updated login artwork. Live authenticated browser checks verified the intended bundle, the correct role and the persisted retailer on Operations deployment `259bede0` and Control deployment `e7bc8914`. No new migration or payment integration was involved.

## Demo orders

The additive candidate `006_demo_orders.sql` (SHA-256 `bf31081ab2af51119d8ee90c365ebd388044773ecdc83c7a4476a97a410db644`, LF normalised) creates one separate table and its indexes. It has no changes to migrations 001–005 or the Better Auth schema. Demo orders are separate from real orders and payments. Staff can create them through a strict API, and both dashboards can pack them and mark them ready without claiming money was collected. Creating a demo order uses the server price and locks only the matching unpublished sample variant. Collection release is not exposed by this simulation.

The API integration passed on isolated PostgreSQL 18.7, including one winner for the last unit, an identical or case-normalised idempotent retry, denied pickup-operator access, invalid stage handling, one audit event per transition, and no corresponding real order. Four Chromium tests passed with intercepted API responses. A fresh isolated seed run created 12 demo orders (4 per stage), a rerun created zero, and the real orders table remained empty. This is not evidence of production seeding or release.

Production release `4b24a67264e44662b5925851d73920c43c61dd50` was deployed through Easypanel and Pages (`272a9d76` Operations, `f0ef5bcd` Control). The running API container verified the exact migration hash and its normal migration runner checked all previous ledger records before applying 006. The demo seeder, which requires provider processing disabled, created 12 rows. DbGate independently verified 1 matching 006 ledger row, 5 legacy rows, 12 demo orders and 0 real orders.

Live evidence from both production browser sessions: Operations packed **Demo 921D2E66**; Control displayed the packed stage and marked it ready for pickup; Operations reloaded and showed ready. DbGate confirmed the final stage and exactly one actor-recorded audit event for each transition. No real order or payment was created. Both browser sessions loaded the intended release assets. For app rollback, the prior staff runtime is `5dd2e13` (runtime unchanged in `444a03b`), with Pages rollback points `259bede0` and `e7bc8914`. Keep the additive table and its evidence if rolling back the UI or API; the prior application's migration runner should not be rerun against the advanced ledger.

## DR-182 / DR-183: scoped demo pickup

Release `ad72170174e8d47251b9eedc6d817777d0be9e15` deployed the HTTPS Control provisioning form (Pages `20009363`) and scoped Operations collection UI (Pages `b8603524`). Migration 007 (`4413b8afae57130908236da3df2026149c2492d08b21efc69567bee88f74c021`, LF-normalised) adds the demo collection table with one row per order; it leaves Better Auth and earlier migrations unchanged. DbGate verified 007, six earlier ledger rows, 12 demo orders and zero real orders.

On isolated PostgreSQL 18.7, Better Auth provisioning/sign-in, wrong role/centre, incorrect and expired code, non-ready state, concurrent release and replay, actor audit, and persistence passed. Four Chromium cases passed with intercepted API responses. The actual Control superadmin session opened the HTTPS form. Live DbGate still showed no scoped pickup operator and no collections. The owner must set the credential in Control and sign in as the separate operator; no live release was attempted. Both Linear issues remain In Progress.

## DR-185: sample catalogue and base price slice

API and both Pages hosts now serve `de8e502ca0887b19aa6a1eeaf97746a9b3bc2744` (Operations `bc54a3b9`, Control `77ef4ff3`). The catalogue and concurrency-checked reprice API cover only unpublished seeded products. The isolated PostgreSQL 18.7 integration and four Chromium cases passed. Live Control changed the sample charcoal polo from 1700 to 1750 USD minor units; live Operations showed 1750. DbGate confirmed markup remained 250, the existing demo order unit snapshot remained 1950, and one price edit was audited with an actor. No new migration. DR-185 remains In Progress: creation, broader edits, SKU/size/colour variant maintenance and safe archival are still outstanding.

## Pickup live acceptance and sign-in asset

The owner completed the HTTPS credential step. The distinct Avondale pickup operator signed in to Operations and received 403 on an administrator route. DbGate confirmed one scoped account, one actor-attributed enrollment audit, and both preexisting owner role assignments. Control issued a short-lived code for Demo 921D2E66, the pickup operator collected it through Operations, and both signed-in sites showed Collected after reload. A subsequent collection request returned 409. DbGate confirmed one timestamped release by the scoped operator, one matching audit event and zero real orders. DR-182 and DR-183 were updated and marked Done in Linear.

Sign-in asset release `765feeb856c479f7713d6c99254a41a4b8ecfc6e` changed only the supplied 1024 × 1024 WebP (57,986 bytes, SHA-256 `37cef9aba3166743d30707420eb36211813d844494044091bc57d66bd940e613`). Operations Pages `a129a43e` and Control Pages `0f93bafb` publish the asset; API remains `de8e502`. Both live hashes matched, and clean Chromium sessions decoded the replacement at 1440 and 390 pixel viewport widths on both sites. CSS, layout, form and authentication are unchanged. Both mobile panels continue to show side bars under the existing contain fit. Roll back only the Pages asset change to `bc54a3b9` / `77ef4ff3` if needed.


## DR-185 catalogue candidate and sign-in release | 2026-11-23

- Production Pages uses `dc0b51a947d21988ef79329f4bd2916254a9e1f1`. Operations deployment `0be93792` and Control deployment `01314917` serve the same 1024 × 1024 WebP and covering CSS. Fresh Chromium verified decoded media and matching image/panel dimensions at 390 px and 1440 px on both production domains. Prior Pages deployments `a129a43e` and `0f93bafb` can be promoted independently if required.
- Easypanel API remains at the last identified revision `de8e502`. Readiness returned 200, the protected catalogue returned 401 anonymously, and the candidate retailer-options route returned 404. DbGate verified PostgreSQL 18.7 `shopsure_db`, seven applied migrations, 24 unpublished samples, 12 demo orders, zero real orders, zero extra tablespaces and zero migration-008 product metadata columns.
- DR-185 candidate `422cf890033af1ef4b548963041a052ac314da87` is pushed to `ops/dr-185-staff-catalogue-20261123`. Keep this checkpoint off the configured release branch until the production gates pass. Admins and superadmins can create unpublished products under the three seeded sample retailers, rename or reprice sample products, add or edit variants with SKU, optional size and base-price override, and archive newly created sample products without order history. The backend applies the product markup to demo prices. Existing order snapshots remain stable. Variant stock starts at zero. Inventory changes are DR-186. Public catalogue publication remains out of this sample workflow.
- The PostgreSQL 18.7 API integration test passed, including retries, concurrent writes, SKU and option conflicts, stale edits, cross-product variant rejection, staff-role checks, independent audit, legacy snapshots and archive protection. A populated 007-to-008 rehearsal verified rollback on a lock timeout, retry, preservation of legacy checksums, Better Auth column definitions and product and variant row hashes, plus two valid indexes. Both production-configured Vite builds passed. Six focused Playwright tests passed across both workspaces with intercepted API responses.
- Migration `apps/api/migrations/008_staff_sample_catalogue.sql` has SHA-256 `ff6aa40079c9cc06a205250fc8288b83d83bd1ef9b4b9d2cfd0eb184c24750e0` with LF normalization. It adds two product and five variant columns, two variant check constraints and two partial unique indexes. Existing rows acquire inert defaults with no business-data update. No grants, Better Auth objects or previous migration rows change. The runner uses the existing session advisory coordinator inside its transaction. The migration bounds lock acquisition at three seconds. It takes exclusive DDL locks on products and variants while checking constraints and building indexes. Verify catalog and checksums after commit.
- Easypanel's backup form offers Local Disk only and its log is empty. An authorized independent destination and successful PostgreSQL 18.7 restore of a current production dump are outstanding, along with approval of the exact migration. After those gates, run 008 from a versioned private migration job before promoting the API and Pages. Confirm both roles can create/edit the same sample, verify the state against DbGate and reload both dashboards. On application rollback, restore the previously running API and Pages revisions and retain 008. The pre-008 migration runner rejects the newer ledger. No production DDL or DR-185 production writes occurred.

The owner deferred independent backup storage until December 2026 and plans to use Contabo's backup service. Confirm the selected backup is suitable for encrypted PostgreSQL recovery and rehearse a full restore before promoting migration 008. An existing-schema sample product rename is a separate release.


## DR-185 existing-schema rename release | 2026-11-23

Easypanel and both dashboards deployed `a7e6c4bb90a34f57610851daa9172103e4d9ac16`. The Pages releases are `03b728a8` (Operations) and `71a4927c` (Control). The API readiness check returned ready, the anonymous rename returned 401 and the authenticated pickup operator returned 403. The live Control superadmin renamed the charcoal polo, reloaded the page and saw the saved name. DbGate independently returned the updated name, one actor-attributed rename audit and one preserved demo order name snapshot. The Operations production bundle was verified. The available Operations session was a pickup operator, so the Operations admin rename path was exercised in PostgreSQL integration and with a mocked browser, with authenticated production acceptance still pending.

Production rollback points are the previous Easypanel API revision `de8e502` and prior Pages deployments `0be93792` and `01314917`. The rename release uses migrations 001–007. DR-185 remains In Progress. Full variants and product lifecycle remain on the candidate branch pending the Contabo backup and restore planned for December 2026 and exact migration approval.
