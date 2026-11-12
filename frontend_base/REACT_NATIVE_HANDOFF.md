# ShopSure — React Native Handoff

## Goal

Turn the reviewed Vite prototype into the Android-only ShopSure application without throwing away interaction design or component boundaries. The target is a fashion-first, Zimbabwean local-retailer discovery and delivery experience—not a food delivery interface.

## 1. Practical migration mapping

| Web prototype | Android production candidate |
|---|---|
| React + Vite | Expo + React Native + TypeScript |
| Tailwind utility classes | NativeWind (verified RN/Expo compatible release) and shared theme tokens |
| Framer Motion for React DOM | React Native Reanimated + Gesture Handler |
| Manually controlled `page` state | Expo Router / React Navigation (stack + tabs) |
| Scrollable `div` | `ScrollView` / `FlatList` (use `FlatList` for long product lists) |
| `<img>` | `expo-image` |
| `button` and onClick | `Pressable` and onPress |
| Browser clipboard | `expo-clipboard` and share sheet (`Share`) |
| Input, password fields | `TextInput` + keyboard-aware layout |
| Hard-coded city selector | Account delivery address and supported-zone service |
| Cart held in `useState` | Typed domain store (Zustand or equivalent), with persistent storage and backend reconciliation |
| Local mock login | Real authentication flow with securely stored tokens |
| Hard-coded catalog | ShopSure products / variants / offers from API and paginated query hooks |
| Web bottom sheets | Native bottom-sheet implementation with gesture support |
| Animated flying photo | Reanimated overlay coordinates + measurable native target refs |

## 2. Freeze before coding the Android UI

- Approve final brand wordmark, color system, fonts, image rights, product photography style and spacing grid.
- Approve Shop, Product, Auth, Cart states on a representative Android 360×800 viewport.
- Decide launch navigation: Shop, Category, Trends, Cart, Me.
- Approve retailer claims, order terms, refund rules, courier/shipping zones and delivery fee calculations. These are product decisions, not UI assumptions.

## 3. Suggested app module structure

```text
app/
  (auth)/login.tsx
  (auth)/register.tsx
  (tabs)/index.tsx
  (tabs)/categories.tsx
  (tabs)/trends.tsx
  (tabs)/cart.tsx
  (tabs)/account.tsx
  product/[id].tsx
  search.tsx
  checkout.tsx
components/
  product/ProductCard.tsx
  product/ProductGallery.tsx
  product/VariantPicker.tsx
  cart/FlyToCart.tsx
  navigation/ShopTabs.tsx
  common/BottomSheet.tsx
features/
  catalog/
  cart/
  auth/
  wishlist/
  fulfillment/
services/
  api/
  payments/
  logistics/
theme/
  colors.ts
  typography.ts
  spacing.ts
assets/
```

## 4. API and state contracts to design next

Use stable typed objects for `Product`, `ProductVariant`, `Retailer`, `CartLine`, `DeliveryAddress`, `ShippingQuote` and `Order`. Do not treat product color/size as arbitrary strings once stock is live; a selected SKU / variant ID must drive price and availability.

Important invariants:

1. Cart keys include **product variant identity**, not only product ID.
2. Inventory and price are checked by the server again at checkout.
3. The client never authoritatively marks an order as paid.
4. Shipping cost and delivery date are server-calculated and may vary by city, merchant, fulfillment partner, and cart weight.
5. Every seller, catalog photo, offer, and stock count has an audit/provenance trail.
6. Requests must be authorized at the account/merchant scope; app UI checks alone are not access control.
7. Cart remains useful on poor connections, but order placement must receive an explicit server receipt before declaring success.

## 5. Recommended implementation sequence

**A — Native visual baseline:** Create Expo app, tokens, font loading, bottom tabs, navigation, safe areas, splash, product feed and deterministic static seed data.

**B — Motion parity:** Add a shared transition vocabulary: page motion, spring sheets, tap scale, product image gallery, and cart flight. Measure real Android performance and avoid unnecessary rerenders.

**C — Backend connection:** Products, media, retailers, variant SKUs, cart, auth, wishlist, merchant shipping rules, notification registration.

**D — Real commerce:** Validated inventory, payment flow, delivery quote, order placement, merchant confirmation, cancel/refund policy and receipts.

**E — Launch hardening:** Offline and slow-network behavior, accessibility, analytics consent, error boundaries, crash reporting, rate-limit handling, deep links, tests and Play Store policy review.

## 6. Acceptance checklist for the first Android milestone

