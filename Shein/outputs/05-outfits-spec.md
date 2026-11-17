# 05 — ShopSure Looks: curated lookboards and complementary matching

**Status:** Proposed — design only. The current app has one hard-coded three-product look, not a lookboard system or a complement engine.
**Owner / approver:** ShopSure product owner (scope); merchandising lead (curation model); content/legal reviewer (image rights); principal backend engineer (contracts).
**Updated:** 2026-11-17.
**Sources:** `00-repo-audit.md`; `01-pattern-evidence-matrix.md`; SRC-010 and SRC-011 (Shopify `related` vs `complementary` recommendation intents, documented) in `../research/source-register.md`. Lookbook presentation patterns are **inferred** from common retail practice; no competitor layout, photography or copy is reproduced.
**Dependencies:** Approved catalogue with rights-cleared media (`03` §5.3), eligibility view, server-authoritative pricing, cart API, moderation workflow. `05` depends on `03` and shares `04`'s media model.
**Open questions:** §11. The blocking ones are who curates, whether substitution is ever automatic, and whether complementary suggestions are allowed to span retailers.

---

## 1. Two features, not one

| | **ShopSure Looks** (P1) | **Build a Look** (P3) |
|---|---|---|
| Input | A curated editorial lookboard | One anchor product the customer is viewing |
| Output | Real products in fixed, styled positions | Generated outfit candidates in defined slots |
| Authorship | Human curator, human moderator | Rules over catalogue metadata |
| Risk | Rights, stale stock, misleading "bundle" | Bad taste, duplicates, false confidence |
| Truth claim | "Styled by ShopSure" | "Goes with this" — a suggestion, not a guarantee |

They share a slot taxonomy and a rendering component. They do **not** share a ranking model or a publication workflow, and conflating them is how "shop the look" turns into "random items near a photo".

---

## 2. What exists today (verified)

| Element | Evidence | Reality |
|---|---|---|
| A curated look | `packages/core/data/catalog.js:258` — `lookIds = ["tailored-blazer","ivory-camisole","classic-handbag"]` | **One** look, defined as a JavaScript array of three product ids |
| Look entity | None | No title, cover rights, occasion, season, curator, moderator, publication state, expiry or substitution policy |
| Hotspots | `apps/mobile/src/customer-look.tsx:31-35` — three hard-coded `{x,y}` percentages | Tied to one specific cover image. Changing the artwork silently desynchronises every pin |
| Variant safety | `apps/mobile/src/customer-look.tsx:36-44` calls `resolveVariant` and rejects non-published products | **Genuinely good.** A look cannot add an unbuyable combination |
| Add-all | `apps/mobile/app/look.tsx`, `src/customer-look.tsx` | Adds lines with an atomic stock re-check |
| Complementary engine | None | No slot logic, no colour harmony, no occasion rules |
| Analytics | None | No `look_viewed` or `look_added_to_cart` events |
| Rights metadata | None | Images are bundled assets with no per-asset rights record |

So: the *interaction* pattern is sound and worth keeping; the *content model* does not exist.

---

## 3. Evidence

| Observation | Source | Confidence |
|---|---|---|
| Recommendation systems distinguish **related** (substitutes) from **complementary** (add-ons), exposed as separate intents | SRC-010, SRC-011 | **Documented** (Shopify), high |
| Complementary recommendations normally require stock > 0 and a published, priced, non-gift-card product | SRC-011 | **Documented**, high |
| Editorial "shop the look" with tappable product pins is a widespread fashion-retail pattern | Common practice | **Inferred**; no first-party page observed this session |
| Outfit total must be recomputed after variant selection | Derived from ShopSure's own price rules (`commerce.js:80-85`) and the requirement that price is server-authoritative | **Proposal** |

No competitor's lookboard layout, photography, hotspot placements or copy is used. The visual design must be original.

---

# Part A — ShopSure Looks (curated lookboards)

## 4. Product definition

A **look** is an editorial composition of between 2 and 6 approved ShopSure products, displayed on a rights-cleared cover image, with one product designated as the **anchor** (the item the look is "about"). Every component is a real SKU with real variants and real stock. Nothing on a lookboard is synthetic, generated or illustrative.

