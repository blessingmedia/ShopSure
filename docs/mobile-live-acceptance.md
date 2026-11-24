# Native live-marketplace acceptance

## Updated purchase-action APK

Verification source `8caf4a4` installed in place after checking the exact APK digest and matching test certificate on the Samsung. The signed-in session survived. With size M selected, the confirmed Bag status occupied visible bounds above Add to bag. View bag opened quantity one for the confirmed product, the line survived a process restart, and an online cleanup left the Bag empty. Updated offline and populated order checks still need an unlocked device and suitable fixture. The device build predates catalogue search hardening.

## Signed-in standalone Samsung evidence

Release source `a73b42d289a0f17f9c2e6f1426d0d2214b9d3d7c` installed as a fresh test-signed `com.shopsure.demo` APK on Samsung SM-S928N, Android 17. This release predates the new live order card action.

| Measurement | Observation |
| --- | --- |
| Cold activity launch after sign-in | 258, 246 and 216 ms reported by Android |
| Return to foreground task | 11, 15 and 16 ms Android command wait time. Android labelled the launch state UNKNOWN. |
| Useful Shop content | Product observed within 10,824, 4,462 and 4,439 ms after launch began, including the UIAutomator observation delay |
| Product navigation | In-stock size controls observed within 2,831 ms of tap, including observation delay |
| Confirmed cart changes | Confirmation observed within 3,576 ms for Add and 2,868 ms for a quantity increase, including observation delay |
| Product Add pending state | One recording sampled at 20 fps showed about 450 ms from the first Updating bag frame to the button re-enabling. The release's confirmation was below the viewport. |
| Startup UI rendering | 113 frames, 4 marked janky, 7 ms 95th percentile from Android gfxinfo |
| Mixed navigation and cart UI rendering | 140 frames, 15 marked janky, 14 ms 95th percentile from Android gfxinfo |
| Process memory snapshots | Startup PSS 160,385 KiB and RSS 286,480 KiB. Later cart PSS 129,978 KiB and RSS 269,032 KiB. |
| App network data | One read-only Orders navigation increased app-UID counters by 238 bytes received and 151 sent. These are network bytes for the observed interval. |

Release walkthrough verified Shop, search for cotton, product details, selection of size M, confirmed quantity two, Android Back, cleared Bag after offline recovery, background return, full-process session/Bag restore, empty order history, unknown product fallback and disabled Checkout. A customer Studio deep link returned to Shop. The offline removal test disabled Wi-Fi before confirmation, restored Wi-Fi and confirmed quantity two through Refresh. The cleanup removal confirmed quantity zero. There is still no independent production cart SQL for these changes.

The prior Expo Go numbers time individual HTTP requests. The Samsung release numbers above time Android activity and hierarchy observations, so they cannot establish a speedup over the Expo Go request baseline. Frame-accurate tap and JS timings, per-request release profiling, a representative catalogue scroll and activation under slow mobile data remain open.

Device checks use the USB-connected Samsung SM-S928N on Android 17. Expo Go checks establish device behavior. Release-build performance is tracked separately.

