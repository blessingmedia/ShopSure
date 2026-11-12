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

## Updated prototype
The October 2026 commerce implementation and current migration notes are in `frontend_base/README.md` and `frontend_base/REACT_NATIVE_HANDOFF.md`. The original crop-based/transient-cart descriptions in this handoff refer to the initial prototype.
