Current Customer + Retailer workflow: [SmartHandoff implementation and demo walkthrough](docs/SMARTHANDOFF_IMPLEMENTATION.md). [Progress and verification](docs/SMARTHANDOFF_PROGRESS.md). The older managed-marketplace notes describe legacy fixtures.

﻿# ShopSure interactive commerce demo

React 18 + Vite 6 + Tailwind 3 + Framer Motion. This upgrades the existing prototype: five tabs, screen transitions, spring sheets, gallery and product-to-cart motion remain.

```powershell
npm install
npm run dev
npm test
npm run test:e2e
npm run build
```

Browser tests use locally installed Chrome on Windows (`playwright.config.js`). Change `launchOptions.executablePath` for another installation, or install a Playwright browser and remove that override. Start the dev server before browser tests (default http://127.0.0.1:5173); set `SHOPSURE_TEST_URL` to use another port. The SmartHandoff demo collector harness requires development mode and `?demoTools=1`. On a restricted Windows sandbox, Vite may need permission to read parent-directory package metadata.

## Explore

- Shop: fashion-only categories, original green wordmark, clean AI-generated demo photography, rotating interactive editorials, wishlist and searchable catalog.
- Products: real mock SKUs, required size selection, explicit One Size dimensions, disabled unavailable combinations, product-specific size guidance, gallery, materials and care. No implicit size default.
- Bag: edit exact size/color SKU, quantities and stock limits. Bag, wishlist and legacy operations retain their `shopsure-demo-v2-*` localStorage keys. Orders, SKU inventory, reservations, collection batches and custody receipts persist atomically together in IndexedDB. Credentials are never stored; demo sign-in is memory-only and customer forms use a shared seeded customer identity. Use fictional customer/address details.
- Checkout: cart validation → customer sign-in → delivery or pickup → address/centre → grouped distance quotation → review → demo ordering → order details. No payment is processed. No free shipping promotion is configured.
- Shop the Look: use the first promotion or style-search icon. Configure emerald blazer, ivory camisole and black bag independently. Trousers, shoes and jewelry in the editorial photograph are styling only. Missing sizes prevent the complete-look action.
- My Account → My orders & collection QR: order totals, variants and timeline. New orders follow shared SmartHandoff events; customer controls cannot advance fulfillment. Legacy seeded orders retain their separate demo verification fixtures.
- My Account → Partner & staff demo: deliberately switch among seeded customer, approved retailer, invited deliverer, invited Gweru pickup centre, provisioned admin and restricted superadmin fixtures. These are role simulations, not real security boundaries. Customer signup never accepts a privileged role.
- Pickup centre → Verify: paste the customer's demo code, or scan with a compatible secure-context browser/camera. Scanning fills the input; confirmation redeems it. Unknown, expired, reused, wrong-centre and not-ready codes are rejected. The customer sees Collected only after redemption.
- Retailer: assigned catalog/variant stock and orders, availability confirmation and ShopSure collection readiness, item-sales overview. Customer addresses/contact details are withheld. Deliverer: assigned route tasks and delivery progress. Admin: retailer approvals, local invitation records, centre configuration, corridor distances and exceptions. Superadmin: admin suspension, permission overview, audit and ordering availability.

Customers and retailers have no direct messaging or seller-contact channel. ShopSure support records a local demo request only.

## Editable fixtures and rules

`src/data/catalog.js`: 17 fashion products, prices in cents, SKU stock, galleries, illustrative charts and care information. All imagery is demo content, not verified merchant inventory. Jewelry currently consists of hoop earrings, so ring sizing is not applicable.

`src/data/config.js`: requested Harare–Norton–Chegutu–Kadoma–Kwekwe–Gweru pilot scope, sample centres, dispatch origins, profiles and operational configuration. The corridor and centres represent proposed/demo coverage, not a claim that service is operating.

The road-route matrix uses illustrative cumulative kilometre positions from Harare: 0, 40, 105, 141, 213, 276. Distances are differences along this single configured highway route, not straight-line coordinates. Pickup centres have editable route positions. Home delivery uses a town-level estimate, not an actual door-to-door routing service. Replace all fixtures with approved road distances and confirmed operating locations before launch. Unknown route positions produce no quotation. Additional towns do not automatically acquire home-delivery coverage; approved demo pickup centres can be configured separately.

For each seller/dispatch-origin group: `chargeCents = Math.round(distanceKm * 29 / 10)` (USD 0.029/km), then sum group cents. Even groups sharing an origin remain separate retailer fulfillments. There is no silently consolidated flat fee. Inventory is rechecked and reserved atomically at ordering. On-hand stock is deducted only for accepted goods after the two-party handover. Production needs server-authorized transactions and quote revalidation.

`src/domain/commerce.js`: pure cart, shipping, access, registration, lifecycle and redemption rules. `src/domain/models.d.ts`: migration contracts. `src/styles.css`: shared design tokens and mobile safe-area rules.

## Production boundaries

No backend, real identity, password security, payment, email invitations, carrier integration, push service or secure fulfillment exists. Local demo state can be changed in developer tools. Do not use real credentials or customer information. QR state is persisted client-side for demonstration only. Production requires backend-issued expiring one-time tokens, authenticated centre-scoped verification, atomic redemption, audit events, replay protection and server-authorized order transitions. Never trust client totals, stock, roles or status changes.

Business decisions still required: approved coverage/centre addresses and road distances, actual dispatch origins, service times, verified chart measurements, original high-resolution brand master assets, shipping consolidation/refund/tax/currency rules, and operational role scopes. The supplied rate is implemented as a demo rule, not an approved commercial tariff.

See IMPLEMENTATION.md for investigation, QA.md for verification evidence and CHANGES.md for changed files. No Git metadata is present in the supplied workspace, so no branch or commit was created.
## Supplied-photo catalog expansion

The catalog now contains 17 listings. `src/data/additionalProducts.js` adds five user-supplied fashion photographs and three generated accessories without replacing the original collection or curated look.

| Listing | Demo price | Includes |
| --- | ---: | --- |
| Ivory Relaxed Co-ord | $68 | Shirt and wide-leg trousers |
| Ochre Weekend Set | $48 | Crew-neck top and matching trousers |
| Slate Polo & Trouser Set | $46 | Polo and side-stripe trousers |
| Sky Blue Wrap Suit | $78 | Wrap blazer and matching trousers |
| Royal Blue Check Blazer | $64 | Blazer only |
| Classic Frame Sunglasses | $16 | One pair; lens/UV specification unverified |
| Classic Buckle Belt | $18 | One belt; 80, 90 or 100 cm selection required |
| Everyday Pendant Necklace | $14 | One pendant necklace; demo chain dimensions |

Prices, sizes, chart measurements, materials and stock are illustrative. Listing descriptions identify excluded styling items. Original supplied photos and visible branding are retained; optimized `supplied-*.webp` copies do not crop or resize the source. Generated accessory PNG masters are retained in `assets-source/`, with small WebP versions served by the app. New listings have no invented ratings or sales history.
