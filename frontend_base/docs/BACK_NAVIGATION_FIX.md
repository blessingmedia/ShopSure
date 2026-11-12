# Back navigation fix

The shared router compared only the fields supplied by a destination. That incorrectly treated `{ id: "studio", tab: "Products" }` as identical to `{ id: "studio", tab: "Products", view: "editor", productId: "..." }`. Returning to a parent was ignored. The same bug affected Orders, Store subpages, clearing a collection filter and customer order details.

`src/App.jsx` now resolves the destination first and compares the complete route, including its field count. Returning to a parent removes child fields. Existing customer tab restoration, scroll behavior, editor data handling and browser history remain in place. No individual button was patched with a workaround; no visual design or business rules changed.

## Regression coverage

`tests/browser/studio-back.spec.js` exercises:

- Back to products from Details, Variants and Review, plus the new-product screen.
- Products tab while editing.
- All orders from an order detail.
- Collections → Back to store.
- Public store collection → All styles, product detail → back to public store, and Back to Studio.
- Editor preview's back arrow and both Previous steps, retaining existing form values.
- Browser Back through nested Studio routes and the visible Back after refreshing an editor.
- Close/dismiss for all six Store settings and the collection editor.

`tests/browser/customer-back.spec.js` additionally verifies customer order detail → list → Me, including repeated visits. Existing customer tests cover product, cart, authentication, checkout, outfit, category and search navigation.

Before the fix, the dedicated Product editor and Orders parent-return tests both failed. After the fix, the five dedicated retailer navigation tests passed.

## Final verification

- `npm test`: 27/27 passed.
- `npm run build`: passed.
- Full regression suite: **45/46 passed** in the broad invocation. The long checkout-to-collection journey reached its existing 45-second timeout during overlapping browser runs; its snapshot was at the splash screen after the journey's explicit `page.goto('/')`, with no recorded console errors. An isolated rerun using the unchanged 45-second limit **passed in 25.2 seconds**. All 46 scenarios therefore have passing results across the broad run and rerun; a single uninterrupted 46/46 invocation is not claimed.
- Production back-navigation checks: **6/6 passed** against the built preview at `http://127.0.0.1:4175/`, including all five retailer regressions and the customer order-detail return path.

These are local prototype/browser checks; no physical Android device test is claimed.
