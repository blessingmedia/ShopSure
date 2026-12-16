# ShopSure USD to ZiG pricing

## Client integration

Read `GET /api/exchange-rate` on entry to the catalogue and when revalidating pricing. The API returns:

| Field | Contract |
| --- | --- |
| `baseCurrency`, `displayCurrency` | `USD`, `ZWG` |
| `effectiveRate` | Exact decimal string with eight decimal places, or null |
| `rateVersion`, `effectiveAt` | Version UUID and ISO timestamp, or null |
| `availability` | `available`, `stale` or `unavailable` |
| `sourceFresh` | Boolean for the official source publication |
| `paymentAvailable` | False. This release candidate supports a no-money pilot only. |

Catalogue, legacy checkout preview and cart amounts stay in USD cents. Their amounts already include marketplace markup. Use `convertMinor(usdMinor, effectiveRate)` from `@shopsure/core/domain/exchange-rate.js` for ZiG estimates when available. Use its third argument `"ZWG"` for the inverse calculation. Keep the USD pricing and checkout experience available if the rate is stale, unavailable or the request fails. Remove the illustrative ZWG multiplier from any live integration. Show the selected currency as a display preference and keep payment capability independent.

The existing `POST /api/checkout/pilot/quote` accepts its original flat recipient details for USD. For a ZiG quote send `{ "currency": "ZWG", "details": { ... } }`. Use the returned `currency`, unit and line amounts, `subtotal_minor`, `shipping_minor` and `total_minor`. ZiG quotes also return `canonical_usd`, `effective_rate` and `rate_version`. The quote lasts five minutes. Send the original details, quote ID, expiry and signature with the existing idempotency key to `POST /api/checkout/pilot/confirm`. On `pilot_quote_changed` or `pilot_quote_expired`, request and display a new quote and wait for explicit customer confirmation. `pilot_zwg_unavailable` means the customer can continue with a fresh USD quote. Retry a confirmation with an uncertain response using the original idempotency key and signed fields. Display history from the order's currency and saved amounts.

## Control and synchronization

`/api/admin/exchange-rates` is a Control-origin superadmin route. GET returns settings, health and the latest 30 activations. POST `/preview` computes the candidate, and POST to the base path saves it. Both take `expectedRevision`, `mode`, `premiumPercent`, `freshnessDays` and `anomalyPercent`. For manual mode also send `manualRate` and `overrideReason`. Decimal inputs and revisions are strings. Server-side optimistic concurrency binds the preview to the exact settings and source revision. The server recalculates all rates. A conflict requires reload and a new confirmation. POST `/refresh` with `{}` requests a synchronization and shares a one-minute global cooldown with scheduled attempts. POST `/review` with `expectedRevision` approves the pending official publication. Manual mode keeps its effective rate through background sync and publication approval.

The API process schedules a check every minute. PostgreSQL claims at most one scheduled refresh per `RBZ_REFRESH_MINUTES` (default 60). Each claim tries the [official daily rates page](https://www.rbz.co.zw/index.php/13-daily-exchange-rates). On a fetch or validation failure, or when the dated table is behind the expected publication, it tries the [official RBZ homepage](https://www.rbz.co.zw/) after 250 ms, then retries the daily page after a further 750 ms if needed. Both sources use the same date and interbank USD/ZWG validation. Redirects are rejected. The actual source URL is retained with the accepted publication and through anomaly review. On 16 December 2026 the HTML tables and [official dated PDF](https://www.rbz.co.zw/documents/Exchange_Rates/2026/December/RATES_16_DECEMBER_2026.pdf) agreed on the 26.3951 mid-rate.

Freshness uses the Harare date and defaults to one missed publication day. Weekends and gazetted public holidays do not count. The included calendar covers 2026, including Munhumutapa Day. Supply any additional gazetted dates and future years through the comma-separated `RBZ_PUBLIC_HOLIDAYS` deployment setting. An outage preserves the rate and emits a system-health event. Once freshness expires, new ZiG quotes stop in either mode. The default anomaly threshold is a movement greater than 20% in either direction. A changed value for the same publication day also requires approval. Fetch attempts, successful validations, accepted source dates and activations are tracked separately. A repeated publication does not create another version.

## Precision and release

USD prices are integer cents. RBZ mids use four decimal places, the premium uses two percentage decimal places and effective rates use eight decimal places. The automatic formula therefore preserves the full product exactly. At 51.63%, the 26.3806 reference produces 40.00090378. Manual mode uses the entered rate directly. ZiG uses two minor-unit places and half-up rounding per unit and once for shipping. Multiply the rounded unit minor amount by quantity, sum line totals and add shipping. The existing pilot has no tax component. The persisted rate version and quote values are immutable in confirmed order snapshots. Expired quote records are pruned for that customer on their next ZiG quote.

The initial 51.63% premium is a proposed commercial pricing setting based on the owner's 40 ZiG per USD reference. It is not a verified live parallel-market rate. Commercial activation requires approved pricing, settlement and regulatory policy. Refunds and retailer settlements require a separately approved policy.

The feature defaults disabled via `EXCHANGE_RATES_ENABLED=false`. The isolated no-money suite also requires the existing pilot checkout and fulfilment candidates and `PAYNOW_MODE=disabled`. Migration `009_exchange_rates.sql` adds the settings singleton, append-only activation history and customer-scoped pilot quote storage. `apps/api/tools/exchange-rate-grants.sql` adds restricted runtime grants and the quote RLS policy after the runtime role exists. Migration `010_exchange_rate_pending_source.sql` retains the fetched source URL during anomaly review. Pending reviews created before this migration use the original daily URL. The older runtime does not understand fallback provenance. Before an authorized rollback to a pre-010 runtime, reconcile any outstanding fallback-source review in Control and preserve the audit record. If rollback is urgent, keep exchange-rate writes and synchronization disabled until a compatible runtime handles the review. Rehearse migrations and runtime grants in disposable PostgreSQL 18.7. Production DDL or grants require DR-195's authorized independent backup and restore, an exact revision/grant rehearsal and approval. Leave Paynow disabled.