**A look is not a bundle.** It does not reserve stock as a unit, does not have a bundle price, and does not guarantee that all components are available together. The UI must say so implicitly by showing per-item availability, and explicitly when a component is unavailable.

### 4.1 Jobs to be done

1. "Show me a complete outfit I could actually wear, not just one top."
2. "Let me buy the whole thing, or just the piece I like."
3. "Tell me if something is missing instead of silently charging me for three of four items."
4. "Show me the total for my actual sizes and colours, not a 'from' price that is wrong."

### 4.2 Non-goals

- User-generated lookboards (P4 at the earliest; moderation and rights burden is different).
- Retailer-authored looks published without ShopSure review.
- Affiliate or sponsored looks.
- "Complete the look" AI generation on the lookboard itself (that is P3, and it is separate).

## 5. Entity model

```mermaid
erDiagram
  LOOK ||--o{ LOOK_ITEM : contains
  LOOK_ITEM ||--o{ LOOK_SUBSTITUTION : allows
  LOOK ||--|| MEDIA : cover
  LOOK_ITEM }o--|| PRODUCT : references
  LOOK }o--|| CURATOR : authored_by
  LOOK }o--o| MODERATOR : approved_by
```

Text alternative: a look has a cover media asset, a curator, an optional moderator, and 2–6 items. Each item references a product and may have approved substitutes.

```sql
CREATE TYPE look_state AS ENUM
  ('Draft','In Review','Changes Requested','Scheduled','Published','Unpublished','Expired','Archived');
CREATE TYPE slot_kind AS ENUM
  ('dress','top','bottom','outerwear','shoes','bag','accessory','jewellery');

CREATE TABLE look (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,80}$'),
  title               text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 80),
  subtitle            text CHECK (char_length(subtitle) <= 140),
  cover_media_id      uuid NOT NULL REFERENCES media(id),
  cover_rights_basis  text NOT NULL CHECK (cover_rights_basis IN
                        ('shopsure_commissioned','licensed','retailer_supplied_with_release')),
  cover_rights_ref    text NOT NULL,
  occasion            text,          -- 'work','church','wedding','casual','evening','school'
  season              text,          -- 'all','summer','winter','transition'
  style_tags          text[] NOT NULL DEFAULT '{}',
  audience            text NOT NULL DEFAULT 'all',   -- never a demographic inference
  anchor_item_id      uuid,          -- set when the first item is added
  substitution_policy text NOT NULL DEFAULT 'none'
                        CHECK (substitution_policy IN ('none','curator_approved')),
  curator_id          uuid NOT NULL,
  moderator_id        uuid,
  state               look_state NOT NULL DEFAULT 'Draft',
  state_reason        text,
  published_at        timestamptz,
  expires_at          timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT published_has_moderator CHECK (state <> 'Published' OR moderator_id IS NOT NULL),
  CONSTRAINT moderator_is_not_curator CHECK (moderator_id IS NULL OR moderator_id <> curator_id),
  CONSTRAINT expiry_after_publish CHECK (expires_at IS NULL OR published_at IS NULL OR expires_at > published_at)
);

CREATE TABLE look_item (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  look_id         uuid NOT NULL REFERENCES look(id) ON DELETE CASCADE,
  product_id      uuid NOT NULL REFERENCES product(id),
  slot            slot_kind NOT NULL,
  is_anchor       boolean NOT NULL DEFAULT false,
  required        boolean NOT NULL DEFAULT true,
  position        smallint NOT NULL CHECK (position BETWEEN 0 AND 5),
  -- normalised 0..1 relative to the cover, not pixels
  hotspot_x       numeric(5,4) NOT NULL CHECK (hotspot_x BETWEEN 0 AND 1),
  hotspot_y       numeric(5,4) NOT NULL CHECK (hotspot_y BETWEEN 0 AND 1),
  hotspot_w       numeric(5,4) NOT NULL CHECK (hotspot_w BETWEEN 0 AND 0.5),
  hotspot_h       numeric(5,4) NOT NULL CHECK (hotspot_h BETWEEN 0 AND 0.5),
  curator_note    text CHECK (char_length(curator_note) <= 200),
  UNIQUE (look_id, position),
  UNIQUE (look_id, slot, product_id)
);
CREATE UNIQUE INDEX look_one_anchor_idx ON look_item (look_id) WHERE is_anchor;

CREATE TABLE look_substitution (
  look_item_id         uuid NOT NULL REFERENCES look_item(id) ON DELETE CASCADE,
  substitute_product_id uuid NOT NULL REFERENCES product(id),
  approved_by          uuid NOT NULL,
  approved_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (look_item_id, substitute_product_id)
);
```