| Route | Role | Data source | Action | Working? | Severity | Evidence | Linear issue |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Main Shop | Customer | LIVE API/DB | Open from tab, open published tee | Pass in Expo Go for the main-tab candidate | P1 repaired | Android navigated the branded Shop tab and rendered the production tee at USD 1.25. The later virtualized grid passed the native checks and needs a physical rerun. The current production item has no catalogue image. | DR-201, DR-203 |
| Search | Customer | LIVE API/DB | Open route, enter text, clear empty results | Pass for exercised Expo Go build | P1 | Android entered a no-match query and reached Clear search. The paginated candidate adds debounced, cancellable server search. | DR-201, DR-203 |
| Product details | Customer | LIVE API/DB | Select a size, submit Add, use Android Back | Pass in Expo Go | P1 repaired | M and L were visible. M selected, Add enabled, and Back returned to Shop with a Bag badge of one. Production catalogue supplies no colour values for this item. | DR-201 |
| Main Bag | Customer | LIVE API/DB | Read lines, increase quantity, restart, remove | Pass in Expo Go | P1 repaired | Samsung displayed M, increased quantity from one to two, and confirmed removal. A separate add survived a process stop and authenticated restore, with HTTP 200 from the production cart API. The first attempt to restore showed Retry and the second succeeded. Independent production SQL is pending. | DR-201 |
| Concurrent Bag edits | Customer | LIVE API/DB | Update the same line using a previously confirmed quantity | Isolated candidate pass | P1 | Two concurrent authenticated requests on PostgreSQL 18.7 returned 200 and 409. Refresh is required before a stale client retries. Production deployment and independent two-device checks are pending. | DR-201, DR-202 |
| Cached state during request failure | Customer | CACHED LIVE DATA | Retain bag while offline and refresh after reconnect | Pass for a read and an offline-before-submit removal | P1 | With Wi-Fi off, the Samsung retained the last confirmed Bag and reported that it could not confirm the removal. On reconnect, an explicit refresh showed the item still present. An online removal restored the empty bag. Automated coverage checks independent order failure and blocks a repeat ambiguous write. Interruptions during and immediately after submit remain open. | DR-202, DR-203, DR-200 |
| Sign-in, Me, orders | Customer | LIVE API/DB | Restore session and fetch orders on demand | Partial | P1 | Samsung restored the session. A DevTools trace on the device recorded production GET /api/orders HTTP 200 and an empty list. Account editing and sign-out/re-sign-in need separate acceptance. | DR-201, DR-202, DR-205 |
| Order detail and pickup code | Customer | LIVE API/DB | View stored order snapshots and request an eligible code | Candidate only | P1 | The existing Orders layout reads the customer's server records and requests a code for ready-for-pickup orders. No eligible order was available on this device account. | DR-205 |
| Categories, Trends, wishlist, notifications, preferences, support | Customer | SAFELY DISABLED | Open unavailable tab or protected route | Incomplete | P1 | Live build gates demo-only routes. Category, trend and wishlist data need an approved backend contract. | DR-201, DR-205 |
| Checkout | Customer | SAFELY DISABLED | Navigate checkout or call provider route | Candidate pass | P0 source risk addressed | The direct Samsung checkout link showed checkout unavailable. Candidate Hono returned 503 for checkout, payment reconciliation and callback in the PostgreSQL 18.7 integration suite. The provider stub was never called. Production release gate is pending. | DR-204 |
| Studio, stock, variants, orders, insights and store profile | Retailer | SAFELY DISABLED | Open live native route | Incomplete | P1 | The Samsung customer deep link to Studio fell back to Shop. The preserved demo mode has retailer screens with local records. Authorized retailer flows are pending. | DR-202, DR-205 |
| Assignments, task details, on-duty and status | Courier | SAFELY DISABLED | Use invitation and authorized task actions | Incomplete | P1 | No production-native assignment adapter is wired. Existing prototype uses local demo records. | DR-202, DR-205 |
| Centre scope, pickup code, release and history | Pickup operator | SAFELY DISABLED | Open native Collect | Incomplete | P1 | The earlier web pickup proof remains on record. The live mobile build blocks its local-only Collect route. | DR-202, DR-205 |
| Staff dashboards | Admin, superadmin | LIVE API/DB | Sign in and verify catalogue, stock, orders, governance, audit and health | Current candidate unverified in production | P1 | Cloudflare still reports source a7e6c4b. Operations opened its sign-in screen. Isolated DB and Chromium evidence are recorded in the staff continuation log. | DR-185, DR-186, DR-189, DR-190, DR-192, DR-196 |
| Approved prototype | Demo roles | LOCAL DEMO ONLY | Review original customer and staff designs | Available for design continuation | P1 if mistaken for live | The original UI and local workflows remain available in the demo configuration. The live customer entry uses server-backed route adapters. | DR-201 |

Measurement checkpoint. The current production catalogue returned 285 JSON bytes in one workstation sample, with 1.45 s elapsed including connection time. On the Samsung in Expo Go, seven measured catalogue requests to production took 258 to 1,104 ms with a median of 342 ms. One confirmed cart removal request took 282 ms. These client intervals include response decoding. A separate DevTools capture of the empty order history recorded 35 ms to response and a 2-byte body. After restart, identity, catalogue and a one-line cart returned a combined 425 bytes of response bodies. Those three requests replace four initial reads in the standalone path by deferring orders. These samples exclude headers, images and Expo assets. Release APK size, launch percentiles, frame metrics, weak-network performance and transfer counts remain to be measured.