- [ ] Home visuals follow the approved screenshot and display correctly at 360dp, 390dp and 412dp widths.
- [ ] Cart animation starts near the tapped product, ends at the correct cart icon, and respects reduced-motion settings.
- [ ] Tapping a product opens the right SKU; quantity/color/size selections are retained for the cart line.
- [ ] No duplicated or impossible clickable zones around artwork extracted from composite references.
- [ ] Skeleton, empty, loading, offline, error and out-of-stock states exist for each commerce-critical screen.
- [ ] Keyboard and TalkBack support basic navigation; tap targets meet accessibility guidance.
- [ ] Unavailable products cannot be purchased; no client-side price can bypass backend validation.
- [ ] Animations sustain responsive input on lower-memory Android devices.

## 7. Prototype assets caveat

The local `.webp` images are faithful **crops from the supplied composite UI screenshots**, not clean original studio photos. They are sufficient for high-fidelity prototyping, but some capture existing heart/badge/text artifacts. Before production, replace these crops with original standalone ShopSure product photos, transparent branding assets, and professionally exported ad art. This is necessary for full responsive design and accessible native controls.

## October 2026 commerce upgrade

The prototype now has exact SKUs, a persistent demo cart, cents-based grouped road-distance quotes, customer auth return-to-checkout, outfit configuration, persisted order timelines, collection QR and six demo roles. Reuse `src/domain/commerce.js`, catalog/config fixtures and `src/domain/models.d.ts`; replace only persistence, identity/authorization and platform adapters when migrating.

Recommended next tasks:
1. Move contracts into a shared TypeScript domain package, with runtime schema validation and immutable inventory state.
2. Introduce Expo Router stack/tabs and native safe areas; port sheets and gallery using Gesture Handler/Reanimated. Preserve separate screen route IDs and product IDs.
3. Map persisted non-sensitive shopping state to AsyncStorage; use platform secure storage only for real server-issued identity credentials.
4. Replace demo photos with approved merchant images and a CDN/image pipeline. Original screenshot crops must remain reference-only. Export the official high-resolution wordmark from its original design source.
5. Replace demo auth/role switching with server-enforced tenant/resource permissions, inventory reservations, authoritative cents totals and expiring grouped shipping quotes.
6. Integrate verified route/coverage data, native camera QR scanning and backend atomic one-time collection redemption with audit events.
7. Add device tests for keyboard, TalkBack, camera permissions, offline recovery and reduced motion on lower-end Android hardware.

For production QR fulfillment: backend-issued expiring one-time tokens, authenticated assigned-centre verification, atomic redemption, order/centre binding, replay rejection and auditable events are mandatory. The browser demo cannot provide these security guarantees.

The old asset/persistence caveats above describe the original prototype. Current catalog imagery is clean generated demo artwork and commerce data persists locally; no account credentials are saved.

## Customer quality continuation — 20 October 2026

Categories uses six large photographic cards with small reusable fashion SVG icons; preserve this photo-led presentation in the native port. Existing high-resolution Ivory/Ochre/Slate replacement originals are retained in `assets-source`; served WebP copies are lossless and match their pixels. The refreshed image manifest records actual formats, dimensions, sizes and fingerprints.

Port the display-only currency selection beside notifications while retaining authoritative USD cents. Keep local visual search clearly described as feature similarity and provide native permission/denial/cancellation handling. Production identity, pricing, coverage, inventory, support and atomic assigned-centre QR redemption require backend services. See `docs/COMPLETION_REPORT.md` and `docs/verification/` for browser evidence; browser emulation is not physical-device approval.

## ShopSure Studio — 21 October 2026

The retailer workspace now has Overview, Products, Orders, Insights and Store, with its own blue tokens and a profile-menu workspace switch. Shopping retains emerald controls and the same cart, wishlist and shopper identity. Use the shared catalog projection and App order ledger; do not recreate separate native retailer/customer product arrays.

Migration contracts and pure calculations are in `src/studio/models.d.ts` and `src/studio/domain.js`. Browser uploads, IndexedDB persistence, native HTML dialogs, history/scroll restoration and SVG interactions need native adapters. Retain SKU identities, private drafts, staff-only moderation, per-seller preparation and logistics-only physical receipt. Completed-sales analytics must use the same ledger and Africa/Harare date boundaries.

See `docs/RETAILER_STUDIO_COMPLETION.md`, `RETAILER_STUDIO_DATA_FLOW.md` and `docs/verification/studio/`. Backend tenant permissions, identity, inventory reservation, catalog moderation, operational policies and payouts remain unimplemented production work. Run physical-device tests for safe areas, keyboard, screen readers, reduced motion, offline saves and photo memory use before migration approval.
