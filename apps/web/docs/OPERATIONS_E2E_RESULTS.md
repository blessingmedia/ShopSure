# Operations delivery and verification

Verified 13 November 2026 using local Vite and actual Chrome through Playwright. Work is on `feature/operations-admin`; no deployment or external account changes were made.

## Result

All nine Operations areas are implemented in the existing app: Overview, Orders, Retailers (applications and product reviews), Shipments, Pickup Centres, Invitations, Support, Reports and Settings. Admin entry opens a dedicated tab with blocked-popup recovery. Shared catalog, Courier and Collect behavior is exercised with real demo mutations rather than disconnected screen fixtures.

## Commands and actual results

| Verification | Result |
| --- | --- |
| `npm test` | **97 passed**, zero failed/skipped. Includes seven Operations domain tests, existing commerce/custody tests and the reproduced preconfigured-storage regression. |
| `npm run build` | **Passed**. Vite retains its warning for the existing large main bundle. Operations is lazy loaded; its JS is about 75 kB / 21 kB gzip, without new dependencies. |
| Operations acceptance suite (`operations.spec.js`) | **6 passed** within the broader browser run. Includes the ten-viewport sweep and desktop/mobile axe checks for all nine screens. |
| Additional guards (`operations-guards.spec.js`) | **2 passed**: automatic session-expiry removal; review privacy, reason validation, search/filter behavior and centre setup/storage provisioning. |
| Broader selected browser regression | **40 unique tests exercised**: initially 36 passed and four failed on outdated expectations/selectors or an animated profile-menu pointer interaction. All four were corrected/re-exercised successfully in targeted reruns. With the two extra guard tests, **42 unique browser tests have passing evidence across these runs**. This is not a claim that the entire repository browser suite was run. |
| `git diff --check` | Passed. |

Broad regression command:

```powershell
npx playwright test tests/browser/operations.spec.js tests/browser/managed-marketplace.spec.js tests/browser/studio.spec.js tests/browser/journeys.spec.js tests/browser/courier.spec.js tests/browser/collect.spec.js tests/browser/customer-orders.spec.js --reporter=list
```

Targeted reruns covered the two connected retailer/purchase tests, the retailer/customer/staff journey, Studio fulfillment/analytics, and the two Operations guard tests. No tests were disabled. Older Admin tests were updated to use the new tab and mandatory approval checks; older Courier/Studio expectations were updated to their current shared-assignment UI and metric class.

During comparison with the original commit, a second Vite server sharing the dependency cache invalidated the first server's QR-worker asset. That setup was stopped, the main server was restarted with `--force`, and the clean regression run passed every Collect/Courier QR scenario. The temporary comparison worktree was removed.

## Executed journeys

- Admin login opened one new Operations tab; marketplace remained usable; internal navigation opened no additional tabs. Refresh, direct links, invalid routes, customer denial, unsigned access, Superadmin separation, suspended Admin access and cross-tab logout were checked.
- Blocked `window.open` presented an explicit same-tab fallback. An expiring demo session removed the workspace automatically, without navigation; restoration preserves the expiry timestamp and mutations recheck it.
- Customer submitted an actual retailer application using the existing fictional identity fixture. Approval was disabled until all checks were completed. Confirmed approval persisted, created the shared store and unlocked the same customer's Studio. Product approval published the shared listing.
- Information requests required a separate applicant message. Internal review notes survived refresh and remained separate from the public reason. Review errors were visible inside the active dialog.
- Courier reassignment validated an approved contracted demo organization and authorized courier. The assignment appeared in that Courier workspace and disappeared from the previous courier's queue, without a custody transfer.
- Admin storage edits persisted to the canonical Collect layout. Initializing Collect after Admin configuration preserved capacities and created exact active parcel assignments. New centre proposals remained SETUP; zones/positions could be added without claiming site activation.
- Invitations were created and revoked with explicit no-email feedback. Cases were created, assigned, annotated and resolved without changing custody. Filtered report CSV files were downloaded and inspected as actual artifacts.
- Existing customer checkout/tracking/cancellation, retailer catalog editing, SKU inventory, shared pickup QR, Courier scanning/two-party custody/offline recovery, and Collect receiving/storage/verification/physical release were exercised.
- Global search with Ctrl+K, typed town lookup and Enter opened a real centre. Mobile drawer navigation, notification read state, profile preferences and persistence were exercised.

