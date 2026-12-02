# Continuous ShopSure workflow rehearsal

Frontend: feat/mobile-ui-refinement. Engineering integration reference: 720ecf802ce26c0698913cb72d27881e92883438 (qa/shopsure-pilot-integrated). Do not merge branches or point tests at the production database.

## Customer UI rehearsal (no network or real money)
1. In the reserved UI worktree, pull --ff-only and start `npm run screen-lab -w @shopsure/mobile`.
2. Open http://localhost:8082/screen-lab, then **Complete customer journey**. This one launcher resets the isolated fixture once, creates a fictional local account and signs it out. Do not return to the launcher between screens, because other scenarios reset the store.
3. Start shopping, explore categories, select an in-stock colour and size and add an item to the Bag.
4. Continue to checkout. Sign in with `tariro@example.test` / `fixture-only-2026`. Existing local signin adopts the guest bag; no real authentication or payment occurs.
5. Fill recipient, fictional contact and collection/delivery details. Review shipping and order total, confirm, then inspect the order. All amounts are fixture amounts only.
6. For automation, stop the UI Metro server and run `npx --no-install playwright test --config apps/mobile/playwright.screen-lab.config.mjs dev/tests/customer-journey.spec.mjs`. Four widths × both themes; screenshots and contrast checks. Browser run not yet executed.

## Cross-role retailer approval (separate API-enabled isolated pilot)
The existing native pilot-retailer route uses GET/PUT /api/retailer/application, PUT /api/retailer/application/document/:revision, POST /api/retailer/application/submit. Staff Operations has RetailerApplicationReview and GET /api/admin/retailer-applications, private GET /:id/document and POST /:id/decision. Approval requires an available pickup centre and the current revision. The current pilot accepts a single synthetic verification image, not full KYC or real identity documents. Never use real identity documents in a test.

Use an isolated pilot backend with retailer and checkout flags enabled, a provisioned customer and separately authenticated admin, and the matching web/mobile candidates. Sign in, browse, add to cart, obtain and confirm signed no-money checkout quote; open retailer application from Me, provide fictional names, age/consent, save, attach synthetic image, submit. In Operations review the same application ID, privately view the image, select pickup centre, approve. Refresh mobile; verify approved status, authorized Studio access, preserved shopping session. Assert customer cannot access staff endpoints and documents aren't public. No production records should be created.

Backend already contains real PostgreSQL integration coverage named "retailer approval keeps verification images private and preserves shopping" in apps/api/test/commerce.integration.test.js at the pinned engineering revision. It uses a disposable TEST_DATABASE_URL, provisions accounts, checks unauthorized access, upload, submitted state, revision conflict, approval and audit. Run only against a newly created isolated local shopsure_test database, never the live VPS. The UI rehearsal is NOT proof of this cross-role integration; real API/dashboard acceptance remains to be executed with Codex. No live staff sessions, real credentials or database mutations performed in this checkpoint.
