# ShopSure Looks — Original outfit and visual-shopping feature contract

**Status: proposed design. No claim existing ShopSure implementation or proprietary SHEIN internals.**

## Keep three features separate

| Feature | User input | ShopSure output | Suggested stage |
|---|---|---|---|
| Shop the Look | Select a themed lookboard | Real approved ShopSure product cards with selectable sizes and price total | P1 |
| Find Similar | Opt-in camera/gallery photograph | Comparable approved ShopSure products, confidence/approximation, filters | P2 |
| Build a Look | Select anchor clothing product | Complements across catalog slots with style/occasion rules | P3 |

## P1 Lookboards / editorial outfit images

- Use original licensed photography/graphics; no copying lookbook photos from SHEIN.
- `look`: title, cover, curator, audience, style tags, occasion, collection season, moderation/publish status, ordered product slots, replacement policy, expiry date.
- `look_item`: product ID, optional shown variant, category slot, image hotspot, optional/required, curated order.
- Screen: cover photo with tappable pins; bottom sheet SKU list and sizes; `Add selected items` button; item-by-item final total and explicit missing variants; context on separate sellers handled exclusively by ShopSure logistics.
- Cart: line items remain independent and stock/price get revalidated on checkout; **do not** imply items are a single reserved bundle unless a true bundle stock model exists.
- Retailers submit products to marketplace, but ShopSure content/admin team controls official lookboards and approval.

## P2 Find Similar from a photograph

User action: camera/gallery -> explain upload/consent -> crop to clothing -> remove EXIF and compress -> input moderation -> similarity lookup among *approved ShopSure catalog images* -> show ranked approximate matches -> user filters -> product detail.

Security/privacy: explicit permission, temporary private storage, encryption, TTL and deletion, no model training on customer images without separate opt-in, no images in analytics/session replay, controlled storage exposure, reject abuse/illegal content, limited file types and size, report false match/misuse. All limits/retention to be decided and documented.

Retrieval options to evaluate, not automatically select: metadata filters + color/shape extraction; pretrained visual embeddings stored in PostgreSQL pgvector if approved and cost-effective; managed vision API with privacy/cost review. Document relevance evaluation using consented and licensed labeled examples; no guaranteed exact matches.

## P3 Outfit complement selection

Rule-based slots: choose a top and bottom or dress, then optional shoes, outerwear, bag and accessories. Compatibility dimensions: category, colors, occasion, formality, season and price range; actual availability. Use clear reasons such as “complements this colour” not fabricated accuracy. Later learn from curator-approved examples if warranted. Keep retailer diversity and admin-approved inventory. Do not infer age, body shape, gender identity or other sensitive attributes from personal photos.

## Test examples

- Unapproved SKU appears in lookboard => suppressed; staff alerted to repair editorial asset.
- Size OOS => clear user selection and substitute option, no misleading Add All.
- Price changes during checkout => final server total shown and confirmed.
- One look has zero available items => unpublished/fallback.
- Uploaded personal photo => no public URL, expires/deletes, not logged in PostHog/GlitchTip.
- Similarity has no good matches => honest empty state and manual category search.
- Cropped dress photo returns shoes only => test false-positive/candidate filtering.
- Cross-retailer collection => shipping eligibility by ShopSure; no seller contact leaked.
- Accessibility => non-hotspot list alternate interaction, labels and high-contrast controls.