**Self-substitution must be rejected (SR-04).** A `CHECK` constraint cannot compare `substitute_product_id` with the product on a different table, so a naive `CHECK (look_item_id IS NOT NULL)` would be a no-op. Instead, a `BEFORE INSERT OR UPDATE` trigger on `look_substitution` looks up `look_item.product_id` and rejects the row when it equals `substitute_product_id`. The same rule is re-checked in the service layer inside the writing transaction. Test **T-05-21** asserts rejection of a self-substitute.

**Hotspot coordinates are normalised, not absolute.** This is the direct fix for the current defect where three hard-coded percentages are welded to one image.

**Cover rights are mandatory and typed.** `retailer_supplied_with_release` requires a stored release reference. Uploading a competitor's photograph is not a supported path and is rejected by moderation.

## 6. Curation and publication workflow

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> InReview: curator submits
  InReview --> ChangesRequested: moderator requests changes
  ChangesRequested --> Draft: curator edits
  InReview --> Scheduled: approve with future date
  InReview --> Published: approve now
  Scheduled --> Published: publish time reached
  Published --> Unpublished: manual withdraw
  Published --> Expired: expires_at reached
  Published --> Unpublished: anchor unavailable (auto)
  Unpublished --> InReview: resubmit
  Expired --> Archived
  Unpublished --> Archived
