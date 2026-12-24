# ShopSure — current engineering continuation

## 24 December - HTTPS QA and release identity

- Source `8aaad559b363e65cf0224a394c30d6c83c37c87f` matched the remote engineering tip and contains canonical candidate `3d66262f432dd5ba4a6ba453ba640df059d517eb`. Scoped changes are on `fix/samsung-https-acceptance-20261224`. The outer landing worktree had unrelated edits and was preserved. Build 106 remained installed under `com.shopsure.pilotci`. The existing 111 acceptance package had no available local listener or USB reverse. The supported local startup was previously denied, so work moved to hosted QA.
- The [separate ARM64 HTTPS build](https://github.com/blessingmedia/ShopSure/actions/runs/51534642497) uses mobile source `27594b10eded9ab190dfd8ba42e20779a67349bd`, `com.shopsure.pilotci.acceptance`, Android callback scheme `shopsure-acceptance`, the approved QA HTTPS API and Google off. The native client uses the existing QA protocol origin for password and session requests only on the exact QA host. The [matching source CI](https://github.com/blessingmedia/ShopSure/actions/runs/51534642679) passed. The source lockfile Git blob is `083e23559d59aa3e56dec2ff9d49c7b04ef72d47`.
- Samsung SM-S928N installed ARM64 version code 112. The APK SHA-256 `6fda8e758225eabee2daf09e5741f2fe59f2938b7c6cca28d06c95b72cbf1ef7` matched the artifact and installed file. The signer SHA-256 is `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. Android reported unchanged build 106 version, installed digest and first-install time. With only the acceptance package data cleared, build 112 reached role selection and Shopping settings. USD was available and ZiG reported no current rate. The device returned to the owner before guest browsing and inbox verification completed. Lockfile SHA-256 `40bfd47c68138282653b6a6b27076a33476e437c475fb6ee89e0d5d8e4924b16`. [Draft PR](https://github.com/blessingmedia/ShopSure/pull/16)
- Switched only the existing Easypanel `shopsure / shopsure-qa-api` service to `shopsure-qa-acceptance:a2869136`, source and reported revision `a2869136af4524f9849c335c66e1b47c77ad0b77`, runtime image ID `sha256:0e45922c2086a6de5254beedffc4e00bd375dea564c158ae4878aa4e38899d69`. Previous service image `shopsure-qa-looks:590247dc`, ID `sha256:6ca2a0751051b39469e7cf69ebe5e56c7fadf7c9011b4335c0fc02251504af3f`, was preserved. Before the switch, a private host-side QA database and media archive passed archive and checksum checks. Use the previous service spec for application rollback after reconciliation. Avoid database rollback over later writes.
- A read-only runtime check on PostgreSQL 18.7 matched every ledger checksum from `001` through `011_product_size_guide.sql`. The role lacks application-schema creation, superuser, role/database creation and RLS bypass. The candidate connected to the same QA media volume and passed liveness, readiness, registration and catalogue checks. The deployed service converged and returned 200 on liveness and readiness. No migration or grant changes were needed. Paynow stays disabled.
- QA Operations and Control currently load different hosted bundles against that same QA API. The newly built pair is available as unpublished [QA artifacts](https://github.com/blessingmedia/ShopSure/actions/runs/51535188539), both from `a2869136`. The source fix scopes QA staff sign-in to each configured workspace. [Restricted PG18.7](https://github.com/blessingmedia/ShopSure/actions/runs/51535766717) passed the cross-workspace role check. [CI](https://github.com/blessingmedia/ShopSure/actions/runs/51535766942) passed after formatting. Real staff sign-in and the full order handoff require physical acceptance.
- The owner approved withdrawing the isolated Red T-Shirt because its gallery showed a different product. Exactly one QA listing changed to inactive/withdrawn with one audit event. The public detail route now returns 404 and the three photos remain stored. Keep it withdrawn until approved, accurate photos are available. DR-208 connector receipt `0cb8d701-21c3-464e-8627-9a65d8927f97`.
- Under the ShopSure Cloudflare account, production Operations is `ops-admin.shopsure.co.zw`, Control is `control.shopsure.co.zw`, and both deployed bundles point to `api.shopsure.co.zw`. The API custom and Easypanel origins returned readiness. The production database also reports PostgreSQL 18.7, separately from QA. The production API uses its own host-bound media store. Resend lists `shopsure.co.zw`, `updates.shopsure.co.zw` and `qa-mail.shopsure.co.zw` as verified sending domains. Domain verification does not establish transactional deliverability.
- R1 clean recovery rehearsal used two separate PostgreSQL 18.7 containers, a clean numbered-migration dump and one labelled synthetic media file. Encrypted Restic archive SHA-256 `e68865b5ce73d3ddfbdc212870f802bc15399a12fef7bb1d6e29ed5edb9dfa9b` matched on the owner PC and on its return to the separate restore target. Restic data checks, dump/media checksums, all migration names and checksums, media type, and zero products/orders/demo orders matched. Rehearsal restore took six seconds. Production backup destination, key custody, data and media recovery and recovery limits remain unqualified.
- The live production migration ledger ends at `007_demo_collections.sql`. Its seven checksums match the candidate. `008` adds sample catalogue schema without creating sample listings. `009` creates currency tables and an unconfigured settings singleton. `010` extends pending source metadata. `011` adds size guides and a conditional runtime column grant. Review upgraded schema, effective grants and recovery on a separate target before approval. No production migration, grant or deploy was performed.
- The deployed QA feed returned products only for For You and New In, one look only in Outfits, and empty Trending and Deals results. Five archived outfits each returned 404 for detail and photo. All eight active QA pilot products have at least three distinct stored photo digests. The anonymous visual-search request returned 401. These are API and database checks. Device visual accuracy, variant selection and Bag remain pending.
- The deployed QA API accepted one signup verification request to a controlled test alias and the ShopSure email arrived in the authorised inbox. No code was redeemed and no account or order was created. DR-217 connector receipt `7ad5feba-5c8b-4d3c-9b8e-64d90e2e1f8d`. Production website `/terms` and `/privacy` returned 200. Proposed `/legal`, `/legal/terms`, `/legal/privacy` and `/account/delete` returned 404. The approved policy register, account deletion and consent remain open.
- The release runbook lists the prepared production staff archives and API image archive with their verified hashes. Production Android signing remains pending registered Play package, next version and managed signer access. The store guard rejects either Google sign-in flag, with three focused tests passing. The draft PR's separate Cloudflare Flagship check failed with `Failed: root directory not found`. The last successful Worker deployment predated this work. Reconcile the configured build root against the intended Worker source branch before promotion.
- The owner supplied intended Play package `com.shopsure.app` and version code `1`. Local guard evaluation resolved both, with the production callback and API origin. The public Play listing returned 404 and the app configuration has no linked EAS project ID. Private Play Console and Expo account checks are required to verify ownership, version availability and upload signer before any production build. GitHub reported both `main` and the integration candidate as unprotected, with no active rules returned. Release promotion requires the owner’s protection review.
- The supplied Operations login matches an `admin` membership in the shared Samsung QA database, which has two Operations memberships and zero Superadmin memberships. The separate staff QA and production databases each have one unverified Superadmin, with no matching Operations login. Shared QA Control exposes staff email recovery. The production recovery endpoint returned 404. A shared-QA Control account requires explicit authorization and a controlled inbox. No account or session change was made. DR-189 receipt `14e0f828-5df9-48d5-af16-c86277bbd35c`.
- The owner subsequently authorized one synthetic Superadmin for shared Samsung QA using the approved test inbox. The existing provisioning CLI ran against the exact isolated QA database with the dedicated provisioning identity. Readback verified one Superadmin, one account-provisioning audit event, a matching password hash and zero initial sessions. The credential was stored under the Windows user's local profile with Windows account encryption. Authenticated Control acceptance follows owner sign-in. No production account or service changes were made.

## 24 December - Signed physical Samsung candidate

- GitHub signed QA ARM64 build 111 from `a9f812bb4f5507fc828c7c7efdae2a4b60cd4741`. Package `com.shopsure.pilotci.acceptance`, scheme `shopsure-acceptance`, API `http://127.0.0.1:38417` and Google off. APK SHA-256 `6674dbff76ac23e2f673ba7f284e90d5a32311b0e126ff0de96976ca2d0991f9`. Signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. The installer succeeded on Samsung SM-S928N. The installed digest matched, and a cold start showed the connection-error screen. Tapping Retry returned to that screen. Build 106 remained installed and matched SHA-256 `bd59348e574b3baf066b60f669131a606db4ab24de3f47972fc78ac14539cf2e`. [Build and artifact](https://github.com/blessingmedia/ShopSure/actions/runs/51524704650)
- Both workspace bundles built from the APK source and rendered their offline recovery states in Chrome. The disposable PostgreSQL 18.7 cluster ran clean migrations and returned zero products, orders and demo orders before explicit synthetic seeding. Execution policy rejected launching the matching API through both the local test launcher and the repository startup command. No synthetic order was placed. Retailer, Ops, courier, collection and buyer final status on this build remain unverified. Use the signed artifact with its matching API and database in an authorized environment to finish Q2.
- At 08:37 CAT, reinstalled only the acceptance package at the owner's request. Android reported a new first-install time and cold launch for build 111. The installed APK digest matched the signed artifact. Build 106 retained its installed path and digest. The clean acceptance install is open on the Samsung and shows the connection error before onboarding. The matching API remains offline.
- The Trends API and Android product tabs exclude outfits. The Outfits tab still links shoppers to individual pieces. The Android Shop headers omit Shop by Image and the public route redirects to text search. Native checks and the corrected CI run passed. DR-202 receipt `84aa54cd-afeb-447a-b86e-18d0e3e3988c`. [CI](https://github.com/blessingmedia/ShopSure/actions/runs/51525636962) · [PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/51524695045)

## 23 December - Critical-path owner, custody and RBZ checks

- A1 added a 15-minute owner invitation for an approved private provisioning console. It binds to an out-of-band verified address, consumes the challenge with the Better Auth credential and leaves a durable activation marker. The candidate table closes the old direct staff provisioning path on that target. PostgreSQL 18.7 verified expiry, reissue, cancellation, concurrent redemption, failure rollback and no bootstrap session. The isolated R1 restore preserved one owner, one activation event, the consumed marker and restricted privileges. The actual QA inventory and off-host restore remain open. [Owner and recovery run](https://github.com/blessingmedia/ShopSure/actions/runs/51443579058)
- S1 allocation tests on PG18.7 rejected duplicate labels and cross-retailer allocations, raced two parcels for one unit, and showed that retry and draft reallocation left sellable stock intact. Checkout now captures the confirmed retailer and variant quantities when the candidate schema is installed. Checkout’s runtime grant allows scoped inserts only. Route snapshots, packing commands, custody receipts and parcel release remain open. [Checkout allocation run](https://github.com/blessingmedia/ShopSure/actions/runs/51445340810)
- The legacy collection route now gives only the operator who committed the release a successful replay. Restricted PG18.7 passed buyer-to-collection and direct-delivery API regressions. An induced audit failure rolled release back to ready. Two same-centre operators then raced a release. After API recreation, only the committing operator recovered success and the release audit count stayed one. Mobile command recovery, partial offload and independently reviewed same-release custody acceptance remain open. [Release failure and recovery run](https://github.com/blessingmedia/ShopSure/actions/runs/51445930562)
- O1 rejects a pending RBZ publication that has expired before approval, under the same lock used for review writes. The rejected review preserved the pending revision, active quote version and rate history. A fresh publication was still approvable in the isolated fixture. Control explains the rejection and allows a refresh. Commercial discount rules, tax and issuer requirements, and connected Ops controls remain open. [RBZ review regression](https://github.com/blessingmedia/ShopSure/actions/runs/51443426358) · [Control CI](https://github.com/blessingmedia/ShopSure/actions/runs/51445799733)
- Isolated Android workflow `51443826336` built the test-signed x86_64 APK for `e65c81ba`, with the verified loopback fixture API. Earlier smoke attempts stopped before the email form. On 24 December CAT, `71313ff4` used the visible Welcome sign-in action with the same artifact. It passed courier sign-in and restart, session revocation on sign-out, Collection Centre sign-in and customer navigation against a disposable PG18.7 API. The Samsung still has QA build 106 with the verified APK hash. Shared API, dashboard and physical ARM64 acceptance remain open. R2 awaits exact owner approval, independent review and off-host recovery evidence. Production readiness remains **NO-GO**. [Passing signed emulator replay](https://github.com/blessingmedia/ShopSure/actions/runs/51448050133)

## 23 December - Samsung tap-through and courier shift close

- Tapped through the installed Samsung QA `com.shopsure.pilotci` build 106. The existing synthetic seller session opened customer Orders, Shop, three gallery views, the size guide and the scrollable colour swatches. Added one Ivory size-M QA shirt, saw the confirmation and outlined View Bag, selected the Harare collection site and reached the US$11.00 review quote with free collection and the no-payment notice. Exited before confirming and removed only the test line. Bag returned to zero. Me opened approved Retailer Studio and its existing open order queue. No order or payment was submitted. The device remained on 106 with the same session.
- Shop picks and the Red T-Shirt product detail showed three woven bag images beside apparel variants and measurements. An accurate photo set and staff re-verification are required before counting this listing toward acceptance. Screenshots are retained locally in the `shopsure-human-106` temporary directory. QA catalogue records were left as found.
- Imported Helium's five commits in `82d8f242` and formatted the API tests at `9980b9e5`. Four focused API files passed 19 tests. Four mobile suites passed 83 tests, including the previously timed-out marketplace suite. [CI](https://github.com/blessingmedia/ShopSure/actions/runs/51439729943) and [PG18.7](https://github.com/blessingmedia/ShopSure/actions/runs/51439729972) passed.
- Courier shift close previously succeeded with assigned work. `a50d72fd` now serializes shift close against assignment and blocks ending a shift with assigned or in-transit orders. PostgreSQL also verified collection-site custody survives the employee's shift ending. `d50c8fbf` completes the native regression for the error and refresh flow. Three focused component tests, native lint and typecheck passed. [Restricted PG18.7](https://github.com/blessingmedia/ShopSure/actions/runs/51440886667)
- The execution policy rejected launching the local Expo development server pointed at QA. The native change is verified through tests. Clean onboarding, guest-to-account Bag merge, independent review, signed on-device Deliverer/Collection Centre and Ops acceptance, real inbox checks and production signing are still open. Production readiness remains **NO-GO**.

## 23 December - Backend launch readiness and SmartHandoff

- Production readiness remains **NO-GO**. A read-only Samsung check reported `com.shopsure.pilotci` version code 106. The installed base APK and local build 106 both hashed to `bd59348e574b3baf066b60f669131a606db4ab24de3f47972fc78ac14539cf2e`. `apksigner` reported signer `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. Build 106 still corresponds to source `036d5fdb` and the recorded QA API baseline. The running API image digest and staff workspace deployments were outside this check. [Build 106 release evidence](launch/RELEASE.md#last-evidenced-system)
- The backend branch starts at the build 106 documentation handoff `e9cfbe2d`. The R1 workflow examined two empty PG18.7 databases and an archive restored into a third, preserving schema and the migration ledger. It also ran the existing restricted-role synthetic rehearsals. Compare the actual QA schema and grants, media, and deployed artifact identities separately. The archive was ephemeral CI data. [R1 run](https://github.com/blessingmedia/ShopSure/actions/runs/51437059692)
- The A1 endpoint `POST /api/admin/staff-invitations/:id/revoke` uses the existing invitation feature gate. In the eligible Control workspace a Superadmin can cancel an active pending staff invitation. In Operations an admin can cancel only its own pending Deliverer or Collection Centre employee invitation. The deletion and audit event commit together. Reissue invalidates the old ID, and when cancellation races redemption only one commits. The code is in `d945324e` with the canonical audit ID follow-up `9f8349e3`. Staff dashboard and connected acceptance, independent review, first-owner bootstrap and recovery remain pending. [Restricted PG18.7 regression](https://github.com/blessingmedia/ShopSure/actions/runs/51438086405)
- The S1 mapping preserves checkout stock accounting and build 106 order reads when introducing parcels, partial offload and a custody ledger. The next backend implementation is parcel line allocation and receipt transactions, followed by shift and assignment verification and a same-release cross-role test. Ops Admin work follows verified custody. [SmartHandoff mapping](launch/OPERATIONS.md#s1-source-mapping-for-schema-review)

## 23 December - Studio outfits, first visits and promotions on isolated QA

- Started from f10b403b on feat/studio-looks-discovery. Samsung SM-S928N Android 17 baseline 102 below. Builds [103](https://github.com/blessingmedia/ShopSure/actions/runs/51354519822) b5cac7fe and [104](https://github.com/blessingmedia/ShopSure/actions/runs/51358545274) ef62df4d upgraded in place. Tested the QA package com.shopsure.pilotci, shopsure-pilotci callback, arm64, isolated HTTPS origin, original install time, signer fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c and retained login.
- Owner approval covered the isolated QA service only. Verified a PostgreSQL 18.7 backup and rollback rehearsal. Applied pilot-promotions.sql with only the QA runtime column grant. QA API 590247dc over e5e452f3 on the prior aa09cd78 image. Only promotions.js changed in the second deployment. Earlier mobile clients must upgrade to send the required snapshot revision. [Runtime rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/51367788908) passed. End active promotions before any service rollback. No production, main, payment or dashboard deployment.
- On 103, Studio applied 5% to one QA Cream knit top. Catalogue cents 1800 to 1710, Home, Deals and detail ZiG 719.05 to 683.09. Ended through Studio, zero discounts, zero Deals and restored 1800. Reordering on refresh observed on Shop and Trends. Rate availability later changed to USD. Re-entered role chooser in both themes and opened shopping settings and approved Studio. Initial photo count and picker cancellation checked.
- Used existing Sunlit products and cover. Private QA draft 19 + 24 + 28 USD. A substitute brought the total to 57, adding a second shop to the original total gave 96. Both reversed. Checked limit, pin placement, draft recovery and three public 404s. Cancelled publication to avoid duplicating the published look. Existing published QA look used for links, all three pins, save and unsave, size selection and Bag. Verified three distinct lines totalling USD 71, removed those test lines. No checkout on 103. On 104 verified search, shop filtering, fixed total and visible sharing actions, View on Trends and return.
- [Build 105](https://github.com/blessingmedia/ShopSure/actions/runs/51360179406) verified native drag, tags after reordering, archive cancellation and read-only archive of the disposable private draft. Public page, detail and photo still returned 404. [Installed QA 106](https://github.com/blessingmedia/ShopSure/actions/runs/51405884341) source 036d5fdb05153599f9a62e972502847d8d2b961e. SHA-256 bd59348e574b3baf066b60f669131a606db4ab24de3f47972fc78ac14539cf2e verified on Samsung. Both workspace choices restored across cold starts. Me to Preferences to onboarding, six server cities, Store to Customer Area, Add Product count for 0 and 1 view, Create to Add Outfit and empty notification refresh checked. Previewed eight product discounts and repeated 5% only on the same top. Home, Deals, detail, Bag and checkout preview USD 17.10. No order submitted. Ending restored USD 18 in Bag. Removed test line and checked regular price suggestions. Database verified zero promotions, nine active pilot products and two published looks. Revised drag geometry, multi-photo intake and conflict recovery covered by component or session tests. Device evidence spans builds.
- [CI](https://github.com/blessingmedia/ShopSure/actions/runs/51405883729) passed at 036d5fdb. Local 208 mobile tests, native lint and typecheck passed. Main CI API 84 passed, two skipped. Separate runtime rehearsal 28 commerce and 25 marketplace tests passed. Promotion scope, rounding, replay and cart pricing exercised on disposable PostgreSQL. Integration merge-tree against integration/pilot-recovery-20261214 completed without conflicts. Evidence in Downloads/ShopSure-Looks-QA, outside Git.
- NO-GO for pilot or production. Verify true first install, guest transitions, iOS, TalkBack, camera denial, pricing races, intermittent network and staff handoff. Exact visual parity, full guest Bag migration, GPS, account deletion, full guest role transitions and multiple simultaneous live promotions remain open. One real promotion is not repeated into three identical slides. Data is still sourced from the QA service.
- Store profile requests an Android App Bundle. Configure the actual EXPO_PUBLIC_API_URL, SHOPSURE_PLAY_PACKAGE and SHOPSURE_PLAY_VERSION_CODE in the approved build environment. Never copy the QA database into production. Check the registered package, signing, backend deployment, version and signed bundle before Play submission. No Play upload or public release.

## 23 December - Studio touch editor on signed QA 102

- Samsung SM-S928N upgraded in place from 100 via 101 to [102](https://github.com/blessingmedia/ShopSure/actions/runs/51319681941) at 0ce98b68665b4b4605dca594ea509b708b27637c. Installed SHA-256 362409b026ccdeb239b74dd4a510faa2f64cbd1695be63122c0b23ca7110670b matches the artifact. Verified com.shopsure.pilotci, shopsure-pilotci callback, arm64, isolated HTTPS origin, QA signer fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c, original install time, data directory and retained Studio access. Same QA service as 100 (last recorded variant change aa09cd78, live revision not independently queried). No backend change.
- Used Save and leave on the initial pending edit. Used separate local sessions for synthetic gesture checks. No image saved to the tee. On 102 the editor showed all six tools and active options above Save in portrait. Additional backgrounds scroll horizontally. Android UI Automator two-pointer events shrank and enlarged a cutout, plus a separate portrait crop. Verified drag guides, gallery #80283B and #FFD24F, custom spectrum, Dusk and shadow. The 960 by 960 preview region matched pixel for pixel across 101 to 102 at 113%, after undo, and between erase and redo.
- Created one private synthetic QA Bag via Studio, US$5.00, five one-size colours totalling 75 units. Cover remove and undo, carry into Photos, append two views, 130% pinch, drag, #F6D8C7 and shadow, three saves, Review, Studio customer preview and reopening from Products passed. Active count stayed seven. Do not publish synthetic fixtures. Local comparison and evidence under Downloads/ShopSure-Touch-QA.
- [CI](https://github.com/blessingmedia/ShopSure/actions/runs/51319682173) passed. Test-only follow-up e01ae05b, 183 mobile tests passed, typecheck, native lint and ReUI C1-C4 clean. Exact visual parity remains open. Camera sampling uses a still. Further gates include more segmentation cases, network interruption, accessibility and iOS, staff review and cross-role handoff. No production, main or payment changes.

## 23 December - Studio V2 signed Android QA

- Samsung SM-S928N upgraded in place from build 93 to 96, 99 and [100](https://github.com/blessingmedia/ShopSure/actions/runs/51304716602), package com.shopsure.pilotci 1.0.0, source 75de66392edead13ae132a1efdfb5243da1549d9. Installed APK SHA-256 0365a73666eabdb8888072a3a6957cb7e64a282c146df9511f2ed583a1e31562 matched the artifact. Same QA signer fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c, callback, first install and app data directory. Isolated QA API variant change aa09cd78 retained the taxonomy rollback image. No production or payment changes.
- Studio UI created two private QA listings on the Samsung. One-size Burgundy, 15 units and three accurate gallery views with three Trends media records. The original 50-unit listing was unchanged. The separate tee has five XL quantities totalling 75 and one shared size guide. No matching three-view set, so publication remained blocked. Do not publish either private fixture.
- Camera freeze, second sample, five exact gallery control colours and a first-use segmentation failure followed by successful retry were captured on 96. On 99, a forced stop before upload preserved manual positioning and shadow. The editor preview crop matched after restart. On 100, the retailer replaced the private cover at 130 percent, returned to Products with the correct thumbnail and reopened the gallery and preview. The stale thumbnail error observed on 99 did not recur.
- [CI](https://github.com/blessingmedia/ShopSure/actions/runs/51304716364), mobile typecheck, native lint and 178 Jest tests passed. Expo Doctor 19/20, 14 dependency version differences. No integration merge conflicts in a dry run. DR-208 updated via the Dr BennyT connector. Local APK and evidence archive under Downloads/ShopSure-V2-100. Comparison pairs span builds 96 and 100.
- Release gates include exact design acceptance, device-level account and network interruption testing, unknown draft POST reconciliation, broader media quality, accessibility, iOS, moderation and cross-role handoff. Never infer publication or customer acceptance from Studio preview. Main and production remain gated.

## 23 December - Explain blocked Studio draft saves

- The owner reported a disabled Save draft button while entering five stocked options on Samsung build 93. The form validated every option silently. A blank stock value, mixed use of size or colour, or a duplicate combination could block it. The supplied screenshots do not establish which earlier row caused the failure. The optional size guide does not control the button.
- The handset later showed a saved draft at Photos and publication with zero photos and Add photo enabled. The owner reached that step through the app. Read-only device inspection confirmed it.
- The feature branch now shows the issue next to each affected option and lists the affected option numbers above Save. Existing variant and stock rules are preserved. The regression exercises five XL options with individual stock, missing inputs and a duplicate combination. The handset still runs build 93.

## 22 December - Samsung Categories and Studio follow-up

- QA only. After build 89, installed signed 90 (908c2bfd), 91 (6738254e) and [93](https://github.com/blessingmedia/ShopSure/actions/runs/51168551647) (2b0d2e80) in place. The build 93 artifact and pulled Samsung base APK match SHA-256 c1c2b3f9ef41901b1056836700457d72f1c5165f69b234a41afbc26e7a00dad5. Same QA signer, package, data directory and first install. Version 92 was superseded before installation. [CI](https://github.com/blessingmedia/ShopSure/actions/runs/51168452753) passed.
- Isolated QA API and Operations taxonomy source aa721dc5. The QA backup passed decode and checksum checks. The approved migration committed during rehearsal because a CRLF line ending prevented the rollback substitution. Do not replay it. Verify transaction termination explicitly in a disposable database before any future migration. No production changes. Checked 26 taxonomy pairs on disposable PostgreSQL 18.7, including wrong-parent rejection and proposal review. Twelve of 22 active QA listings had confirmed subcategories. Legacy title matching is provisional. Manual review was off.
- Build 90 on SM-S928N covered all six destinations in each theme, empty scoped search, sorting, filter retention, Emerald M selection, favourite and Bag image. Undid the test favourite and line. Baseline Studio had two preview failures and an unreachable outfit save. On 91 the same retailer saved a private six-product, two-supplier outfit, reordered it and reopened after restart. Do not mistake these results for publication or Operations acceptance. Keep the original ivory shirt photo because automatic isolation removed part of the sleeve.
- Build 93 on the same phone returned Women 5, Men 9, Jewelry 1, Bags 3, Shoes 2 and Accessories 2 in both themes. The six central photo samples matched across themes. Verified Dresses, low-to-high order, scoped empty results, scroll recovery, save, colour and size gating and a US$31 Bag line after restart. Removed the test line and favourite. One Android cold activity launch took 291 ms. The catalogue was still loading at three seconds.
- Studio showed 7 existing published listings and 19 new private drafts. All 19 had three distinct stored views after normal gallery submission. No stock or materials inferred. Three possible overlaps left intact pending identity checks. The zero-stock control, Android Back confirmation and visible approval action passed on 93. The in-flight photo count can lag. Release blockers include missing approved fixture facts, staff and courier acceptance, review policy, connection interruption, scaled paging and real publication tests. Do not publish to real users.
- Private evidence under Downloads/ShopSure-Samsung-90, including evidence93, comparisons93 and logs. APK in Downloads/ShopSure-Samsung-93. Linear update pending the correct workspace. The build branch remains at 2b0d2e80. No main or production release.

## 22 December ? Trends and one customer checkout on isolated QA

- The Samsung S24 Ultra baseline was `com.shopsure.pilotci` 88, [build 86](https://github.com/blessingmedia/ShopSure/actions/runs/51029557866) from `2a4f6aa84b4fb4a2304b074ff01616bfe9467ae0`. The pulled APK and artifact both hashed to `de7ebb4513747afbb31c05576c139960eb049f18bcfdd6100472ed7c595c684f`. The QA signer SHA-256 is `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. The preceding API was `36953bac`.
- Owner-approved QA source `a397a8f57e5b73af96beab8f0a50630c99525d30` passed [CI](https://github.com/blessingmedia/ShopSure/actions/runs/51081436594) and [PostgreSQL runtime roles](https://github.com/blessingmedia/ShopSure/actions/runs/51081436713). Local PostgreSQL 18.7 marketplace rehearsal passed 25 tests. Mobile connected tests passed 65. Expo Doctor reported a schema TLS failure and 13 dependency version differences.
- The isolated QA service now runs image `sha256:cecddc43779f4510576b61ba120230a38f2b4bf83b12e87b494bc2b4e346a34b` with TRENDS_ENABLED. A private QA dump passed archive listing, full decode and checksum verification. Applied the trends_media section of pilot-trends.sql, pilot-studio-order-history.sql and pilot-studio-multi.sql on 18.7. The SQL scripts committed separately. Verified the composite order key and all 46 previously open queue records. The deployment uses the QA Swarm service. Preserve the image and switch in any future panel redeployment.
- Verified 24 distinct stored thumbnails and eight cover URLs across two retailers. All eight product pages returned matching social image metadata. Studio published Sunlit streetwear with its supplied photo and three real product references. Guest and shopper editor access failed as intended. Seven active listings including Cargo trousers appeared in the first unfiltered Operations query. Use search for other records. No signed-in Operations UI acceptance yet.
- A dedicated synthetic QA customer received a single Harare US$51 quote for three lines. Confirmation replay returned the original booking. Two supplier lists held three lines total. The verified retailer saw one line and only its own subtotal. Cancellation closed both lists and the original bag was restored. The candidate charges each distinct origin route once. Confirm tariff policy before public release.
- No production approval, payment changes, or main promotion. The connected Linear workspace returned IsKool instead of Dr BennyT ShopSure. Record evidence in the correct project when available. Independent security review and production qualification remain open.
- A direct Studio read matched all seven existing QA products and their ordered galleries to the editor picker. The picker also exposed one eligible product from another supplier. The legacy records retain their original fixture provenance. Signed-in QA returned eight listings and one retailer-authored look. Three cold requests per route from Windows gave median times of 977 ms for For You, 746 ms for Outfits and 675 ms for the Cargo trousers preview. Eight main photos totalled 665,304 bytes. This sample does not establish production capacity.
- The original icon pack supplied a 1024 px icon and an 864 px adaptive foreground. Foreground trim measured 220 px on each side and 271 px above and below. No new native camera or authentication libraries. Existing SecureStore and the gated payment callback remain in place.
- [Signed Android run 87](https://github.com/blessingmedia/ShopSure/actions/runs/51082724644) built versionCode 89 from the approved commit. The inspected SHA-256 and installed APK both equal `671ab7d4b85f4d4bf2668c455d082503c549819eaba0c7e64bf032d3aafa709e`. Verified the same signer, arm64, pilotci callback, HTTPS QA origin and retained first-install time and data directory. The workflow skipped emulator smoke.
- Physical Samsung acceptance covered Trends, the action sheet, three thumbnails, Cream and M selection, a disabled Add to bag before both selections, outfit hotspots, an HTTPS share sheet without sending, all three bag photos and one US$51 checkout without a group picker. Seven private screenshots and the verified APK are in Downloads/ShopSure Collection and Trends QA 89. The hosted API exercised confirmation, cancellation and Studio publishing. The Samsung Studio editor, launcher appearance, notification and courier handoff still need device acceptance. The original QA samples include a stock colour label that does not match the pictured polo. Review fixture accuracy before external use.

## 21 December - Owner demo signup, catalogue policy and fulfilment

- Shared QA API `536c23f5` and the
  [QA Operations bundle](https://github.com/blessingmedia/ShopSure/actions/runs/50871561628)
  expose Operations Settings for signup country, cities, publication review
  and retailer fee amounts. QA defaults to Zimbabwe and Harare, Norton,
  Chegutu, Kadoma, Kwekwe and Gweru. Direct publication remains the default.
  The PostgreSQL 18.7 rehearsal verified a rejected city, valid signup,
  authenticated settings updates, stale-revision rejection and billing defaults.
- Existing Android clients can still sign up without the new location fields
  during the upgrade. Activate `QA_REQUIRE_SIGNUP_LOCATION=true` after
  verifying the signed app’s updated signup form. The QA migration runs after
  `retailer-mail-outbox.sql` and was applied with a private backup.
- Build 80 on Samsung reached both populated staff queues. Collection Centre
  history and shifts were checked. Deliverer showed dispatch and its delivery
  code field. Screenshots are under `Downloads/ShopSure Fulfilment QA Evidence`.
  Build 81 was signed and verified. Its installation awaits a USB connection.
  The [photo background follow-up](https://github.com/blessingmedia/ShopSure/actions/runs/50890236175)
  adds previews and keeps the original upload option. Automatic replacement
  supports transparent images and plain backdrops. API `700489b0` is live
  on shared QA. A hosted preview changed a synthetic backdrop, preserved
  the product colour and left the gallery and inventory counts unchanged.
  Live invite and removal
  mail receipt and new-screen device checks still require connected evidence.
- The US$6 application fee and US$9 monthly fee are stored as adjustable
  policy amounts. Fee collection, recurring charges and paid invoices remain
  gated pending an approved payment test route.

## 21 December - QA customer email and direct product publication

- Shared QA API revision `5061d5fc` enables `QA_OPEN_CUSTOMER_OTP_ENABLED=true`
  and `PILOT_CATALOGUE_MANUAL_REVIEW=false`. The scope is Guest email signup
  and the authenticated retailer application code. Staff invitations,
  recovery and decision emails retain their existing recipient policies.
  Email ownership checks, resend cooldowns, attempt limits and a shared QA
  sending limit are enforced. Keep `AUTH_EMAIL_OTP_PUBLIC=false` for this API.
- The shared QA Operations deployment adds listing search and live edit of
  product name, description, category and base price. Publication still
  validates the approved shop, price, variants and three distinct photos.
  Previously unpublished listings stay private until the retailer publishes
  them. Operations can withdraw a live listing. Live edits use a transaction
  and preserve completed order snapshots.
- The [PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/50866165458)
  and [CI](https://github.com/blessingmedia/ShopSure/actions/runs/50866165321)
  passed with test-only follow-up `df250f96`. The shared QA API delivered a
  signup code to the provider's simulated recipient outside the allowlist.
  A synthetic three-photo listing published immediately, appeared without a
  retailer identity, and was withdrawn and removed afterward. The empty
  Studio fixture returned to zero listings.
- The hosted [QA Operations bundle](https://github.com/blessingmedia/ShopSure/actions/runs/50865652094)
  returned the updated catalogue editor. Live staff editing and stale-write
  rejection were exercised against PostgreSQL in the rehearsal. The
  [signed QA Android build](https://github.com/blessingmedia/ShopSure/actions/runs/50865652185)
  uses revision `5061d5fc`. Retain the QA flags when recreating the service
  from EasyPanel. The current flags were applied to its running Swarm spec.
- The Samsung accepted signed QA build 80 in place. The installed APK matched
  the artifact hash and Android reported the same first-install time and data
  directory. QA API `328c48bc` added verified Terms and Privacy links to the
  shared automated templates and expanded account and application guidance.
  Seven focused email and shift tests passed before that API update.

## 21 December - Blue Retailer Studio redesign

- `12fd46e5` passed the [native and API CI](https://github.com/blessingmedia/ShopSure/actions/runs/50824847061)
  and [PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/50824846812).
  The QA API deploy uses this source, with the private cover and order-history
  flags enabled and a 1,500-product quota. The two additive SQL files were
  applied together after a private QA backup and archive inventory verification.
- The catalogue pagination regression creates 1,248 unique fixture rows in a
  disposable database, verifies full counts, stable continuation and cross-shop
  access, then removes those rows. The connected shared-QA fixture script
  requires two provisioned synthetic customer accounts, the `shopsure_qa`
  database, and the matching account and retailer IDs. Run
  `apps/api/tools/qa-retailer-studio-fixtures.sql` with psql variables
  `empty_email` and `volume_email`. A deliberate `cleanup=true` removes the
  scoped drafts and cover. Keep the fixture accounts and application audit.
- The volume fixture intentionally uses private drafts. Each supplied product
  photo is a single view. Approval, publication and business handoff coverage
  require separate qualified QA galleries and scoped orders.
- The Samsung baseline was version 74 at 1080 x 2340, 450 dpi, font scale 1.0.
  Five private baseline screenshots were captured. Its observed Studio memory
  sample was 229,385 KiB total PSS. These are spot measurements.
- The only customer-facing Store action is the switch to Customer Area.
  The mockup's public retailer storefront is superseded by the owner's privacy
  decision. Close shop follows all Store settings and shortcuts.

- [Samsung build 75](https://github.com/blessingmedia/ShopSure/actions/runs/50843865761)
  was installed in place, retaining the prior first-install time and app-data
  directory. The pulled APK matched SHA-256
  `a995b050b0ac2971189c797cd543eeddde19e078d8eee8447c2f42d727a64d8e`.
  The prior account reopened Studio. The phone switched to another app during
  the first new-build capture pass. Fixture screenshots and connected
  fulfilment acceptance remain open.
- Hosted QA authenticated both synthetic fixture accounts. The empty account
  returned zero listings and orders. The volume account returned 1,248 private
  drafts and consecutive 24-item pages without overlapping IDs. All 19
  supplied photos were uploaded as private draft thumbnails, and the cover was
  saved to the synthetic volume account. No external payment was requested.
- The first device comparison prompted follow-up `cb3d40f8` for label encoding
  and small-screen identity layout. [Follow-up Samsung build](https://github.com/blessingmedia/ShopSure/actions/runs/50846958450)
  is tracked separately. At this checkpoint the Linear connector returned
  `Unknown tool` for issue reads and comment writes.

- Both synthetic QA accounts completed five-tab capture on build 75. The
  volume capture reached inventory rows 50?54 and showed 38 scoped no-money
  queue fixtures, including the expanded first row. The operator opened and
  canceled Close shop at the end of Store. There are ten side-by-side
  comparisons plus overflow and Store-footer edge captures.
- The report and signed APK are under `Downloads/ShopSure Studio QA 75`.
  The queue fixture is seeded for visual verification and does not represent
  checkout, stock reservation or paid orders. Published high-volume inventory,
  paid-sales chart and cross-role physical fulfilment are still open.
- Device comparison changes are in `cd27350a`. They move the chart above
  catalogue metrics, surface Store shortcuts before the optional edit form,
  and compact inventory rows. [CI](https://github.com/blessingmedia/ShopSure/actions/runs/50848739083)
  passed. [Signed follow-up](https://github.com/blessingmedia/ShopSure/actions/runs/50848739104).

## 21 December - Retailer privacy

Customers shop from the ShopSure catalogue and receive parcels through
ShopSure delivery or collection centres. Retailers hand goods to ShopSure staff.
Retailer business details, handoff notes and settings are visible only in the
authorized Studio and Operations workspaces. Customer listings, photos,
receipts and parcel labels must use ShopSure fulfilment details and omit
retailer identity.

Isolated QA runs API revision `455650d3695d9103b2af8c12cafeab927ac0e32f`.
Public storefront reads and publication writes return 404. The catalogue and
readiness return 200, and a public product detail has no retailer projection.
Grouped checkout uses an existing cart variant reference and resolves the
retailer inside the customer transaction. PostgreSQL 18.7 tested the private
settings, retired storefront and grouped checkout paths.
[Runtime rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/50816832663)

[Samsung QA build 74](https://github.com/blessingmedia/ShopSure/actions/runs/50816832605)
was built from the same source as the deployed API. Installed in place as
`com.shopsure.pilotci` with the pinned QA signer and callback scheme. The
first-install time and app-data directory were preserved, and the installed APK
SHA-256 matched `0a1ce406246f509a746321e6a69f4e12cb20d99e9ee44c64f5dcdc6181507f42`.
The physical device opened a catalogue product with its bag action and no
retailer link. The existing signed-in retailer opened private Store settings
with no publication control. No order was placed.
[CI](https://github.com/blessingmedia/ShopSure/actions/runs/50817496372)

## 21 December - Kilometre quoting deployed to isolated QA

- EasyPanel QA API uses `fix/qa-km-shipping-20261221` at `e4a8eadd`, a
  checkout-only backport onto the previous QA source `bc986e22`. The running
  container is healthy, its checkout source matches Git, and the HTTPS readiness
  endpoint returns ready. The prior QA API source remains available for rollback.
- A private PostgreSQL 18.7 dump was created before the additive schema update
  and its archive inventory verified. In the update transaction the runtime role
  could read the new area rate and both original fixed town rates. Gweru and
  Harare rates were preserved. The area name `QA Distance Fixture` in Gweru
  is synthetic and reserved for QA, not a measured tariff for actual delivery.
- On installed Samsung QA 73, that fixture returned 12.5 km and US$2.40 shipping.
  The phone returned to the same two-item Bag without placing an order.
  [Mobile Chromium](https://github.com/blessingmedia/ShopSure/actions/runs/50809544795)
  passed 24 checks, including revised quotes after editing the delivery area.
  [Backport CI](https://github.com/blessingmedia/ShopSure/actions/runs/50812049624)
  passed. The separate restricted database run passed checkout and failed an
  older staff invitation fixture whose expected capabilities omitted the
  existing Operations invitation flag.

## 21 December - Samsung QA build 73 installed

- The owner approved an in-place app update and asked to preserve existing data.
  The approved QA signing ref was fast-forwarded to `f1e6a1b46e017ea281f3a69b2789e9ae7e20d4d5`.
  [Signing run 50805221864](https://github.com/blessingmedia/ShopSure/actions/runs/50805221864)
  produced ARM64 `com.shopsure.pilotci` versionCode 73. Verified the pinned QA
  signer, isolated `shopsure-shopsure-qa-api.54llhf.easypanel.host` bundle origin,
  and `shopsure-pilotci://oauth` resolution on the phone. The downloaded and
  installed APK SHA-256 both matched `2d1a92b594fe3bde0d45f0ad5488b259c549bffa3352fff9ec5f71d4f9479553`.
- Android reported the same first-install time and application data directory
  after the update. The existing approved session opened Studio. The handset
  opened Orders and Products, switched from Store to Customer Area, and loaded
  the existing two-item Bag and the checkout form. A follow-up on the same
  installed build requested a USD collection quote using synthetic contact
  details and a USD delivery quote using a synthetic Gweru address. The
  current QA API returned the review, shipping and total for both. The
  delivery response did not populate the quoted route distance in the app.
  No order was submitted. The handset was left on Store in Studio.
- Hosted QA services were kept as deployed at the owner's direction. The Store
  tab did not expose Close shop or Store settings against the current QA API.
  Matched-service acceptance, closure and reapplication remain open. The Linear
  connector rejected the DR-207 reference, so device evidence is recorded here.

## 21 December - Retailer application decision

- The owner confirmed the previous application flow. Business documents are
  optional in policy and are not requested by the meeting candidate. Leave
  `PILOT_RETAILER_REQUIRE_BUSINESS_DOCUMENTS` unset. The existing evidence flag
  controls historical access, retention, and shop closure independently.
- The applicant review labels the shop and applicant names. Operations keeps
  the single-page review and displays historical business files when present.

## 21 December - Samsung Store baseline

- On the physical Samsung, the signed QA 72 APK opened the approved
  retailer's Studio. A read-only tap on Store selected that tab and exposed
  the approval badge. The body did not expose Customer Area, Close shop,
  Store settings, collection hours or collections. This is baseline
  evidence for the installed APK. Those controls require the signed
  retailer candidate and matching QA API.
- [Restricted PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/50789667352)
  passed at `900ea008`: an open native pilot order blocked closure until
  cancellation, a pre-closure quote could not create an order, and expired
  evidence cleanup preserved the closed decision and fresh application.
- The existing signing branch is an ancestor of the retailer candidate.
  Advancing that shared branch and generating the next signed APK are
  awaiting owner authorization. No device installation or live closure was
  performed.

## 21 December - Checkout after retailer closure

- [Restricted PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/50789106832)
  passed at `781d3427`. A synthetic customer quoted a live listing before its
  retailer closed the shop. Its old confirmation returned `variant_unavailable`
  without creating an order or reserving stock. The customer could still
  view and remove the withdrawn Bag item. Existing order history remained
  linked to the closed retailer and the same account could apply again.
- The follow-up rehearsal also checks the existing expiry cleanup SQL on
  synthetic data: expired files are cleared once, with the closed decision,
  order history and fresh application retained. Job scheduling on hosted QA
  remains a release action.

## 21 December - Operations commission and EasyPanel QA baseline

- [Draft PR 15](https://github.com/blessingmedia/ShopSure/pull/15) at
  `74ff7005` adds a staff-only paid-order commission ledger. Each page shows
  the placed order, merchandise basis, rate snapshot and recorded commission.
  The [restricted PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/50787756010)
  passed cross-role access, first and second pages at the same timestamp,
  exact commission and canceled-order exclusion. The
  [push CI](https://github.com/blessingmedia/ShopSure/actions/runs/50787756037)
  passed the Operations Chromium interaction with the two ledger pages.
- Read-only EasyPanel inspection of `shopsure / shopsure-qa-api` showed Git
  source `feat/operations-fulfilment-invites-20261221`. GitHub resolved it to
  `bc986e222d30db2d15b7ea51caf44671aea192d6`, matching the unique title of
  the latest deployment record. That build log exported manifest-list digest
  `sha256:ff4760f6c3c4583f8b86ecec83ad56f2f8be5ce609bcfc6697940b5b3c3936cf`.
  This identifies the observed deployment artifact. The runtime image digest
  remains to be confirmed separately before relying on it for rollback.
- For a matched isolated QA rehearsal, review Draft PR 15 against the
  canonical engineering branch and choose an explicitly approved signing ref.
  Keep the installer package `com.shopsure.pilotci`, the pinned QA signer,
  callback `shopsure-pilotci://oauth`, ARM64 and versionCode above 72.
  Confirm the active API image and retain rollback artifacts for it and the
  two QA dashboards. Check schema compatibility under the restricted role
  before enabling business documents, public stores or commission. The paid
  order ledger does not settle or transfer retailer funds.

## 21 December - Superseded storefront experiment

- [Draft PR 15](https://github.com/blessingmedia/ShopSure/pull/15) adds
  explicitly published storefronts and customer collection browsing. Studio
  changes stay private until published. The public projection includes only the
  description and eligible published listings. ShopSure pickup notes and hours
  stay in the operational view.
- [Restricted PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/50786562792)
  passed at `ecb09fb9` with draft visibility, listing approval, publish and
  unpublish, collection projection, product links, and storefront removal after
  shop closure in the synthetic buyer and retailer flow.
- The Samsung reports `com.shopsure.pilotci` versionCode 72. Its installed APK
  SHA-256 `41d4f3272351315d5659767137b555ba69dcc95f5eec84a4c614aea170971152`
  matches the [signed QA 72 artifact](https://github.com/blessingmedia/ShopSure/actions/runs/50539772850/artifacts/17330434756)
  from `e4afc52a72d82187703776e87eb0be411953be63`. The archived APK verified
  with certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`.
  The isolated API answered liveness and readiness on the prior probe. Those
  responses do not identify its deployed revision.
- The retailer privacy decision above supersedes this experiment. Keep public storefronts disabled.

## 21 December - Retailer review and business evidence candidate

- The retailer feature worktree branches from QA staff PR 14 at `5e91572d`.
  The Operations review layout checkpoint `38f0c305` passed GitHub CI.
  ADB on this host read package `com.shopsure.pilotci`, versionCode 72, from
  the connected Samsung. This did not install an APK or record a new pass.
- The candidate adds registered business name, two document image slots and
  an explicit staff name-match check before approval. Reviewers can select
  application status and view retained evidence through audited, private reads.
  Operations can revise the default 90-day denial retention with a revision
  check. Legacy evidence cleared under the earlier policy is unavailable.
- Data changes are staged as isolated SQL tools. Apply only under the exact
  release approval. The API image packages `node apps/api/tools/purge-expired-retailer-evidence.js`
  for a separate scheduled job with `RETAILER_EVIDENCE_MAINTENANCE_DATABASE_URL`.
  It uses bounded batches and reports counts only. The job still needs an authorized
  schedule and maintenance-account access review. The source includes retailer-owned closure,
  a check for outstanding orders, and a fresh application after closure.
  Closure starts the same retention window. The finance candidate snapshots
  the agreed 15% default or Operations override on new paid-path orders and
  recognizes merchandise commission when payment succeeds. No-money QA orders
  never use that ledger. Finance activation and device walkthrough remain open.
- [Restricted PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/50783574507)
  passed at `da631fc6`. It exercised evidence and expiry, a configured
  distance quote and requote, close and reapply with retained order history,
  and default/override commission recognition on paid orders.
- Before a coordinated rollout, establish a rollback API with the compatible
  draft upsert. The partial current-application index permits closed history
  and fresh applications. An API that still targets the old unconditional
  unique constraint cannot create drafts against this schema.
- Checkout can compute delivery from verified route metres and a configured
  USD tariff. `pilot-delivery-area-rates.sql` follows `pilot-distance-rates.sql`
  and lets a collection centre and town have specific rates for named areas.
  The existing town table remains the fallback and can retain a fixed price.
  Distances are configured route measurements. Real route measurements,
  tariff approval, matched QA quote and confirmation, and the device walkthrough
  remain open. No QA or production rollout or records were modified.


## 20 December — owner demo qualification checkpoint

Operations sign-in succeeded in the Dr BenIT Chrome profile. The live
Retailers workspace loaded and reported an empty application queue. The
Operations and Control recovery forms opened and returned to sign-in.
Control remained signed out. The isolated API reported ready. These checks
were read-only and did not establish candidate deployment parity.

- During a live Operations check, the mobile menu stayed in the DOM and
  retained focus after its state changed to closed and Orders loaded. The
  shared workspace shell now unmounts its navigation and search dialogs on
  close and restores focus to their trigger buttons. A browser regression
  pauses exit animations and checks that both workspaces remain usable.
  Both rebuilt workspaces passed at 390 pixels on Chromium with synthetic
  API responses. Menu and search navigation, Escape, and focus restoration
  were verified with exit animations paused. Both screenshots were reviewed.
  Hosted retest requires an isolated dashboard with this revision.

Windows enumerated the Samsung Android ADB interface, but ADB failed to
create its interrupt socket on both its default and alternate server ports.
No configured Android emulator or local iOS runtime was available. No device
installation or trace of a new order was performed. The available Downloads
archives topped out at build 68; use the signed build 72 artifact linked in the Sprint 01 checkpoint
only after verifying the matching isolated backend and device bridge.

| Owner demo flow | Result | Current evidence |
| --- | --- | --- |
| Retailer application | BLOCKED | PR #13 is still draft. Samsung control and candidate deployment are unverified. Operations queue is empty. No decision or inbox receipt for this candidate. |
| Customer commerce | BLOCKED | Earlier build 68 checkout evidence exists. No new matched-build replay or current delivery and currency acceptance. |
| Retailer Studio | BLOCKED | Earlier build 68 listing and fulfilment evidence exists. No new native replay. |
| Operations | BLOCKED | Sign-in, recovery navigation and retailer workspace read passed. Candidate review, CRUD, invitations and assignments remain open. |
| Deliverer | BLOCKED | Earlier collection-bound dispatch evidence exists. A new Delivered journey and invitation replay are pending. |
| Collection centre | BLOCKED | Earlier collection journeys exist. No new same-release replay. |
| Control | BLOCKED | Recovery entry and return passed. Signed-in access and role checks remain open. |
| Premium | BLOCKED | Earlier entitlement gate passed. Live catalogue image retrieval and faster-delivery acceptance remain open. |

The web package now provides `npm run build:staff-release -w @shopsure/web`.
Build separately with `VITE_SHOPSURE_WORKSPACE=operator` and `control`, giving
each target a separate output directory. Use the three HTTPS origins in
`apps/web/.env.example` and the approved production Turnstile public site key.
This mode rejects missing or mismatched origins and Cloudflare test site keys.
The guard cannot verify DNS, widget hostname permissions, the server-side
secret, the API readiness endpoint, CORS, session cookies, callbacks or RBAC.
Verify these on the confirmed infrastructure before uploading either bundle.
Local smoke bundles used a placeholder key and are for build verification only.

Both dashboard smoke bundles compiled. All three release-configuration tests
and four local retailer application component tests passed. The full web
unit run passed 118 of 119 tests. The remaining shared-demo test received
`EACCES` connecting to the local fixture server.

No production deployment or owner prerelease was published. The next run
starts with the matched isolated candidate and camera-capable Android.


## 20 December — Sprint 01 acceptance checkpoint

**Release decision: BLOCKED.** Draft PR #13 remains open. The inspected checkpoint
`5921763006de0ff72173dea7f7c04ab95354526e` passed
[push CI](https://github.com/blessingmedia/ShopSure/actions/runs/50541101479).
[Signed Android build 72](https://github.com/blessingmedia/ShopSure/actions/runs/50539772850/artifacts/17330434756)
is the isolated ARM64 `com.shopsure.pilotci` candidate from `e4afc52a`.
This checkpoint changes tests and documentation only.

### QA match and timeout evidence

- The isolated API returned `{"status":"ready"}` after a browser reload.
  EasyPanel showed `release/main-house-flows-20261218` as its source.
  The branch head at inspection was `9dab256e`, 15 commits behind the
  inspected PR checkpoint. The new API contains changes but the comparison
  has no migration-file changes. Deployment history shows an older build
  label but did not establish the running image SHA. The exact deployed
  image and rollback, live migration ledger and restricted role grants,
  storage permissions and notification worker remain unverified for the
  candidate.
- The isolated Operations page showed the staff sign-in screen. Its
  deployment revision and authenticated session were not verified.
  Resend lists `qa-mail.shopsure.co.zw` as verified and enabled for sending.
  That does not establish the runtime sender or receipt.
- The original timeout remains unconfirmed. The available evidence did not
  tie it to a request ID, timestamp, app build or API image. On the matched
  candidate, correlate request IDs and response status with client network
  timing, authentication, transactions and storage outcomes. Keep ID
  numbers, images and credentials out of evidence.
- Controlled component checks use the request client's abort timer with
  a synthetic transport. They cover the persisted save and submission after
  a lost response, as well as an unsaved passport form after timeout,
  refresh, duplicate tap protection and a repeat save with the same payload.
  A separate upload check confirms the preview stays available after timeout
  and the next confirmation sends the same bytes.
  These checks establish client behavior under injection, not hosted
  network, API or storage behavior.

| Requirement | Result | Evidence |
| --- | --- | --- |
| Android full applicant journey | BLOCKED | ADB could not create its interrupt socket on this host. No configured camera-capable emulator was available. No device replay or recording. |
| National ID formatting | BLOCKED | Component typing and paste checks passed. Native keyboard and caret acceptance remains open. |
| Camera-only capture | BLOCKED | Component permission denial, Settings recovery, framing, preview and retake exercised. A native camera recording is pending. |
| Passport capture | BLOCKED | Passport selection and formatting are exercised in a component. Camera capture is pending. |
| Hosted submission | BLOCKED | No candidate was written to the unmatched environment. API image and ledger remain unpinned. |
| Operations approval | BLOCKED | The approved reviewer session and a matched synthetic applicant are required. No persisted decision or reviewer audit observed. |
| Operations rejection | BLOCKED | The approved reviewer session and a second matched synthetic applicant are required. No persisted rejection or reviewer audit observed. |
| Company email receipt | BLOCKED | Domain verification passed. No matched applicant email was traced from the worker through provider acceptance to a test inbox. |
| Failure recovery | BLOCKED | Controlled component timeout checks passed. Hosted upload, device interruption, restart and original incident replay remain open. |
| Sensitive document protection | BLOCKED | [Restricted PostgreSQL fixture checks](https://github.com/blessingmedia/ShopSure/actions/runs/50539938498) passed. Hosted storage, session and cross-applicant authorisation remain to verify. |
| Document retention | BLOCKED | The owner confirmed there is no approved policy. No automatic deletion was enabled. |
| iOS acceptance | BLOCKED | The shared Expo source is available. This Windows workspace had no iOS toolchain or simulator for build validation or runtime acceptance. |

### Retention decisions awaiting approval

The policy owner needs to define what starts the inactivity clock, how an
applicant can resume or withdraw, and when abandoned or withdrawn documents
are deleted. The approval also needs to define the minimum audit record, any
legal hold, backup expiry, and the roles allowed to inspect or run deletion.
Verify the approved implementation with synthetic resume, withdrawal, denied
access and post-deletion storage and audit checks. No period is assumed.
Keep the historical fixture privacy assessment in the private owner channel.

## Retailer acceptance sprint 01

[Draft PR #13](https://github.com/blessingmedia/ShopSure/pull/13) is based on
PR #12 at `b05bed4`. It is for isolated acceptance only.

- The reported “Please wait” flow could finish with an unconfirmed-write error
  and no refresh action on the editable step. The original hosted timeout
  trigger is unconfirmed. The new client reconciles draft and submission
  state, preserves unsaved edits when the server record hasn't changed, and
  allows retries. Identical draft writes and photo retries converge without
  invalidating existing attachments. Different stale uploads still conflict.
  Upload preparation bounds the long edge and retains the full photo. The
  matching API keeps its image validation and private reviewer routes.
- National ID numbers are stored as `12-345678A90` or the corresponding
  seven-digit serial format. Separators and lowercase input are normalised.
  No checksum is enforced. Passport numbers use their own shape check.
  [Format reference](https://www.kubatana.net/wp-content/uploads/2018/07/bvranalysishighlights.pdf#page=3).
- The document step opens the device camera with ID or passport guidance.
  The retained selfie step follows the server policy. Preview files stay in
  temporary app-private storage and the screen cleans up its copies on retake
  and unmount. A device interruption or force-stop still needs a real-camera
  replay. No identity images, numbers or tokens belong in evidence or logs.
- Operations clearly labels the decision reason as text shown to the applicant.
  The [latest product CI](https://github.com/blessingmedia/ShopSure/actions/runs/50540291512)
  passed 163 native component and 70 Chromium tests.
- The verification code, submitted state, audit event and status-email queue
  now share a transaction. The existing reviewer session, submitted-state
  gate and no-store response control private document access. Approval and
  rejection clear review material under the existing decision rules.
  Abandoned draft cleanup still requires an approved retention window.
- Windows passed all 163 native component tests, 20 shared-domain tests,
  mobile type checking and lint. The local API passed 56 with three
  PostgreSQL-gated tests skipped. The exact backend `23d97332`
  passed all 45 cases across the
  [restricted PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/50539938498),
  including deduplicated uploads and protected review at fixture level.
  Earlier CI exposed a missing container dependency and an outdated mobile
  test fixture. Both are addressed in this branch.
- [Signed isolated Android build 72](https://github.com/blessingmedia/ShopSure/actions/runs/50539772850/artifacts/17330434756)
  passed package, signer and isolated origin checks. Archive SHA-256
  `51eed5be5f6f452fec9a66e724c7ad3707ee5143e98b80f87a9faa337947e9a9`.
  It is based on `e4afc52a`. Later changes affect API
  packaging, test assertions and this handoff. A signed build does not provide
  physical acceptance. Windows has no configured Android AVD or iOS runtime
  for this session. The QA Operations tab requires staff sign-in. No hosted
  reviewer decisions or retailer email deliveries were asserted. The Linear
  connector exposed a different workspace.
- Continue by pairing the signed candidate with the qualified isolated API.
  On Android and iOS, capture synthetic ID and passport photos, interrupt and
  retry, and verify each submitted reference. Review one approval and one
  rejection under an authorised Operations identity. Verify resulting Studio
  access, audit records, and actual receipt of the branded emails in the
  authorised inboxes. Record the code, environment and evidence together.
  Continue the independent security review and retention approval before
  production promotion.

## 19 December - checkout and discovery checkpoint

- The production skill arsenal is incorporated from `be76a0a` by exact
  document blob. The nine ShopSure skills and 28 adapted P0 skills are
  installed in the active repository. Codex discovered all 40 repository
  skills, including the three existing ones. Sources and exclusions are in
  [the installation record](codex-production-skill-sources.md).
- The bag allows checkout to proceed when at least one line has not been
  withdrawn. The API still verifies each retailer group and blocks only
  the groups it marks unavailable. An entirely withdrawn bag keeps its
  remove controls and does not open checkout. Group selection now has
  a direct return to the bag.
- The connected Trends tab presents a single-column product feed. It
  filters to in-stock products with a catalogue photo and ranks each loaded
  page by available variant count, with categories interleaved. Existing cards
  remain in order as later pages arrive. The feed uses public catalogue
  data and has no personalized ranking or event collection yet.
- The isolated HTTPS catalogue returned 12 eligible products and omitted their
  categories. Backend commit `95a61cf` adds public category labels through the
  existing category flag and isolates the cached response variants. Local API
  checks passed 56 tests and skipped three PostgreSQL-gated suites. The category
  change has no migration and still needs a matched hosted replay.
  [Backend CI](https://github.com/blessingmedia/ShopSure/actions/runs/50533645755).
- PC mobile checks passed typecheck, native lint and all 159 mobile tests.
  These include in-stock discovery, opening a healthy checkout group and
  retaining controls for withdrawn items. One local dashboard fixture
  could not connect to its loopback test server under Windows sandboxing.
  The [exact-source CI](https://github.com/blessingmedia/ShopSure/actions/runs/50532649202)
  runs the full web and mobile suites. The six-month [support targets and restore
  gates](recovery.md#six-month-support-and-release-evidence) are proposed until
  operational owners and production measurements are confirmed.
- Signed ARM64 Android build 70, package `com.shopsure.pilotci`, was produced
  from mobile source `bfdeebc`. CI checked its isolated HTTPS configuration,
  deep link, package version and QA signer. Download
  [shopsure-isolated-pilot-arm64](https://github.com/blessingmedia/ShopSure/actions/runs/50532649301/artifacts/17328086726).
  The archive SHA-256 is
  `1677dda7856c80bbe912530b1e9b76e01a21a7f3d89f587fc5e4a1fd070c4ae4`.
  Extract the archive and compare the APK against its metadata before
  installing over the existing isolated package. Use the matched QA API and
  preserve the existing app data. Physical-device acceptance is pending.
  Prior device, mail and collection evidence applies to the recorded
  versions. Production sender, paid checkout, live retailer-decision mail,
  operational restore, and physical acceptance remain release gates.

| Role or service | Evidence on record | Current acceptance gap |
| --- | --- | --- |
| Customer | Build 68 completed live signup, password reset and collection checkout. PC tests cover mixed and withdrawn bag items, quote recovery and role boundaries. | Replay the new Trends and grouped checkout on the Samsung. Verify the approved live Google OAuth test account and a complete Paynow sandbox payment before production activation. |
| Retailer | Earlier connected listing publication and size-guide checks, plus PostgreSQL review and stock rules. | Replay application OTP, ID/selfie review, decision email and the production manual publication policy with the matching API. |
| Deliverer | Build 68 dispatched an assigned collection order. The restricted rehearsal checks assignment and transition rules. | Verify invited-account activation, direct-delivery proof and reassignment or delivery exceptions on the new candidate. |
| Collect | The QA dashboard received and released a collection order. It rejected an incorrect code and the customer saw Collected. | Recheck account invitation and scope, then repeat invalid-code and duplicate-release checks on the next connected candidate. |
| Operations | Earlier QA packing and courier assignment, plus Chromium sign-in and recovery checks. | Complete live applicant review and decision emails, and qualify the outstanding staff product CRUD actions. |
| Control | Chromium sign-in and recovery checks and scoped administrative API tests. | Confirm production currency policy, staff controls and authorised release settings. Rehearse backup restoration and compatible rollback with the assigned operational owners. |

- Signed ARM64 build 69 is at
  [the GitHub artifact](https://github.com/blessingmedia/ShopSure/actions/runs/50527571085/artifacts/17325529430).
  GitHub verified package, QA backend, native callback and the existing QA
  signing certificate before upload. Archive SHA-256
  `83501a98baae09324c33f4f5eb1e61bf17808ca93e7792ac13d50d4b038c4a4b`.
  APK SHA-256 `f83cfaadbb7fb52342c98d930aaae3b2fdb7fe0462495e9207382f31990c491e`.
  The local download was unavailable. The signed build covers the API/mobile
  source at `372d11b1`. Follow-up changes affect dashboard recovery, tests
  and this handoff.


## 19 December - PC-only release qualification

- The engineering target remains `integration/pilot-recovery-20261214`.
  GitHub reported its head as `3d66262f` and the active isolated deployment
  branch `release/main-house-flows-20261218` at `9dab256e`, 63 commits ahead
  with no divergence. Merged PR #11 and the branded email work are in the
  candidate. Keep the older dirty engineering checkout and UI prototype intact.
- Prior QA acceptance used signed build 68 against the isolated API. Signup
  and customer recovery used delivered six-digit codes. Staff recovery used a
  temporary Collect identity that was removed after the test. Collection order
  `4E66D5AC` crossed Studio, Operations, Courier and Collect with no payment.
  This is historical evidence for that build. The owner requested PC-only
  testing for the new candidate and the handset was left alone.
- Studio uses the server's review policy to label submission. Manual listing
  review is the default and the opt-out is limited to tests and the isolated
  QA marketplace. Operations must approve a submission before it is visible
  in the catalogue. Previously published records require a separate provenance
  review before carrying any catalogue into production.
- The restricted email recipient configuration accepts pasted lists with trailing
  commas and still requires at least one valid address when public mail is off.
  The Resend account lists only `qa-mail.shopsure.co.zw` as verified.
  Production sending, paid checkout and live image matching remain separate
  release checks. Live retailer review and application decision email still
  need a connected acceptance run.

- Workspace recovery now keeps its instructions, fields and return action
  in view on a 390 × 844 phone-sized window. Chromium verified Operations
  and Control at 320, 390, 768 and 1440 pixels, including resend clearing
  the previous code and submission with a synthetic provider response.
  The focused native component suite passed 59 tests. The API suite passed
  55 tests on Windows. PostgreSQL tests ran in GitHub CI because the local
  database client could not connect. The restricted rehearsal ran the
  commerce and fresh-marketplace suites under isolated database roles.
- [Candidate CI](https://github.com/blessingmedia/ShopSure/actions/runs/50527571112)
  and the [restricted PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/50527571107)
  passed at `372d11b1`. The same source drives the
  [signed ARM64 Android run](https://github.com/blessingmedia/ShopSure/actions/runs/50527571085).
  Later changes to the staff recovery layout are web-only.
- For physical acceptance, check the APK package `com.shopsure.pilotci`,
  increasing versionCode, archive and APK checksums, existing signer,
  `shopsure-pilotci` callback and isolated API before an in-place upgrade.
  Match the QA API to the signed candidate and replay OTP and recovery,
  retailer submission through Operations approval, and a mixed bag order
  through Courier and Collect. Keep production deployment on a separate approval.

## 18 December - QA order 9082bad5 fulfilment

- The signed-in Operations Shipments workspace found the same QA order,
  `9082bad5-4c7f-418e-943e-0db3c671e23e`, ready in Studio. Operations marked it
  packed and assigned it to the explicitly named synthetic QA Courier.
- The assigned Courier exercised the live QA API with the native client
  origin. The order moved from assigned to in transit and appeared in the
  assigned Harare collection centre's scoped web staff queue. The Samsung
  retained its original customer session.
- The centre-scoped pickup operator received the shipment in the QA Shipments
  workspace. Operations and the Samsung now show ready for pickup. Collect
  rejected an invalid pickup code and kept the order eligible for release.
- After the Samsung became available, the customer opened the same order and
  supplied its one-time pickup code. The scoped Collect workspace accepted it
  and displayed Collected. Operations showed the same collected order after
  refresh. QA 64 on the Samsung showed Collected for `9082bad5`, displayed
  US$25.00 and no payment taken, and no longer offered to show its pickup code.
- Courier dispatch was verified through the live native-authenticated QA API.
  Collection receipt and release were verified in the scoped Collect web
  workspace. The Samsung verified the customer status and credential across
  both steps. Temporary fixture credentials were rotated and the QA role
  sessions ended. Mail-dependent flows remain deferred.

## 18 December - Connected workspace polish

- Android QA 62 replaced QA 60 in place with the existing signer and retained the
  retailer session, approval, listings, bag and order history. The matching
  backend is running on the isolated Samsung API. The separate production API
  and its database were outside this rollout.
- The isolated QA database was backed up before applying the additive selfie,
  notification outbox and Premium schema changes. Manual selfie review and
  Premium are enabled. The Samsung confirmed the free image-search lock and
  reached the service-unavailable state with a temporary Premium grant. The grant
  was removed and the lock returned. Real image matching still requires the
  vector extension, private embedding service and indexed catalogue.
- The connected Android workspaces now share their header, status indicators and
  metrics. Studio retains its blue identity, five tabs and private two-column
  product catalogue. Courier and Collect show open work, history, scoped
  actions and data-free session expiry. Native QA authenticated requests send
  their existing origin marker. The scoped Courier flag is running on QA with
  payments disabled and readiness 200.
- [Workspace source](https://github.com/blessingmedia/ShopSure/commit/7342e68e91227ee34976f4449faf768f787f104a)
  passed mobile typecheck, lint, 155 mobile tests and
  [GitHub CI](https://github.com/blessingmedia/ShopSure/actions/runs/50336745904).
  The [signed Android build](https://github.com/blessingmedia/ShopSure/actions/runs/50336745998)
  passed and produced QA 64, package `com.shopsure.pilotci`, with the existing
  QA signer. The ZIP SHA-256 is
  `da7be233fef9112b95f3f67fa5ac0570fa2ff79066817ac4ba5013351458c073`.
  The APK SHA-256 is
  `0d9e88b62b1f8e9a41229b124d8f13c64e442bc664e0c46c4c587425511763bb`.
  The Chrome ZIP arrived locally. Both hashes, source and API metadata, ARM64
  ABI, package, version and signer were checked before the Samsung’s in-place
  upgrade from QA 62 to QA 64. The active retailer session, approval, original
  bag and order history survived.
- The Samsung passed all five Studio tabs, Draft and Published filters, and
  the published blazer’s customer preview and third photograph. Studio was
  inspected in light and dark mode and the original light preference was
  restored. The Premium gate still blocked the free account on QA 64.
- QA 64 quoted US$25.00 with US$0.00 collection fees for the Royal Windowpane
  Blazer and confirmed no-payment QA order `9082bad5-4c7f-418e-943e-0db3c671e23e`.
  Customer order history shows both the new order and `fa3e6465`. Studio picked
  up the new order on the same API. Marking ready for ShopSure pickup survived
  a server refresh. The two original bag variants and quantities were restored.
  The QA order is ready for Operations to continue the fulfilment handoff.
- Email signup, recovery and application notifications are deferred pending the
  verified sender. Shared Operations and Control acceptance, staff invitations,
  end-to-end Courier and Collect handoffs and dated retailer sales reporting
  remain open. The QA Courier flag does not enable native collection-centre
  authentication or invitations in the shared QA configuration.
- The Operations bundle was built with the Samsung QA API and the existing
  QA dashboard origins. Its ZIP has SHA-256
  `f014a1fd8520b57208bbe46c534d655867c5a84e772e4df79299710eed44275e`.
  The requested ShopSure Chrome profile exposes the two production Pages
  projects. The existing QA Operations project was absent from that account,
  so the QA bundle remains unpublished.

## 18 December - Main House release candidate and hosting

- The release candidate is [draft PR 10](https://github.com/blessingmedia/ShopSure/pull/10), stacked on the QA 60 Studio branch. It combines the Studio and partner fulfilment patches with six-digit signup, customer and staff recovery, manual selfie-to-document review, durable company-email notices, and the larger adaptive Android icon. Premium eligibility and priority delivery come from the API. Shop by Image also requires the private embedding service. Paid signup and subscription billing remain open.
- The existing production target is [EasyPanel shopsure / api](https://54llhf.easypanel.host/projects/shopsure/app/api). Its generated HTTPS origin is `https://shopsure-api.54llhf.easypanel.host`. The displayed deployment source was `ops/staff-live-data-20261123`. Preserve the existing database and capture the running revision and a restore point before a production change. The QA Android target remains `shopsure/shopsure-qa-api`.
- Created the direct-upload Pages projects in the ShopSure Cloudflare profile. Operations was assigned `https://shopsure-operations.pages.dev` and Control was assigned `https://shopsure-control-1li.pages.dev`. Build each workspace with both exact origins, the existing production API origin, and the production Turnstile public site key covering both Pages hostnames. The matching secret belongs in EasyPanel. Pages asset upload and coordinated API rollout are pending.
- API tests passed locally with three PostgreSQL suites deferred to GitHub CI. The focused native suite passed 63 tests. Both dashboard bundles built against the local test configuration. GitHub CI ran 70 Chromium tests across both dashboards, with eight role-specific skips. The [restricted PostgreSQL 18.7 rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/50324242992) passed with both new retailer and Premium checks. The [signed Android run](https://github.com/blessingmedia/ShopSure/actions/runs/50322912835) passed with the existing QA package, signer and HTTPS origin. The signed artifact zip SHA-256 is `c109d18aaccacceef6f54ce65624733b63f8a3d430a3d28fe32eb9a70727df0e`. The Samsung last reported QA 60 before disconnecting, so the new device acceptance is pending.
- Enable retailer selfie screening, mail outbox and Premium only after the corresponding reviewed SQL scripts are applied to the intended database. Production company email is pending domain and sender verification. The demo's public catalogue remains the only customer-facing shopping surface. Retailers use the private Studio workspace.

**17 December 2026 (Africa/Harare) · NO-GO for production.**

## 17 December · Shared retailer rehearsal candidate

- Scoped owner approval covers the existing Samsung QA API/database and the dedicated Operations QA origin with synthetic accounts. Keep the current staff QA project until the shared rehearsal passes and every dependent client is moved.
- The reviewed configuration must set `QA_RETAILER_HANDOFF_ENABLED=true`, `STAFF_OPERATOR_ORIGIN=https://shopsure-staff-qa-operations.pages.dev`, and exactly `shopsure-pilotci://,https://shopsure-staff-qa-operations.pages.dev` in `TRUSTED_ORIGINS`. It requires an approved managed Turnstile secret and the current no-money QA marketplace flags. Google remains native-only and public signup remains closed.
- Build the existing Operations QA Pages target against `https://shopsure-shopsure-qa-api.54llhf.easypanel.host` and verify the target, staff cookie expiry, origin rejection, and upload/review permissions before moving it. Preserve the previous API image and Pages artifact for rollback. Retest ordinary shopping alongside the retailer application, private document review, Studio and collection against one QA DB.
- The Samsung QA collection operator must be assigned to the active QA pickup site. This rehearsal enables the existing staff fulfilment endpoints only for the fixed QA profile. Control and courier rollout require their own acceptance.
- QA 57's independently scoped swatch artifact is [run 50062904920](https://github.com/blessingmedia/ShopSure/actions/runs/50062904920), built from `f5bca60e3f9937ab53216daa13ea030ad72fead9`.

## Samsung owner demo

### Installed QA 56

- Installed ARM64 `com.shopsure.pilotci` 56 in place from QA 55. Application source `79bf3cce5b04db239036931ece57e2d674f72061`, signed [workflow 50052086800](https://github.com/blessingmedia/ShopSure/actions/runs/50052086800), installed SHA-256 `feb3abee8c7335eee66ba7123478a4b044c5740e7ca37999fc214b640f493258`. Verified the QA signer, embedded HTTPS origin, callback handler and installed digest. Engineering candidate `3d66262f` is 14 commits behind this application source. Keep later test and documentation edits distinct from the APK source.
- On Samsung, verified the automatic, control-free carousel, the shirt's eight circular swatches with overflow and long-press names, three distinct gallery views, selected colour name, underlined size-drawer link, description beneath sizes, Bag Updated toast and one outlined View Bag action. Garment measurements were not supplied for this QA listing.
- Retested collection checkout on QA 56, ZiG 439.84 with zero shipping. The receipt showed no payment was taken. QA 55 separately confirmed ZiG 459.83 and previously passed both USD routes. Local checks passed typecheck, lint and 129 storefront tests. The focused eight-swatch regression passed. [CI](https://github.com/blessingmedia/ShopSure/actions/runs/50051761392) and [PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/50051761496) passed, including 27 commerce and 13 fresh marketplace assertions.
- The hosted Operations bundle targets the dedicated staff QA API. The Samsung API is a distinct service whose no-payment checkout requires its single native trusted origin. A shared, reviewed QA target is needed for actual Android application → Operations approval → Studio → fulfilment on the same records. Staff catalogue CRUD is staged in DR-185 at `422cf890`; reconcile its migration 008 with the current contract and complete the DR-195 restore and approval gates.
- Local recovery path is `build/owner-demo` with both APKs, signed metadata, checksums, `verify.ps1` and product acceptance screenshots. Install only increasing, verified version codes.

### QA 55 baseline

- Installed QA build 55: `com.shopsure.pilotci`, ARM64, source `c16db9daf40dcc6def71c374c1a169e7248ae6c0`, APK SHA-256 `ce39bb06d0deea3e470fb2519a30655f6529ad69ade62d7ac2f74f6297ba79d7`. The isolated QA API checkpoint is `b6cf424b9b9a7bc0928b331809351eb4da49fae9`. Keep both pinned until a replacement passes on the same phone. Work from the demo checkpoint in a feature branch and reconcile the engineering candidate by ancestry before promotion.
- QA 55 evidence in DR-202 covers USD collection and Gweru delivery checkout, order history, notifications and the retailer application entry. DR-208 records 14 QA listings, 42 decoded photos and 117 variant records. The supplemental images include synthetic views for isolated QA. Use verified photographs and supplied measurements for real listings.
- Next acceptance packet: run a synthetic customer application on Samsung, verify pending state, review and approve in Operations with authorized staff, verify live Studio entry on the same account, then exercise listing review, order handoff and fulfilment. Full staff catalogue CRUD and physical ZiG checkout require separate evidence.

## Earlier checkpoints

- [Samsung QA 52](https://github.com/blessingmedia/ShopSure/actions/runs/49889238176) uses application source `f5d221b28569de7102bb26e18af9052235f49264`. The signed in-place update from QA 51 matched the workflow metadata, ARM64, package, signer and isolated Google QA origin. Android resolved the QA callback to one package. [DR-202 device evidence](https://linear.app/docbennyt/issue/DR-202#comment-43a06357-7e11-4ca5-a5f6-9769700cadeb) includes the installed SHA-256 and the catalogue, Image Search, product and Bag checks.
- Combined CI 49889166969, PG 18.7 rehearsal 49889166962, guest Image Search Chromium 49884901792, currency Chromium 49889648202 and iOS Expo export 49889682626 passed. iOS signing and device qualification remain open. Native QA served USD with ZiG unavailable. Connected official-rate acceptance requires the isolated FX runtime and Control checks in DR-213.
- DR-194 staging infrastructure was approved and provisioned. Operations and Control Pages deployments cccf804d and ff9bb457 use staging build 49870558958 and the QA-only managed widget. Private staff PostgreSQL 18.7 has nine reviewed migrations and restricted role membership. The staging API routes to port 3000. Its restricted login is disabled pending secure setup of DATABASE_URL, BETTER_AUTH_SECRET and TURNSTILE_SECRET_KEY in the isolated service. Next verify readiness, provision synthetic staff, and complete authenticated bookmarks, expiry, role boundaries, logout and native handoff. Payments remain disabled. DR-204 requires verified merchant Test mode and isolated payment recovery.
- The dated entries below preserve earlier checkpoints and their then-current blockers.

## 17 December — Samsung storefront source pass and QA blockers

- Installed Samsung QA is `com.shopsure.pilotci` v54. APK SHA-256
  `2e03e75a517d98425bf711391246325f570bf5d6e8b68bfb7e5fc858b502f517`
  and QA signer matched the release manifest. Its source
  `d1adc52f2ba4dd8cb22fa74d42c298e7c4cd1d35` is 43 commits ahead of
  the local engineering base `b21a382`. The storefront changes were ported
  onto the exact build-54 source using 46 GitHub blobs verified against
  their Git hashes. The newer image search, category discovery, gallery zoom
  and auth source is retained.
- On v54, a signed-in bag containing two items showed checkout unavailable.
  The native action is gated by the server's `pilot_checkout` capability.
  The existing pilot modes and the HTTPS Google QA configuration did not
  overlap. `098b3a76d158a12a4bd0be6bb6ef8ff71ea72eae` adds a default-off
  no-money customer checkout gate on the exact isolated HTTPS service.
  Staff fulfilment retains its own gate. Paynow remains paused. Verify the
  exact QA schema and runtime role before activating the flag, then
  qualify quote, retry, order history and notifications. DR-209 records
  the reproduction and candidate.
- The installed APK's HTTPS catalogue returned 14 QA entries with cover
  image keys and no colour data in their variants. The sampled product
  detail also lacked extra image keys and measurements. The v54 source
  already requires three photos for new Studio publication. Backfill existing
  QA rows with reviewed front, back and side or mannequin media, validated
  variants and supplied sizing before marking catalogue acceptance.
- Local storefront edits cover the sticky bag action and transient feedback,
  size drawer, scroll pagination, three in-stock price-ranked picks, Me
  retailer state and the notification entry. Staff overview puts order
  metrics first. Operations catalogue source has sample name/price edits
  and separate listing review/moderation, with no verified full admin CRUD.
- The scoped GitHub checkpoint is on `fix/samsung-storefront-v54-acceptance`.
  Mobile live-shop Jest passed 51 tests, the API configuration, social
  enrollment and search packet passed 14 tests, and mobile typecheck,
  native lint and the staff web build passed. Local APK assembly reached
  Gradle and stopped on an uncached Foojay toolchain plugin. Use the existing
  HTTPS QA workflow with the reviewed feature branch. Verify APK version
  above 54, backend, ARM64, callback and signer before in-place installation.

## 15 December 2026 history
All pre-consolidation history (including exact evidence, issue history, images,
release and rollback references) is preserved in immutable Git history at
[351cba3 / previous continuation](https://github.com/blessingmedia/ShopSure/blob/351cba3d65382e158078b933320d83562baf53c7/docs/staff-live-continuation.md).
Read [engineering loop](engineering-loop.md) and [Linear P-DR-6](https://linear.app/docbennyt/project/shopsure-c82de49dcc7f).

## Canonical source and recovery

- Candidate branch `integration/pilot-recovery-20261214`; exact combined tested
  source/test checkpoint `59ffaea22aa1c5509dc80c82622a87aaf18207bd` was
  fast-forwarded and remote-verified. Its application runtime is unchanged from
  independently reviewed `6b7c385782cfc82fc3989dd2951b58e273d993f2`, which combines
  the previously verified source/documentation parent
  `351cba3d65382e158078b933320d83562baf53c7` and exact independently reviewed
  proxy parent `ef01b5d803b3d7e16c4530a855a0b7900f3ec925`. Application bytes match the proxy parent; the tested combined checkpoint
  changes exactly three test files (profile isolation, server-issued OAuth state,
  DR-184 unauthorized assignment). Use `git rev-parse HEAD` and confirm remote.
  No provider flags changed. No production promotion or rollout.
- Main stays `c92336d2824d87c70f54394c212f6dcb041776bb`; before recovery
  integration was 314 ahead/0 behind. Reserved frontend stays
  `5950fc5d0bda56188366db1e62eaf21099f84a4a` (2 unique/153 behind before
  recovery); Android UI parity `8c81a141c89ef09caa460c799f1ce5efb4986fad`
  (10 unique/153 behind). It includes demo preview/build/UI work: review
  selectively, never carry demo role wiring into connected releases.
- Local 54 heads scanned: 32 ancestors, 22 divergent, of which five have
  no unmatched cherry patches; remaining historical commits include DB shadow
  experiments/architecture, production backports, audit browsing, Android
  build/profile and rollback references. Preserve all; no blind merge or
  branch deletion. Cached 63 origin tracking refs at prior baseline: 34
  ancestors, 29 divergent; live GitHub branch inventory 63 before combined QA
  branch creation. Individual remaining divergent implementations need actual
  reconciliation before retirement; direct fetch unavailable. The category-tile
  contrast implementation from frontend 3bbdf58 is already present in canonical
  source; the frontend journey launcher is also present (fixture-only). Preview
  demo role wiring must remain separate; do not reintroduce it. Visual acceptance
  and frontend synchronization await qualified local worktrees. Investor V2 release `5132add499e8f44204047740aa54d468927301f3`
  and qualification `5e2bc4797be57e0f08b568e3a8b2396e1a5fe83e` are ancestors.
- Original ShopSure root `ops/database-completion-20261119` at `ac534bd`:
  dirty 5 tracked + 3 untracked groups including payment-recovery.js,
  SQL candidate and research. These are not present as identical implementation
  on integration; preserve and review as legacy experiments with Paynow paused,
  do not merge or publish unknown private data. No reset/stash.
- `.local-demo/dec14` `f8497964054000abd92298127ce0109b9eb97c82`: API
  src/migrations/tools and shared core Git blobs exactly matched 351cba3.
  `.local-demo/dec14-mobile` `57e57ca`: six of eight changes are identical
  normalized blobs at 351cba3; two older payment test files differ because
  canonical tests add cases (currency and signed-poll protection). Keep until
  comparing the full test delta. `.local-demo/dec14-review` also exists.
- `.local-demo/dec15-native-proxy` `018a79b25d7fb6018377d44e9bc24aad174bfc14`:
  app.js, identity.js and exercise-expo-auth-proxy.js blobs match ef01b5d
  exactly. Local integration-test patch is the same five added lines;
  remote base also has newer Google ownership tests. identity.js status is
  line-ending-only. Two untracked local PGlite harnesses remain preserved;
  their nonportable paths should not enter public Git. Recover the server-issued
  state test into the portable existing PG harness: recovered at `eac3bfd`,
  formatted at `7c7744392c9ebc548f2457cce32bd837f033fbb4`, passed [CI 49533926444](https://github.com/blessingmedia/ShopSure/actions/runs/49533926444)
  and [PG18.7 49533926389](https://github.com/blessingmedia/ShopSure/actions/runs/49533926389),
  incorporated at 59ffaea. No provider request/callback occurred.
- Local ShopSure-mobile-account `067c0de` includes an uncommitted profile
  and Bag cross-account test. Recovered the assertions against the latest
  connected Account UI into test-only branch
  [qa/dr202-profile-isolation-recovery-20261215](https://github.com/blessingmedia/ShopSure/tree/qa/dr202-profile-isolation-recovery-20261215),
  commit `4ee09c75c446fdd59c1a02fe4bcece310767f330` (one file, 20 additions/
  2 deletions). [CI](https://github.com/blessingmedia/ShopSure/actions/runs/49530815061)
  passed; incorporated into combined verified checkpoint 59ffaea. Local original
  remains untouched.

## Worktree inventory and execution

20 registered linked entries plus independent/nested source and artifact
directories were identified. Physical consolidation is **not done**.
Logical sizes (MiB, measured excluding reparse traversal and including nested
children in ShopSure): ShopSure 8624; ShopSure-ui 2253; live-dashboard 1484;
registration 1189; registration-artifacts 111; db-architecture 319;
db-release 1; mobile-account 319; search-overnight 319; staff-overnight 322;
external ss213 337, ssqa 1206, ssv2-qualification 1251 and Kilo 166.
Total measured top-level ShopSure-related logical size ~17902 MiB. C: free
~7.21 GiB before; last measurement 5.41 GiB free (5,810,573,312 bytes);
no project cleanup performed, zero reclaimed, system-space change not attributed.
Preserve the
QA evidence directory (~842 MiB), accepted artifacts, dumps, private .env files,
debug/signing material and any database/upload volumes. Four external registered
worktrees returned Git dubious-ownership (do not disable safety check).

PowerShell/Git/Node 24.22.1/npm 11.19.1/ADB 37.0.0 available; GitHub and Linear
connectors work. Managed sandbox denies writing the existing ShopSure root and
`.git/FETCH_HEAD`. Direct Git networking to github.com:443 failed. Managed
browser relay connected, previous V2 sign-in pages signed out. The repo-local
dependency toolchain ran one focused passing native account Bag test in
dec14-mobile (1 passed, 48 deliberately skipped). Native PostgreSQL 18.7
`initdb` created a fresh temp-only cluster, but `pg_ctl` refused restricted
token creation (87/3); no server or DB test started; scratch removed. No
sandbox bypass, extra clone, cleanup, worktree move, or deployment.

## Android inventory and QA policy

Samsung SM-S928N connected and installed APK bytes directly hashed and
signatures verified using Android build-tools. All 1.0.0:
| Package / versionCode | SHA-256 | Signer |
|---|---|---|
| com.shopsure.investorv2 / 3 | 9f4b5a7a2d5d25252481ae7472346f4aaa2a68f8b1fb59c53c9fb6d020717834 | V2 |
| com.shopsure.pilotci / 1 | ec7d7aae4cc674a24fa4acb86447d2bb0df0300c028ad2d50137db110406da3d | QA |
| com.shopsure.uipreview / 1 | 0d41888e23bb838608084d1031847b2c680abd370ba2c235d4608ba1e8c6f6d1 | QA |
| com.shopsure.demo / 1 | a5b38d88fda2764c2b7065ea46f4185f40476a75d71ab1a287259b9aebe5fe7e | QA |

V2 signer SHA-256 be93e8c0bc7397eda707df95fbc28c1e0a6ea101013cb9953dedd9e50e9a575d,
SHA-1 faaa9516849daf94da69d637b7099455121c9ed3; QA signer SHA-256
fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c,
SHA-1 5e8f16062ea3cd2c4a0d547876baa6f38cabf625. V2 and pilotci hashes match the
previously tested artifacts. V2 compiled HTTPS origin
https://shopsure-investor-v2-api.54llhf.easypanel.host; archived build associated
with 414df19f, exact compiled source previously unproven. pilotci artifact
[ca8c754](https://github.com/blessingmedia/ShopSure/actions/runs/49227403663/artifacts/16723514526)
targets isolated loopback 127.0.0.1:38417 through ADB reverse. No reverse active.
Preview/demo exact source/origin not re-established. All four retained, no
fresh install/uninstall or user-flow acceptance in this pass.

Canonical isolated QA target pilotci preserves the tested signer, stable package,
data and isolated backend; next versionCode >1. It needs a distinct validated
callback scheme and registered QA OAuth identity/HTTPS origin before genuine
consent. Preserve V2 as accepted release; it has the existing dedicated
Google registration. Independent manifest review confirmed both V2 and pilotci
currently register shopsure://. Do not initiate OAuth with ambiguous routing.

## Functional evidence and next action

- DR-184: prior restricted native PG18.7 + Samsung replay proved Studio
  readiness/recovery, Operations API pack/assign, scoped courier dispatch,
  Collect receive/release and wrong code, duplicate release prevention, seven
  audit transitions, customer Collected. Exact reported backend source matches
  351cba3 as above. New hosted restricted PG18.7
  [run 49502727112](https://github.com/blessingmedia/ShopSure/actions/runs/49502727112)
  and proxy [run 49515343001](https://github.com/blessingmedia/ShopSure/actions/runs/49515343001)
  both log successful scoped pickup handoffs and Studio readiness; source
  asserts wrong-centre receive/release 404 and invalid courier assignment
  409. Combined restricted PG18.7 run [49534423647](https://github.com/blessingmedia/ShopSure/actions/runs/49534423647)
  explicitly exercised assignment as buyer, deliverer, correct and wrong-centre
  operators: all 403, order stayed packed/unassigned; valid staff assignment
  and audit sequence then passed. Restore and 26 + 11 checks passed, zero
  failures/skips. This is CI fixture evidence, not actual staff/handset
  wrong-centre or unauthorized assignment acceptance. **Next** use approved isolated
  restricted PG18.7 runtime and matched pilotci, test unauthorized assignment,
  wrong centre and cross-role controls, then shared connected staff and device
  acceptance; no production fixture mutations. DR-194 follows.
- DR-194 correct [Operations](https://shopsure-investor-v2-operations.pages.dev/operations)
  and [Control](https://shopsure-investor-v2-control.pages.dev/control) previously
  rendered sign-in; owner-managed authorized login, landing/reload, role routes,
  native handoff, expiration and logout remain unverified.
- DR-214 exact proxy ef01b5d passed [CI 49515341615](https://github.com/blessingmedia/ShopSure/actions/runs/49515341615)
  (141 native tests, formatting, API, Chromium, image and secret scan) and
  restricted PG18.7 run 49515343001 (Expo browser handoff test passed).
  Independent read-only review approved gated source integration, not enablement:
  exact redirect origin/path/client/callback, duplicates outside authorization URL,
  no-cache, customer-only membership and implicit linking disabled. No confirmed
  bypass; inner security-critical duplicate params, server-issued state/cookie,
  cross-browser login-CSRF, stale/replay/mismatch, owned explicit linking,
  current membership at completion, app-return/cancel/session and HTTPS log
  redaction remain unqualified. Pinned Better Auth and Expo 1.7.26.
  Google/Apple off; no genuine consent, production config changes or independent
  full security audit. Local synthetic state harness prior pass remains useful
  but not provider acceptance. Recovered portable server-issued state test
  passed and was integrated at 59ffaea. State cookie issuance/redirect checks
  do not prove callback integrity, consumption/replay or real consent.
- DR-196/209 previously isolated alternate-recipient Gweru delivered USD 14.25
  including USD 3.25 shipping; Harare preference persisted buyer-only; snapshot
  and duplicate-delivery protection verified. DR-207/187 and DR-208/185/186
  prior restricted DB applicant-review and catalogue moderation/withdrawal;
  device/staff portions remain. Keep exact historical evidence link above.

## Combined exact-candidate gate

[Full CI 49534423601](https://github.com/blessingmedia/ShopSure/actions/runs/49534423601)
and [restricted PG18.7 49534423647](https://github.com/blessingmedia/ShopSure/actions/runs/49534423647)
passed on 59ffaea; native 141/141 (8 suites), unit sets 116 + 18,
PG runtime 26 + fresh marketplace 11, zero failures/skips in runtime-role.
Chromium, format, type/lint, exports, API image and secret scan passed. Independent
read-only reviewer approved exact test-only diff after CI, noted optional mock
cleanup; no change to rules, runtime, configs, dependencies or deployment. Ref
fast-forwarded with expected prior SHA and verified. This is a tested engineering
candidate, not full pilot release acceptance. Active DR-184/194/214 and DR-195/202
remain In Progress; staff login handoff timed out. Next executable action remains
isolated connected DR-184 acceptance from a write-capable authorized session;
then qualify staff and continue Google linking/callback state and device flow.

## Release and recovery references (historical, reverify before use)

Accepted V2 release/qualification refs above; V2 pinned API image
sha256:dc782b409bfe03b1b7fd60a999f53b72c2aaef1938838dc60013c2f13fbf3397
and fallback sha256:24dce866224f226e996ed88f03ad1c1558f00fb61e0b049705e23a200a87e0e1
from recorded V2 rehearsal, no live recheck. General fallback source
76084602d23a82ce723eea90d35c234dc8cb1b21 [rollback evidence](https://github.com/blessingmedia/ShopSure/blob/76084602d23a82ce723eea90d35c234dc8cb1b21/docs/recovery.md).
See [recovery](recovery.md), [staff checkpoint](staff-live-data-checkpoint.md),
and immutable prior continuation for production deployment IDs, exact source,
schema and rollback tests. Do not infer current runtime from branch names.
DR-195/202 remain open. No destructive cleanup approval requested until
write-capable reconciliation and exact safe inventory. No main advance,
production migration, payment activation, provider substitution or real-user
release. Paynow paused; Google gated; Apple deferred.

### 15 December — canonical checkout recovered and QA callback build

Fetched the canonical integration into the existing authorized
`.local-demo/dec14` checkout using Git's OpenSSL TLS backend after the
Schannel credential error. Preserved `qa/pilot-dec14` at f849796 and the
dirty historical primary worktree. The current clean local branch
`local/canonical-pilot-20261215` fast-forwarded to
`c893127506b894130f266f69e9110d7dbfe48d19`. ShopSure-ui is still blocked
by Git ownership checks under the sandbox identity. No folder retirement.

DR-214 independent review approved `9340f67b`. The integrated formatting
follow-up `c893127` sets pilotci versionCode 2 and `shopsure-pilotci`
in the Expo build and client. API trust for the new origin is exact,
opt-in and rejected under protected Investor/internal modes. Legacy APK
smoke replay remains supported. Build checks enforce the prior pilotci
certificate and reject the old shared scheme in the new pilotci manifest.
CI 49549923217 and restricted PostgreSQL run 49549923245 passed.
The installed v1 pilotci and Investor V2 APK hashes still match the durable
records. The old scheme resolves to three packages on Samsung, and the new
scheme has zero handlers before the update.

ARM64 workflow 49549923257 failed resolving the published Foojay plugin
before compilation. Retried once. Physical v2 APK and intent acceptance
are pending. The Google Cloud profile active in this browser is HHG Institute,
which lacks project access. Resume with the authorized Dr BenIT profile,
approved isolated HTTPS origin, explicit customer-owned linking and a secure
verified app return. The current QA build targets loopback. Google remains gated.

DR-194 sign-in forms reached on both exact Investor V2 addresses. Both remained
signed out. Seven local staff route and Google session regression checks passed
at b1a30e5. Linear browser sign-in is required. No release disposition change.

ARM64 retry succeeded on [run 49549923257](https://github.com/blessingmedia/ShopSure/actions/runs/49549923257).
[Artifact 16883768662](https://github.com/blessingmedia/ShopSure/actions/runs/49549923257/artifacts/16883768662)
was built from `c893127506b894130f266f69e9110d7dbfe48d19`. Verified package
`com.shopsure.pilotci`, 1.0.0 (2), ARM64, loopback `http://127.0.0.1:38417`,
SHA-256 `915183357e78c1c08578d9c52898be5e45edacfa91b35c7057a2d481dc660ccd`
and pinned QA signer `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`.
Installed on SM-S928N with adb install -r. Installed bytes matched.
Android resolved `shopsure-pilotci://` solely to pilotci and removed pilotci
from `shopsure://` resolution. Investor V2 installed hash stayed
`9f4b5a7a2d5d25252481ae7472346f4aaa2a68f8b1fb59c53c9fb6d020717834`.
The workflow emulator smoke was skipped for this ARM64 artifact. This verifies
installed callback routing for the test package. Genuine consent, customer-owned
linking, verified return security and signed HTTPS acceptance still require a
separate qualification. No provider grant was attempted. Paynow paused.

### 15 December — Samsung single-app setup

Per owner direction, kept the currently verified engineering app
`com.shopsure.pilotci` 1.0.0 (2) on SM-S928N. Archived and verified the
three removed APKs locally before uninstalling them for Android user 0 with
data retention. Removed `com.shopsure.investorv2`, `com.shopsure.demo`
and `com.shopsure.uipreview`. ADB confirmed only pilotci is installed and
only it resolves `shopsure-pilotci://`. The archived Investor V2 APK retains
the previous verified hash. This operation did not change any APK source,
deployed host or signing material.

Pilotci exists for engineering acceptance on loopback and uses the QA signer.
Before sending a production-track build to testers, settle the stable
distribution application ID and signing identity and attach the approved
HTTPS test backend. Use the same application ID and signing lineage with
increasing version codes for Android updates. Prefer the Google Play testing
track for full-build auto-updates and qualify any over-the-air JS/asset
channel independently for compatible native runtime versions.
No distribution or auto-update channel activated in this session.

DR-194 hosted acceptance update in Dr BenIT Chrome. Operations V2 session
was authenticated and survived refresh. Direct `/operations` returned the
authenticated **Page not found** panel. Root loaded Marketplace activity
and Review orders. The link opened `/orders`, which still showed Orders
and the signed-in session after reload. The owner's Control V2 screenshot
shows Platform overview at the root while their session was authenticated.
The accessible Control tab showed sign-in at both root and `/control`,
so its authenticated bookmark could not be independently accepted.
All three canonical staff workspace path tests passed locally. The
existing source handles both legacy native bookmarks. Qualify that revision
on the hosted pair before closing DR-194. Google Auth Platform in the
authorized profile showed ShopSure with Testing and External audience.
No OAuth or deployment settings changed.

### 15 December — Windows development workspace consolidated

The two permanent checkouts share the Git common directory
`C:/Users/User/Documents/aiDo/ShopSure/.git` and the
`blessingmedia/ShopSure` origin.

| Checkout | Branch | Verified source baseline |
|---|---|---|
| `C:/Users/User/Documents/aiDo/ShopSure` | `integration/pilot-recovery-20261214` | `b8f0b8f8b6cc1d56b9ed85b809872fb1a37b0654` |
| `C:/Users/User/Documents/aiDo/ShopSure-ui` | `feat/mobile-ui-refinement` | `93ef2621e9498c229cf0dd531ca519ee8f3d9df4` |

The UI sync retains the original UI history and the customer-workflow
rehearsal documentation. Its application files match integration.
Android preview experiments remain on `feat/android-ui-parity`.

Used Git to retire 20 linked worktrees across the shared and historical
stores, including the temporary external, database, release, dashboard,
account, search and staff checkouts. Archived three standalone Git stores
after verifying connectivity and archive HEADs. The two historical stores
that depended on the canonical Git object store were made self-contained.
Removed the empty `.local-demo` shell, obsolete junctions and 56 redundant
dependency binaries after SHA-256 comparison with retained copies. Retained
`dec14.tar` because its checksum differs from a regenerated archive for its
embedded Git commit.

The local recovery directory is `%LOCALAPPDATA%/ShopSure-Recovery-20261215`.
It contains the path and ref inventories, patch manifests, original unmerged
files, archived Git stores, private config, recovery databases and uploads,
test evidence and rollback APKs. The four APK hashes were verified after their
move, including the accepted Investor V2 and pilotci v2. Legacy Investor
artifact credentials were restricted in place to the local user and System.
Original signing material stays in the existing signing storage. The recovery
directory and the existing artifact and signing storage sit outside the two
development folders. The paused payment-recovery patch, SQL and research
remain in private recovery storage. GitHub main, deployment refs, tags and
release history were preserved. Paynow remains paused and public OAuth stays
gated.

C: free space increased from 4,651,642,880 to 10,719,805,440 bytes during this checkpoint.

DR-184 resumed from canonical source. The restricted PostgreSQL 18.7
commerce rehearsal passed 26 tests with zero failures or skips in a new
loopback-only fixture. It exercised scoped pickup handoff, wrong-centre
controls and unauthorized courier assignment. Installed Samsung pilotci
SHA-256 still matches the archived v2 build, and Android resolves the
dedicated callback scheme solely to pilotci. Connected staff and handset
journey acceptance is still pending. The fixture was stopped. Local
automatic approval review blocked recursive cleanup of its scratch database
and PostgreSQL toolchain under the private recovery directory's
`engineering-checks` folder. The prior telemetry action was left alone.

The native Jest run passed 140 of 141 tests. The live-marketplace recovery
test hit its 60-second timeout in the full run and passed when rerun in
isolation with the same timeout. Local test logs are in `engineering-checks`.

### 15 December - accelerated functional continuation, isolated QA gates

Reverified remote canonical revision `b21a38274e5dca8b75057218d99a24e939e0f1ed`
before this documentation checkpoint. Exactly two registered linked worktrees
remain at the target aiDo paths: engineering integration at b21a382 and UI
`feat/mobile-ui-refinement` at 11433b1, clean; UI is four commits ahead and
has no tracked app/package content difference from the canonical committed
baseline. The engineering working tree has six modified mobile source/test
files and an untracked OAuth return route, matching the earlier e3fd3fd
application checkpoint, plus two separate untracked Shein research documents.
All preserved. Both worktrees have node_modules; no additional deletion or
reclamation attempted. Previous consolidation recorded a 6,068,162,560-byte
(5.65 GiB) free-space increase. Current free space observed 8,845,348,864 bytes;
private recovery directory ACL denies this session enumeration, so the archived
contents and single-app installation cannot be freshly verified. ADB lists no
device. Repo source worktree is outside this task's writable sandbox; GitHub
checkpoints use authorized repository connector, no local write or bypass.

**DR-194:** Accepted Investor V2 source 5132add lacked the canonical workspace
bookmark normalization. Separate `qa/dr194-investor-v2-bookmark-backport-20261215`
[`ec9cddb2d3e68c82eff722fb6c5e0eeaaf2d9b6d`](https://github.com/blessingmedia/ShopSure/commit/ec9cddb2d3e68c82eff722fb6c5e0eeaaf2d9b6d)
backports just the two correct overview aliases, three unit regressions and
Chromium sign-in/reload/foreign-route coverage. A fixture-only AppState mock
backport resolves the unrelated old native test failure. [Full CI](https://github.com/blessingmedia/ShopSure/actions/runs/49605700029)
passed both jobs. No hosted release promotion; actual authenticated Operations,
Control and native handoff remain unaccepted.

**DR-214:** Correct Dr BenIT Chrome session independently confirmed project
shopsure-517706, External/Testing, sole authorized test account present.
Existing Investor V2 Web client redirect is confined to its existing API
callback; its Android package and signer match the V2 records. No isolated QA
registration has been created. Owner authorized distinct `shopsure-qa-api`
in the existing Easypanel `shopsure` project, no additional costs intended.
No confirmed approved HTTPS hostname. Historical management URL opens an
unauthenticated HTTP login; HTTPS IP navigation failed and SSH was denied by
the managed session. Requested a certificate-valid authenticated Easypanel
tab and Samsung reconnect, without sharing secrets. No service created,
provider enabled, credentials exposed, or production settings changed.

Earlier Google mobile candidate e3fd3fd failed native Jest because of a native
Expo SecureStore dependency mock. Test-only repair 50e5290 passed both CI jobs.
Gated workflow d4e187d passed both CI jobs: manually select verified
`SHOPSURE_QA_HTTPS_ORIGIN`, QA package/signature, ARM64, no cleartext, run-based
monotonic versionCode for the HTTPS build. The legacy loopback versionCode 2
workflow remains fixture-only; it is not a universal updater or tester build.
Separate independently reviewed [`7d8a39bd8cf951141fceab4d2d2841e45161eaa9`](https://github.com/blessingmedia/ShopSure/commit/7d8a39bd8cf951141fceab4d2d2841e45161eaa9)
on `qa/dr214-return-nonce-20261215` adds unique per-attempt browser return
nonce, strict equal callback URLs, QA-specific production startup guard,
production-shaped secure cookies and synthetic linked-account sign-in,
session restoration, logout and revocation. [Restricted PG18.7](https://github.com/blessingmedia/ShopSure/actions/runs/49607811926)
passed 27 + 11 tests with no failures/skips; [standard CI](https://github.com/blessingmedia/ShopSure/actions/runs/49607811895)
passed both jobs, including native 144/144 across eight suites, production
formatting, PostgreSQL, paired workspace Chromium tests and API image. Independent review approved source for gated QA, not physical
consent or external distribution. Do not merge/promote or dispatch HTTPS build
until exact gates and approved origin are confirmed. Pin the private QA
database, distinct credentials and storage; never use the Investor V2 or
production runtime. Apple deferred and Paynow disabled.

DR-184/188 existing restricted fixture includes correct centre create/edit,
deactivate/reactivate and in-use protection; the exact same runtime-role
rehearsal passed. Do not duplicate working source; finish actual connected
staff and device acceptance. Linear DR-214/194/184/188 updated, project's
active owner direction refreshed (Dr BenIT only, isolated QA, Paynow off).
All remain In Progress. No main change, production deployment, test APK
installation, public signup or tester distribution; release remains NO-GO.

### 16 December — real Google sign-in on Samsung QA v47

Reconfirmed signed ARM64 `com.shopsure.pilotci` 1.0.0 (47), source
`7d8a39bd8cf951141fceab4d2d2841e45161eaa9`. Installed SHA-256
`c2dd70d24feb56c516beca023a381e1199e9f74e2e05848de5dda551841836de`
matches the [HTTPS artifact](https://github.com/blessingmedia/ShopSure/actions/runs/49761252379/artifacts/16982590229).
The app uses `https://shopsure-shopsure-qa-api.54llhf.easypanel.host`.
Only pilotci is installed.

Started Continue with Google from guest mode. Chrome reached
accounts.google.com and returned to the authenticated ShopSure Android QA
profile. Account details read **Google is linked**. Force-stopped and cold
launched the same APK, then verified restored Account details and Sign out.
Sign-out returned the app to guest mode. Cancelled a fresh Google chooser
and verified the sign-in form stayed open with no restored session.
Cancellation currently uses the generic Google failure notice. The cause of
the earlier Google error was not independently established.

The authorized Easypanel session showed the isolated QA API and database.
The link was confirmed through the app's API-backed account status. The
browser console did not return readable output for the aggregate SQL
verification, so direct live session/account-row verification remains
pending. Synthetic restricted PG coverage is recorded separately above.
Hosted Operations and Control in the accessible Dr BenIT session still
required sign-in. The protected deployment and public tester rollout gates
remain open. Paynow remains paused.

### 16 December — live Google link verified in QA PostgreSQL

Reconnected SM-S928N and confirmed its installed QA v47 still showed an
authenticated customer and **Google is linked**. Independently queried the
isolated QA database from the QA API container using its application runtime
credentials. PostgreSQL reported version 18.7. The role has neither superuser
nor BYPASSRLS privileges. Aggregate results were one Google-linked customer,
zero Google-linked non-customers and one active session for a linked account.
No identifiers, account credentials or session values were collected.
This supersedes the prior pending live aggregate verification note.
The existing native sign-out handler checks the API rejects the old cookie
with HTTP 401 before clearing it. The earlier physical sign-out reached guest.

[Retry feedback candidate](https://github.com/blessingmedia/ShopSure/commit/8c410f9b45c3890f82cf9186f3163c000ee86915)
covers returning from Google without an authenticated session. The app stays
on email sign-in, allows another attempt and no longer suggests the account is
unlinked based solely on that result. [CI](https://github.com/blessingmedia/ShopSure/actions/runs/49770604203)
passed both jobs, including 145 native tests. Candidate remains on its QA
branch. Installed v47 is unchanged and still signed in.

DR-214 isolated success is verified. Live account isolation and conflict
acceptance plus public tester release gates remain separate. The accessible
Dr BenIT Chrome tabs for both hosted V2 staff workspaces showed sign-in.
DR-194 backport is still separate from protected deployment. Paynow paused.

### 16 December — hosted staff gate and live second-customer isolation

DR-194 was checked first at the exact Investor V2 Operations and Control
bookmarks in Dr BenIT Chrome. Both tabs returned their sign-in forms.
The approved staff sessions are needed to verify authenticated navigation.
The source-only release backport and its passing CI above remain available
for staging qualification. The hosted bundle was not promoted.

DR-214 used one new synthetic customer provisioned through the existing
CLI on the isolated HTTPS QA API, guarded by exact service origin and
disabled payments. Its email sign-in and authenticated session returned
the fixture's own identity. Its Google link status was false, orders
were empty and staff overview returned 403. A customer profile edit
persisted only for that fixture. A restricted SQL comparison showed the
original Google-linked customer's identity and profile unchanged and one
original Google link. Subsequent logout made the old cookie return 401.
The first replay verified zero active sessions for the synthetic fixture.
Anonymous link start returned 401, the shared legacy app origin returned
403 and an off-target callback returned 400 without redirect.

QA v47 is still the installed Samsung package. The phone was in personal
use during this packet. The real Google conflict remains pending until the
handset can be switched to a separate QA customer and the authorized
Google identity supplied at the chooser. Verify Google callback refusal,
preserved original link and no session/user crossover before closure.
No staff, data, release or payment settings changed on protected deployments.

### 16 December — authenticated Control defect and physical Google link refusal

DR-194. Dr BenIT Chrome's authenticated Control V2 `/control` showed
Page not found and remained signed in after refresh. The root loaded
Marketplace activity. Navigating to `/health` preserved the authenticated
session through refresh. Operations V2 was signed out on this pass at both
`/operations` and the root. Prior authenticated Operations reproduction
remains valid. An independent review compared
`ec9cddb2d3e68c82eff722fb6c5e0eeaaf2d9b6d` with accepted V2
`5132add499e8f44204047740aa54d468927301f3`. The scoped route fix preserves
404 for unsupported, nested and wrong-workspace paths. Exact CI
[49605700029](https://github.com/blessingmedia/ShopSure/actions/runs/49605700029)
passed both jobs, 116 unit, 63 Chromium and 132 native cases. The mock-auth CI
build did not produce a protected Investor deployment. A pinned and approved
HTTPS staging pair is needed before hosted requalification and promotion.

DR-214. On the same signed Samsung QA v47, original customer signed out and
an isolated synthetic customer signed in by email. Account details offered
Link Google account. The attempt opened Chrome and Android logged a new
`shopsure-pilotci://oauth` return at 12:50:11 local. It returned to the same
synthetic customer, with Link Google account still offered. Restricted
PostgreSQL before/after comparison showed the exact original Google mapping
unchanged, one total link, zero links and exactly one active session for the
synthetic customer. Its sign-out reduced its active sessions to zero. A real
Google sign-in then restored the original linked account on Samsung.

Independent review classifies this as real-device negative linking and
account isolation. Android redacts the callback query so the exact live error
code was not captured. Better Auth checks email compatibility before the
duplicate-provider-subject check. Existing synthetic coverage exercises the
exact duplicate-subject path. Do not weaken email ownership checks to force
that branch live. QA handset is left signed into the original linked account.
No protected promotion or external tester release. Paynow paused.

### 16 December — controlled integration and Linear triage

DR-194 remains the first hosted packet. The reviewed backport
`ec9cddb2d3e68c82eff722fb6c5e0eeaaf2d9b6d` already passed [CI](https://github.com/blessingmedia/ShopSure/actions/runs/49605700029)
and 63 Chromium fixture checks. Current inventory did not identify an approved
isolated staff pair. The Google QA API permits the native OAuth origin only.
Qualify both real staff sign-ins, Overview bookmarks, refresh, expiry, logout
and native handoff against a matched synthetic-staff staging API with payments
disabled. DR-184 requires the same approved staff environment for its connected
order transitions. Protected Investor releases were untouched.

DR-214. Reviewed Google QA source and retry feedback were fast-forwarded to
`0a3ef476da8850c63a7a227123c6ebac7eb521de` after
[CI](https://github.com/blessingmedia/ShopSure/actions/runs/49787537439) and
[restricted PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/49787537376)
passed. The retry candidate is also on the dedicated signed QA build branch at
`8c410f9b45c3890f82cf9186f3163c000ee86915`. Existing QA v47 remains the
accepted installed baseline. Samsung reported a single ShopSure package,
`com.shopsure.pilotci` 1.0.0 (47). Reuse the existing real success, refusal,
account isolation, restart, cancellation and revocation evidence. Next
physical acceptance is the changed failure feedback and successful retry.
The workflow form closed on both attempts with no registered dispatch for the
verified revision. Local GitHub CLI authorization was also unavailable. Do not
install the automatic loopback build from the canonical push.
Google remains in Testing. Apple and public distribution remain gated.

DR-204. Canonical `0618d3ee59f8a3d7fbc17239edd69f31bec6591b` adds an
authenticated payment checkout regression for client total, amount and currency.
All return 400 before initiating payment or changing stock, order or cart
state. The independent review, [CI](https://github.com/blessingmedia/ShopSure/actions/runs/49788472748),
and [restricted PostgreSQL 18.7](https://github.com/blessingmedia/ShopSure/actions/runs/49788472757)
passed. Normal server startup still fails closed. The merchant portal required
sign-in, so actual Test mode is unverified and no provider transaction ran.
The existing adapter's persisted merchant trace provides a documented recovery
path when initiation succeeds but the poll URL is lost. Qualify signed trace
and poll, exact currency evidence and ambiguous timeout recovery in an isolated
runner. Until that contract is verified, leave uncertain orders reserved and
avoid automatic re-initiation or release. Keep real-money routes disabled.

DR-213. The dated RBZ publication and both official HTML entry points showed
16 December USD/ZWG interbank mid `26.3951`. The reviewed source correction
`c44be57a86dac6be535d8f8ab4d2672c498d0ee7` uses at most three attempts
across two fixed official URLs. It compares publication dates, retains valid
primary data on fallback outage, prefers primary on same-date conflict and
retains source provenance through review. Tests cover stale and regressed
primary publications, manual override, outage behavior, version consistency
and USD availability. Focused tests 7/7. The
[restricted PostgreSQL rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/49789660300)
passed 27 commerce and 11 fresh-marketplace cases, including migration/restore
evidence. DR-195 still gates applying additive migration 010 outside the
disposable rehearsal. Verify live HTTPS source access from the isolated API
container, Control refresh and connected native currency journeys before
promotion. No hosted exchange-rate activation or migration was performed.

Full [CI](https://github.com/blessingmedia/ShopSure/actions/runs/49789660143)
passed both jobs before the canonical fast-forward.

The Dr BenIT Linear project shows 37 issues, including 4 historical Done baselines, 27 In Progress and 6 Todo. The 33 active descriptions were read. Currency belongs to DR-213. DR-196 remains the cross-dashboard walkthrough.

| Current disposition | Active issues and next evidence |
| --- | --- |
| Existing implementation requiring connected acceptance | DR-184/188/189 staff fulfilment, centre scope and revocation in isolated HTTPS. DR-194 corrected routes on both staff workspaces. DR-199/201 customer storefront, real catalogue and persistent bag on Samsung plus restricted PostgreSQL. DR-214 reviewed retry change on the next signed QA build. |
| Essential and actionable | DR-185/186 product, variants and stock; DR-187/207 retailer approval and lifecycle; DR-190/192/193 aggregates, health and audit; DR-191/203/206 bounded catalogue and weak-network/postgres reliability; DR-197/198/200 truthful mutation feedback and durable notifications; DR-208 private photos and validated publication; DR-209 connected checkout and quote authority; DR-213 RBZ recovery and currency integration. |
| Essential but blocked by external or release gates | DR-204 merchant Test-mode verification, isolated runner and reconciliation qualification; DR-195 matching candidate restore and rollback rehearsal; DR-210 exact integrated security evidence and staff-stage acceptance; DR-211 tester launch following the cross-role gates; DR-216 authorized iOS signing, device acceptance and later store release. |
| Overlapping acceptance | DR-202 owns one Samsung journey record shared with DR-196, which adds the matched hosted workspaces and database evidence. DR-205 tracks missing role-specific native screens and can reuse evidence from component tickets. No issue deletion or duplicate creation. |
| Deferred or outside this integration packet | DR-215 public Android store publication is deferred, with internal signing/update qualification still required. DR-212 optional marketplace decisions can follow essential journeys. Apple Sign-In and public branding verification remain gated by owner direction. |

DR-202 has the shared evidence ownership note in Linear. Keep issue-specific acceptance and historical status. No active issue was closed in this packet.

### 16 December — isolated Android storefront qualification

- Installed signed ARM64 `com.shopsure.pilotci` 1.0.0 (50) in place on Samsung
  SM-S928N, preserving the QA package and signer. The APK uses the isolated
  HTTPS Google QA API and `shopsure-pilotci://oauth`. Application source
  `1f6c1af44fb2dcee4f99aeab5a6293b197c6655a`, APK SHA-256
  `f7366b8838865a93aac3b378690d3f334026a5dc5b668147d801964948f988b3`.
  [Verified artifact](https://github.com/blessingmedia/ShopSure/actions/runs/49865331207/artifacts/17032029274).
  The device verified the absent delivery banner, populated Shop and Trends,
  Women category filtering, two matching cotton hoodies, the no-results and
  Clear search paths, product detail with photo and price, and the empty
  Bag Explore Shop action. Visually checked the populated storefront and the
  empty Bag in Android light and dark themes, restored the original dark mode,
  and rehashed the installed APK bytes. Left the handset on ShopSure. Existing Google QA
  credentials and enrollment were retained. A new OAuth retry replay remains open.
- The isolated `shopsure_qa` PostgreSQL 18.7 database contains 14 explicitly
  labeled sample products, 34 available variants and all six catalogue
  categories. It uses a dedicated QA upload volume with 14 approved repository
  product photographs processed through the existing media pipeline. All 14
  public thumbnails returned 200. Restricted runtime can read but cannot
  modify the category column. No new role grants were required. An isolated
  category column and index were prepared on this database only.
- API source `de162ebf1326d9705b08a49985864d6349878edf` passed
  [CI](https://github.com/blessingmedia/ShopSure/actions/runs/49866636562) and
  [restricted PG18.7](https://github.com/blessingmedia/ShopSure/actions/runs/49866636183).
  It was independently reviewed, fast-forwarded to the engineering candidate
  and deployed only to the existing Google HTTPS QA API. The default-off
  category gate is limited to this approved no-payment QA configuration.
  Public category reads share the catalogue concurrency and query timeout.
  Hosted checks passed readiness, guest catalogue/category/search and images,
  a filtered Shoes response, existing product details, and guest /api/me 401.
  Rollback source is `7d8a39bd8cf951141fceab4d2d2841e45161eaa9` on
  `qa/dr214-return-nonce-20261215`. Payments, Apple, production and Investor V2
  were untouched.
- DR-213 dated PDF source `02577526b98a1c3964871a84183fd79e4a95cab4`
  passed [CI](https://github.com/blessingmedia/ShopSure/actions/runs/49803640547),
  [restricted PG18.7](https://github.com/blessingmedia/ShopSure/actions/runs/49803640668)
  and [Poppler in the runtime image](https://github.com/blessingmedia/ShopSure/actions/runs/49862940041/job/153652346093).
  The isolated VPS also fetched and parsed RBZ's official 16 December PDF and
  returned 26.3951 ZWG per USD. Scheduled and manual refresh, migration 010
  outside disposable acceptance and connected currency views remain open.
- DR-194 still needs the matched Operations and Control HTTPS deployments and
  synthetic staff qualification. The separate staging project contains API
  and PostgreSQL service entries. Its API build setup was incomplete and an
  authenticated pair was not qualified. Cloudflare's ShopSure account has existing
  production and Investor pairs and managed widgets. The isolated staff pair and
  staging-only widget require separate provisioning approval. The reviewed bookmark backport still
  stands on its own exact CI. DR-204 remains gated by owner confirmation of
  the actual Paynow merchant integration Test mode and isolated provider
  qualification. No release gate was closed.
