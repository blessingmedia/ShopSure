# ShopSure event taxonomy — draft for PostHog and GlitchTip

**Status: proposal; validate all names and properties against actual instrumentation.**

| Event | Authoritative emitter | Trigger | Suggested safe props | Pitfall |
|---|---|---|---|---|
| `app_opened` | Android client | App moves active | session ID, app version, channel | Cannot treat background wake as active shopping session |
| `onboarding_interest_selected` | Client | User confirms categories | preference category IDs only | Opt-out and delete controls required |
| `feed_loaded` | Client + correlated API | Valid response rendered | feed type, ranked version, API timing bucket, item count | Not a verified product impression |
| `product_impression` | Client | Product visible per agreed threshold | product ID, session opaque ID, slot, rank, feed version | Dedupe; don't emit merely because API returned item |
| `product_opened` | Client | User opens detail | product ID, source surface | Do not log user email or retailer private contact |
| `product_added_to_cart` | Server-confirmed client action | Cart mutation succeeded | product ID, quantity, result | UI tap may fail; differentiate requested vs succeeded |
| `checkout_started` | Client | Checkout begins | cart count, currency enum | Do not log card data, phone number or names |
| `payment_verified` | Backend | Verified Paynow status | order pseudonym, currency, known payment state | Not triggered by customer success animation |
| `order_created` | Backend | DB commits order | order pseudonym, experiment group if allowed | Must be idempotent, audit source of truth |
| `visual_search_submitted` | Client | User consents and requests match | source camera/gallery, result count bucket | **No raw image, image URL or EXIF** |
| `look_opened` | Client | Lookboard viewed | look ID, item count | Must distinguish look click from actual cart |
| `personalization_disabled` | Client and backend | Setting saved | mode, success/failure | Future ranking may not use behavior for opted-out user |

**GlitchTip:** capture exception type, release build, route name, request correlation ID, sanitized backend error. Strip PII, customer photos, tokens and payment payloads from stack breadcrumbs/log context. Choose alerting thresholds after baseline measurement. Document data retention, opt-in, privacy notice and event vendor regional processing requirements.
