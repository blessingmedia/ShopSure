# Customer acceptance — in progress

16 November 2026. Physical Samsung SM-S928N, Android 17, Expo Go SDK 58;
USB ADB / Metro 8081. No demo database reset and no direct runtime-state edits.
Dashboard A is **not yet certified complete**.

## Executed on this phone

| Journey | Result and evidence |
| --- | --- |
| Home, category, product discovery | Home scroll, Women select/toggle and product opening executed. [Home](verification/native-customer/after/home-light.png) |
| Product | S/Emerald selection, guide open/close, image viewer and Zoom in, Add to Bag. [Product](verification/native-customer/after/product-light.png), [guide](verification/native-customer/after/size-guide-light.png), [zoom](verification/native-customer/after/product-zoom-light.png) |
| Bag editing | Quantity 1→2→1; subtotal US$45→90→45. Edit S→M retained one item. First checks used inherited Operations fixture, not guest. [Quantity](verification/native-customer/after/bag-quantity-light.png) |
| Local signup | Created fictional Native Customer QA with normal form. Existing guest S/Ochre ×2 bag adopted. Account identity and local support request inspected. [Account](verification/native-customer/after/account-details.png), [request](verification/native-customer/after/support-recorded.png) |
| First order | Existing Ochre bag: US$96 items + US$3.92 configured Kadoma–Gweru shipping (135 km). Recorded order `ORDER-e5c46fab-08ca-4aca-aaec-db815a8c6c59`, status Placed. [Confirmation](verification/native-customer/after/order-confirmation-light.png) |
| Guest checkout restoration | Signed out. Browsed blazer, selected M/Emerald, added to guest bag. Checkout opened Auth. Local sign-in restored exact bag to Checkout. [Gate](verification/native-customer/after/guest-checkout-gate.png), [restored](verification/native-customer/after/guest-checkout-restored.png) |
| Investor blazer order | US$45 + US$8 configured Harare–Gweru shipping (276 km), total US$53. Reference `ORDER-c2f4298c-a589-4e09-8f74-67f899256782`. No payment collected. [Confirmation](verification/native-customer/after/blazer-order-confirmation.png) |
| Image Search | Native guidance and gallery picker opened. Photo selection/results pending. |

No physical claim is made here for a journey that only passed automated tests.

## Automated coverage at the current checkpoint

- 113 original web tests passed in the baseline rerun.
- 12 shared-core tests passed: original custody/home delivery/repository tests,
  plus profile scope, support scope, guest merge/wishlist and concurrent checkout.
- 20 native component/service tests passed before the pending sizing/store tests.
  Coverage includes guest browse, auth destination/variant preservation, exact
  variants, one-size, unavailable sizes, provider notices, password visibility,
  owner-scoped appearance, honest preview, camera denial and picker cancellation.
- TypeScript and native platform/text lint passed at that checkpoint.
- Final complete regression, Doctor and Android export remain pending.

## Remaining acceptance

Finish remaining discovery/sizing details, native font loading, full light/dark
screens, photo-result and style-board device checks, account/support reopening,
notification privacy and order-detail navigation, lifecycle/restart and shared
operational progression for the new blazer order. Then rerun final checks.

Production OAuth, identity recovery, trusted backend inventory, payments, support
delivery, push, visual AI and virtual fitting remain unconnected. The local
style-board preview does not dress the person or predict size/fit. Personal
photos are never uploaded or stored in account snapshots; only app-cache copies
are eligible for cleanup, with OS cache eviction as fallback on filesystem errors.