```

Text alternative: Draft → In Review → Changes Requested (back to Draft) or Scheduled/Published. Published looks can be withdrawn, expire, or be auto-withdrawn if the anchor becomes unavailable. Unpublished looks can be resubmitted.

**Publication gates** (all must hold):
1. Moderator is set and is not the curator (enforced by constraint).
2. 2–6 items, exactly one anchor, every slot valid.
3. Every product is `Published`, every media asset `Approved`, every product has rights.
4. Every hotspot is inside the cover bounds and does not overlap another by more than 20% (overlap is a usability problem, not just a layout one).
5. Cover rights basis and reference present.
6. `expires_at` is either null or in the future.
7. Title and subtitle pass the prohibited-claims lint (no "exact match", no fake scarcity, no unverified superlatives).

**Separation of duties.** The current moderation pattern in `apps/web/src/studio/CatalogProvider.jsx:285-331` requires `admin`/`superadmin` and a reason for rejection. Looks reuse that shape: a curator cannot approve their own look, and approval writes an audit entry.

**Auto-withdrawal rule.** On every eligibility change event for a product in a look:
- If a **non-anchor** item becomes ineligible → the look stays `Published`; the slot renders "Currently unavailable" and offers an approved substitute if one exists. The curator is notified.
- If the **anchor** becomes ineligible → the look moves to `Unpublished` with `state_reason='ANCHOR_UNAVAILABLE'` and the curator is alerted. The look stops appearing in the index within one request.

This is preferable to silently swapping the anchor, which would change what the editorial claims.

## 7. Substitution policy

| Policy | Behaviour |
|---|---|
| `none` (default) | If a component is unavailable, show it as unavailable with no replacement. The customer may add the remaining items. The look total excludes unavailable items and says so. |
| `curator_approved` | A moderator-approved substitute may be offered **explicitly** ("Similar option from another retailer"). It is never auto-added, never auto-priced into the total, and is visually distinct from the curated item. |

**Rejected:** automatic substitution that changes price without a clear disclosure, and any substitution that swaps a product the customer already selected in their size.

## 8. Requirements (P1)

| ID | Requirement | Measurable acceptance |
|---|---|---|
| SS-LOOK-001 | Browse published looks | Look index returns only `Published`, unexpired looks with ≥ 2 eligible items |
| SS-LOOK-002 | No unapproved or unpublished product appears | Inject one ineligible component per rule; it is never rendered as buyable |
| SS-LOOK-003 | Hotspots are correct for the cover | Pin coordinates are stored relative to the image; resizing the cover preserves alignment within 2 px at 3 widths |
| SS-LOOK-004 | Each slot supports variant selection | Tapping a pin opens variant choice; unavailable combinations are disabled |
| SS-LOOK-005 | Add one item | Adds exactly one cart line with the chosen variant |
| SS-LOOK-006 | Add all available | Adds only available items; response lists per-item outcome |
| SS-LOOK-007 | Total is server-computed and live | Changing size/colour updates the total from server prices; client never computes a currency total |
| SS-LOOK-008 | Unavailable component is explained | "This piece is currently unavailable" + optional approved substitute; "Add all" excludes it and says how many were added |
| SS-LOOK-009 | No false bundle claim | No copy implies a single reserved bundle or a bundle discount; cart shows independent lines |
| SS-LOOK-010 | Cover rights are recorded | Publishing is blocked without `cover_rights_basis` and `cover_rights_ref` |
| SS-LOOK-011 | Separation of duties | Curator cannot publish own look; constraint rejects it |
| SS-LOOK-012 | Expiry works | An expired look is absent from the index and its deep link shows "This look has ended" + alternatives |
| SS-LOOK-013 | Substitution is explicit | Substitute never appears unless `curator_approved`; it is labelled and not auto-added |
| SS-LOOK-014 | Anchor rule | Exactly one anchor; de-anchoring requires re-review |
| SS-LOOK-015 | Cross-retailer disclosure | A look with items from > 1 retailer shows "Fulfilled by ShopSure from N retailers"; no retailer contact is exposed |
| SS-LOOK-016 | Accessible alternative | A non-hotspot list of items with names and prices is available to screen readers and keyboard users |
| SS-LOOK-017 | Offline behaviour | Cached look shows a staleness banner; add-to-cart is disabled until revalidated |
| SS-LOOK-018 | Report a look | Reports create a moderation record; the look can be withheld pending review |
| SS-LOOK-019 | Analytics | `look_viewed`, `look_item_selected`, `look_added_to_cart`, `look_component_unavailable` are emitted with look id and slot |
| SS-LOOK-020 | Auto-withdrawal | Anchor ineligibility moves the look out of the index within one request and records the reason |

## 9. Mobile UX and states

**Look index.** A vertical list of cover cards with title, occasion chip and item count. No infinite scroll; 20 per page.

**Look detail.**
- Full-bleed cover with numbered pins.
- Tapping a pin opens a bottom sheet: product title, price, colour/size selectors, availability, "Add this item", "Why this piece?" (curator note, max 200 chars).
- A persistent footer shows `View N items` and the server total for currently selected variants.
- "Add all available" is a secondary action, never the only action.
- Below the cover, a plain list of the same items — the accessible alternative and the low-data fallback.

| State | Behaviour |
|---|---|
| Loading | Cover skeleton at the correct aspect ratio; no layout shift on load |
| Partial | Cover renders; item list shows per-item skeletons |
| Component unavailable | Slot card shows "Currently unavailable"; total excludes it; footer says "4 of 5 items available" |
| All components unavailable | Look is auto-withdrawn before it can be opened; deep link shows the ended state |
| Expired | "This look has ended" + 3 currently published looks |
| Offline | Cached cover + "Prices and availability may have changed"; add disabled |
| Error | Inline retry; cover may still render from cache |
| Rate-limited | Retry-After message; browsing remains possible |

**Data cost.** Cover image is the dominant payload. Serve a 480-wide variant first, with an opt-in full-resolution view. Item thumbnails ≤ 24 KB each. The list fallback works with images disabled entirely.

## 10. API (P1)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/v1/looks` | None | Published looks, paginated |
| `GET` | `/v1/looks/{slug}` | None | One look with items and per-item availability |
| `POST` | `/v1/looks/{slug}/add` | Bearer | Add selected items to cart |
| `POST` | `/v1/looks/{slug}/reports` | Optional | Report a look |

