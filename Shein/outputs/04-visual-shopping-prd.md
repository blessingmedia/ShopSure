# 04 — ShopSure Lens: visual shopping PRD

**Status:** Proposed — no production implementation. The current app has a 99-line colour-matching heuristic, not a visual search service.
**Owner / approver:** ShopSure product owner (scope); data protection reviewer (photo retention and consent); merchandising lead (catalogue readiness).
**Updated:** 2026-11-17.
**Sources:** `00-repo-audit.md`; `01-pattern-evidence-matrix.md`; SRC-007 (SHEIN visual-search FAQ, observed); SRC-016 (EU DSA transparency themes, design reference only) in `../research/source-register.md`; ASOS Style Match as **secondary** reporting only.
**Dependencies:** Approved catalogue with rights-cleared imagery (does not exist yet), media pipeline, private object storage with TTL, eligibility view from `03` §5.3, consent copy, moderation capacity. pgvector is a **proposal**, not an approved dependency. Search/embedding vendor decisions are open (ADR-12).
**Open questions:** §18. The blocking ones are the retention period, whether server-side embeddings are permitted at all, and who moderates uploaded images.

---

## 1. Three features, kept strictly separate

The biggest risk in this area is collapsing three different products into one vague "AI shopping" promise. They have different inputs, different failure modes and different privacy exposure.

| # | Feature | User gives | ShopSure returns | Truthful promise | Stage |
|---|---|---|---|---|---|
| **A** | **ShopSure Looks** — curated lookboards | Nothing (browses editorial) | Real approved products with variants and prices | "This outfit was styled by ShopSure from products you can buy" | P1 (`05`) |
| **B** | **ShopSure Lens** — find similar from a photo | A photo, with consent | Comparable **approved ShopSure** products, or an honest "no close match" | "Similar items in our catalogue" — **never** "the exact item" | P2 (this document) |
| **C** | **Build a Look** — complementary suggestions | One anchor product | Complements in defined slots | "Items that go with this" | P3 (`05`) |

This document specifies **B only**, and only enough of A and C to keep the boundaries clear. A and C are in `05-outfits-spec.md`.

**Non-negotiable boundary:** Lens never becomes a route to purchase from another retailer. It matches against ShopSure's own approved catalogue. There is no reverse image search of the open web, no "buy this exact item elsewhere", and no external link.

---

## 2. What exists today (verified)

