# Studio data and verification guide

## One shopping ecosystem

`CatalogProvider` owns a versioned catalog/store/collection/notification snapshot in IndexedDB. Published listings form the customer catalog; Studio sees the retailer-owned projection of all lifecycle states. Product edits, photos, variants and price fields are the same entities used by customer Home, Categories, Search, Cart, Checkout, Look and Product Details. Uploaded photos are validated and stored as image data in IndexedDB; no object URL is assumed to survive refresh, and nothing is uploaded to an external service.

Inventory overlays retain compatibility with the existing versioned local demo inventory record. Saving an edited SKU updates both the listing and the inventory projection. Existing SKU identities survive edits; newly added combinations receive distinct identities. Cart validation rejects unavailable, archived or removed combinations. The local visual-search index uses the current Published catalog and invalidates cached descriptors on media revision.

App retains its shared order ledger. Studio receives only assigned seller lines. Fulfillment preparation is recorded per seller group, separately from courier receipt. Customer placement decrements the same inventory; customer history, Studio counts and analytics read the same records. Seed operational orders use synthetic anonymous buyers and a separate demo courier assignment, so they do not leak into a real shopper's order history or impersonate actual courier receipt.

## Session and permissions

The existing demo account model now supports a retailer shopping as the same identity. An approved `retailer` assignment enables Studio; an ordinary customer account does not get a Studio link. Workspace switching changes routes and theme without reloading or clearing cart/wishlist/catalog/orders. The last Studio route is restored on return and refresh.

Every listing/collection edit checks owner identity. Publication requires the Platform Operations demo profile's Listings queue; a retailer's Submit action is not approval. The client guards only demonstrate the contract. They are not production authorization: replace them with server-owned identity, tenant/resource checks and audit trails.

## Listing workflow

Draft → Submitted for Review → Published or Changes Required. Existing published products can receive explicit stock/detail saves. Archive requires confirmation and removes a listing from public discovery; restoration returns it privately as Draft. The editor validates name, category, price, discount relationship, photographs, size/color combinations, unique SKUs and integer stock.

To demonstrate approval: enter **Me → Partner & staff demo → Platform Operations → Listings**, approve a submitted sample, Exit, then re-enter Boutique Operations. A seeded **Studio Review Sample** is available for this workflow. It stays private before approval.

## Analytics definition

Revenue means gross completed retailer merchandise value on Delivered/Collected order lines. It excludes delivery fees, refunds, taxes and payouts. A completion timestamp/event is used where available; seed fixtures provide explicit completion times. Date windows use Africa/Harare calendar days; the previous comparison is the immediately preceding equal-length window. The chart and top-product ranking reconcile to the same integer-cent sum. Returning shoppers use anonymous demo buyer IDs with repeat completed orders; no visitor/conversion metric or verified review score is fabricated.

## Store and operations boundaries

Store identity, cover/logo, collection membership and ordering feed the public preview directly. Only Published owned products render publicly. The pilot corridor and USD 0.029/km fixture remain platform-controlled. Business hours describe preparation availability, not guaranteed delivery times. Return rules remain awaiting business configuration; retailers can save internal packaging notes but cannot set unapproved refund commitments. Payout settings accept explicitly fictional DEMO-prefixed references and do not connect a payment service.

## Reference and asset provenance

The five supplied 941×1672 reference images are preserved in `docs/references/`. Their structural hierarchy and light blue theme guide the implementation. The permanent Shopping/My Studio segment is deliberately removed per the directive; the profile menu replaces it. Existing official logo and catalog assets are reused. Only isolated photography for a cream pleated dress and editorial store cover is cropped from the supplied references, never a screenshot of UI as a page background. The cream dress is a shared seeded product, not a disconnected Studio card.

The standalone originals for those two photos and the sixth customer Shopping reference are unavailable. Cropped reference photography is limited in resolution and needs merchant-approved originals before release. Existing customer price/stock and calculated seed analytics take precedence over illustrative reference numbers. The store snapshot uses actual listing counts and demo approval state rather than an invented 4.8 rating or 24 verified reviews.

## Development and native handoff

Run `npm run dev`, then choose the Boutique Operations demo profile. Use `npm test` and `npm run test:e2e` for domain/browser checks. `node scripts/capture-studio.mjs` records all five pages at four mobile widths plus desktop, the profile menu and Shopping. A development-only `?demoTools=1` catalog reset is inside Store → ShopSure review status; it requires an explicit confirmation and is excluded from production builds.

For React Native, reuse contracts in `src/studio/models.d.ts` and pure domain calculations. Replace browser storage, dialogs/file inputs and routes with native persistence, accessible sheets, image-picker/camera adapters and stack/tab navigation. Move moderation, inventory reservation, customer/retailer access, quotes, payouts and atomic handoff/collection verification to authoritative services. Verify physical safe areas, software keyboard, screen readers, reduced motion, offline recovery and low-memory devices before release.

Implementation references: [React context](https://react.dev/reference/react/useContext), [Motion layout](https://motion.dev/docs/react-layout-animations), [IndexedDB persistence](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB). These inform the implementation; no dependency upgrade was needed.