**`GET /v1/looks/{slug}` response (abridged)**

```json
{
  "slug": "emerald-evening",
  "title": "Emerald evening",
  "occasion": "evening",
  "season": "all",
  "cover": { "url": "https://cdn.example/looks/emerald-evening/480.webp", "width": 480, "height": 720 },
  "anchor_product_id": "8a1f...0001",
  "items": [
    {
      "slot": "top",
      "is_anchor": true,
      "product_id": "8a1f...0001",
      "title": "Emerald Tailored Blazer",
      "price": { "currency": "USD", "amount_minor": 4500 },
      "hotspot": { "x": 0.68, "y": 0.33, "w": 0.18, "h": 0.22 },
      "variants": [{ "sku": "tailored-blazer-Emerald-M", "colour": "Emerald", "size": "M", "available": true }],
      "available": true
    }
  ],
  "totals": { "currency": "USD", "selected_minor": 4500, "available_items": 3, "total_items": 3 },
  "fulfilment": { "retailer_count": 2, "message": "Fulfilled by ShopSure from 2 retailers" }
}
```

**`POST /v1/looks/{slug}/add`**

```json
{
  "selection": [
    { "product_id": "8a1f...0001", "sku": "tailored-blazer-Emerald-M" },
    { "product_id": "8a1f...0002", "sku": "ivory-camisole-Ivory-M" }
  ],
  "idempotency_key": "b7e2..."
}
```

**Response** reports per-line outcomes; it never fails the whole request because one line is unavailable:

```json
{
  "added": [{ "product_id": "8a1f...0001", "sku": "...", "cart_line_id": "..." }],
  "unavailable": [{ "product_id": "8a1f...0002", "reason": "OUT_OF_STOCK" }],
  "requires_variant": []
}
```

**Errors:** `404 LOOK_NOT_FOUND`, `410 LOOK_ENDED`, `409 CART_LIMIT`, `422 INVALID_VARIANT`, `429 RATE_LIMITED`, `503 CATALOG_UNAVAILABLE`.

Each add is a normal cart line. There is **no** `bundle_id`, no reservation of the set, and no all-or-nothing semantics.

---

# Part B — Build a Look (complementary matching)

## 11. Product definition

Given one **anchor** product, propose complete, coherent outfits from eligible catalogue items. Output is a set of **outfit candidates**, each with 2–5 items and a short reason, not a flat list of "related products".

This is deliberately different from "more like this". Related items are substitutes; complements are additions. Shopify exposes these as separate intents (SRC-010), and the user job is different: the customer already likes the anchor and wants the *rest*.

### 11.1 Slot taxonomy

| Slot | Filled when anchor is… | Required |
|---|---|---|
| `dress` | (anchor is a dress) | — |
| `top` | anchor is bottom/outerwear | Yes, unless anchor is a dress |
| `bottom` | anchor is top/outerwear | Yes, unless anchor is a dress |
| `outerwear` | any garment | Optional |
| `shoes` | any | Yes |
| `bag` | any | Optional |
| `accessory` / `jewellery` | any | Optional |

A valid outfit is: (dress + shoes) or (top + bottom + shoes), plus optional outerwear, bag and accessories. **Maximum 5 items** so the outfit stays shoppable and the total stays comprehensible.

### 11.2 Compatibility dimensions

| Dimension | Source | Rule |
|---|---|---|
| Category / slot fit | Product category and tags | Hard constraint; a bag never fills the `shoes` slot |
| Colour harmony | `product_tag(colour)` | Same family, neutral pairing, or documented complementary pair; never random |
| Occasion | `product_tag(occasion)` and look occasion | Anchor occasion must match or be compatible (`casual`+`evening` is incompatible) |
| Formality | `product_tag(formality)` — `casual`, `smart`, `formal` | Adjacent levels allowed; casual+formal rejected |
| Season | `product_tag(season)` | `all` matches anything; summer/winter are incompatible |
| Price band | Server price | Outfit total within ±50% of the anchor's band by default; configurable |
| Availability | Eligibility view | Every item must be in stock in the requested size (or any size, if not specified) |
| Retailer diversity | `retailer_id` | Prefer ≤ 2 items per retailer; never require a single retailer |

