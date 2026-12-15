# ShopSure live MVP continuation

Verified 2026-11-23 (Africa/Harare). Repository `blessingmedia/ShopSure`. Release branch `ops/staff-live-data-20261123` contains this handoff and the [staff checkpoint](staff-live-data-checkpoint.md). DR-185 code is `422cf890033af1ef4b548963041a052ac314da87` on `ops/dr-185-staff-catalogue-20261123`.

- **Production** Easypanel API last verified at `de8e502`. [Operations](https://shopsure-operator.pages.dev/) and [Control](https://shopsure-control.pages.dev/) publish `dc0b51a` as Pages `0be93792` and `01314917`. Prior Pages rollback references are `a129a43e` and `0f93bafb`. Chromium verified the WebP covers the login panel at 390 px and 1440 px on each host.
- **Database** DbGate confirmed live PostgreSQL 18.7 `shopsure_db` with 7 applied migrations, 24 unpublished sample products, 12 demo orders and 0 real orders. The latest recorded collection evidence is 1 Avondale pickup operator, 1 collection and 1 audit row for Demo 921D2E66. Preserve both existing administrator assignments. Migration 007 digest is `4413b8afae57130908236da3df2026149c2492d08b21efc69567bee88f74c021`.
- **Linear** DR-180 through DR-183 are Done. [DR-185](https://linear.app/docbennyt/issue/DR-185) remains In Progress pending the release gate and authenticated production acceptance. DR-186 follows for stock adjustment. DR-189 and DR-192 remain open. Keep DR-196 open until the deployed cross-workspace demo passes.
- **Candidate** Catalogue handlers are in `apps/api/src/sample-catalogue.js` and `app.js`. Shared forms are in `apps/web/src/live/SampleCatalogueEditor.jsx`. The existing catalogue GET and base-price POST remain. The candidate adds catalogue POST, retailer-options GET, and POST handlers for product name, archive, and variants. It stores demo-only SKU, size, colour and variant pricing, and preserves order history.
- **Tests** The PostgreSQL 18.7 commerce integration suite, populated 007-to-008 lock timeout and retry, two production-configured builds, and six mocked browser checks passed. Current API readiness is HTTP 200. The live DB still has no 008 product metadata.
- **Resume** Establish an independently stored encrypted production backup and restore it on isolated PostgreSQL 18.7. Rehearse the exact `008_staff_sample_catalogue.sql` on the restore and obtain production approval for SHA-256 `ff6aa40079c9cc06a205250fc8288b83d83bd1ef9b4b9d2cfd0eb184c24750e0`. Easypanel showed only Local Disk and no backup actions. After approval, apply the additive migration, promote the tested API and both Pages bundles, then prove authenticated cross-workspace writes against DbGate. The [checkpoint](staff-live-data-checkpoint.md) records the release and rollback details.

The owner deferred independent backup storage until December 2026 and plans to use Contabo's backup service. Confirm the selected backup is suitable for encrypted PostgreSQL recovery and rehearse a full restore before promoting migration 008. An existing-schema sample product rename is a separate release.

**Latest release** Existing-schema sample product renaming is live on API, Operations and Control at `a7e6c4b`, replacing the production revisions reported above. Pages deployments are `03b728a8` and `71a4927c`. Control save and refresh plus DbGate persistence passed. The Operations admin still needs an authenticated production check. The available pickup-operator session correctly returned 403. The detailed checkpoint records rollback references. DR-185 remains In Progress while the December backup and migration gates are open.

## Schema 007 release candidate and Android verification

Verified 2026-11-23 (Africa/Harare). The candidate is on `ops/dr-198-197-live-feedback` at `c2d7b1b989077b6cb52600e38ffa1a304aed0749`. The [candidate CI run](https://github.com/blessingmedia/ShopSure/actions/runs/45180245074) passed. The production release branch remains `ops/staff-live-data-20261123`.

- Production API was last identified as `a7e6c4b` and returned ready. Cloudflare confirmed Operations `03b728a8-e286-4078-a240-ef03aef8d35a` and Control `71a4927c-3546-4b80-a7fe-d523c659438b` at `a7e6c4b`. Current rollback references for the next release are those same Pages deployments and API revision. The prior rollback is API `de8e502`, Operations `0be93792` and Control `01314917`.
- The production public catalogue returned one published item, Demo cotton tee, with USD 125 minor units and in-stock M and L variants. The last independent DbGate check is still PostgreSQL 18.7 with migrations 001–007. The staff release candidate remains undeployed.
- The candidate adds backwards-compatible API errors, shared product and retailer rename recovery, atomic audited adjustments for unpublished sample stock, PostgreSQL overview metrics, measured Control health, and Control-only retailer and pickup-operator assignment management. Administrator and superadmin assignments are protected. Set `APP_REVISION` to the full deployed source SHA for the health panel. Request counters measure from process start. Older open demo orders use a 48-hour age threshold measured from creation. Host disk pressure has no instrumented source.
- Both dashboard builds and 32 Chromium tests with intercepted API responses passed. The compact light and dark rename conflict screens were visually reviewed. Axe, keyboard focus, reduced-motion settings, rate-limit cooldown and retained draft checks passed. Isolated PostgreSQL 18.7 verified rename concurrency and preserved order snapshots, single audit events, a stock adjustment racing a reservation, shared dashboard totals, health RBAC, and scoped staff session revocation. Expo typecheck, native lint, 84 tests and Android export with the production API URL passed.
- Linear DR-185, DR-186, DR-189, DR-190, DR-192, DR-197, DR-198, DR-199 and DR-200 are In Progress. DR-182 and DR-183 were already Done. DR-195 and DR-196 remain open. The candidate still needs an authenticated Operations administrator and Easypanel release access for production acceptance. The VPS SSH endpoint rejected the available key.
- Start with the already-deployed Operations rename. Sign in as the Operations admin, rename an unpublished sample, reload in Operations and Control, and check the persisted name, actor audit and unchanged order snapshot in DbGate. Once that passes, promote the candidate API before the matching Pages bundles and repeat the authenticated mutation and DB checks. Keep the unpublished samples private.
- The exact staged migration 008 still hashes to `ff6aa40079c9cc06a205250fc8288b83d83bd1ef9b4b9d2cfd0eb184c24750e0` with LF normalization. An independent backup, isolated PostgreSQL 18.7 recovery, rehearsal of those exact bytes and explicit production approval are required. The December backup target does not grant approval.
- A USB-connected Samsung SM-S928N on Android 17 ran the mobile candidate through Expo Go 58 against the production API. After the owner signed in as a customer, the phone displayed Demo cotton tee at USD 1.25 and reported M and L in stock. Adding one M produced a confirmed bag update. The item survived an explicit refresh and a full Expo Go process restart, which also restored the customer session. The test item was removed and a fresh read showed the bag empty again. These were live cart requests through the existing API. Independent DbGate evidence for the cart and physical-device fault injection remain outstanding.

## Main Android marketplace continuation

Candidate branch `ops/dr-201-live-native-tabs` is based on the recorded mobile checkpoint `01e0520427f9ebd031ef9ad57ca16bbd74b43fd8`. Continue from the latest commit on that branch. The [route matrix](mobile-live-acceptance.md) records the current live and demo data sources.

- `dcad4e7c6a23709b6913eefaaaba552145afe629` connects the existing Shop, product and Bag screens to production data with customer-scoped session recovery, independent reads and cart reconciliation. It also closes provider checkout, reconciliation and callback entry points in the API release candidate. `fc1f3667eb7d3306a98be53e8969837d00fd80c1` adds 12-item catalogue pages, cancellable search and published-only detail reads. `75bf946bd3c00986cf5f18ec82f1099eb373acde` adds read-only customer order details and the existing ownership-checked collection-code endpoint. The original prototype remains in source and in the explicitly selected demo build.
- The Samsung used the main branded tabs against production. It selected size M, added and changed quantity, recovered a populated bag after a process restart and an explicit Retry, and cleared it afterwards. It retained confirmed Bag state when offline, reported an unconfirmed removal and required refresh on reconnect. The user's production order history returned an empty list. No eligible order was available for populated detail testing. Native typecheck, native lint and 85 tests passed. Both the [main tab CI run](https://github.com/blessingmedia/ShopSure/actions/runs/45193248140) and the [catalogue paging CI run](https://github.com/blessingmedia/ShopSure/actions/runs/45194816575) passed. Isolated PostgreSQL 18.7 verified public catalogue visibility, paging and search, and the production-mode provider gate. Independent production cart SQL is pending.
- `a7cee8afc6fd858f0c610185b0f83e5ef1cb9c8c` consolidates the offline recovery control. Its [CI run](https://github.com/blessingmedia/ShopSure/actions/runs/45198928332) passed. Native typecheck and lint passed and the suite now has 86 passing tests. Source `6931cca63d408ac3d6fbb46e5153764a099fd96f` protects native cart writes when another client changes a confirmed quantity. The version-neutral request header lets the existing client use the legacy production API while the server candidate remains unreleased. PostgreSQL 18.7 verified concurrent authenticated updates returned 200 and 409. The current production API does not enforce the new condition.
- Linear DR-201 through DR-205 are In Progress. The source checkpoints, device evidence and open criteria are recorded on the issues. The candidate has not been promoted. Production remains at the API and Pages revisions above. The latest independent database migration check remains 007.
- `bf7b8777ae2a5ce6d19a37136afe001ee7f9f731` uses the existing native two-column FlatList for live browse, with stable product keys and one accessible action per card. Native typecheck, lint and 86 tests passed. The original design branch remains on GitHub at `origin/feat/native-customer-excellence` (`3df71761cf8127de8ff1310582460b7edf177119`).
- Source checkpoint `6fc8fa199bbbd2e83476c53672def40c310bc51b` adds regression coverage that the prior customer’s Bag is cleared on sign-out and remains absent after another account signs in. The [full CI run](https://github.com/blessingmedia/ShopSure/actions/runs/45241389118) passed, including 87 native tests. A physical account switch remains open. The route matrix records the measured Expo Go request timings and the separate release performance gaps.
- Resume DR-203 by installing the standalone test APK on the Samsung. The [hosted build](https://github.com/blessingmedia/ShopSure/actions/runs/45236988339) passed and [uploaded the APK](https://github.com/blessingmedia/ShopSure/actions/runs/45236988339/artifacts/14852745360). The APK uses source `a73b42d289a0f17f9c2e6f1426d0d2214b9d3d7c` on the verification branch, with the same application code as `bf7b877`. It is 55,322,276 bytes, targets ARM64 and uses the test signature. Hosted SHA-256 is `c83c79fe086afbf2ea50f9596f1b2654342a7e4053437f92a885d69fe3cb015d`. The local long checkout hit a Windows Ninja path error after SDK installation. ADB no longer sees the Samsung, so APK install, virtualized-grid acceptance and release performance are open. The GitHub artifact is retained for three days and can be rebuilt by the verification workflow.
- Verify authenticated deployment and database sessions before promoting DR-204 and the schema-007 staff candidate. For DR-201, independently read the cart rows in DbGate during a populated and then cleared real-device bag check. Continue DR-202 route checks using scoped identities. Migration 008 remains gated by the exact backup, restore, rehearsal and approval requirements above.

## Release verification resumed

- DR-203. ADB reconnected to the authorized Samsung SM-S928N on Android 17 with ARM64. Package Manager showed no existing ShopSure package. The 55,322,276-byte APK matched the recorded checksum, Android Debug test signature and `com.shopsure.demo` package. A fresh install completed after the user handled Play Protect. The authenticated app loaded the live Shop, confirmed cart writes and restored the signed-in session and quantity two after a process restart. An offline removal kept the last confirmed values and required a read after reconnect. An online removal cleared the test Bag. Release measurements and caveats are in the [route matrix](mobile-live-acceptance.md). The [separate x86_64 emulator run](https://github.com/blessingmedia/ShopSure/actions/runs/45249595517) builds the same application source for a signed-out emulator comparison.
- DR-204. The live readiness and catalogue routes returned 200. The empty unsigned callback returned 503 and anonymous checkout returned 401. These responses do not prove authenticated production protection. The exact runtime revision cannot be inspected without Easypanel. The last recorded source and rollback reference are `a7e6c4b`. A minimal release branch, `ops/dr-204-production-payment-guard` at `b8d2926`, backports only the tested guard and hides provider URLs. Its PostgreSQL 18.7 suite passed production-mode sign-in, three blocked payment routes, provider non-invocation, unchanged SQL payment/order state and available catalogue/cart reads. The [targeted release check](https://github.com/blessingmedia/ShopSure/actions/runs/45252047421) passed a fresh PostgreSQL run and the production Docker image smoke test. Full legacy CI still reports the formatting failure already present on `a7e6c4b`. The backport is undeployed. There are no changes to the migration ledger or dashboards.
- DR-201. Source `c5770e01fbbef76b20e16d20c0e5238588823350` passed isolated PostgreSQL 18.7 with two distinct Better Auth sessions racing on the same customer's cart and a separate authorized fixture customer seeing an empty cart. SQL confirmed ownership and quantity. Authenticated production concurrency, DbGate reads and the physical two-account walkthrough remain open.
- DR-205. Source `4ea80d0` connects each existing native order card to its detail route. Native typecheck, lint and four focused tests passed. Isolated PostgreSQL 18.7 confirmed the owning customer could request the ready order's collection code, the other account could neither list the order nor retrieve its code, and the code endpoint denied retrieval after release. A populated order walkthrough on the phone remains open.
- DR-200. The standalone Samsung recording exposed the product confirmation underneath the fixed purchase footer. Source `3df6e5ceb053a500a9951a27e4042d11fb2a72ab` puts confirmed feedback and recovery in the visible action region, using the existing screen and notice. The focused test verifies the confirmed label and View bag action are beside Add to bag. [Full CI](https://github.com/blessingmedia/ShopSure/actions/runs/45254234106) passed with 89 native tests. The [updated ARM64 build](https://github.com/blessingmedia/ShopSure/actions/runs/45254317282) uses verification source `8caf4a4` and is separate from the APK already profiled on the phone. Before upgrading, confirm the test-key digest still matches the installed ShopSure APK.
- No issues were marked Done in this pass. Continue with the DR-204 backport through authenticated Easypanel and read-only SQL in DbGate, then the physical two-account check for DR-201. DR-203 still needs frame-accurate tap-to-feedback and confirmed update timing, representative list scroll, per-request release measurements and broader network conditions. The schema-007 staff candidate stays separate. Migration 008 still requires the recorded backup, restore, rehearsal and separate approval.

## Catalogue hardening checkpoint

- DR-191 and DR-206 are In Progress. Source `74ef2f23cd2b4c33570217cb6d60bfde1485f22d` adds native search request deduplication and bounded server admission, timeout and caching for search, browse and detail. Control shows measured API memory, recent DB-read percentiles and rejection counts. The [search evidence](search-hardening.md) records PostgreSQL 18.7 plans through 100,000 products, controlled overload, the cache decision and remaining acceptance.
- The isolated public workload reached 100 simulated users with 569 successful requests, 31 search 429s and zero sampled pool waiting. The 200-user stage crossed the rejection budget and stopped. A separate burst returned controlled 429s and recovered. This does not establish Contabo or production capacity.
- The updated Android test release `8caf4a4` from [build 45254317282](https://github.com/blessingmedia/ShopSure/actions/runs/45254317282) matched the installed test signer and SHA-256 `95d98c869f2e646ed974f238e8cc77f536f4fa81fc9f6e42ba624b50e150b08e`. The Samsung accepted the in-place upgrade and restored the customer session. Confirmation and View bag were visible beside Add to bag. View bag opened the right item, process restart kept that line, and cleanup restored an empty Bag. The phone locked before additional updated-device checks. This APK predates the new search work.
- The live readiness endpoint returned ready. Connected tools exposed no authorized Easypanel or DbGate session. The last identified live revision and rollback reference remain `a7e6c4b`. Resume production safety by verifying the running image and schema-007 ledger, then promote the narrow DR-204 guard and check authenticated endpoints and SQL. Search, registry telemetry and capacity work remain isolated. Keep the 008 gates unchanged.

## Live preflight and scoped order detail, 24 November 2026

- **Source** `ops/dr-201-live-native-tabs` at `69e078d3c09550aebf784c26acf050ffa9177f99` before this handoff. DR-205's existing Android detail now reads one authenticated customer-owned order, preserves its last confirmed snapshot through connection failure and requires a confirmed refresh before offering a pickup-code request again. Older API revisions use the authenticated history fallback if they lack the detail route. Isolated PostgreSQL 18.7 confirmed saved snapshots and ownership, equal 404s for unavailable and non-owned orders, invalid-ID validation and denial of signed-out and retailer access. Native typecheck, lint, 10 focused tests and local Android JS export passed. [CI for the exact source](https://github.com/blessingmedia/ShopSure/actions/runs/45291211087) was still running at the checkpoint. A populated-order Samsung walkthrough and production API rollout are open.
- **Search and capacity** DR-206 source `5ec0c503c80d8260b270f15280e4035ba7aed6db` separates successful and rejected request latency and applies the p99 threshold to successes. The 1,000-product reporting smoke verified both paths and HTTP 200 recovery. The [search evidence](search-hardening.md) records the counts and percentile measurements. DR-191 and DR-206 stay In Progress pending production capacity preflight and separate search rollout.
- **Production** Chrome confirmed HTTP 200 from liveness, readiness and catalogue, which returned one public product. The endpoints exposed no revision. Easypanel and DbGate were unavailable through the shared tabs, and ADB listed no connected device. Payment guard `b8d29265cce61d892d054c85b0c821553b529004`, the cart concurrency guard, hardened search and scoped order details were not deployed in this pass. The last recorded API source is `a7e6c4b`. Latest recorded Pages revisions are `03b728a8` and `71a4927c`, with rollback references `0be93792` and `01314917`. PostgreSQL 18.7 and migrations 001–007 are the last independent production record. The active API image, exact rollback image and live migration ledger must be rechecked in Easypanel and DbGate.
- **Next** Open the authenticated Easypanel ShopSure API service and the read-only DbGate editor. Verify the running digest and source, payment configuration without credential values, rollback image and migration ledger. Match the narrow DR-204 candidate to that source before promotion. After authenticated guard and SQL checks, coordinate the Samsung and the two authorized customer identities for the independent DR-201 cart check. Linear received evidence comments on DR-205 and DR-206. DR-201, DR-204, DR-205 and DR-206 remain In Progress.

## DR-204 production release, 24 November 2026

- **API release** Easypanel runs `ef900b37d5c2ecbef699536010a8c9aedf6ad91c` from `ops/staff-live-data-20261123`, with OCI manifest list `sha256:b35111f4c92a2856d116a492ddc59e4bcf8bd56bab5364bf6fdc0026c55c7c7d`. Easypanel failed to sync the separate guard branch before building it. The deployed commit applies the guard to the existing source branch. The API tree and dependencies matched the [verified candidate](https://github.com/blessingmedia/ShopSure/actions/runs/45252047421), and the running container's two changed API files matched the candidate checksums. The release used the existing Dockerfile and runtime settings. Operations and Control Pages are still recorded as `03b728a8` and `71a4927c`.
- **Production checks** Liveness, readiness, catalogue, Control superadmin identity and audit returned HTTP 200. Checkout and reconciliation from the same authenticated Control session, anonymous checkout and an unsigned synthetic callback all returned HTTP 503 `sandbox_unavailable`. The running guard exits before provider processing. Isolated PostgreSQL 18.7 tests with a provider spy confirmed zero calls. DbGate independently showed zero commerce orders and zero provider-linked orders before and after the probes. The PostgreSQL 18.7 ledger had migrations 001–007, all matching the candidate checksums. DR-204 remains In Progress for authenticated customer-session and Bag verification.
- **Rollback** The previous runtime had the API bytes of `a7e6c4b` on source `e87d41006b7789a8e9d696524898c8f00758a3f3`, with build manifest list `sha256:96387dcc945fb45052536cf210440fc8ddebe0909520f85f921bcedec6e21b4d`. Revert `ef900b3` on the existing Easypanel Git branch and redeploy to recover that API source. Keep the provider disabled and preserve the database and Pages deployments.
- **Search** Source `5bcc2139ab6b97d6a8d77e040bc342592c16f2ae` on `ops/dr-191-production-search` ports only the search and catalogue read protection and tests onto the new production API. Four focused tests and the isolated PostgreSQL 18.7 commerce test passed. Production admission limits are pending. [Resource measurements](search-hardening.md) are point-in-time observations. The order detail scope on `69e078d` passed [full CI](https://github.com/blessingmedia/ShopSure/actions/runs/45291211087) and awaits a separate release.
- **Next** Unlock the USB-connected Samsung and use the authorized customer accounts to verify the DR-204 customer-session and Bag path and independently read the owned test cart row through add, change, restart and removal for DR-201. The production cart concurrency guard is still pending. Then continue the search release with trusted-proxy review, a representative isolated soak, and a bounded production smoke. This pass applied no schema changes.

### Follow-up on the connected Samsung

- The phone became available during the release. The installed standalone `8caf4a4` app used the production customer session on API `ef900b3`. Add and increase on the published Demo cotton tee size M confirmed at quantities one and two. Independent DbGate SQL identified the same customer owner and size M at each step. Force-stop and relaunch restored the session and quantity two. Removing the line returned the app to an empty Bag and DbGate confirmed that the fixture row was gone. The production cart scope check and cleanup passed.
- The populated Bag and the `shopsure://checkout` deep link both kept checkout unavailable. Android Back returned to the populated Bag. The production direct API checks were authenticated as Control superadmin where applicable. The direct customer-session API probe still remains open for DR-204. For DR-201, the remaining gates are the separate cart concurrency rollout and a physical two-account walkthrough using authorized identities. Both existing Linear issues received the device evidence and remain In Progress.
- **Cart concurrency candidate** `ops/dr-201-production-cart-guard` at `3871f380fbce726fdca01a450ce4a1f7fae41522` backports the confirmed-quantity precondition to live API source `ef900b3`. It checks the precondition under the existing PostgreSQL cart lock. The isolated PostgreSQL 18.7 suite verified two authenticated sessions for the same customer racing on one cart, one HTTP 200 and one HTTP 409, a separate customer seeing an empty cart, and independent SQL ownership and cleanup. Legacy clients may omit the header. This candidate is unreleased.
- **Resume** Coordinate a second authorized customer and a second session for the first production concurrency and account separation check, then release and verify the narrow cart candidate. Continue the separate search candidate after the proxy and isolated soak review. Keep the existing Pages releases and migration-008 gate.

## Database role and no-money checkout candidates, 24 November 2026

- DR-210 recovered the local runtime-role commit and pushed cart RLS at `b22e2a713dd2ff35f0b4c01ed766afde2d2fef87`. The [isolated PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/45403567239) and [full CI](https://github.com/blessingmedia/ShopSure/actions/runs/45403567012) passed. Runtime cannot assume table ownership or bypass RLS by role. Cart ownership defaults to deny without transaction-local context; Hono authenticates the actor. The shared runtime credential itself can set the custom context and remains trusted. Production runtime role and RLS inventory, other sensitive tables and the full pilot audit remain open.
- DR-209 pushed Android recipient, contact, fulfilment, review, no-money confirmation and owned order history at `7c66294f44dedf01c1cf6f05d14357d889be49d2`. [PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/45405521219), native typecheck/lint and 16 focused tests passed. Pilot routes require test mode, explicit enablement and disabled Paynow. The SQL candidate is outside automated migrations. Physical Android acceptance, approved delivery policy and scoped staff fulfilment remain open.
- No production release was made. DR-195 records the 18 December backup target against the 15 December pilot. Keep new sensitive workflows gated until independent recovery, exact rehearsal and owner approval. Original main worktree payment-recovery edits and the separate DR-209 account-isolation test edit were preserved.

## Retailer pilot, customer profile and order cancellation, 24 November 2026

- DR-207 and DR-208 now have isolated Android application and approved Studio flows, an Operations/Control review queue, and public product galleries. Source `e5531eaec2c61f036b70476239c46b0b338ac02b` passed [PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/45410670848) and [full CI](https://github.com/blessingmedia/ShopSure/actions/runs/45410670576). Review uses one synthetic verification image and removes it from the application on final decision. Publication requires two distinct validated photos in PostgreSQL. Native product creation uses size variants. Approved document types and retention, colour variants, staff catalogue acceptance and real-device acceptance remain open.
- DR-205 profile editing uses Better Auth with the existing identity schema and checks persisted state after an ambiguous save. DR-209 source `928db5b52e3c9ab628d4008aaaabd1c456f98c9d` adds owner-only cancellation, one stock release and an immutable history snapshot. Native typecheck, lint, ReUI checks and 20 focused tests passed. [PostgreSQL run](https://github.com/blessingmedia/ShopSure/actions/runs/45411785906) and [full CI](https://github.com/blessingmedia/ShopSure/actions/runs/45411785992) track that exact source.
- For disposable PostgreSQL 18.7, apply the existing migrations through 007, then `apps/api/tools/runtime-role.sql`, `pilot-checkout.sql`, `pilot-retailer.sql` and `pilot-catalogue.sql` from the same tools directory. Checkout uses `NODE_ENV=test`, `PILOT_CHECKOUT_ENABLED=true` and `PAYNOW_MODE=disabled`. Retailer features require test mode plus `PILOT_RETAILER_ENABLED=true`, with `PILOT_CATALOGUE_ENABLED=true` for Studio catalogue. Use synthetic data and the restricted runtime login.
- Samsung became visible over ADB. Automatic execution review rejected the host database bootstrap and localhost Expo launch before either started. Authorized Easypanel and DbGate sessions were unavailable. The next isolated slice is scoped staff, courier and collection fulfilment for no-money orders. Production launch remains gated on the live role/policy inventory, independent backup and isolated PostgreSQL 18.7 restore, exact rehearsal, explicit approval and the integrated security audit. The 18 December backup target is later than the 15 December pilot.

## Integrated no-money pickup candidate

- Application source `9b3c4521c7b20b0470a49658877bce30b167376c` passed [PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/45459545190) with the restricted login. One synthetic retailer application, two validated photographs, a size/colour option, a buyer checkout and staff/courier/centre handoffs reached release. The buyer saw the released order. The rehearsal also verified cancellation before packing, one audit event under concurrent release, unchanged snapshots, cross-role denial, reviewer access, and suspension with listing withdrawal.
- Operations and Control use the existing workspace surfaces. Native Courier and Collect open only for the appropriate authenticated role. Existing Chromium fixtures and native tests cover the interfaces. [Integrated CI](https://github.com/blessingmedia/ShopSure/actions/runs/45459544863) covers the application source. The [Android emulator run](https://github.com/blessingmedia/ShopSure/actions/runs/45459899500) builds a separate x86_64 test package and checks role switching and restart against a disposable PostgreSQL 18.7 backend. The Samsung journey and a complete commercial journey on an installed build remain open.
- Disposable rehearsal order is current migrations through 007, then `runtime-role.sql`, `pilot-checkout.sql`, `pilot-fulfilment.sql`, `pilot-retailer.sql`, and `pilot-catalogue.sql` under `apps/api/tools`. Apply with the fixture administrator and run the API as the restricted login. Pickup is the implemented fulfilment path. The delivery quote path still uses isolated fixture rates and has no last-mile handoff.
- Before any production change, record the live application revision, database version, migration ledger, role grants and RLS inventory. Restore an independent backup to isolated PostgreSQL 18.7, compare the ledger, rehearse the exact candidate and retain the checked previous application image. A production schema or grant change requires explicit approval. For a pilot failure, stop traffic to the candidate, preserve orders and audit evidence, and return traffic to the approved prior application. Restore data only through the separately approved recovery procedure. DR-195 records the 18 December backup target after the 15 December pilot.

- DR-188 centre maintenance and the canonical audit ID fix passed at `df88cd94a02e2c2cd19710d2116853375a523cb6`. Operations can create, rename, close and reopen a centre. Active retailer or operator assignments and open orders block closure. Closed centres remain in history and are excluded from assignment pickers. [Database rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/45463386644) · [Full CI](https://github.com/blessingmedia/ShopSure/actions/runs/45463386566)
- The focused DR-210 checks covered customer cart/order scope, staff and courier pickup scope, transaction context cleanup, replay, stock transitions, private-document routes and product visibility after suspension. Better Auth and legacy commerce tables retain their existing shared runtime grants. Carry their live grant inventory and the full source audit into pilot sign-off. The Android retry at `6df00432a4f3b4e5bc7b2edfe82c4c29a602b0f3` frees runner disk and limits the test APK network rule to loopback. [Android run](https://github.com/blessingmedia/ShopSure/actions/runs/45483465677)

## 28 November engineering checkpoint

- DR-185, DR-187 and DR-208. Operations and Control can withdraw one pilot listing and later restore it as a draft. New publication requires an approved retailer and the two-photo database rule. The database rehearsal confirmed other listings remain public, foreign edits are rejected, affected carts cannot quote, past orders remain immutable and only one event is written per moderation change. [PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/46187868518) · [Staff browser CI](https://github.com/blessingmedia/ShopSure/actions/runs/46188057447)
- DR-193, DR-194 and DR-210. Control uses bounded cursor paging and action, actor, subject and UTC date filters. Categories and Trends are hidden in the live navigator while their demo routes remain. The Bag exposes withdrawn lines for removal and blocks checkout. Studio draft and photo authorization now shares the read transaction. Mobile changes are limited to these documented behaviors for later integration with `feat/mobile-ui-refinement`. Application source `460326b` includes these changes. [Full CI](https://github.com/blessingmedia/ShopSure/actions/runs/46188804313) · [Database rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46188804211)
- Android. [Run 46188057427](https://github.com/blessingmedia/ShopSure/actions/runs/46188057427) passed fixture provisioning on PostgreSQL 18.7 and uploaded the release APK, then timed out before ADB saw the emulator. APK inspection verified package `com.shopsure.pilotci`, a test signer and a compiled cleartext exception solely for `127.0.0.1`, with subdomains and all other cleartext disabled. `e8f490f` runs smoke on a fresh runner with the exact same-run artifact and KVM/boot diagnostics. [That run](https://github.com/blessingmedia/ShopSure/actions/runs/46190281814) passed assembly, fixture provisioning and KVM verification, then reported `Unknown AVD name [shopsure-pilot]`.
- No production deployment or migration was made. Linear opened to sign-in and the connector was unavailable, so this checkpoint is recorded here. Follow [the recovery runbook](recovery.md) before a gated release. The complete pre-pilot audit, live privilege inventory and approved delivery policy remain open.

- DR-205 and DR-209 delivery candidate. The disposable workflow reuses pilot fulfilment for pack, assign, dispatch and delivery. Only the assigned courier API receives the minimal destination while in transit. The customer obtains the handoff code, and concurrent valid confirmations create one delivered event. Existing orders retain their snapshot. [Combined PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/46189378456) passed pickup, delivery, moderation and role regression coverage at `ce3d42b54e6b0c738e9cfa64409030ac2be31fb0`. The native queue preserves confirmed status on refresh failure and hides on revoked access at `f750437`. These are the additional functional changes for the design branch to consume after review. Commercial rates, operational policy, full device acceptance and production approval remain open.
- DR-210. `e5750954ca6f10944fb1172352ec087f3b5b0dc0` adds forced RLS for product photographs in the disposable catalogue SQL. The restricted login can read published photos. Draft reads and writes require the validated Studio retailer scope in the same transaction. The shared API credential is trusted to set that scope. `c9fbcc0` narrows runtime membership writes to role and scope fields and leaves audit timestamps to PostgreSQL. [PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46190878502) verified blocked unscoped draft access, the Studio-to-publication flow and the narrower grants.
- DR-209 and DR-205. `23e3507` adds Orders access after uncertain confirmation or a reopened empty Bag. `22b87f9` refreshes order history in place. A focused native suite passed 27 tests, including same-quote retry, the Orders action and the change from Ready for pickup to Collected. These functional changes are for later review with the design branch. [Full CI](https://github.com/blessingmedia/ShopSure/actions/runs/46191488930).
- DR-207 and DR-210. `6d85a11` verifies the photo scope is cleared after commit and rollback on the same PostgreSQL backend, including wrong-retailer denial. `e6c1888` checks the applicant's editable revision before decoding the verification image and retains the revision predicate on write. [Integrated PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46191555231).
- Android. `e53c15a` selects the actual Android sign-in and sign-out buttons. `a5b9e8b` puts both Android tools in the same runner-local AVD directory and checks discovery before launch. [Candidate at `a5b9e8b`](https://github.com/blessingmedia/ShopSure/actions/runs/46192303010) includes both changes and supersedes the cancelled retries.
- DR-195. `09768fc` restored a synthetic schema-007 `pg_dump` on PostgreSQL 18.7, matched the migration checksums and catalogue fixture, and ran the full restricted-runtime rehearsal on the restored database. [CI restoration evidence](https://github.com/blessingmedia/ShopSure/actions/runs/46192483657). The independent production backup and restore remain outstanding.
- 29 November Android. `1bfbae7` reserves runner disk for emulator userdata. The [diagnostic smoke replay](https://github.com/blessingmedia/ShopSure/actions/runs/46196146305) installed the `a5b9e8b` APK, signed into Courier and reopened its restricted queue after restart. The app displayed an unconfirmed sign-out error, with no revocation POST seen at the API. `34665b6` sends authenticated sign-out through the existing native API transport and requires the old cookie to receive 401 before clearing device storage. All 30 focused native tests passed. [Rebuilt APK and role-switch smoke](https://github.com/blessingmedia/ShopSure/actions/runs/46197282126) also checks the fixture session rows after each staff sign-out.
- DR-193. `46a9686` verified that invited courier and collection operator sessions receive 403 from the bounded audit endpoint. Existing administrator and superadmin browsing still passes. The same [PostgreSQL 18.7 run](https://github.com/blessingmedia/ShopSure/actions/runs/46197348657) verified the native sign-out request shape and rejection of the revoked session.
- 29 November Android verification passed. [Smoke run 46199175584](https://github.com/blessingmedia/ShopSure/actions/runs/46199175584) ran the `34665b6ead0840f2342c4fe50de43d409b53dddf` x86_64 APK with `fd54843` smoke tooling. It provisioned three restricted-role fixtures on PostgreSQL 18.7, reopened Courier after force-stop, loaded Collect and opened the customer Bag. PostgreSQL confirmed removal of both staff sessions on sign-out. The [APK artifact](https://github.com/blessingmedia/ShopSure/actions/runs/46197282126/artifacts/15285185517) has artifact SHA-256 `ee2e8bba3519c7c9c1d4353250ae1ac371d2bcc22f915ee4c44e8abd369398c9`. `fd54843` keeps a first-run Google setup ANR out of the disposable emulator only. [Full CI](https://github.com/blessingmedia/ShopSure/actions/runs/46199174132).
- The downloaded APK has SHA-256 `c9f703fbdc40b2f6ecc10dd731fd9cb26a9a72c3da94721c1eecb333499b8dba`. Inspection confirmed the test signer, `com.shopsure.pilotci` package, and compiled cleartext access solely to `127.0.0.1`.
- Next. The Samsung reappeared in ADB and runs ARM64 with the earlier `com.shopsure.demo` package. The current APK is x86_64. Physical acceptance needs the ARM64 candidate and an authorized isolated PostgreSQL 18.7 endpoint. Exercise the complete retailer-to-collection journey on that build. Use [DR-195 recovery](recovery.md) and the integrated DR-210 audit before production acceptance.

## 29 November physical pilot preparation

- DR-202, DR-203, DR-205 and DR-211. Prepared a fresh local PostgreSQL 18.7 fixture for application source `014302c23c13c4896d100bb65576d86894b26e50`. Verified seven baseline migrations, the five checksummed pilot SQL files in [recovery](recovery.md), and a restricted login that inherits `shopsure_runtime` without superuser, role creation, database creation or RLS bypass. PostgreSQL binds to `127.0.0.1:38418`. The pilot API binds to `127.0.0.1:38417`, returned ready, and has signup and payments disabled. Six synthetic identities cover two customers (including the retailer applicant), courier, pickup operator, Operations admin and Control superadmin. All four native identities completed API sign-in and sign-out with independent PostgreSQL session creation and removal checks. Physical acceptance requires the Samsung to reappear in ADB, an independently inspected ARM64 APK, and an ADB reverse for port 38417.
- The persistent handset fixture is now under ignored `.local-demo/pilot-runtime-014302c` after Windows cleaned temporary storage. It was freshly provisioned with the same checked SQL, six memberships, five forced-RLS tables and restricted role, and readiness returned 200. It starts before any catalogue or checkout mutations so the physical journey can create its own evidence.
- Android build. The independently reviewed `qa/dr-202-arm64-pilot` workflow commit `fc3344a4b829b823e57352b687948f1357cef496` changes only `.github/workflows/android-pilot.yml` from `014302c`. [ARM64 build 46204396972](https://github.com/blessingmedia/ShopSure/actions/runs/46204396972) and [full CI 46204396956](https://github.com/blessingmedia/ShopSure/actions/runs/46204396956) passed. The [downloaded artifact](https://github.com/blessingmedia/ShopSure/actions/runs/46204396972/artifacts/15287359516) contains a 55,382,436-byte APK with SHA-256 `6ad2a87ece950934ba15edae7e16995537cf123786db81442441d72bdf4403fb`. Inspected signer certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, `arm64-v8a` ABI, and `com.shopsure.pilotci` package. The compiled bundle targets `http://127.0.0.1:38417`. The manifest permits cleartext solely to `127.0.0.1`, with subdomains excluded. On reconnect, verify the Samsung ABI, reverse TCP 38417 to the fixture, install the pilot package, and launch `com.shopsure.pilotci/.MainActivity` directly.
- DR-207 and DR-210. Operations and Control browser sign-in, protected reads and sign-out passed against the isolated backend. PostgreSQL independently confirmed session creation and removal. The harness simulated only Turnstile. A separate synthetic applicant submitted a JPEG through the API, then Operations rendered the private image and approved the applicant against the seeded pickup centre. HTTP responses and independent SQL confirmed the approval, retailer assignment, cleared document column and Studio access. The audit recorded one event each for upload, submission, view and approval. The native portion of this journey still needs the physical handset.
- DR-210. An independent defensive source review covered the payment gates, staff and native session lifecycle, private verification documents, draft photographs, transaction scope, audit writes and upload handling. In `2a5e400143bd7edaff37a16587164eb7816bcaea`, legacy fulfilment rechecks its role and both nullable scope fields under a membership row lock before locking the order. The existing commerce integration suite passed on isolated PostgreSQL 18.7. [Full CI](https://github.com/blessingmedia/ShopSure/actions/runs/46204052250) and [restricted runtime rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46204052256) both passed on the same commit. Open findings include Studio and staff catalogue limits without continuation, durable image growth without a per-retailer cap, and the legacy upload volume retaining superseded or unreferenced files. Quantify capacity impact before setting limits. Production browser cookies and the full integrated security sign-off remain open.
- DR-195. The production readiness probe returned 200. The live image identity, rollback compatibility, privilege inventory and independent production restore still gate promotion. The [recovery record](recovery.md) includes the pinned SQL checksums and the isolated-pilot option for 15 December. No production writes or release changes were made.
- Frontend integration. `feat/mobile-ui-refinement` advanced to `4671b03499bbd37aae864e47dec7a045cde591ed`. Its merge base with `014302c` is `f5c37f75e3dc4112f4b6acda82c82bbe735d1643`. Both branches changed `apps/mobile/src/live-api.ts`, `live-screens.tsx` and `live-shop.tsx`. In a controlled integration, verify native sign-out, account switching, catalogue and order refresh, and uncertain checkout recovery across those files and the design branch's route changes.
- Linear access was unavailable in this session. This checkpoint carries the issue-specific evidence. The last USB device check listed no Android device. Physical marketplace journeys and outstanding acceptance criteria remain open.

## Samsung USB acceptance started

- The SM-S928N reported ARM64 and installed the verified `fc3344a` APK as `com.shopsure.pilotci`. ADB reverse forwarded port 38417 to the persistent isolated fixture. The existing `com.shopsure.demo` package remained installed. A separate reviewer confirmed the artifact's ABI, signer, manifest network policy and bundled API URL from the APK bytes.
- DR-207. The first-run native retailer page showed a retry error after HTTP 200 JSON `null` from an applicant with no record. The shared request parser treated valid JSON `null` as a parse failure. `f55f3b82f5cdcd0fd6d2a0113316c7f14431afb3` preserves a parsed `null` and still rejects malformed JSON. The new regression failed before the fix, and all 18 core tests passed after it. The reviewer approved the fix. The [replacement ARM64 build](https://github.com/blessingmedia/ShopSure/actions/runs/46259034235) at `79b46bfb1d80bc38071779f9536571ce732c2142` and [full CI](https://github.com/blessingmedia/ShopSure/actions/runs/46259034236) passed. The independently inspected [APK](https://github.com/blessingmedia/ShopSure/actions/runs/46259034235/artifacts/15309609084) has SHA-256 `6d83382cc866db9d4b93cfef9cd1c5f5bc00cd97ef5655e1950553bb610634f0`, the existing pilot test signer, `com.shopsure.pilotci`, ARM64 only and a compiled loopback-only cleartext policy. Native Hermes targets `http://127.0.0.1:38417`.
- DR-205/209. The installed app signed in as the synthetic applicant and then switched to the customer. PostgreSQL confirmed the applicant session was revoked. The customer selected the seeded tee in size M, updated the Bag, entered recipient details and confirmed an authoritative USD 1.25 pickup quote. The app opened the no-money receipt. PostgreSQL confirmed a `pilot_confirmed` order for the customer, USD 0 shipping, one stock decrement and one confirmation audit event.
- DR-203/205/209. A separate size-L delivery order rejected the stale USD 4.50 quote with HTTP 409 after a synthetic rate change. The customer obtained a fresh USD 4.75 quote, confirmed with no payment, and read the receipt on the phone. Operations packed and assigned both orders in its browser workspace, with PostgreSQL verification. The assigned Courier queue reopened after a process restart and dispatched both orders. The delivery destination appeared for the courier in transit, and Collect showed only the pickup order.
- DR-200/205/209. A loopback test relay dropped the Collect receipt response after the API committed the pickup-centre receive. The handset retained its last confirmed status and displayed the uncertain outcome with Refresh orders. PostgreSQL had one receive event and the order was already ready for pickup. Refresh reconciled the handset. A synthetic incorrect pickup code returned HTTP 409 and the handset prompted for the correct code.
- DR-205/209/211. The customer obtained separate handoff codes through authenticated native order detail. Collect accepted the pickup code, and the assigned courier accepted the delivery code. Both mutations returned HTTP 200. The customer history showed Collected at USD 1.25 and Delivered at USD 4.75. PostgreSQL confirmed `pilot_released` and `pilot_delivered`, both in no-money mode, with one terminal audit event each. Courier and pickup-operator sessions were absent after sign-out. The USB reverse was restored to the API's direct port after the network test.
- DR-199/201/210. The customer added one Bag line and signed out. The applicant saw an empty Bag and empty order history, while SQL retained the customer's one line and showed zero lines for the applicant. The app's native sign-in rejected the staff administrator fixture with HTTP 401.
- DR-207. The Samsung accepted the independently inspected replacement APK. First-run onboarding opened the empty-application form. The applicant saved a draft, selected a synthetic JPEG in the Android picker, and submitted it from the installed app. Operations rendered and approved that same document through the browser with simulated Turnstile. PostgreSQL confirmed the pickup-centre assignment, the cleared document column, and one audit event for each upload, submission, view and approval. Refreshing the application on the handset opened approved Studio access.
- DR-185/205/208. In native Studio, two rapid Save draft taps produced one product and one creation event. Publish stayed disabled before the second image. The approved retailer uploaded both synthetic photos and published Samsung Pilot Tee. HTTP responses and independent SQL confirmed the two photos, US$2.50 base price, L/Olive stock of 5, M/Slate stock of 7, and one publication event. The separate customer account found the listing, opened both images and saw both size-and-colour choices on the handset.
- DR-205/209/210. The customer added the newly published M/Slate variant to the Bag and confirmed a USD 2.50 no-money pickup order. PostgreSQL showed seven units before confirmation and six after. Native cancellation returned HTTP 200, set the order to `pilot_canceled`, restored stock to seven and recorded one cancellation event. The prior pickup and delivery remained Collected and Delivered at their original totals. Both fixture Bags were empty at the end.

## DR-213 financial integration and pilot handoff

The isolated integration branch uses engineering `ced7ca3b72d1e0ce536ebde6ba3c745e42a438da` and the frontend handoff at `22e926235be448f51c507c8c13581a1d0f251578`. The frontend handoff pins the contract and records the accepted guest browsing, design, shared currency provider and development-only Screen Lab changes. The integration keeps the engineering withdrawal guard on Bag subtotal and line actions while using the frontend's exact unit-first conversion. Signed quote review and order history display stored currency and minor units. On a definitive quote conflict, the app requests a new signed quote when the customer selects **Review quote**, then requires a separate **Confirm pilot order**. An uncertain confirmation retries the original signed fields and idempotency key.

### DR-195 and DR-185 migration sequence

The last independent production evidence is the DbGate PostgreSQL 18.7 ledger through `007_demo_collections.sql`. A fresh private read of the live ledger, image and grants is outstanding. The candidate preserves applied migration files 001–007. It uses the original staff SQL from `422cf89` first and preserves the exchange-rate SQL bytes under 009. The separate shadow expansion and payment recovery candidates have their own release scope and approval gates.

| Apply in order | SHA-256 after LF normalization |
| --- | --- |
| `007_demo_collections.sql` (latest recorded applied) | `4413b8afae57130908236da3df2026149c2492d08b21efc69567bee88f74c021` |
| `008_staff_sample_catalogue.sql` | `ff6aa40079c9cc06a205250fc8288b83d83bd1ef9b4b9d2cfd0eb184c24750e0` |
| `009_exchange_rates.sql` | `38465a35c7ef507bebb98fff6d46e748aee966b94277d3a6b5c44aafe713f2e2` |
| `apps/api/tools/exchange-rate-grants.sql` (separate approval) | `92d51faa244b5442f2e45d9f6cdf3414b2874b4f0c96f34f597edc854e4190a9` |

The grant file requires the restricted runtime role and schema 009. Disposable pilot SQL order after migrations is `runtime-role.sql`, `pilot-checkout.sql`, `pilot-fulfilment.sql`, `pilot-retailer.sql`, `pilot-catalogue.sql` and `exchange-rate-grants.sql`. Keep the staff catalogue application changes on their own candidate. If a disposable database already recorded the former exchange-rate 008, restore a fresh 007 baseline for this rehearsal. The migration runner intentionally rejects the former filename. Before any production schema or grant change, obtain the private ledger and independent backup, restore and rehearse this exact sequence with the live role inventory, and record approval. A ledger mismatch requires reconciliation before execution. Exchange-rate activation, Paynow and Resend remain disabled for production. Commercial pricing, settlement and regulatory policy remain open.

### December pilot decisions

- DR-195 and DR-211 need a recovery decision before 15 December. The planned independent backup on 18 December leaves the earlier pilot limited to authorized isolation. The account owner must resolve the payment or spending-limit block under GitHub **Billing & plans**, then rerun the two workflows for the selected commit. The failed runs started no steps. [CI](https://github.com/blessingmedia/ShopSure/actions/runs/46265981306) · [Runtime rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46265981300)
- DR-210 should use the restricted runtime results for the financial boundaries and retain the live grant inventory and integrated audit gates. Tests use the recorded RBZ fixture and disposable principals.
- DR-202, DR-205, DR-207/208, DR-209 and DR-213 share the Samsung acceptance run. Use isolated retailer publication, customer quote and staff/collection accounts. Verify the old signed ZiG quote conflicts after a Control rate change, the replacement needs another confirmation, and order history keeps the earlier price after later rate changes. Record ARM64 build identity and device evidence.
- Linear denied the signed-in account access to the project. This handoff carries the issue-specific evidence while access is pending.

### Local verification record

- Production-capable code was reviewed at the source boundary under DR-210. The parser now rejects year zero, which the JavaScript date parser accepted but PostgreSQL cannot store. Native receipts now format the exact integer minor units even at the safe-integer limit.
- `node --test apps/api/test/rbz-source.test.js apps/api/test/exchange-rates.test.js` passed 6 checks. On disposable PostgreSQL 18.7, applied 001–007 with the runner's LF checksum rule, seeded the demo catalogue, and ran `pg_dump -Fc` followed by `pg_restore --exit-on-error --single-transaction --no-owner --no-privileges`. Verified the restored ledger and catalogue fixture. Then ran `TEST_DATABASE_URL=postgres://postgres@127.0.0.1:59673/shopsure_test SHOPSURE_TEST_RUNTIME_ROLE=1 npm test -w @shopsure/api`. All 24 checks passed, including the 008→009 upgrade, restricted permissions, currency sync, rate changes, idempotency, stale data, and immutable order snapshots. The synthetic dump SHA-256 was `3d01b697b1382c0f97c399f70f32b7068d509840070f3d40b7cfd418807ea41c`.
- `npm run typecheck:mobile` and `npm run lint -w @shopsure/mobile` passed. `EXPO_PUBLIC_API_URL=https://api.example.test npm test -w @shopsure/mobile` passed all 120 tests on a serial rerun after an earlier marketplace-test timeout. The new native test verifies that a rejected ZiG quote is replaced on review and that the second amount requires a separate confirmation. The earlier lost-response test verifies retry with the same signed fields and idempotency key.
- DR-202/213 physical status. ADB identified the Samsung SM-S928N and its ARM64 Expo Go SDK 58 app. The independently started loopback-only PostgreSQL 18.7/Hono fixture returned readiness and the published `40.00090378` rate with a version and `paymentAvailable: false`. Automatic execution review rejected the localhost Expo launch before Metro started and supplied the generic reason `blocked by policy`. The existing ARM64 installation was not built from the integrated source. No integrated journey was run on the phone. The fixture server and USB reverse mappings were stopped. Repeat on an approved ARM64 build or approved localhost launcher with the isolated fixture accounts.
- Frontend advanced independently to `63937c0f98016e0f89d324655e0e2477a98893c2` after the integrated handoff. Its follow-ups add browser cases and currency selector polish. Compare them in the next candidate with the frontend owner and run their separate browser suite. This candidate pins the already coordinated `22e9262` handoff and includes its own receipt precision fix and reconfirmation test.
- Android export passed with EXPO_PUBLIC_API_URL=https://api.example.invalid EXPO_PUBLIC_SHOPSURE_SCREEN_LAB=0 EXPO_NO_TELEMETRY=1 npm run export:android -w @shopsure/mobile. Hermes bundle SHA-256 be0e149693b4c73e13c003a2ceb97c52af62b2ccf553bdd84de9a133c8847b1b. A fresh ARM64 APK build remains pending.
- The Control browser rerun passed both the exchange-policy confirmation and System Health checks with `npx --no-install playwright test --config apps/web/playwright.workspace-login.config.js --project control --workers=1 -g 'previews exchange policy|System Health'`. The initial two-worker run timed out at the loading states. The verified Control and Operations bundles were reused because the web source tree is identical to the engineering checkpoint. ReUI markup and motion checks found no hits on the locally edited mobile lines.

## 29 November combined engineering candidate

- DR-195/210/213. `qa/shopsure-pilot-integrated` at `720ecf802ce26c0698913cb72d27881e92883438` merges the physical checkpoint `92bbf12` into the finance integration rooted in `ced7ca3`. It retains the legacy fulfilment scope lock and valid-null response handling. The hosted API image build initially failed because its Docker context excluded the shared decimal converter and manifest. The exact two files now have allowlist entries. Local restricted PostgreSQL 18.7 applied 008 then 009 on a seeded 007 fixture and passed all 24 API tests. The 18 core tests also passed. [Full hosted CI](https://github.com/blessingmedia/ShopSure/actions/runs/46271727877) · [Hosted synthetic restore and restricted-role rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46271727913)
- DR-213 frontend handoff. `qa/shopsure-pilot-frontend` separately pairs the proven engineering candidate with the reserved frontend checkpoint `63937c0f98016e0f89d324655e0e2477a98893c2`. It keeps the signed quote recovery and View orders action and tests exact formatting for the two largest safe integer minor amounts. The 37 targeted native tests, typecheck and native lint passed. The public rate, Control authorization, signed quote and retry contracts are in [exchange-rates.md](exchange-rates.md). A combined handset acceptance remains open.
- DR-195. The owner authorized VPS-local encrypted recovery for development. Verify a local isolated restore, live ledger and privileges, exact SQL rehearsal and rollback compatibility before requesting specific production SQL approval. Report the risk of total VPS or disk loss with that request. Independent off-host recovery remains outstanding. Keep commercial activation, Paynow and Resend disabled.

## 29 November investor candidate and VPS release gate

- DR-195. Authorized SSH access recovered. An encrypted same-VPS snapshot of the live PostgreSQL 18.7 database, required globals and upload tree passed full archive verification and an isolated restore. The live upload tree was empty. The isolated restore took 7 seconds and preserved the exact 001–007 ledger, ownership and ACL. Snapshot and image identities are recorded in the private operations recovery record. Daily and pre-release automation remains pending because the SSH account lacks sudo to install and enable the systemd units. Complete VPS or disk loss remains outside the backup coverage.
- DR-195/210. Rehearsed exact source `4431c31c76820fc2287df9f03a373e8b2ca0cfb6` against the restored database. Applied 008, 009 and the checked dependency-ordered grants. Confirmed six forced RLS tables and a restricted runtime, followed by authenticated Bag, signed ZiG checkout, one audit event, identical replay and immutable order history. The live image passed readiness and sign-in but returned an empty Bag when run on the migrated schema as the restricted role. The new candidate's ZiG switch-off preserved Bag and historical ZiG amounts, kept USD quotes available and rejected a pending ZiG signature. General application rollback remains open. Restricted-runtime cutover is a release gate. The live ledger remained at 007 after rehearsal.
- DR-202/213. [Full combined frontend CI](https://github.com/blessingmedia/ShopSure/actions/runs/46272603117) and [PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46272603123) passed. The [financial ARM64 build](https://github.com/blessingmedia/ShopSure/actions/runs/46273637737) at `260975d85e631394ce91b8f98ee3d850c9491d11` changed only the verification workflow. The inspected [test APK](https://github.com/blessingmedia/ShopSure/actions/runs/46273637737/artifacts/15315816745) is ARM64-only, package `com.shopsure.pilotci`, SHA-256 `2a375cdc10d3dbc5d35b6538593e72fe20ff4869f1aaaf65fd95f3b7040d3f27`, and targets `http://127.0.0.1:38417`. The hosted smoke job was skipped. The subsequent Samsung acceptance is recorded below.
- Investor deployment remains open. The candidate ran on isolated PostgreSQL with payments disabled and a recorded RBZ source. A published access-controlled HTTPS API origin and both dashboards sharing that isolated persistent database have yet to be verified. The APK's loopback origin is for the device rehearsal. Frontend actions, roles, conflict and retry responses are documented in [exchange-rates.md](exchange-rates.md). Qualify a pinned rollback image and verify persistence across the isolated investor surfaces.
- DR-210. Gitleaks 8.28.0 reported no matches in 267 commits reachable from the available origin tracking refs or in the logs from 46272603117, 46272603123 and 46273637737. The current GitHub artifact inventory listed APK and Screen Lab evidence. The financial APK was inspected separately. This scan covers the available refs and those three runs.

## 29 November Samsung financial acceptance

- DR-202/213. Installed and launched the prebuilt ARM64 artifact from verification revision `260975d85e631394ce91b8f98ee3d850c9491d11` on the Samsung SM-S928N. APK SHA-256 `2a375cdc10d3dbc5d35b6538593e72fe20ff4869f1aaaf65fd95f3b7040d3f27`, package `com.shopsure.pilotci`. USB reverse routed the app's loopback origin to API source `4431c31c76820fc2287df9f03a373e8b2ca0cfb6` and isolated PostgreSQL 18.7 under a restricted runtime. [Verified build](https://github.com/blessingmedia/ShopSure/actions/runs/46273637737)
- Customer sign-in, catalogue and Bag showed the same tee at US$1.25 or ZiG 50.00. The handset reviewed a signed five-minute ZiG quote at rate `40.00090378`. An authenticated superadmin used the Control API to preview and set `42.50000000`. The next handset confirmation returned HTTP 409 and required review again. The Bag still held one line, stock stayed at 20 and the database held zero orders. The handset separately reviewed a US$1.25 quote and the replacement ZiG 53.13 quote before committing the ZiG order.
- A loopback test proxy dropped the first committed HTTP 201 confirmation response. The handset showed Retry confirmation. The retry returned HTTP 200 with the same order ID. PostgreSQL recorded exactly one order at 5313 ZiG minor units, canonical USD 125 minor units, the replacement rate version and one confirmation audit event. Stock fell once from 20 to 19 and the Bag emptied. After switching Control back to automatic and successfully refreshing the recorded RBZ publication, the catalogue again showed ZiG 50.00 for the tee while order history and detail kept ZiG 53.13.
- DR-207/213. A synthetic approved retailer created a draft with two generated product images and published it through Studio endpoints. The draft was hidden publicly. After publication, Studio and the public catalogue returned 321 USD minor units. The handset found the item through search and displayed ZiG 128.40 and US$3.21 when switching currencies. This was a targeted publication-to-price check on an already approved retailer fixture.
- Control requests used the isolated authenticated API and a synthetic Turnstile response. Automatic rate refresh used a recorded RBZ response. The handset flow used no-money pilot checkout. The disposable proxy was stopped and the Samsung restored to the direct isolated API mapping. Investor HTTPS, browser Control acceptance against the shared persistent deployment, and a compatible production rollback remain separate release gates.

## 30 November investor HTTPS deployment

- DR-195. Pinned the general fallback at source `bdfa4a8fc077ccc87220acd2dfe6403c2f4f0e5e` and OCI digest `sha256:4fa7c8548abf5c59f2d0ae3c77115aae9eb51174bf1d279eb50b3ad0d95ddde6` in the VPS loopback registry. A synthetic PostgreSQL 18.7 rehearsal used the exact 001–009 ledger and restricted grants. Existing Better Auth sessions and Bag carried over. ZiG order detail and replay retained original amounts, an outstanding ZiG quote failed without a mutation, and both pre-switch and new USD quotes could be confirmed. Checked stock, audit, cross-account order denial and production-mode cookie headers. The fallback also passed with production investor mode enabled, source `90c1f5313fd9644e316fc812a65c79a6a0bc0746`, OCI digest `sha256:f1b22494f8023850456afdee01fb681dcd47b66a0eb48f7c1f77e60976c3a91d`. [Fallback evidence](https://github.com/blessingmedia/ShopSure/blob/76084602d23a82ce723eea90d35c234dc8cb1b21/docs/recovery.md#30-november-fallback-qualification)
- DR-196/211. The isolated investor API is reachable at `https://shopsure-investor-api.54llhf.easypanel.host` on the authorized test network. Running API source `1d43710c3a974e5ebf46214460553bc325c4a278` and image `sha256:bd506a319cda5663baa43dbbdbf2b4f31e566b376f6bdb39791ecda8163f65c5`. Traefik returned HTTP 403 from outside the allowlist. PostgreSQL 18.7 has no published port and uses dedicated persistent data and upload volumes and an unprivileged runtime role. Signup, Paynow, Resend and social providers are disabled. Live production remained on its existing deployment.
- Both investor dashboards were deployed from hosted bundle source `d1fe0a9b67d70062d33d9fb32bd812fb5c8a6dbe` and point at that same API. [Operations, deployment `8fbeda90`](https://shopsure-investor-operations.pages.dev/) · [Control, deployment `ebe66119`](https://shopsure-investor-control.pages.dev/) · [Hosted dashboard build](https://github.com/blessingmedia/ShopSure/actions/runs/46317121880)
- On the deployed API, secure Better Auth sign-in, sign-out revocation, anonymous private-route denials, customer-to-Control denial, and credentialed Control CORS preflight passed. A signed no-money USD order replayed to the same ID. A fresh session retrieved its unchanged amount after a deliberate investor API restart. The deployed exchange service fetched the official RBZ source successfully and published `40.00090378` with payments disabled. Four synthetic products and their variants are available on the protected catalogue. Three use repository photos in the separate upload volume. One synthetic retailer application and verification fixture were prepared for Operations review.
- Both real browser sign-in pages loaded their managed Turnstile challenge. Human verification expired during that attempt. The connected acceptance below records the later successful browser sign-ins. Additional investor network ranges must be enrolled before users outside the test network can access the API. Linear reached its sign-in screen and could not be updated in this session.
- Integrated frontend `43dffcf02929c3543bddf1a3261997136515374e` in dedicated `qa/shopsure-investor-release`. Exact checkout request fields, recovery links, withdrawals and order refresh remain covered. Typecheck, native lint and targeted native tests passed. [Hosted CI](https://github.com/blessingmedia/ShopSure/actions/runs/46318244849) · [Exact PostgreSQL rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46318244984)
- The replacement [investor ARM64 APK](https://github.com/blessingmedia/ShopSure/actions/runs/46321217617/artifacts/15334940739) was built from `59e2d6ba2464fb200876ebdb40117268cd12d00b`. SHA-256 `403e127b4f165954bfbadbab3784eb939a10f4b6cf77f2bab3abd33b54c27413`. Verified the `com.shopsure.investor` package, ARM64-only ABI, test signer, compiled investor HTTPS origin, and packaged cleartext denial. Both dashboard index pages and JavaScript bytes match the hosted artifacts. [Full CI for the APK source](https://github.com/blessingmedia/ShopSure/actions/runs/46321217751)
- The final [Mobile Screen Lab run](https://github.com/blessingmedia/ShopSure/actions/runs/46324388665) at `123c29d2c3203d5e1afc8eb0e38f8ee88e78af32` passed the guest, currency and viewport checks. The changes since the packaged APK cover browser test selectors.
- At this checkpoint, real investor browser sign-in was pending. The Operations browser trace showed HTTP 401 on Cloudflare Private Access Token probes. The investor API saw signed-out identity reads and no staff sign-in request from either test tab. Continue the managed human check in the operator's normal browser on the allowed network.


## 30 November connected investor acceptance

- DR-196/211/213. The owner completed the real managed Turnstile sign-ins for Operations and Control on the allowed network. The signed-in browser sessions showed the expected Administrator and Superadmin roles. Control previewed and confirmed a manual rate of `42.50000000` ZiG per USD. A browser reload retained the policy and its rate-history entry, and the shared API reported the same version and rate.
- Operations opened the synthetic verification image, selected the demo pickup centre and approved Harare Canvas Studio. An independent database read confirmed approval and clearing of the verification image. The retailer gained authorized Studio access and published the Market Tote with two photos and two variants through the deployed Studio API. Its draft had been hidden from the public catalogue.
- Installed the checksum-verified investor ARM64 APK from `59e2d6ba2464fb200876ebdb40117268cd12d00b` on the SM-S928N. A separate customer signed in, found the tote through search and selected Sand, size L. Catalogue and Bag showed ZiG 1,360.00. The handset reviewed and confirmed the signed ZiG pickup quote with an explicit no-payment notice. The new order reference starts `85293365`. [Installed artifact](https://github.com/blessingmedia/ShopSure/actions/runs/46321217617/artifacts/15334940739)
- Operations found that exact variant order after refreshing, packed it and assigned the synthetic courier in the browser. Courier dispatch, pickup-centre receipt and collection release used separate authenticated Courier and Collect sessions against the deployed HTTPS API. PostgreSQL held one event for each confirmation, packing, assignment, dispatch, receipt and release. The refreshed Operations dashboard and Samsung both displayed Collected for the same order.
- Control returned to automatic at `40.00090378`. A fresh customer session and a handset order refresh preserved the historical snapshot of ZiG 1,360.00 at `42.50000000` and the Collected status. The earlier restart check established persistence of the same investor database. Studio publication, Courier and Collect in this pass were verified through their real APIs. Customer checkout and final order display ran on the installed handset.
- Broader investor network enrollment, production restricted-role cutover approval, scheduled VPS backup installation and independent off-host recovery remain open. Linear denied workspace access to the signed-in account, so this handoff carries the acceptance evidence.

## DR-205 and DR-210 customer registration candidate

- [Registration candidate source](https://github.com/blessingmedia/ShopSure/commit/97020af012fe7c0c61b546591b110255fcfcfda3) is on `feat/dr-205-pilot-registration`, based on investor checkpoint `900a082`. The API has a loopback-only registration mode for `NODE_ENV=test`, with payments and social login disabled. Set `AUTH_ALLOW_SIGNUP=true` and an independent, random `AUTH_SIGNUP_PILOT_SECRET` of at least 32 characters. The investor and production configurations reject signup startup. This work used the existing identity and membership tables and grants.
- **Frontend contract.** `GET /api/auth/registration` returns `{ "enabled": boolean }` without a session. Treat a 404 from an older API as disabled. `POST /api/auth/sign-up/email` takes JSON with header `X-ShopSure-Request: 1` and exactly `{ name, email, password, code }`. The server trims the name and enforces 1–80 characters without control characters. It trims, lowercases and validates the email with a 254-character limit, and requires an unmodified 12–128-character password. The enrollment coordinator supplies `code`, the unpadded base64url HMAC-SHA256 of the normalized email using the candidate enrollment secret. The client receives the code only. Enter it with the matching email address. Codes are valid for the lifetime of the isolated candidate secret.
- **State and retry.** A valid submission returns `200 { "ok": true }` both for creation and for an existing email, without issuing a cookie. The first successful submission commits one Better Auth credential, one `customer` membership with neither privileged scope and one `customer_registered` audit event in one transaction. The existing credential remains intact on repeats. A client confirms the account through `POST /api/auth/sign-in/email`, then `GET /api/me`. After an uncertain enrollment response, try sign-in with the same details. If it still cannot be confirmed, retry enrollment with those details. Confirmed sign-in keeps the current shopping screen and product selection and leaves the next shopping mutation to the customer. Session restoration and sign-out use the existing Better Auth routes and native secure storage.
- **Errors.** Disabled signup returns `404 not_found`. Non-JSON input or a missing request header returns `415 json_required`. Invalid fields return `400 invalid_input`. Wrong enrollment codes return `403 registration_denied`. After 10 counted requests from the same direct peer, including validation errors, further requests return `429 registration_limited` with `Retry-After: 60`. Wait a minute and retry. A proxy or emulator relay can share one peer bucket. Email ownership remains unverified in Better Auth. Verification and password reset are unavailable while the mail provider is disabled.
- **Verification.** The [restricted PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46366420295) passed for the candidate API. It verifies identity, authorization, rollback and retry, concurrent signup and throttling, revocation and account isolation. [Candidate CI](https://github.com/blessingmedia/ShopSure/actions/runs/46366827159) passed, including the native interrupted-response and account-isolation regressions. The [installed emulator replay](https://github.com/blessingmedia/ShopSure/actions/runs/46370717313) created a new synthetic customer through the UI on PostgreSQL 18.7, returned to the authenticated Bag, restored the session after cold start, revoked it on sign-out and signed in as another customer. This used application source `97020af` and smoke source `1443f68`. The checkout and fulfilment evidence above remains the deployed investor acceptance record.
- **APK.** The [x86_64 artifact](https://github.com/blessingmedia/ShopSure/actions/runs/46366827191/artifacts/15352909209) is `com.shopsure.pilotci` and has APK SHA-256 `bf470682c3d1e109eb8c34fdf5a54449212471eb60d670aa18616d3c0b2e1dab`. The retained APK has the pilot test signer and compiles the HTTP origin `127.0.0.1:38417`. Manifest inspection verified cleartext only for `127.0.0.1`, with subdomains excluded. The emulator database was disposable and the registration replay did not use the investor service.
- Linear access remains unavailable. Keep DR-205 and DR-210 open for the wider pilot acceptance and integrated audit. An owner decision on production enrollment and email ownership verification is needed before public registration. DR-207 and DR-187 retailer lifecycle acceptance follows verified Stage 1 enrollment.

## DR-207 and DR-187 retailer lifecycle candidate

- [Source](https://github.com/blessingmedia/ShopSure/commit/9bada3767665761bc8f9afecd6da3e162b8c8920) is on `feat/dr-207-retailer-lifecycle` and incorporates the verified registration source. The existing lifecycle starts with `GET /api/retailer/application` and `PUT /api/retailer/application`. A signed-in customer saves a new draft without a revision. Updates to a draft or `changes_requested` application require its latest revision. Upload or replace the private document with `PUT /api/retailer/application/document/:revision`, then submit using `POST /api/retailer/application/submit` with `{ revision }`. The current adult and consent requirements remain in force. Stale and terminal draft writes return `409 application_locked`, including under the restricted runtime role.
- An administrator or superadmin reviews the submitted document at `GET /api/admin/retailer-applications/:id/document` and uses `POST /api/admin/retailer-applications/:id/decision`. Approval requires `{ status: "approved", revision, pickup_site_id }`. A request for changes or rejection requires `{ status, revision, reason }`. The current image stays privately stored during correction and is replaced on a successful new upload. Approval and rejection clear the image. Private review reads are limited to submitted applications and return no-store WebP.
- The approved customer can read `GET /api/retailer/studio/access`. Staff can call `POST /api/admin/retailer-applications/:id/access` with `{ action: "suspend", revision, reason }` or `{ action: "reinstate", revision }`. Suspension removes Studio access and public availability of the retailer's listings. Reinstatement restores Studio access with the listings as drafts. The customer's shopping identity remains independent. On stale revisions or conflicting decisions, refresh the application before retrying. After an unconfirmed response, read the current application before sending another mutation.
- **Staff queue contract.** By default `GET /api/admin/retailer-applications` returns the legacy array of up to 50 submitted applications. Staff can filter `status` to `submitted`, `approved` or `suspended`. With `paged=1`, the response is `{ items, next_cursor }` and contains up to 10 records. Pass the server's cursor unchanged as `after` with the same status and `paged=1`. An absent next cursor is represented by `null`. The queue is ordered by update time and ID. An application can move between pages or queues as staff act on it, so refresh before using a pending revision. New dashboards require a candidate API that supports this contract. Apply `pilot-retailer-queue.sql` after the existing `pilot-retailer.sql` in the isolated candidate. The separate index file preserves the pinned recovery SQL checksum.
- The [restricted PostgreSQL 18.7 lifecycle and pagination run](https://github.com/blessingmedia/ShopSure/actions/runs/46372086287) passed with two customers created through Stage 1 registration and synthetic verification images. It checked private replacement, terminal removal, reasons, concurrent staff decisions, audit rows, Studio suspension and reinstatement, customer access and pagination beyond 50. [CI and Chromium](https://github.com/blessingmedia/ShopSure/actions/runs/46371825036) passed on the same browser source. Chromium intercepts API calls for dashboard interaction tests. [CI at the backend fix](https://github.com/blessingmedia/ShopSure/actions/runs/46372086286) checks the final source. Real pilot document types and retention of unfinished applications still require owner policy. Linear remains unavailable.

## DR-185, DR-208 and DR-186 Studio product lifecycle candidate

- [Application source](https://github.com/blessingmedia/ShopSure/commit/9ced94a2bb1fe118bd3fd1d29fdb31a60e6d8222) on `feat/dr-208-studio-product-lifecycle` extends the existing retailer catalogue. Apply standalone `pilot-product-details.sql` after `pilot-catalogue.sql` on the isolated database. Set `PILOT_CATALOGUE_DETAILS_ENABLED=true` with test-mode retailer and catalogue flags and payments disabled. `/api/me` returns `pilot_catalogue_details: true` for customer sessions in this candidate. Studio still independently checks approved retailer access and ownership. Existing catalogue builds can use the original contract with the flag off.
- **Details and pricing.** `POST /api/retailer/products` accepts optional `category` and `description` with the existing name, USD base price in minor units and product-specific variants. The categories are Women, Men, Jewelry, Bags, Shoes and Accessories. `GET /api/retailer/products` includes the draft metadata, `details_revision`, and server-calculated USD `price_minor`, including the marketplace markup. To edit a draft, send `PUT /api/retailer/products/:id/details` with `{ name, base_minor, category, description, expected_revision }`. Use the returned revision or `null` for a legacy draft. A stale revision returns `409 product_details_changed`. To edit an active listing, unpublish it first. Public product detail includes category and description and omits the retailer's base price, markup and edit revision.
- **Gallery and publication.** Use the existing raw photo upload for a new image. `PUT /api/retailer/products/:id/photo/:key` replaces an owned draft image with a new key at the same gallery position. It requires `X-ShopSure-Request: 1` and a valid JPEG, PNG or WebP. A duplicate, stale key, rejected decode or quota error leaves the original gallery intact. Keep using the ordered `{ keys, expected_keys }` gallery update for cover selection, ordering and removal. Publication requires a category, description and two distinct photos. On `409` or an uncertain mutation response, reread the product before retrying. Withdrawal removes the listing from current discovery and checkout. Staff restoration returns it to draft. Existing no-money orders keep their snapshots when the listing is withdrawn or repriced.
- **Isolated storage bounds.** The candidate counts up to 50 products per retailer, including drafts and withdrawn records, which matches the existing Studio list bound. It checks a 128 MiB per-retailer budget against retained logical WebP bytes, including thumbnails. Replacement releases the old bytes in the same transaction. These are closed-pilot limits. Physical disk and WAL consumption remain deployment capacity considerations.
- The [restricted PostgreSQL 18.7 run](https://github.com/blessingmedia/ShopSure/actions/runs/46373358480) passed owner authorization, concurrent edits and stock, draft privacy, quota conflicts, replacement rollback, public visibility and repricing with an immutable historical order snapshot. [Full CI](https://github.com/blessingmedia/ShopSure/actions/runs/46373358431) passed rendered native Studio and customer detail tests, including edit and replacement controls. The [installed Android Studio run](https://github.com/blessingmedia/ShopSure/actions/runs/46373845860) enrolled and approved a synthetic retailer through the API. The installed app saved a new draft with a category, description and stock. The authorized fixture API attached two synthetic photos, then the installed app reordered and published the listing. The public catalogue returned the saved details, price and new cover. The [x86_64 APK](https://github.com/blessingmedia/ShopSure/actions/runs/46373845860/artifacts/15356112038) built from `24de440`, has package `com.shopsure.pilotci` and APK SHA-256 `af8aa9402466fc07b857423d469f251b7613a084c7aed66dcd15f2766e1f4852`. Linear remains unavailable.
- **Linear access restored.** Verified registration, retailer and Studio evidence was posted on DR-205, DR-210, DR-207, DR-187, DR-185, DR-208 and DR-186. Issue statuses still reflect the remaining acceptance and rollout work.

## DR-201, DR-191 and DR-194 empty marketplace candidate

- [Source `5fdac6e`](https://github.com/blessingmedia/ShopSure/commit/5fdac6ef6baa3f5a0856e45d50ab6c486652f995) adds catalogue categories and bounded discovery on `feat/dr-201-empty-marketplace`. The [restricted PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46381494459) started a separate fresh cluster. It verified zero products, variants and orders, rejected production seed commands, provisioned a synthetic administrator, created a centre through the staff API, enrolled seller and buyer separately, approved the seller, and created and published three listings through Studio API calls. The buyer discovered them, received one no-money quote and could no longer quote the withdrawn listing. PostgreSQL retained its product and variant records and recorded zero orders.
- **Public contract.** With the isolated catalogue-details flag enabled, `GET /api/catalogue/categories` returns the established category names actually present in the public catalogue. `GET /api/catalogue` accepts optional `category` together with `query`, `limit` and `after`. Pass the last product ID as `after` with the same filters. The catalogue and search caches key by category. Unknown category, malformed cursor and excess page size return 400. A legacy server may return 400 or 404 for the categories route. The native app uses its existing product-name suggestions in that case and surfaces transient read errors with Retry.
- The API startup and migrations leave the catalogue empty. Explicit seed commands are limited to development and test, and demo-order seeding requires the synthetic database target. A web build with `VITE_API_BASE_URL` also requires the live Operations or Control workspace selector. The current investor catalogue stays at its accepted deployment. The known legacy seeded tee has no current owner-authorized retirement route. Any retirement of existing listings should identify eligible records and preserve variants, audit and historical orders. Release still requires issue-specific live verification and approval.

## DR-205, DR-199 and DR-200 customer shopping state candidate

- [Source `a000311`](https://github.com/blessingmedia/ShopSure/commit/a0003117d964086f8b3c9fe77d7e7adccf348b2d) on `feat/dr-205-customer-wishlist` uses isolated `PILOT_CUSTOMER_STATE_ENABLED=true`. Apply `pilot-customer-state.sql`, `pilot-customer-preferences.sql` and, when checkout and retailer flags are also enabled, `pilot-customer-notifications.sql` after their prerequisites. `/api/me` advertises `wishlist`, `delivery_preferences` and `notifications` for the available customer capabilities. Each API requires the active account session and uses the existing transaction-local customer scope.
- **Wishlist.** `GET /api/account/wishlist` returns `{ id, active, name, price_minor, image_key }[]` for up to 100 saved entries. `PUT /api/account/wishlist/:id` accepts `{ saved: boolean }` and returns the confirmed desired state. The operation is idempotent. A previously saved but withdrawn product remains removable. Its current private metadata is excluded. A fresh save of unavailable stock by listing ID returns `404 product_not_found`. A full wishlist returns `409 wishlist_limit`. After an interrupted save, the native app reads the authoritative wishlist before changing the displayed heart.
- **Delivery preference.** `GET /api/account/preferences` returns `{ delivery_town: string|null }`. `PUT` at the same path accepts `{ delivery_town, expected_town }`. Use `null` to clear. The guard compares the current town value and returns `409 preferences_changed` on a divergent write. Replaying an already-saved value is safe. Checkout suggests the saved town only when the customer has yet to type one. The order uses the address reviewed in the server quote.
- **Notifications.** `GET /api/account/notifications` exposes up to 50 committed order and retailer workflow events as `{ id, action, subject_id, occurred_at, read }`. IDs are bigint strings. `PUT /api/account/notifications/:id/read` accepts `{}` and returns `{ read: true }`. The API exposes events only from the owner's application or the latest 100 orders. An unavailable or foreign event gives `404 notification_not_found`. The app offers Refresh after an uncertain read receipt. Events and read state are in-app only. No outbound notification is sent.
- [Wishlist PostgreSQL](https://github.com/blessingmedia/ShopSure/actions/runs/46382229312) and [delivery preference PostgreSQL](https://github.com/blessingmedia/ShopSure/actions/runs/46382829976) passed. The [combined restricted rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46383599685) and [combined CI](https://github.com/blessingmedia/ShopSure/actions/runs/46383599655) passed, including native component tests and Android export. Existing Bag and profile endpoints stay authoritative. Installed-device acceptance for the new customer-state screens remains separate.

### Fulfilment governance candidate

- **DR-184 order search.** Source `87575410f3fab5d0a2d94b2ff767b3e21f201bf8` passed [restricted PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/46424433233) and [combined CI with Chromium](https://github.com/blessingmedia/ShopSure/actions/runs/46424433226). Control Orders and Operations Orders/Shipments keep the active-first list until an explicit search. Chromium used mocked HTTP. PostgreSQL exercised the actual authorization, projections and cursor behavior.
- **Frontend contract.** An administrator or superadmin with `pilot_fulfilment_search: true` in `GET /api/me` can request `GET /api/pilot/fulfilment?paged=1`. Optional `status` uses a pilot order status. Optional `reference` is an eight-hex-character order reference or the full UUID. Optional `after` is the previous response's UUID `next_cursor` with the same filters. The response is `{ orders, couriers, next_cursor }` with up to 25 orders in UUID order. A null cursor ends the results. Order references can collide at eight characters. Malformed, repeated and unknown parameters give `400 invalid_input`. Courier and pickup operator paged reads give `403 access_denied`. Retry the same GET after an interrupted read. The unfiltered legacy response and transition endpoints retain their established contracts. Apply `pilot-fulfilment-search.sql` after `pilot-fulfilment.sql` for the status seek index. The search projection excludes customer contact, delivery address and quote data.
- **DR-188 staff provisioning.** Source `b9c1c63f5fbf3e5a27f39d76fb80304814601146` passed [restricted PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/46424904536). The existing CLI and Control demo pickup path commit Better Auth credentials, membership and an audit event together. A synthetic membership failure left no partially provisioned identity or session, and retry succeeded for the same account. Endpoint shapes are unchanged.
- **DR-188 and DR-189 invitations.** Source `260b1f9a9854c419a704ca245e4b229b42f36e47` passed [restricted PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/46426485259). It verified wrong and rotated code rejection, existing-account denial, pickup scope, expiry, throttling, rollback, a single concurrent redemption, native courier sign-in and Operations administrator sign-in. This is a loopback-only test candidate. Apply `pilot-staff-invitations.sql` after `pilot-fulfilment.sql`, and enable `PILOT_STAFF_INVITATIONS_ENABLED=true` alongside isolated no-money checkout. Automatic email delivery and account email verification are unavailable.
- **Invitation frontend contract.** Control superadmins see `staff_invitations: true` in `GET /api/me`. `POST /api/admin/staff-invitations` requires the exact Control origin and `{ email, role, pickup_site_id? }`. Eligible roles are `admin`, `deliverer` and `pickup_operator`. Pickup operators require an open centre UUID. The `201` response is `{ id, code, expires_at }`. The 24-hour code must be transferred separately through an approved private channel and excluded from URLs, logs and persistent UI storage. Reissue for the same email rotates its previous code. An existing account gives `409 invitation_account_exists`. An invalid or closed centre gives `422 staff_scope_not_found`.
- **Invitation redemption.** `POST /api/staff/invitations/redeem` accepts `{ email, code, name, password }` from the configured Operations origin or the explicitly trusted ShopSure native app. It returns `{ ok: true }` without a session. Continue to the existing sign-in for the assigned role. `409 invitation_unavailable` covers expired, invalid, rotated and consumed codes, or a closed centre. After an interrupted response, try normal sign-in first. Wait the `Retry-After` interval after `429 invitation_limited`. Roles and scope come exclusively from the stored invitation. Control Roles exposes issuance. The signed-out Operations page `/staff-invitation` checks `GET /api/staff/invitations` for `{ enabled: true }` before showing redemption. Configure `VITE_STAFF_OPERATOR_ORIGIN` to the candidate Operations workspace before issuing codes. The code is entered manually and excluded from the link.
- **DR-188 and DR-189 access changes.** Source `422ebea7f709e488317ab58503a8a13074e222a0` passed the [restricted PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46427096602) and [CI](https://github.com/blessingmedia/ShopSure/actions/runs/46427096613). The candidate includes administrators and couriers in the existing Control `GET /api/admin/staff-access` directory. Their only supported mutation is `POST /api/admin/staff-access/:id` with `{ role: 'revoke', expectedVersion }`. Scoped roles may also use `{ role, scopeId, expectedVersion }` for reassignment. The target row version protects concurrent changes. A successful mutation removes all existing sessions. Superadmins are excluded from target roles. The isolated candidate requires an explicit membership for fresh authentication and protected requests, including after revocation. Use `409 staff_assignment_changed` as a signal to check the current directory, `409 staff_courier_in_use` to finish assigned or in-transit work, and `409 staff_centre_in_use` to retain another operator when existing work requires coverage. This guard covers orders present at reassignment. The existing checkout still accepts supported pickup centres without checking operator coverage for future orders.
- **Integrated source and UI evidence.** All six stages are carried on `feat/dr-184-fulfilment-governance`. Source `7a224db743e6b6e2ecb142db1987f7aec801abaf` passed the [network-isolated PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46427684499) and [full CI with Chromium](https://github.com/blessingmedia/ShopSure/actions/runs/46427684502). Chromium exercised Control Roles and Operations invitation redemption with mocked responses. The PostgreSQL rehearsal independently verified the actual issue, redeem, sign-in, revoke and reassignment paths with synthetic accounts. Installed Android acceptance for registration and Studio is recorded above. The local copies of both candidate APKs and the accepted investor ARM64 APK were rechecked against their recorded SHA-256 digests. The investor deployment remains on its accepted release.
- **Linear availability.** The current session has no Linear connector. The signed-in browser account was denied access to the workspace. DR-205, DR-199 and DR-200 customer state and DR-184/DR-188/DR-189 governance evidence above are ready for the existing issues when the authorized connection returns. No issue status was changed.

### Real-user pilot release gates

- The independent integrated source review of `1d6a815d3b8a2926fa53f6874ad627f73b15349f` found no confirmed High or Critical issue in the changed authorization paths. The scoped invitation UI received its own source review. The new enrollment, Studio details, customer state and staff invitation flags require test mode. Signup and invitations bind the candidate server to loopback. A real-user release still needs an approved HTTPS candidate with managed Turnstile, exact browser and native origins, secure session cookies, reviewed membership policies, a schema and permission rehearsal, and rollback verification on the exact release revision. Verify that rollback preserves revocation. The legacy application treats an account with no membership as a customer.
- Owner decisions for the 15 December pilot are the enrollment and email ownership policy, any email verification and password recovery provision, accepted retailer document types and retention for unfinished applications, and approval of the separate release environment and eligible legacy catalogue retirement. Daily backup scheduling still requires authorized system administration. Existing investor order `85293365`, its ZiG 1,360.00 historical amount, release environment and rollback references retain their established acceptance record.

## Investor V2 internal release

- The separate branch is `release/shopsure-investor-v2`. The application source is `0f226a230a651e72737dae087ca4c61d664dd586`, with an Android verification-only follow-up at `f5918b126cfcf3a078e5ecb1cd1c5b70e9943758`. Reserved frontend source `43dffcf02929c3543bddf1a3261997136515374e` was already integrated. [Full CI](https://github.com/blessingmedia/ShopSure/actions/runs/46443146675) and [network-isolated PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46438568343) passed. The rehearsal used the same API and SQL bytes as `0f226a2`.
- The [signed standalone ARM64 APK](https://github.com/blessingmedia/ShopSure/actions/runs/46443146818/artifacts/15391407905) is packaged as `com.shopsure.investorv2` and targets the V2 HTTPS API origin. APK SHA-256 is `b76be5663d4149c9c568f52581035019f6341465efeb282085fd9abc2db0fdf2`. The dedicated signer certificate SHA-256 is `be93e8c0bc7397eda707df95fbc28c1e0a6ea101013cb9953dedd9e50e9a575d`. Android's packaged resource policy denies cleartext without exceptions. A downloaded copy matched the APK digest. It awaits the published route and connected Samsung acceptance.
- The existing VPS now has a private PostgreSQL 18.7 service `shopsure-investor-v2-db`, separate V2 data and upload volumes, and a restricted `shopsure_investor_v2_runtime` login. No DB port is published. All nine base migrations and 14 staged SQL files were applied on that empty instance, with a checksum receipt. The encrypted database and upload archive was restored on the VPS into a separate PostgreSQL 18.7 container. Both files matched their checksums. The restored role grants, migration ledger, empty catalogue and revoked synthetic courier were confirmed.
- Immutable API image `sha256:dc782b409bfe03b1b7fd60a999f53b72c2aaef1938838dc60013c2f13fbf3397` and fallback `sha256:24dce866224f226e996ed88f03ad1c1558f00fb61e0b049705e23a200a87e0e1` are in the existing VPS loopback registry under `shopsure-investor-v2-api`. Each exact image booted on the V2 schema without a public route. Both rejected a revoked synthetic courier's old cookie and fresh credential sign-in. The fallback retained production `INTERNAL_RELEASE_ENABLED=true` and used `AUTH_ALLOW_SIGNUP=false` and `PILOT_STAFF_INVITATIONS_ENABLED=false`. Its application runtime retained the restricted role. The V1 image is incompatible with the V2 revocation boundary.
- The planned API origin is `https://shopsure-investor-v2-api.54llhf.easypanel.host`. The planned Operations and Control origins are `https://shopsure-investor-v2-operations.pages.dev` and `https://shopsure-investor-v2-control.pages.dev`. The protected deployment requires a separate Managed Turnstile widget authorized for those two names, the public site key in `SHOPSURE_INVESTOR_V2_TURNSTILE_SITE_KEY`, and the secret in the private VPS configuration. The reviewed launch script is staged on the VPS under the V2 private directory. The initial synthetic Control and Operations accounts were provisioned through the existing CLI, with passwords stored privately. Use only the approved network ranges. No V1 route, data, widget or frontend branch was changed. Paynow and email delivery remain disabled.
- A Control superadmin on the exact Control origin can issue or revoke a customer code via `POST /api/admin/customer-enrollments`, using the recipient email and `action` of `issue` or `revoke`. Issue returns a one-time code valid for 24 hours. Transmit it only through an approved private channel. The recipient creates the account in the app with that email and the code, then signs in. Reissue cancels the previous code. The database stores the digest only. No email ownership claim is made. This procedure is for approved internal synthetic accounts.
- For supervised recovery, the Control superadmin independently confirms the internal account holder through the team's approved private channel and issues `action: recover` for the existing customer email. The user enters the recovery code and their new password in the same app form, then signs in. Recovery preserves the account identity and revokes existing sessions. The operation is customer-only and audited. Email verification, self-service password reset and public registration remain outside this release.
- Installed Samsung acceptance with on-device photo selection remains pending. Use two authorized synthetic product photos on the handset, complete one new retailer-to-customer cycle, then verify wishlist, preferences, notifications, account switching and sign-out. The connected Operations and Control invitation and revocation verification requires human Managed Turnstile and the authorized network. Linear has no usable connector in the current session and its browser account was denied access.

### 2 December investor access incident

- **DR-196 / DR-211.** Both V1 Pages deployments returned HTTP 200 and their JavaScript pointed to the accepted investor API origin. TLS certificate validation passed. On the reported network, Traefik returned a plain `403` without CORS headers to `GET /api/me`, its `OPTIONS` preflight and `/health/ready`. The network's current public IPv4 address was outside the existing `/32` allowlist. The browser therefore could not read a signed-out identity response and stayed on the temporary-unavailability screen. No allowlist change had been approved at this checkpoint.
- The pinned API was running and healthy with zero recorded automatic restarts. PostgreSQL was accepting connections. The API returned readiness `200`, identity `401` for a signed-out session, and preflight `204` from both exact staff origins when exercised inside the container. The private read-only database check confirmed order `85293365` at ZWG 136,000 minor units, released, with six transition audit records. There was no service restart or data change during triage.
- **DR-203.** The Windows Downloads folder held `shopsure-investor-arm64.zip`. The archived APK matched accepted V1 SHA-256 `403e127b4f165954bfbadbab3784eb939a10f4b6cf77f2bab3abd33b54c27413`. Verified V1 and V2 are standalone ARM64 packages at version code 1 with minimum API 24 and distinct package identities and signers. Both raw APKs were staged in Downloads. The Samsung SM-S928N subsequently connected and reported Android API 37 with `arm64-v8a`. `adb install -r` for V1 and a fresh `adb install` for V2 each returned `Success`, with exit code 0. The installed `base.apk` digests matched both source APKs. V2 cold-started successfully with no ADB reverse mappings. The original reported installer error was not reproduced or found in the retained installer logs. V2 connected acceptance still needs the API route, its Managed Turnstile widget, and both Pages deployments.
- **Availability gate.** Check existing API container health and recent restarts, then check HTTPS readiness from the intended operator network. For each deployed dashboard, confirm its compiled API origin, an `OPTIONS /api/me` response of `204` with that dashboard's exact CORS origin, and a signed-out `GET /api/me` response of `401` with the same origin. Complete a real Managed Turnstile sign-in on both dashboards and verify each assigned role. An edge `403` without CORS requires checking approved network access before changing the service. Match the APK to its recorded package, signer, ABI, minimum SDK, digest and HTTPS origin. Record an actual Samsung install and API session from the approved network before calling a release available. Retain the exact primary and qualified fallback images and keep the database runtime restricted.

## 5 December engineering continuation

- **Candidate.** Use `integration/android-pilot-20261205` based on qualification `5e2bc4797be57e0f08b568e3a8b2396e1a5fe83e`. GitHub verified the accepted Investor V2 release tip `5132add499e8f44204047740aa54d468927301f3` and Android Preview `8c81a141c89ef09caa460c799f1ce5efb4986fad`. Preview is 10 commits ahead and 109 behind the release from common ancestor `43dffcf02929c3543bddf1a3261997136515374e`. Qualification includes the connected fulfilment lineage and later staff-session and listing-approval work. Bring over compatible, individually verified Android presentation changes.
- **Android evidence.** On the Samsung, Preview package `com.shopsure.uipreview` stalled order `A37F201D` before dispatch and both signed-in staff hosts landed on Page not found. The original Markdown report and 14-screenshot evidence ZIP were preserved in the working repository's `.local-demo/qa-evidence/android-preview-20261205/`. SHA-256 for the report is `1b6e3c1fbc824b5b12d8094f6bd6fe46c2477c7f71dc770bfe2e45fe85e0313c`. SHA-256 for the ZIP is `1d856736c15afdec6c44130254bfea49fb72d85712b112b5b20cc79c260fd316`.
- **DR-184 integrated candidate, awaiting installed acceptance.** Source `430ccae9ba7db8a20f7db58e4c28d7af02dac607` combines independently reviewed connected Studio readiness, Operations queue and packing, and the existing authorized Courier and Collect transitions. New orders bind to the retailer recorded at checkout. A scoped projection carries item names, options and quantities for that retailer. Operations retains assignment authority. The previous audit and financial snapshots stay authoritative. The approved Android receipt-heading change from `244be3e` is included.
- **Independent review.** The reviewed frontend `5b7af114` keeps Orders reachable after an independent catalogue failure, clears loaded rows after an access denial and reconciles a lost readiness response by refreshing. The reviewed backend `ecc595af` requires catalogue support, checks projection access in readiness, atomically closes canceled and packed orders, rejects a closed-order replay and prioritizes actionable unassigned orders. The reviewed Android workflow `39948b82` builds the separate ARM64 test package and verifies the packaged cleartext exception against the loopback host alone.
- **Exact candidate verification.** Restricted PostgreSQL 18.7 passed 35 tests, including the named connected Studio readiness and single handoff test. Native typecheck and lint passed, all 135 native tests passed, and both Android bundle exports passed. The hosted Chromium suite passed 63 with seven project-specific skips. The isolated rerun at source `b58947ab6306ecca8ebfbe12eaf30260cfcd2685` completed successfully. Artifact `15948712933` contains package `com.shopsure.pilotci`, version `1.0.0`, ARM64 ABI only, and the compiled loopback backend `http://127.0.0.1:38417`. Packaged network inspection passed with base cleartext disabled and a single non-subdomain exception for `127.0.0.1`. APK SHA-256 is `83e28862af18835c743d40c2583d6aa233cc44e80604f7856e70e24948f65729`. The test-signing certificate SHA-256 is `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. The artifact ZIP SHA-256 is `6c007c5824d999117c75e3f04999d3bc2c434375f892417410218c9abc404083`. [PostgreSQL](https://github.com/blessingmedia/ShopSure/actions/runs/47555457618) · [CI and Chromium](https://github.com/blessingmedia/ShopSure/actions/runs/47555457668) · [First ARM64 build](https://github.com/blessingmedia/ShopSure/actions/runs/47555457734) · [Verified ARM64 artifact](https://github.com/blessingmedia/ShopSure/actions/runs/47557057428/artifacts/15948712933)
- **Cutover and phone gates.** Apply the staged `apps/api/tools/pilot-studio-fulfilment.sql` after pilot fulfilment only in an authorized isolated environment before enabling `PILOT_STUDIO_FULFILMENT_ENABLED`. Verify each sellable retailer has an approved Studio actor. Keep the feature available for unready enrolled orders until they are resolved. Pair the isolated ARM64 APK with the connected test API through ADB reverse on TCP 38417. Use the phone to repeat readiness, order discovery and assignment, a refresh after interrupted response and restart, scoped pickup, receipt and release, and final Customer Collected. This execution environment has no ADB binary or authorized Windows device surface. Physical installation and the connected handset flow were not run. Production promotion and installed/deployed acceptance remain open.
- **DR-194 queued.** Preview strips the configured staff URL path and appends `/operations` or `/control`; both standalone sites produced Page not found after sign-in. The qualification APK guards the prototype workspace route away from connected sessions. Confirm the approved V2 mobile entry and hosted route contract before porting any launcher behavior. Capture first sign-in, refresh, relaunch, logout, expiry and invalid or unauthorized links for both roles.
- **Linear access.** The connected account currently resolves to the `Blessing Media` workspace, where issue `DR-184` is not present. The 5 December `docbennyt` contract and issue update remain an explicit authorization gate. Resume DR-184 installed acceptance before starting DR-194, using the [engineering loop](engineering-loop.md).

## 14 December overnight pilot checkpoint

**Disposition: no-go for a real-user launch on this evidence.** A supervised,
no-money QA rehearsal can proceed once the existing Windows/Samsung setup is
available. This branch is a review checkpoint, not a production release.

- **DR-184 / DR-202 / DR-203, candidate identity.** The remote integration tip
  was `878b3ba6444d8df274a16b553d1da3e7817fa165`. The signed
  [isolated ARM64 APK](https://github.com/blessingmedia/ShopSure/actions/runs/47557057428/artifacts/15948712933)
  is from `b58947ab6306ecca8ebfbe12eaf30260cfcd2685`. Between the application
  revision `430ccae9ba7db8a20f7db58e4c28d7af02dac607` and the remote tip, only
  the Android verification workflow and this continuation file changed.
  Downloaded ZIP and APK SHA-256 matched the recorded values above; ZIP integrity,
  the ARM64 library path and compiled loopback API were checked. CI metadata
  records `com.shopsure.pilotci` 1.0.0 (code 1) and the test signer. The ARM64
  build job passed; its Android smoke job was skipped. This loopback app requires
  TCP 38417 forwarded to the isolated fixture. Do not replace the five-tab
  Investor V2 app with this QA package. The Windows checkout, installed package,
  current handset state, and any newer local APK were not visible overnight.
- **Separate HTTPS Investor fallback.** Also downloaded and verified the
  [December 2 signed Investor V2 artifact](https://github.com/blessingmedia/ShopSure/actions/runs/46842069102/artifacts/15583704828).
  It is source `414df19f780b7e69184a6041bfa652af21d7cf58`,
  `com.shopsure.investorv2` 1.0.0 (code 3), with the recorded dedicated signer
  and the bundled V2 HTTPS API origin. The ZIP and APK hashes match the prior
  acceptance record. It is a verified archive, **not** a claim that it matches
  the more recent Windows checkpoint or today's installed phone build.
- **DR-184 / DR-185–189 / DR-196–201 / DR-205 / DR-207–209 / DR-211 / DR-213,
  isolated API evidence.** Re-ran the repository commerce suite and the fresh
  marketplace suite against separate disposable loopback PostgreSQL **18.7**
  databases after checking version `180007`. Totals: **24 + 11 passed**. This
  includes scoped Studio readiness, one connected custody handoff, pickup/release
  once, synthetic listing approval and private photos, customer preferences and
  notification read state, expiring staff sessions, and immutable ZiG quotes
  under the restricted runtime. It does not substitute for the exact APK on
  Samsung against that same database version, actual deployed RBZ refresh,
  production backup/rollback acceptance, or real provider transactions.
- **DR-194, local web fix.** Reproduced both legacy mobile bookmarks landing on
  Page not found after staff sign-in. Normalize only the matching standalone
  Operations or Control host's old path to its existing Overview section. Leave
  the bookmark URL, authentication, cross-workspace handoff and ordinary paths
  intact. Two before-fix Chromium tests failed as expected; the candidate passed
  three parser checks and six focused Chromium checks across both builds,
  including sign-in, refresh, opposite-host not-found, session restoration and
  sign-out. Independent source review found no issue blocking the narrow change.
  Local Chromium used simulated auth/API responses. Do not deploy before
  checking hosted SPA fallback, real staff sign-in and session expiry and then
  the approved phone entry, after DR-184 device acceptance.
- **Cross-workspace regression.** Web unit tests passed 116, shared core tests
  passed 18, and native component tests passed 135; native typecheck and lint
  passed. Both Vite dashboard builds succeeded. The full staff Chromium suite
  completed with 65 passed and seven workspace-specific skips after replacing
  an immediate mock-state assertion with a bounded check that still requires
  the exact readiness request. Four 360px mobile web currency cases passed in
  light and dark, including stale/offline recovery and a signed quote retry.
  Both 360px guest web cases passed on rerun after allowing for the cold
  Metro bundle; the initial light run timed out on navigation before any app
  assertion. These are not handset results.
- **DR-213 live observation.** The Investor V2 exchange-rate endpoint returned
  HTTP 200 with `availability: stale`, `sourceFresh: false` and
  `paymentAvailable: false`. The [official RBZ monthly archive](https://www.rbz.co.zw/index.php/research/markets/exchange-rates/13-daily-exchange-rates/1682-november-2027)
  is titled December 2026 despite its slug and links the 9–11 December PDFs.
  The 14 December row did not have a download link at the overnight check.
  This is a candidate for supported PDF discovery, not a verified fallback
  from the deployed API host. The daily-page check from this environment
  timed out; the live stale state does not identify today's upstream cause.
  Do not bypass the prior challenge or enter a rate manually. Verify the
  official archive and dated PDF from the approved runtime across multiple
  days before implementing an automatic feed. No rate was changed.
- **DR-214.** Existing Better Auth/Expo client and server wiring were reviewed.
  The connected Android UI lacks a Google action and the accepted internal
  config keeps Google off. Continue on an isolated signed HTTPS candidate only
  after checking the exact app package, signer, callback and approved profile.
  Preserve enrollment and existing account ownership; do not create credentials
  for the loopback debug artifact or change staff sign-in.
- **DR-204 / DR-209.** Android uses the isolated no-money flow. Existing Paynow
  code uses the browser initiation path and an injected transport under its test
  gate; it is not deployed EcoCash Express acceptance. Merchant dashboard Test
  Mode, authorized test credentials, native provider routing and acceptance
  remain open. **Zero actual provider scenarios attempted.** Do not enable
  live payments, real billing, or a parallel provider implementation.
- **Production access and Linear.** Investor V2 readiness returned HTTP 200
  over the recorded HTTPS origin, a service check only. The Control shell
  returned HTML 200 at root and `/control` while the Operations checks timed
  out from this network; neither establishes authenticated deployment behavior.
  No changes to deployed traffic, grants, data, hosting or financial settings.
  This is targeted defensive verification, not a full security audit or a
  production restore on the exact candidate. The Linear connection
  did not return DR-184 and the exact project in the cloud browser required
  sign-in. The 14 December project contract and all 35 current issue statuses
  could not be reviewed there; no issue was created or marked Done. Reconcile
  evidence with the existing issues when the authorized project is available.

Next: restore authorized Windows/Samsung access, identify both packages and
compare the actual installed candidate hash to the archived APK. Replay DR-184
from a fresh synthetic no-money order through Studio readiness, Operations
assignment, Courier, correct Collect centre and final customer status, including
one interrupted operation/restart and one recorded release. Check API and
restricted PostgreSQL 18.7 identity and audit rows for that same run, then
qualify DR-194 on both hosted staff entry points. Leave the accepted Investor
package and all real accounts untouched.

## 15 December 2026 — Samsung recovery and pilot decision

**No-go for a real-user pilot.** Work is on `integration/pilot-recovery-20261214` from
`a73d15b93dc73a3c82ca3734db016ec25a95ef88`. The implementation and regression
checkpoint is `2c6548a092efcb721d9f1abde0c50b9eedc78c3b`. Leave the unrelated
dirty primary checkout alone. No production data, traffic, grants, payments or
schema changed. The 14 December contract was recovered in the docbennyt
browser workspace. All 35 existing issues DR-180 through DR-214 received
evidence comments. DR-194 and DR-214 moved to In Progress. No new Done.

### Which Android build was tested

- Samsung SM-S928N. The retained HTTPS package `com.shopsure.investorv2`
  1.0.0 (3) matched the archived APK SHA-256
  `9f4b5a7a2d5d25252481ae7472346f4aaa2a68f8b1fb59c53c9fb6d020717834`.
  Signer SHA-1 `FA:AA:95:16:84:9D:AF:94:DA:69:D6:37:B7:09:94:55:12:1C:9E:D3`.
  Compiled origin `https://shopsure-investor-v2-api.54llhf.easypanel.host`.
  The adjacent five-tab source was recovered. The original binary's exact
  source commit remains unproven.
- [ARM64 CI artifact](https://github.com/blessingmedia/ShopSure/actions/runs/49227403663/artifacts/16723514526)
  at `ca8c7540da275500a4730e6cbdfc9b5acb06f48a` installed and verified on
  device as `com.shopsure.pilotci` 1.0.0 (1), SHA-256
  `ec7d7aae4cc674a24fa4acb86447d2bb0df0300c028ad2d50137db110406da3d`,
  test signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`.
  This build uses `http://127.0.0.1:38417` via ADB reverse to the isolated
  API. Device results below used restricted-role PGlite 18.6. They do not
  establish shared HTTPS, native PostgreSQL 18.7 or production acceptance.

### Evidence from the isolated run before the pause

- DR-184, DR-188, DR-189, DR-201 and DR-209. Repeated pickup on the new build
  (B78EE4DC after DB6EBC27). Guest selection survived sign-in, size M,
  Bag and USD 11 no-money checkout. Studio recovered after dropping the
  committed readiness response and refreshing/restarting. Operations used
  the authenticated API for packing and assignment. Premature packing was
  refused (409), buyer Studio access refused (403), alternate courier excluded.
  Phone dispatch, Collect receipt, wrong-code rejection, valid release and
  customer Collected detail verified. Release replay returned the same state,
  code retrieval then returned 409, seven distinct audit events occurred once
  each. A lost checkout response (9ECA2F31) recovered the same order on retry
  with one creation event. Cancellation (1C64CCAA), wishlist, search,
  categories, Gweru preference and notification read state after restart
  verified. A second user saw no notifications.
- DR-196 API only. BD57D850 included USD 3.25 delivery to Gweru in USD 14.25.
  Concurrent confirmation returned 201/200 for one order. Destination was
  restricted to the assigned in-transit courier. Collect refused the wrong
  method (404), incorrect code failed (409), successful delivery replay
  produced no duplicate among six audit actions.
- DR-207, DR-187, DR-208, DR-185 and DR-186 API only. Synthetic customer,
  document review, changes, replacement, stale decision refusal, approval,
  Studio access and retained Bag. Two distinct PNGs required, duplicate
  refused, gallery reordered, product hidden before staff approval, visible
  at 125 USD minor units after approval, stale stock edit refused, withdrawal
  hid it again. Eight product audit events. Repeat on signed mobile and
  deployed dashboards before acceptance. No commercial catalogue seeding.
- DR-194. Three route parser tests passed. Both hosted sign-in shells loaded.
  Still need authorized post-authentication landing, refresh and direct links
  on Operations and Control with managed Turnstile.

### Implementation, review and release gates

- `ce9ce00dd7c9a5019c73860d2ee6a03547c1144b` recovered the five-tab
  experience and tightened catalogue failure handling. Independent review
  identified silent throttled retries, malformed responses, array search
  parameters and duplicate keys. Corrections and focused regressions were
  integrated. The final test-only commit protects guest intent restoration.
  141 native tests, lint and type checking passed.
- `cf56b6f4f99fc4bafeaa370672ad3b503993abf2` disabled implicit account
  linking and provider signup including explicit signup requests. Staff
  authentication unchanged. New identities still require controlled enrollment
  and an authenticated, ownership-verified link before they can use Google.
- DR-204/209. `64ac7103f0efb78af07ba1be24b23522200f7286` requires a verified
  matching USD poll before settlement or stock restoration. Callback is a
  hint. Missing currency and lost initiation stay pending. Thirteen simulated
  cases included two independent review follow-ups. Thirty-two API tests
  passed. **Zero provider transactions**. Paynow requires merchant sign-in,
  documented test email, private test credentials and proof of merchant Test
  Mode. Direct EcoCash sandbox access was also unavailable. No activation.
- DR-195/210/211. [CI and restricted-role PostgreSQL 18.7 restore rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/49227220558)
  passed for the API changes. Full isolated security review, linked hardware
  run against native PostgreSQL, deployed DB and image identity and release
  rollback remain open. On 15 December local command startup failed before
  ADB when managed networking required the elevated Windows sandbox backend.
  Recheck the device and verify the EDB archive checksum before using it.

- DR-213. On 15 December the public V2 exchange endpoint still served the
  10 December version `08231cfd-f4ab-4d1b-bb3c-3a4c3aa4f4fd` as stale with
  sourceFresh and paymentAvailable false. The candidate parser accepted the
  [RBZ page](https://www.rbz.co.zw/index.php/13-daily-exchange-rates)
  rendered 15 December table (26.4134 reference mid). This does not prove
  server-side fetch success. Check the Control last attempt, pending anomaly
  review, and server fetch status against `docs/rbz-source-recovery.md`
  before any change. Do not substitute the mid for the commercial rate.
- DR-214. Owner completed consent configuration for `shopsure-517706`.
  Confirmed External / Testing, one authorized tester and only OpenID, email
  and profile. Created Android OAuth for the verified Investor V2 package and
  certificate above and Better Auth web OAuth with the exact redirect
  `https://shopsure-investor-v2-api.54llhf.easypanel.host/api/auth/callback/google`.
  No billing, publishing, Apple, app login or production activation. Save the
  one-time secret only in approved private server configuration. Independent
  review confirmed that Investor, internal release, signup and staff invite
  guards still reject Google. The mobile button is disabled and there is no
  explicit linking route. Next require the isolated server origin, register
  its exact callback and use an authenticated, enrolled customer with
  verified ownership. Prove link conflicts, consent cancellation, revoked
  sessions, account isolation, restart and guest intent on signed hardware.

Next device gate is DR-184 on the same approved release and restricted
PostgreSQL 18.7 with matching audit rows, then DR-194 hosted staff landings.
Keep the no-money boundary and preserve the installed HTTPS app.

### DR-214 follow-up on 15 December

Integrated `752a16b5ab6886d51dccb0e264dc0babd50f0a2a` by merging the
isolated GitHub branch `qa/dr214-customer-session-20261215`. Local worktrees
could not start after the pause. The only changes against the documentation
checkpoint are `apps/api/src/identity.js` and `apps/api/test/google-session.test.js`.

- [Red](https://github.com/blessingmedia/ShopSure/actions/runs/49497717536)
  at `aa253cc44afc5c41d2b8f7da80c9dbcbcdb17ad6` showed three missing
  rejections for social sign-in, callback and absent hook context. The email
  control passed.
- Independent review approved `060b4a595f4d5a8653465c68352a02e356e3dec0`
  against the pinned Better Auth 1.7.26 endpoint context. On a Google-enabled
  customer instance, only the email sign-in endpoint retains the previous
  pilot role policy. Other sessions require an explicit customer membership,
  including when context is absent. Staff and provider-off behavior are
  unchanged. [Worker CI](https://github.com/blessingmedia/ShopSure/actions/runs/49498016348)
  passed with 43 API passes, zero failures and one skip.
- The scoped tests exercise the session hook only. Explicit linking can
  complete without creating a new session. Verify ownership and membership
  separately at link initiation and callback. The current Hono allowlist
  also omits the Expo authorization proxy required for browser return.
  Do not open a general auth wildcard. Confirm secure private storage of the
  web client credentials before isolated testing. Rechecked the saved
  Android package, SHA-1 and sole web redirect. No Google grant was attempted.
- Two new Linear issues appeared after the original 35. DR-215 now distinguishes
  the Expo demo, Investor V2 and CI package identities from Play distribution.
  DR-216 records the missing iOS signing and device evidence. Neither was
  submitted or moved to Done.

[Integration CI](https://github.com/blessingmedia/ShopSure/actions/runs/49498576017)
at `752a16b5ab6886d51dccb0e264dc0babd50f0a2a` passed. Native 141/141,
API 43 passed and one skipped, Chromium 65 passed and seven skipped. Android
bundle export, non-root API image health and change secret scan passed.
[Runtime role rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/49498575974)
restored a synthetic PostgreSQL 18.7 backup and exercised the restricted
login successfully. No new app binary or deployed API was produced by this
backend change. The V2 public readiness check returned ready again. The
deployed revision and database still need authorized confirmation. Linear
comments were checked in the docbennyt workspace including both new issues.
No release disposition changed. Resume with the signed hardware and hosted
staff gates above once the Windows command sandbox and managed login are
available.

### 15 December — DR-214 account ownership and membership removal

The owner confirmed private storage of the Google web secret. Its value was
not needed or accessed. **Paynow is paused by owner instruction until
explicitly resumed.** Do not switch to a fallback payment provider during
the pause. Continue the no-money workflows.

After the new Windows retry the command sandbox still failed before ADB
started. Managed networking requires the elevated Windows sandbox backend.
Current USB status, local workspace, archive and installed APK were not
rechecked. Keep the prior physical evidence separate.

The isolated branch `qa/dr214-google-ownership-20261215` started at
`160c514d47d80fa869c6b594fc6b3f409507f04d`. In the existing serial
PostgreSQL registration suite a synthetic enrolled account and a pre-existing
Google link fixture exercise Hono and Better Auth. The test generates a
temporary signing key, supplies the corresponding public keys locally and
prevents external fetches. It does not perform consent or create the link
through the application.

- Initial ownership checks passed at `50e42b18febed78522323b82dc9d04cec7b733c5`.
  Unknown user, conflicting Google subject, unlinked matching email, incorrect
  audience, issuer and expiry were refused. The existing link preserved the
  enrolled user ID, and a new API instance restored the session.
- [Regression run](https://github.com/blessingmedia/ShopSure/actions/runs/49501929304/job/152394285539)
  at `526af54d94353814eb0a2bb94a458325eb63510f` removed the synthetic
  membership. The same cookie still obtained HTTP 200 on `/api/me`.
- Independent review approved `27810806a3445d6e63080aa49d8b627351e616c8`.
  When Google is configured, protected API requests now require a current
  membership. This also applies to email sessions in that configuration.
  Sign-in, staff role rules and Google-off behavior are unchanged. The
  membership check denies access. It does not delete a Better Auth session.

[Runtime PostgreSQL rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/49502154478)
passed with 25 and 11 checks, no skips. The restored session received 403
after membership removal. The cookie received 401 after sign-out and the
fixture verified zero remaining sessions. [CI](https://github.com/blessingmedia/ShopSure/actions/runs/49502154481)
reported 45 API passes, one skip, 141 native passes, 65 Chromium passes
and a clean change scan. The exact reviewed commit was fast-forwarded to
the integration branch. No production or Investor configuration changes.

DR-214 remains open. The synthetic test models an existing link and exercises
the ID token endpoint only. Prove explicit customer-owned linking, Expo
browser return, consent, replay protection and signed-device behavior on
an approved isolated origin. Resume DR-184 and DR-194 with command access
and the appropriate hosted logins. No real-user release approval.

### 15 December — native PostgreSQL 18.7 and Samsung replay

Windows command execution recovered. ADB 37.0.0 saw SM-S928N. Both prior
Investor V2 and pilotci APK hashes above matched installed bytes. GitHub
`4fac6381577d07e0f2d0c1fe180f9dc6d66e5c39` had no newer mobile changes.
Synced both changed API runtime files into the isolated local checkout
(f849796) and verified their Git blob IDs against the remote. Kept unrelated
work untouched. EDB ZIP SHA-256 matched the recorded publisher checksum.
Used loopback-only PostgreSQL 18.7 and the restricted application login,
API 38437 through device reverse 38417. No hosted mutation.

- DR-184 pickup 74ffa3f1. API double confirm 201/200, premature pack 409,
  buyer Studio 403. Samsung Studio readiness response dropped after server
  200. UI showed uncertainty then recovered on refresh and restart. Authenticated
  Operations API packed and assigned. Alternate courier excluded. Samsung
  Courier dispatched and Collect received, rejected a wrong code visibly and
  released correctly. Replay returned the same state and code retrieval 409.
  Customer completed order 74ffa3f1 showed Collected and no payment. A later
  UI dump exited 137 and phone dozed. The separate scoped read captured
  order ID, status and disclosure. Independently checked the seven audit
  actions once each (confirmed, studio ready, packed, assigned, in transit,
  ready for pickup, released). Independent harness review distinguished
  API checkout, assignment and code retrieval from handset actions. Still
  need wrong-centre and unauthorized assignment proof and shared acceptance.
- DR-196 delivery 143eab5a, API only. Resumed after a fixture sign-in 429.
  USD 14.25 including Gweru shipping 3.25. Concurrent confirmation one
  order, scoped destination in transit, wrong method 404, wrong code 409,
  delivered replay, six distinct audit transitions. Dump and clean database
  restore matched migration ledger and aggregate checks (9 migrations,
  2 pilot orders, 0 commercial orders, 21 audit rows, stock 18, 1 release).
- DR-209 after restore rehearsal. Harare saved for buyer only. Stale update
  409 preferences_changed. Alternate recipient in Gweru quoted shipping 325
  minor units without changing home town. Changed name after quotation
  returned 409 pilot_quote_changed. Still require handset confirmation and
  reconciliation with latest owner text.
- DR-194 both hosted entry paths reached sign-in only. Need managed login,
  landing and reload. DR-214 release button remains disabled. Do not change
  Investor gates. Paynow paused. Linear connector could not resolve DR-209
  and browser remained on desktop-app redirect. Carry these notes to the
  existing issues when accessible. No new Done or real-user approval.

### 15 December — Samsung alternate-recipient checkout and staff host clarification

- DR-184. On unlock the retained detail view on Samsung displayed order
  74ffa3f1, Collected and the no-payment disclosure together.
- DR-209 / DR-196. Same pilotci APK and API runtime as the previous replay,
  fresh restricted native PostgreSQL 18.7 fixture. Selected Harare on phone,
  added one synthetic size M item via API, restarted the app and verified
  Harare prefilled the delivery town. Entered a different recipient, test
  phone and Gweru address on Samsung. Verified recipient and address on
  review and confirmation of 09feb9ed, USD 11 plus 3.25 shipping, total
  14.25. No money taken. Authenticated fixture APIs performed fulfilment.
  The account preference remained Harare. Alternate courier excluded,
  Collect receive 404, wrong delivery code 409, valid delivery replay
  returned the same state, six distinct audit events. Samsung Refresh order
  displayed Delivered for 09feb9ed with unchanged amounts. Synthetic restore
  matched the ledger and aggregates (9 migrations, one pilot order, zero
  commercial orders, 14 audit rows, stock 19). Stopped fixture and reverse.
  This does not establish a dedicated self/other selector, recipient code
  handoff, shared deployment, or complete owner contract acceptance.
- DR-194. The screenshot DNS error was for shopsure-operations.pages.dev.
  The documented legacy address https://shopsure-operator.pages.dev/ loaded
  Operations sign-in. The other screenshot shows shopsure-control.pages.dev,
  a separate legacy Control session. Both Investor V2 pages still showed
  sign-in here. Verify the matching pair after managed sign-in. Do not
  treat a DNS error as a post-login routing failure. Linear browser remained
  on the app redirect. No status change. Paynow paused.

### 15 December — retailer review and catalogue on native PostgreSQL

A new restricted PostgreSQL 18.7 fixture replayed DR-207/187 and DR-208/185/186
against the API runtime already matched to the integration branch. An ordinary
synthetic customer could not enter Studio before approval. Invalid consent,
missing and unsupported documents, unauthorized document read, and stale
decisions were refused. Operations requested changes, reviewed a replacement
document and approved the resubmission. Studio access and customer cart
remained available after approval.

Studio created a synthetic product, rejected reuse of the same image and
required two distinct photographs. The gallery order persisted. The item was
private pending staff review. An ordinary customer could not read the private
review image. Operations approved and the public catalogue returned the item at
125 USD minor units. A stale stock change was refused. Withdrawal removed the
item from public view. Eight product audit events. Local restore matched the
ledger and aggregates: 9 migrations, zero orders, 24 audit rows, stock 23.
Both Windows fixture processes stopped. The handset and hosted UI portions
of retailer review and product authoring are still open.

The signed Investor V2 Samsung UI reproduced the disabled Google control.
Both V2 staff login pages remained signed out in the new browser session.
Linear reached its login page via the browser without desktop redirect.
DR-194 awaits authorized staff sessions and DR-214 awaits the isolated HTTPS
target and owner-verified linking. Payments remain paused. No status changed.


### 15 December — engineering takeover and local DR-214 proxy recovery

GitHub comparison confirmed integration/pilot-recovery-20261214 exactly at
`8ca770e3460d678360fc6480e3a78f2a3f148e2f` before this documentation-only
checkpoint. The expected repository root is on the older dirty
`ops/database-completion-20261119` branch; preserve its payment-recovery
changes. The registered worktree list is not exhaustive: independent local
checkouts under `.local-demo/dec14` (qa/pilot-dec14, `f849796`) and
`.local-demo/dec15-native-proxy` (qa/dr214-native-proxy-20261215,
`018a79b25d7fb6018377d44e9bc24aad174bfc14`) were found. The latter preserves
`2369eef061b0d6c95a67a11f2bc50fa59bc9df03` and its no-cache/duplicate-query
follow-up, two untracked local test harnesses and existing identity.js
status (no content diff ignoring line endings). Do not overwrite these
checkouts. The base app.js blob matches integration at 8ca770e.

- DR-194: Both exact Investor V2 Operations /operations and Control /control
  URLs displayed their respective sign-in forms in the connected browser.
  Both remained signed out after the managed-login handoff timed out.
  No DNS failure, authenticated landing, role navigation, logout or expiry
  acceptance was established. Linear evidence comment recorded.
- Samsung SM-S928N connected; installed V2 v1.0.0 code 3 SHA-256
  `9f4b5a7a2d5d25252481ae7472346f4aaa2a68f8b1fb59c53c9fb6d020717834`
  and pilotci v1.0.0 code 1 SHA-256
  `ec7d7aae4cc674a24fa4acb86447d2bb0df0300c028ad2d50137db110406da3d`
  match the previously recorded signed artifacts/origins. The V2 app was
  foreground with customer sign-in and Google/Apple controls visible.
  No provider consent or new APK install.
- DR-214: Ran the existing local Expo state harness against disposable
  PGlite; scoped proxy checks passed and server-issued OAuth state minted a
  browser state cookie. This is synthetic, not restricted PostgreSQL 18.7,
  genuine consent, independent security approval, or signed-device linking.
  The proxy is still unpushed; explicit authenticated customer linking is
  not exposed by the current allowlist. Require independent review,
  isolated HTTPS origin and exact registered callback, ownership and
  membership checks at linking and completion, genuine consent/cancellation,
  conflict/replay/restart/sign-out before promotion. Linear evidence added.
- Git fetch failed with permission denied on FETCH_HEAD and direct Git
  network access failed. Local checkout writes are outside this session's
  managed writable root. GitHub and Linear connectors work; no source
  changes, deployment, OAuth secret access, production mutation, or
  payment activity. Cloudflare security-audit runtime isolation controls
  are not fully available; no full audit or security qualification claimed.
  DR-184/196 still require wrong-centre/assignment and connected acceptance;
  DR-207/187 and DR-208/185/186 require device/staff acceptance; DR-213
  requires live Control verification. All release gates and NO-GO remain.