| Claim | Evidence | Reality |
|---|---|---|
| "Visual search" exists in the app | `apps/mobile/app/visual-search.tsx:26-45`; `packages/core/services/visualFeatures.js:1-99` | **Yes, as an on-device heuristic.** Resize to 32×32, re-encode JPEG, decode pixels, build a 64-bin colour histogram, a 16-cell foreground grid and 8 edge accumulators |
| It is AI | `visualFeatures.js:1-2` — *"Color, foreground layout and edge texture; NOT semantic AI recognition."* | **No.** It is deterministic signal processing, and the code says so |
| Matching quality | `visualFeatures.js:68-99` — distance threshold `0.4`, relative cutoff `+0.14`, max 8 results, blank image returns `[]` | Works for colour/silhouette similarity over a bundled catalogue of ~18 products. It cannot distinguish a dress from a skirt with similar palette |
| Photos leave the device | `apps/mobile/app/visual-search.tsx:115-117` — *"Local demo matching, not AI recognition. Your photo is never uploaded."* | **They do not.** There is no upload endpoint anywhere in the repo |
| Temporary file handling | `apps/mobile/src/customer-photo.ts:37-47` deletes only `file:` URIs under the cache directory | A gallery original is never deleted (correctly — it is the user's file), but this also means "delete the photo" is only true for camera captures |
| Try-on | `apps/mobile/src/try-on-service.ts:2-17`; `apps/mobile/app/try-on.tsx:71-81` | **Not** AI try-on. A side-by-side style board, explicitly labelled |
| Catalogue readiness | `packages/core/data/catalog.js`; `apps/mobile/src/assets.ts` | Bundled stock photography, not rights-cleared per-asset product media. A production Lens needs per-asset rights and moderation, which do not exist |
| Search/embedding dependency | Static search for `pgvector`, `embedding`, `clip`, `vector` in tracked source | **Zero matches.** No embedding model, no vector index |

**Conclusion:** ShopSure has an honest, cheap, local baseline. It has no visual search *service*. This PRD specifies what a production one would require, not an upgrade of a thing that exists.

---

## 3. Public evidence, and its limits

| Observation | Source | Confidence | What it does **not** prove |
|---|---|---|---|
| Visual search is a first-class entry point beside text search, offering camera capture and gallery selection | SRC-007, SHEIN help page, accessed 2026-11-17 | **Observed** (help copy) | Nothing about the model, index or ranking |
| The help page warns about lighting, blur and framing, and tells users an item may be out of stock or unavailable | SRC-007 | **Observed** | Whether that copy reflects real failure handling or marketing |
| A major fashion retailer launched photo/screenshot matching returning visually similar items from its own catalogue | ASOS Style Match, **secondary** reporting only | **Secondary** | No first-party page retrieved; no algorithm claim |
| Retail recommendation APIs distinguish "related" (substitutes) from "complementary" (add-ons) | SRC-010, SRC-011 | **Documented** (Shopify) | Not a fashion-specific ranking model |

**Not asserted anywhere:** any competitor's embedding model, index type, dataset, accuracy figures, or latency. No benchmark numbers are reproduced.

The useful lesson is a product one, not an architectural one: **users arrive with a photo and a hope of an exact match, and the honest product is the one that tells them quickly whether it can help.** SHEIN's own help text concedes failure ("out of stock or no longer available"). ShopSure should design that concession deliberately rather than bury it.

---

## 4. Problem and users

### 4.1 The customer problem

A shopper sees a garment — in a shop window in Harare, on a friend, in a WhatsApp status, on a TV show — and wants something like it that they can actually buy and receive. Typing a description is hard: many people do not know the words ("camisole", "wide-leg", "puff sleeve"), and search vocabulary is English-first.

### 4.2 Jobs to be done

1. "Find me something like this, that I can afford and receive."
2. "Tell me honestly if you don't have it, instead of showing me random things."
3. "Don't keep my photo, and don't show me to anyone."
4. "Let me narrow it down by colour, price and size when the matches are close."

### 4.3 Who is excluded and must not be harmed

- People photographing **other people**, including children. Lens must not process faces as a matching signal.
- People photographing **themselves** who do not want body analysis. Lens must not estimate size, shape or fit from a photo.
- People on metered data. A 4 MB photo upload is a real cost; the default must be on-device or heavily compressed.

---

## 5. Scope

**In scope:** opt-in camera/gallery capture, client-side crop and compression, consent, private handling, catalogue matching, confidence labelling, manual refinement, honest failure, deletion, moderation of reported queries, measurement.

**Out of scope:** exact-item identification of branded goods, price comparison against other retailers, open-web search, virtual try-on, body measurement, size recommendation from photos, social sharing of queries, and any matching against other customers' photos.

**Explicitly prohibited:** inferring age, gender identity, ethnicity, religion, disability, pregnancy, body shape or socioeconomic status from a photo; storing face embeddings; training any model on customer photos without a separate, specific opt-in that does not exist in this scope.

---

## 6. Consent, privacy and data minimisation

### 6.1 Consent gate

Before the first photo is captured or selected, a single screen states, in plain language:

> **Search with a photo**
> We compare your photo with products in ShopSure. Your photo is not published and is not shown to retailers.
> - We use it only to find similar items.
> - It is deleted after <retention>.
> - You can delete it now or later.
> - We do not identify people or estimate your body size.
> [Continue] [Not now]

`<retention>` is an owner decision (Q-04-01). The copy must not be written until the retention is technically enforced.

Consent is recorded as `lens_consent` with a version and timestamp. Declining keeps text search and categories fully available. Consent can be withdrawn in Preferences, which deletes any retained query image and disables the entry point.

### 6.2 Data minimisation rules

| Rule | Implementation |
|---|---|
| No photo leaves the device unless server matching is enabled **and** consented | Client flag plus server-side check; no silent fallback to upload |
| Strip EXIF, GPS, device model and timestamps before any upload | Client re-encodes; server rejects any upload whose metadata block is non-empty |
| Crop to the garment region before upload | Client crop UI; server rejects images above a size cap |
| No faces as a matching signal | Server-side face detector runs **only to reject/soft-block** an image dominated by a face, not to extract features. If a face is detected, the user is asked to crop to the garment |
| No public URL | Private bucket, no CDN, signed short-lived access only for the moderation reviewer |
| No analytics payload contains image bytes, image URLs, or derived vectors | Event schema rejects them; CI lint |
| No model training | Uploads are not retained for training. There is no training pipeline in scope |
| Deletion is real | `DELETE /v1/lens/queries/{id}` removes the object and the row; a deletion receipt is returned and the customer can see it in Preferences |
| Crash reports exclude photos | GlitchTip configured to drop request bodies on the Lens endpoint; tested |

### 6.3 Prohibited inference statement

Lens returns **product** similarity only. It does not return, store or display: "this looks like you", "your size is M", "this suits your body type", "this is for women/men", or any demographic label. Category filtering uses the catalogue's own category, which the customer can override.

---

## 7. User journey

```mermaid
stateDiagram-v2
  [*] --> Entry
  Entry --> Consent: first use
  Consent --> Capture: accepted
  Consent --> Entry: declined (text search remains)
  Capture --> Crop: photo chosen
  Crop --> Prepare: crop confirmed
  Prepare --> Analyse: compressed, EXIF stripped
  Analyse --> Results: matches above threshold
  Analyse --> NoMatch: no comparable item
  Analyse --> Rejected: face/unsafe/unreadable
  Analyse --> Error: network or service failure
  Results --> Refine: colour/price/size filter
  Refine --> Results
  Results --> ProductDetail: tap item
  Results --> Delete: delete my photo
  NoMatch --> Refine: manual fallback
  Rejected --> Crop: try a different crop
  Error --> Analyse: retry
  Delete --> [*]
```

Text alternative: consent → capture → crop → prepare → analyse → results, or an honest no-match, a rejection, or a retryable error. Results can be refined, opened, or deleted.

### 7.1 Capture screen

- Two primary actions: **Take a photo** and **Choose from gallery**.
- A short line: "A single item on a plain background works best."
- A link: "Search by text instead" (always available, never hidden).
- No camera preview until permission is granted; permission denial is explained with a route to settings.

### 7.2 Crop screen

- Square or 3:4 crop with the garment centred.
- Detected face region is shown with a warning: "This looks like a person. Crop to the item you want to find."
- "Use whole photo" is available but triggers the same warning if a face is detected.
- Nothing is uploaded at this stage on the on-device path.

### 7.3 Results screen

- Header: "Similar items in ShopSure" — never "We found it".
- A confidence line per result set, not per item: **Close match**, **Similar**, or **No close match**.
- Each card carries the same eligibility rules as the feed (approved, in stock, deliverable).
- Refinement chips: category, colour family, price band, size (optional).
- "Not what you meant?" → report a bad match; this is a moderation signal, not a support ticket.
- Footer: "Delete this photo" and "How we used your photo".

---

## 8. Requirements

| ID | Requirement | Measurable acceptance |
|---|---|---|
| SS-VIS-001 | Lens is opt-in and consent is recorded before any photo is processed | Fresh install: no camera/gallery action is reachable before consent; consent row exists with version and timestamp |
| SS-VIS-002 | Declining leaves the rest of shopping intact | Decline → Discover, categories and text search all work; Lens entry shows an explanation, not an error |
| SS-VIS-003 | No photo leaves the device on the default path | Network capture during a full query on the on-device path shows zero image bytes to any host |
| SS-VIS-004 | Uploads are stripped of metadata | Server rejects any upload with non-empty EXIF/GPS; test fixture with GPS returns 422 `METADATA_PRESENT` |
| SS-VIS-005 | Uploads are size- and type-bounded | > 2 MB rejected client-side; server rejects non-JPEG/PNG/WebP and images > 4096 px |
| SS-VIS-006 | Retention is enforced | Query object is deleted at TTL; a scheduled check asserts zero objects older than TTL |
| SS-VIS-007 | Deletion is immediate and complete | `DELETE` removes object + row within 5 s; a repeat `GET` returns 404 |
| SS-VIS-008 | Results contain only eligible products | Injected unapproved/OOS/undeliverable items never appear in 1,000 sampled result sets |
| SS-VIS-009 | No exact-match claim | UI copy contains no "we found your item", brand identification, or "exact match" string; copy lint enforces it |
| SS-VIS-010 | No-match is honest and actionable | Blank/unrelated image → "No close match" + manual category/colour/price route; no fabricated results |
| SS-VIS-011 | Face-dominant images are not matched | Synthetic face fixture → rejection or crop prompt; zero product results returned |
| SS-VIS-012 | Results are refinable | Applying a colour or price filter changes the result set and is reflected in the request |
| SS-VIS-013 | Every result can become a normal product interaction | Tap → PDP with the same price and stock as the feed; no Lens-specific price |
| SS-VIS-014 | Offline and failure states are explicit | Airplane mode → "Photo search needs a connection" + "Search by text"; no spinner loop |
| SS-VIS-015 | Accessibility without the camera | Full flow usable with screen reader and without camera permission, via gallery + manual filters |
| SS-VIS-016 | Reporting a bad match is possible and recorded | Report action creates a moderation record with no photo attached in telemetry |
| SS-VIS-017 | Data cost is bounded | On-device path: zero upload bytes. Server path: upload ≤ 300 KB after compression (target to measure) |
| SS-VIS-018 | Consent withdrawal purges state | Withdraw → entry disabled, retained images deleted, `lens_consent` marked withdrawn |

---

## 9. Confidence model

Confidence is a **calibration problem**, not a label to invent. The bands are defined by score distance and must be validated against labelled examples before they are shown.

| Band | Rule (proposal) | Copy | Behaviour |
|---|---|---|---|
| Close match | Distance ≤ `t_close` and at least 3 results within the band | "Close matches" | Shown first |
| Similar | Distance ≤ `t_similar` | "Similar items" | Shown with the close band or alone |
| No close match | Best distance > `t_similar` | "We couldn't find a close match" | Show nearest items **only** under a clear "You might also like" heading, or show none |
| Rejected | Face-dominant, unreadable, or unsafe | "We couldn't use this photo" | Crop/retry |

`t_close` and `t_similar` are **not fixed in this document**. They depend on the chosen representation (section 11) and must be set from a labelled evaluation set. Until then, the on-device baseline's existing `0.4` / `+0.14` values in `packages/core/services/visualFeatures.js:76-99` are the only measured-ish numbers, and they were tuned for 18 bundled products — not for a production catalogue.

**Hard rule:** if calibration has not been done, the UI shows "Similar items" and never a percentage or a "97% match" number. Numeric confidence is prohibited until it is calibrated and honest.

---

## 10. Matching architecture: options, not a selection

| Option | How it works | Cost per query (assumption, to verify) | Privacy | Quality | Verdict |
|---|---|---|---|---|---|
| **A. On-device descriptor** (exists) | 32×32 colour/grid/edge descriptor computed on the phone; match against a small descriptor index downloaded with the catalogue | ~0 server cost; ~100–300 KB index download | **Best** — no upload at all | Low: colour and coarse layout only | Keep as the honest fallback and the offline-capable path |
| **B. Server embeddings + pgvector** (proposal) | Client uploads a compressed crop; server computes a visual embedding; nearest neighbours in PostgreSQL with `pgvector` | Model inference per query + storage; needs an index rebuild per catalogue change | Medium — requires upload, TTL, deletion | Medium–high for fashion | **Recommended P2b**, subject to privacy approval and cost measurement |
| **C. Managed vision API** | Send the crop to a third-party vision service | Per-call vendor pricing; egress; contractual data-processing terms | Weakest — third-party processing, jurisdiction questions | High | Only after a cost and privacy decision; not default |

**Why not choose now.** ADR-12 (search) is open, and there is no cost data, no labelled evaluation set and no media rights pipeline. Choosing an embedding vendor before those exist would be a guess presented as a decision.

**Recommended sequence:** A → B, with C explicitly deferred. Option A already works and costs nothing; it ships value while B is evaluated. B is the first option that can plausibly match "a photo of a dress" to a dress across a growing catalogue.

**Evaluation set required before B ships:** ≥ 200 consented or licensed query images, each labelled with acceptable and unacceptable catalogue matches by two independent reviewers, with inter-rater agreement recorded. Without it, "similar" is unfalsifiable. **This set does not exist today.**

---

## 11. Data contract

### 11.1 Query lifecycle (Option B)

```mermaid
sequenceDiagram
  participant App
  participant API
  participant Store as Private object store
  participant Mod as Moderation
  participant Match as Matcher
  App->>API: POST /v1/lens/queries (consent token, crop)
  API->>API: validate type/size, strip metadata
  API->>Mod: screen image
  alt unsafe or face-dominant
    Mod-->>API: reject(reason)
    API-->>App: 422 LENS_IMAGE_REJECTED
  else accepted
    Mod-->>API: accept
    API->>Store: put(private key, TTL)
    API->>Match: embed + nearest neighbours (eligible only)
    Match-->>API: candidate ids + distances
    API-->>App: 200 { query_id, band, items[] }
  end
  App->>API: DELETE /v1/lens/queries/{id}
  API->>Store: delete object
  API-->>App: 204
```

Text alternative: the app uploads a cropped image with a consent token. The API validates, strips metadata, screens it, stores it privately with a TTL, matches against eligible products, and returns candidates. The app deletes the query explicitly; expiry deletes it anyway.

### 11.2 Proposed tables (not applied)

```sql
CREATE TYPE lens_query_state AS ENUM ('pending','screened','matched','rejected','deleted','expired');

CREATE TABLE lens_query (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id     uuid,                     -- null for a consented guest
  session_key     text NOT NULL,            -- HMAC
  state           lens_query_state NOT NULL DEFAULT 'pending',
  object_key      text,                     -- null on the on-device path
  content_hash    text NOT NULL,            -- detects duplicate abuse, not identity
  model_version   text,
  rejection_code  text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL,
  deleted_at      timestamptz
);
CREATE INDEX lens_query_expiry_idx ON lens_query (expires_at)
  WHERE state IN ('screened','matched');

CREATE TABLE lens_match (
  query_id     uuid NOT NULL REFERENCES lens_query(id) ON DELETE CASCADE,
  product_id   uuid NOT NULL,
  distance     numeric(6,5) NOT NULL,
  band         text NOT NULL CHECK (band IN ('close','similar','far')),
  position     smallint NOT NULL,
  PRIMARY KEY (query_id, product_id)
);
```

`lens_match` is deleted with the query. It is not used to build long-term affinity; a Lens query is a search, not a declared interest.

**What is deliberately absent:** no `face_embedding`, no `body_measurements`, no `inferred_gender`, no `perceived_age`, no raw image bytes in the database (object store only), no free-text description of the photo.

### 11.3 Retention

| Data | Retention | Mechanism |
|---|---|---|
| Query image object | `min(TTL, customer deletion)`; TTL an owner decision (Q-04-01) | Object lifecycle rule **and** application delete, both tested |
| `lens_query` row | TTL + 24 h, then soft-deleted and purged | Daily purge |
| `lens_match` | Same as query | Cascade |
| Moderation record for a reported bad match | 12 months, **no image** | Stores product ids and reason only |
| Telemetry | `image_search_started/results/failed` with outcome, band, latency and counts — never image data | Event schema + CI lint |

---

## 12. API contract

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/v1/lens/queries` | Bearer or consented anonymous session | Submit a cropped image |
| `GET` | `/v1/lens/queries/{id}` | Owner session only | Poll status/results |
| `DELETE` | `/v1/lens/queries/{id}` | Owner session only | Delete image and results |
| `POST` | `/v1/lens/reports` | Owner session only | Report a bad match |
| `GET` | `/v1/lens/capabilities` | None | Whether Lens is enabled, retention days, consent version |

**Request**

```http
POST /v1/lens/queries
Content-Type: multipart/form-data; boundary=...
X-ShopSure-Session: 6f1c2a1e-...
Idempotency-Key: 9b2f...
```

| Part | Rules |
|---|---|
| `image` | JPEG/PNG/WebP, ≤ 2 MB, ≤ 4096 px, no EXIF |
| `consent` | `{ version, granted_at }` matching the current consent version |
| `filters` | Optional JSON: category, colour family, price band, size |
| `path` | `on_device` \| `server` — client declares; server verifies capability |

**200 response**

```json
{
  "query_id": "0d9a...",
  "state": "matched",
  "band": "similar",
  "retention_days": "<from GET /v1/lens/capabilities; owner decision Q-04-01>",
  "items": [
    {
      "product_id": "8a1f...",
      "distance": 0.213,
      "reason": "SIMILAR_COLOUR_AND_SILHOUETTE",
      "price": { "currency": "USD", "amount_minor": 3200 },
      "availability": { "in_stock": true, "band": "5+" }
    }
  ],
  "manual_fallback": { "category": "Women", "colour_family": "Emerald" }
}
```

> The `retention_days` value is deliberately a placeholder (SR-06). It must echo the configured TTL returned by `GET /v1/lens/capabilities`; no numeric lifetime is asserted until Q-04-01 is decided and recorded (recommended: 24 hours). The consent copy at §6.1 uses the same value.

**Errors**

| Status | Code | Meaning | Client action |
|---|---|---|---|
| 400 | `INVALID_IMAGE_TYPE` | Unsupported format | Re-pick |
| 413 | `IMAGE_TOO_LARGE` | Over cap | Compress and retry |
| 422 | `METADATA_PRESENT` | EXIF/GPS not stripped | Re-encode and retry |
| 422 | `LENS_IMAGE_REJECTED` | Face-dominant, unreadable, or unsafe | Crop prompt or manual fallback |
| 422 | `CONSENT_REQUIRED` | Missing or stale consent | Show consent screen |
| 429 | `RATE_LIMITED` | Too many queries | Back off; show manual search |
| 503 | `LENS_UNAVAILABLE` | Matcher or index down | Manual fallback; never fake results |
| 504 | `LENS_TIMEOUT` | Matcher exceeded budget | Allow one retry, then fallback |

**Role matrix.** Only the owning session or customer may read or delete a query. Staff may see a count of rejected images; a moderator reviewing a report sees the product ids and the reason, **not** the customer's image, unless a separate escalation policy is approved. Retailers have no access to Lens data at all.

---

## 13. Moderation and abuse

| Risk | Control |
|---|---|
| Illegal or abusive image upload | Pre-storage screening; reject before persisting where possible; documented escalation route; no human review of every image |
| Face/child imagery | Face-dominant detection rejects or prompts a crop; no face features extracted; reports route to a human queue |
| Image of a competitor's product used to scrape ShopSure | Rate limits, per-session quotas, duplicate `content_hash` detection |
| Memory/CPU exhaustion via huge images | Client compression plus server pixel and byte caps; decode in a bounded worker |
| Storage cost abuse | Per-session daily query cap; TTL enforced by lifecycle rule, not only by application code |
| Query image leaking through logs | Request bodies dropped for this endpoint; no image URL in any log; tested by a log-scan test |
| False accusation of a retailer via report | Reports are about a *match*, not a retailer; no retailer notification from a report |
| Consent bypass | Server checks consent version on every upload, not only at the client |

---

## 14. Accessibility and low-bandwidth behaviour

- Lens is fully usable without a camera: gallery selection is always offered as an equal action.
- Crop has non-gesture controls (zoom buttons, nudge) and described boundaries.
- Results announce: "Close match. 4 items. First item, Emerald Tailored Blazer, US$45.00, in stock."
- Colour is never the only signal for a band; text labels accompany colour.
- Data-saver mode forces the on-device path where available and shows results as text rows before thumbnails.
- On a 2G-class connection, the client warns before an upload and offers "use on-device search".

---

## 15. Measurement

| Metric | Definition | Guardrail |
|---|---|---|
| Query success rate | Queries returning ≥ 1 result in the `close` or `similar` band / all queries | Primary quality signal |
| No-match rate | Queries ending in no close match | High is acceptable if honest; investigate if > 50% |
| Result tap rate | Taps / result impressions | Primary engagement |
| Add-to-cart from Lens | Server-confirmed adds / queries | Primary outcome |
| Median time to result | Client-measured, bucketed | Target to set after baseline |
| Upload bytes per query | Server-measured | ≤ 300 KB target |
| Deletion rate | Explicit deletes / queries | Monitor; low is not automatically good |
| Rejection rate | Face/unsafe/unreadable / queries | Monitor for abuse and for over-blocking |
| Report rate | Bad-match reports / queries | Must not rise after a model change |

Segments: on-device vs server path, device class, connection type, town.

**Prohibited metric:** "photos analysed" as a success metric. More uploads is not more value.

---

## 16. Rollout

| Phase | What ships | Gate |
|---|---|---|
| **V0** | Current on-device heuristic, honestly labelled, with consent screen and deletion copy fixed | Consent and copy tests pass |
| **V1** | Catalogue media rights + moderation state; Lens only matches rights-cleared, approved images | 100% of matched products have rights and approval |
| **V2** | Server embedding path behind a flag, one town, consented users only | Privacy review, TTL deletion proven, evaluation set ≥ 200 labelled pairs |
| **V3** | Calibrated confidence bands and refinements | Calibration report reviewed; no numeric confidence until then |
| **V4** | Wider rollout | Guardrails stable for 14 days |

Kill switch: disable the Lens entry point and return `LENS_UNAVAILABLE` for uploads; on-device search may remain if it was never dependent on the service.

---

## 17. Assumptions

1. Catalogue images will have per-asset rights and moderation before Lens can match them. Today they do not.
2. Object storage can enforce a lifecycle TTL independently of application code.
3. A face detector can run as a rejection gate without storing biometric data. This must be confirmed with the data protection reviewer; if it cannot, the face gate must be replaced by a manual crop requirement.
4. The on-device path remains available on low-end Android without a model download.
5. Upload cost is acceptable only after measurement; no cost figure is asserted here.

---

## 18. Open questions and decisions

| ID | Question | Options | Recommendation |
|---|---|---|---|
| Q-04-01 | Query image retention | 1 hour / 24 hours / 7 days | **24 hours**, with immediate manual delete |
| Q-04-02 | May a face detector run as a rejection gate? | yes, no biometric storage / require manual crop / no detection | yes as a gate only, confirmed by privacy review |
| Q-04-03 | Server embeddings in P2b? | yes with pgvector / defer / never | yes, subject to evaluation set and cost |
| Q-04-04 | Managed vision API | allowed / never | defer; not default |
| Q-04-05 | Who moderates reports? | ShopSure trust team / outsourced / automated only | ShopSure trust team, reports only |
| Q-04-06 | Is a numeric confidence score ever shown? | never / only after calibration | only after calibration; default never |
| Q-04-07 | Guest use of Lens | allowed with consent / sign-in required | allowed with consent; no account needed to search |
| D-04-01 | Approve Option A → B sequence | approve / reject | approve |
| D-04-02 | Approve the consent copy direction (final wording later) | approve / amend | approve direction |

---

## 19. Test cases

| # | Test | Expected |
|---|---|---|
| T-04-01 | Fresh install opens Lens | Consent screen appears; no camera/gallery call is made |
| T-04-02 | Decline consent | Entry shows explanation; Discover, search and categories unaffected |
| T-04-03 | Photo with GPS EXIF uploaded | 422 `METADATA_PRESENT`; no object stored |
| T-04-04 | 6 MB photo | Client compresses; if still over cap, 413 with a clear message |
| T-04-05 | Blank wall photo | "No close match" + manual fallback; zero fabricated results |
| T-04-06 | Face-dominant photo | Rejection or crop prompt; zero product results |
| T-04-07 | Dress photo returns shoes only | Candidate filter by category prevents it; test asserts ≥ 1 garment or a no-match |
| T-04-08 | Unapproved SKU would rank first | It is excluded; next eligible item is shown |
| T-04-09 | Out-of-stock variant | Card shows unavailable; cannot be added |
| T-04-10 | Result price vs PDP price | Identical at the same instant |
| T-04-11 | Delete after results | 204; object gone; repeat GET 404 |
| T-04-12 | TTL expiry | Object deleted by the lifecycle rule; purge job reports zero stale |
| T-04-13 | Airplane mode | Explicit offline state + text-search route; no spinner loop |
| T-04-14 | Matcher 503 | Fallback to manual filters; no cached fake results |
| T-04-15 | Cross-session query read | 403; no data |
| T-04-16 | 100 queries in an hour | 429 after the cap; manual search still works |
| T-04-17 | Consent withdrawn mid-session | Upload blocked; retained images deleted |
| T-04-18 | TalkBack with camera denied | Gallery path, crop and results fully operable |
| T-04-19 | Telemetry scan | No image bytes, URLs, vectors or EXIF in any event |
| T-04-20 | Report a bad match | Moderation record created with product ids only; no image stored |

---

## 20. Traceability

`SS-VIS-001`–`018` map into `10-acceptance-matrix.md`. The matrix row `SS-VIS-001` in the pack template ("Search by photo — private temporary upload + similar catalog lookup") is satisfied by §6, §11 and §12; status remains **Spec pending**.

---

**Files written in this stage:** `Shein/outputs/04-visual-shopping-prd.md`.
**Next:** `05-outfits-spec.md` (curated looks and complementary matching).