**No dimension is inferred from a person.** There is no body shape, age, gender identity or skin tone input. The anchor product's own category is the only "who is this for" signal, and it comes from the catalogue.

### 11.3 Scoring

```
outfit_score =
    0.30 * colour_harmony
  + 0.20 * occasion_match
  + 0.15 * formality_match
  + 0.10 * season_match
  + 0.10 * price_fit            # 1 - |total - anchor| / anchor, clamped
  + 0.10 * availability_depth   # min(1, min_available / 3)
  + 0.05 * retailer_diversity   # 1 - (max_items_from_one_retailer / item_count)
```

Weights are **proposed configuration**, not fitted values. They are stored in `complement_config` with a version, so a change is auditable.

**Candidate generation.**
1. Determine the anchor's slot and required complementary slots.
2. For each required slot, take the top 20 eligible candidates by tag overlap with the anchor.
3. Form combinations (bounded: at most 500 candidate outfits before scoring).
4. Reject any combination violating a hard constraint.
5. Score, sort, diversify (no two of the top 5 share the same `top` item, and no retailer appears in more than 3 of the top 5).
6. Return 3–5 outfits.

**Deterministic and testable.** No ML, no embeddings, no personal data. The same anchor, catalogue state and config version produce the same outfits.

### 11.4 Reasons

Each outfit carries one short reason derived from the highest-contributing dimension:

- "Same emerald family as the blazer"
- "Smart enough for the same occasion"
- "Keeps the outfit under US$95"
- "Neutral shoes that work with the palette"

Reasons are generated from the actual matching tag, never invented. If no dimension is distinctive, no reason is shown.

## 12. Requirements (P3)

| ID | Requirement | Measurable acceptance |
|---|---|---|
| SS-LOOK-021 | Anchor required | Endpoint without a valid anchor returns 400; no "just show something" fallback |
| SS-LOOK-022 | Slot coverage | Every returned outfit fills all required slots for the anchor type |
| SS-LOOK-023 | Only eligible items | 1,000 sampled outfits contain zero unapproved, OOS, held or undeliverable items |
| SS-LOOK-024 | Size-aware | When a size is supplied, every item in the outfit has that size available |
| SS-LOOK-025 | Colour harmony is explained | Every outfit's reason cites a real shared or complementary tag |
| SS-LOOK-026 | Occasion and formality respected | A casual anchor never returns a formal-only outfit |
| SS-LOOK-027 | Price band respected | Default outfits land within ±50% of the anchor band; configurable and tested at the boundary |
| SS-LOOK-028 | Diversity | In the top 5 outfits, no retailer appears more than 3 times and no single item appears twice |
| SS-LOOK-029 | No sensitive inference | Request and response schemas contain no demographic, body or photo fields; schema test enforces it |
| SS-LOOK-030 | Deterministic | Same inputs and config version return the same outfits |
| SS-LOOK-031 | Honest empty state | Sparse catalogue → "We don't have enough pieces to build a full look yet" + browse link; no partial outfit sold as complete |
| SS-LOOK-032 | Server-authoritative totals | Outfit total is computed server-side from effective prices; client cannot supply an amount |
| SS-LOOK-033 | Cross-retailer clarity | Outfits spanning retailers state "Fulfilled by ShopSure"; no retailer contact fields |
| SS-LOOK-034 | Performance | p95 response ≤ 400 ms for a 10,000-product catalogue on a warm database (target to measure) |

## 13. API (P3)

`GET /v1/products/{product_id}/complements?size=M&occasion=work&limit=3`

```json
{
  "anchor_product_id": "8a1f...0001",
  "config_version": "complements-2026-11-A",
  "outfits": [
    {
      "outfit_id": "of_7c1e...",
      "score": 0.84,
      "reason": { "code": "COLOUR_HARMONY", "label": "Same emerald family as the blazer" },
      "items": [
        { "slot": "top", "product_id": "8a1f...0001", "is_anchor": true, "price_minor": 4500 },
        { "slot": "bottom", "product_id": "8a1f...0009", "price_minor": 2200 },
        { "slot": "shoes", "product_id": "8a1f...0011", "price_minor": 1800 }
      ],
      "total_minor": 8500,
      "currency": "USD",
      "retailer_count": 2,
      "all_available": true
    }
  ],
  "empty_reason": null
}
```