## Visual and accessibility evidence

See the [screenshot index](verification/operations/README.md) for original/implemented Admin views, all nine desktop/mobile areas, active partner review, all ten requested overview viewports and shared storage. The original Admin portal image was reconstructed from original commit `732772b`; it was not represented as a screenshot of the new workspace.

Desktop retains the reference hierarchy, ivory surfaces, emerald navigation, four summary cards, operational table/action columns and chart/corridor panels. Partner approvals use master/detail, clear document metadata, a checklist and review actions. Mock evidence uses neutral document tiles instead of fabricated identity images. Real fixture counts and readiness states take precedence over the sample screenshot numbers.

The responsive sweep asserts no horizontal overflow in all nine areas at 320×720, 360×800, 375×667, 390×844, 412×915, 768×1024, 1024×768, 1280×800, 1440×900 and 1920×1080. All nine screens passed axe at desktop/mobile with **zero detected violations**. Keyboard search, native dialog containment and Escape were exercised. This does not certify all WCAG requirements; 200% browser zoom and physical-device testing were not completed.

## Changed files and reused architecture

New feature files are the thirteen modules under `src/operations/`: `OperationsWorkspace.jsx`, `OperationsContext.jsx`, `OperationsUI.jsx`, `operations.css`, `domain.js`, `Overview.jsx`, `Records.jsx`, `Retailers.jsx`, `Centres.jsx`, `Invitations.jsx`, `Support.jsx`, `Reports.jsx` and `Settings.jsx`.

Integration changes: `src/App.jsx` (entry, session synchronization, review notices); `src/studio/CatalogProvider.jsx` (guarded mutations and moderation reasons); `src/studio/domain.js` and `models.d.ts` (Rejected listing state); `src/screens/RetailerApplication.jsx` (truthful non-approval feedback); `src/domain/collect.js` (configured-layout fixture placement). Existing workspaces were not redesigned.

Tests: new `tests/operations.test.js`, `tests/browser/operations.spec.js`, `tests/browser/operations-guards.spec.js` and `tests/browser/fixtures/operations.js`; updated `journeys.spec.js`, `managed-marketplace.spec.js` and `studio.spec.js`. The five Operations documentation files and screenshot directory are included.

Reused services include CatalogProvider's serialized snapshot commits/revision handling, existing demo auth/profile registry, SmartHandoff assignments/custody, Courier organizations and staff, Collect zones/locations/assignments, shared listing publication and support-request storage. Motion is limited to short CSS transitions and native dialog entry, with reduced-motion support.

## Remaining limits and production preparation

- Invitations are simulated; recipient acceptance, real email and activation of new staff accounts require an identity/delivery backend. No new staff permissions are silently granted. Accepted records are terminal when supplied by the future service.
- Identity/age checks remain accurately labeled demo evidence. There is no biometric service, live carrier API, payment capture/refund, immutable audit or production authorization.
- Legacy retailer approval metadata is browser-local and not transactional with shared catalog writes. Server transactions and authorization must replace that boundary for production.
- New centre proposals do not become operational without verified onboarding. Physical shelf relocation remains an authorized Collect procedure.
- The existing animated Studio profile modal had an unstable pointer-click result in one automation journey; keyboard focus + Enter completed sign-out. That legacy modal's positioning animation was not changed.
- Production hosting must serve the SPA entry for `/operations/*`. Production sessions, private documents, staff acceptance, audit durability, case delivery and atomic storage/custody transitions remain backend requirements. Superadmin needs its own privileged policy and workspace, reusing presentation components rather than expanding Admin permissions.

See [implementation](OPERATIONS_IMPLEMENTATION.md), [permissions](OPERATIONS_PERMISSIONS.md), [data contracts](OPERATIONS_DATA_CONTRACTS.md) and [responsive QA](OPERATIONS_RESPONSIVE_QA.md) for the precise boundaries.