`empty_reason`: `INSUFFICIENT_CATALOGUE`, `NO_SIZE_COVERAGE`, `ANCHOR_INELIGIBLE`, `PRICE_BAND_TOO_NARROW`.

**Errors:** `400 INVALID_ANCHOR`, `404 PRODUCT_NOT_FOUND`, `422 ANCHOR_INELIGIBLE`, `429 RATE_LIMITED`, `503 CATALOG_UNAVAILABLE`.

`outfit_id` is a deterministic hash of the member product ids and config version, so the same outfit is stable across requests and can be logged without storing composition twice.

## 14. Cross-retailer fulfilment

A look or outfit may span retailers. ShopSure fulfilment rules apply unchanged:
- Each item is an independent cart line and an independent reservation.
- Shipping is quoted per fulfilment group, exactly as `packages/core/domain/commerce.js:3-24` already does.
- The UI states the number of retailers and that ShopSure handles collection and delivery.
- **No retailer name, phone, address, social handle or external link is exposed** — only the approved storefront identity from the feed contract.
- A partial outfit is never presented as complete because one retailer cannot deliver; the missing item is shown with its own availability.

## 15. Analytics

| Event | Source | Properties |
|---|---|---|
| `look_viewed` | Client | look_id, surface, position |
| `look_item_selected` | Client | look_id, slot, product_id, variant_selected |
| `look_added_to_cart` | **Server** | look_id, slot, product_id, outcome |
| `look_component_unavailable` | Client | look_id, slot, reason band |
| `look_auto_withdrawn` | **Server** | look_id, reason |
| `complements_requested` | Client | anchor_product_id, size_supplied, occasion_supplied |
| `complement_outfit_viewed` | Client | outfit_id, config_version, position |
| `complement_item_added` | **Server** | outfit_id, slot, product_id |

Never logged: retailer contact details, customer address, or any photo.

## 16. Security and abuse

| Threat | Control |
|---|---|
| Copying a competitor's lookbook photography | Rights basis mandatory; moderation rejects unlicensed sources; perceptual-hash check against known competitor assets is a P2 enhancement, not a P1 claim |
| Curator publishes own look | Database constraint plus server check |
| Unapproved product injected into a look | Server resolves every item through the eligibility view on read; the stored look is not trusted to be current |
| Stale look with a dead anchor | Auto-withdrawal rule and an index-level eligibility join |
| Fake "complete outfit" by omitting a slot | Slot validation on publish and on read |
| Price manipulation via look total | Total computed server-side; cart re-prices every line |
| Retailer contact leak via curator note | Note is plain text, length-capped, and scanned for phone/email/URL patterns before publish |
| Hotspot overlay used to hide an item | Hotspot must lie within cover bounds; every item is also listed in text |
| Scraping the look index | Rate limits; no bulk export endpoint |

## 17. Accessibility and low bandwidth

- The pin overlay is never the only route: a labelled list of items follows the cover in DOM order.
- Pins are ≥ 44×44 dp touch targets and have accessible names ("Emerald blazer, US$45, view options").
- Pin numbers are not the only identifier; each pin's accessible name includes the product.
- Cover images have a text alternative describing the styled outfit, not the model.
- Data-saver: no cover image; list-only view with the same items and totals.
- Reduced motion: no parallax, no auto-advancing look carousel.

## 18. Rollout

| Phase | Scope | Gate |
|---|---|---|
| **L0** | Data model, curation workflow, one rights-cleared look | Moderator can publish; every item approved |
| **L1** | Look index + detail, add one / add all, server total | Partial-availability tests pass |
| **L2** | Auto-withdrawal, substitution, expiry | Anchor-removal test moves the look out of the index |
| **L3** | Complementary engine, rules only | Determinism, slot and eligibility tests pass |
| **L4** | Diversity and price-band tuning | Requires real catalogue breadth; not before 200+ eligible products |

**Dependency:** the complementary engine is not useful on today's 18-product catalogue. It should not be built before catalogue breadth exists, or it will return the same three outfits for everything and teach customers to ignore it.

## 19. Assumptions

1. A merchandiser or content editor will own curation. Without one, Looks becomes a stale one-off like today's `lookIds`.
2. Cover photography will be commissioned or licensed. Retailer-supplied photos need a signed release.
3. Catalogue tags (`occasion`, `formality`, `season`, `colour`) will be populated consistently. They do not exist today; without them, P3 degrades to category matching only, which should be stated rather than hidden.
4. Products can be re-checked for eligibility cheaply on every look read (shared with the feed's view).

## 20. Open questions and decisions

| ID | Question | Options | Recommendation |
|---|---|---|---|
| Q-05-01 | Who curates looks? | ShopSure staff / freelance stylist / retailer submissions reviewed | ShopSure staff initially |
| Q-05-02 | Substitution | none / curator-approved / automatic | curator-approved only |
| Q-05-03 | Should looks span retailers? | yes / single-retailer only | yes, with explicit fulfilment copy |
| Q-05-04 | How many looks at launch? | 3 / 6 / 12 | 6, enough for an index without exhausting curation |
| Q-05-05 | Look expiry default | 90 days / season end / none | season end, maximum 180 days |
| Q-05-06 | Is P3 in scope before 200 eligible products? | no / yes | no |
| Q-05-07 | Do retailers see look performance? | aggregate only / none | aggregate only, k ≥ 10 |
| D-05-01 | Approve "look is not a bundle" as a product rule | approve / reject | approve |
| D-05-02 | Approve the slot taxonomy | approve / amend | approve |

## 21. Test cases

| # | Test | Expected |
|---|---|---|
| T-05-01 | Look with an unapproved component | Component suppressed; if it is the anchor, the look is auto-withdrawn |
| T-05-02 | Changing the cover image aspect ratio | Pins stay aligned because coordinates are normalised |
| T-05-03 | Size out of stock | Slot shows unavailable; "Add all" adds the rest and reports the count |
| T-05-04 | Price changes between page load and add | Server total wins; the UI updates and asks for confirmation if the delta is material |
| T-05-05 | All components unavailable | Look absent from index; deep link shows ended state |
| T-05-06 | Expired look | 410 on detail; index excludes it |
| T-05-07 | Curator attempts to publish own look | 403; constraint holds |
| T-05-08 | Cover without rights basis | Publish blocked with a clear message |
| T-05-09 | Curator note containing a phone number | Publish blocked by the contact-pattern scan |
| T-05-10 | Cross-retailer look totals | Shipping quoted per group; one order; no retailer contact exposed |
| T-05-11 | Add all with one item already in cart | Quantities merge correctly; no duplicate line |
| T-05-12 | Concurrent add of the last unit | One succeeds, one gets `OUT_OF_STOCK`; no negative stock |
| T-05-13 | Screen reader on the look detail | Every item reachable and announced with name and price |
| T-05-14 | Airplane mode | Cached cover + staleness banner; add disabled |
| T-05-15 | Complementary: casual anchor | No formal-only outfit returned |
| T-05-16 | Complementary: size M unavailable for shoes | That outfit excluded or shoes replaced; never silently missing |
| T-05-17 | Complementary: sparse catalogue | Honest empty state with reason code |
| T-05-18 | Complementary determinism | Two identical requests return identical `outfit_id`s |
| T-05-19 | Complementary: same outfit twice in top 5 | Prevented by the diversity step |
| T-05-20 | Complementary: request with demographic fields | 400; schema rejects unknown fields |
| T-05-21 | Approve the anchor product as its own substitute | Rejected by trigger and service check; no `look_substitution` row written |

## 22. Traceability

`SS-LOOK-001`–`034` map into `10-acceptance-matrix.md`. The pack template's `SS-LOOK-001` ("Browse lookbook — approved product associations") is satisfied by §5–§8 and remains **Spec pending**.

---

**Files written in this stage:** `Shein/outputs/05-outfits-spec.md`.
**Next:** `06-commerce-journeys.md`.
