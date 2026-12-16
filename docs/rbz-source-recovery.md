# RBZ exchange-rate recovery

## 2 December 2026, Harare

The scheduled ShopSure fetch requests the [RBZ daily interbank HTML page](https://www.rbz.co.zw/index.php/13-daily-exchange-rates). During the Investor Control demo, the API host received HTTP 302 redirects to a Radware verification host. The importer rejected the off-site redirect and correctly marked the source stale. The same HTML URL intermittently returned usable data on the workstation.

The [official 2 December PDF](https://www.rbz.co.zw/documents/Exchange_Rates/2026/December/RATES_2_DECEMBER_2026.pdf) returned HTTP 200. Its USD row reported bid 25.8987, ask 27.2269 and mid 26.5628. The downloaded PDF's SHA-256 was `09c452c2ced1c7d3db2458291a56cf0a0ee8b9d86300949f2b557780209b9663`.

A one-time operator import supplied the verified PDF publication to the existing synchronization transaction. Investor V1 accepted the publication and activated a new rate version at `2026-12-02T09:03:45.236Z`. The public API returned `availability: available`, `sourceFresh: true` and an effective rate of 40.27717364 ZiG per USD with the approved 51.63% premium. The new version ID was `7c9e1209-dd17-4c45-9b9c-09aaa0ef7133`. Paynow remained disabled. This recovery did not change the scheduled HTML fetcher.

The demo's Control Settings page served the supplied `index-BLDbsgJj.js` bundle from Cloudflare deployment `c29fc0e3` on `shopsure-investor-control`.

After the V2 rollout resumed, the same verified publication was imported into the isolated Investor V2 database. The V2 API reported `sourceFresh: true` and 40.27717364 ZiG per USD at `2026-12-02T09:20:22.175Z`, with independent rate version `5ea79591-10da-4c42-9369-22221815b1c7` and payments disabled.

A later read-only check from inside the running V2 API container reproduced the HTML entry point's HTTP 302 to `validate.perfdrive.com`. The official dated PDF returned HTTP 200 directly from RBZ, with `application/pdf` and the same SHA-256 as the verified download above. The running API can reach that publication. An approved way to discover the latest dated PDF is still needed before it can serve as an automatic fallback.

## Permanent fix

1. Confirm a supported publication discovery path for the official PDFs or an equivalent RBZ-published source. Verify access from the deployed API host across multiple publication dates before wiring it into the scheduler.
2. Retain the HTML importer and add a bounded fallback to an approved RBZ source. Use fixed HTTPS authority checks, reject off-site redirects, and validate the publication date, interbank USD row, bid/mid/ask ordering, freshness and anomaly checks before saving. Record the source URL and publication date used. Preserve a manual override and historical order snapshots.
3. Rehearse a challenge redirect followed by a valid official fallback, malformed values, stale publications, source outages and manual override protection. Verify a scheduled run and Control's **Refresh now** on the actual API host. Confirm the new rate version reaches Android catalogue, Bag and Studio through the shared API. Verify the stale state remains truthful when neither source supplies a valid publication.

## 16 December candidate - dated publication fallback

The [RBZ exchange-rate archive](https://www.rbz.co.zw/index.php/research/markets/exchange-rates) links to monthly publication lists. The [December list](https://www.rbz.co.zw/index.php/research/markets/exchange-rates/13-daily-exchange-rates/1682-november-2027) links dated PDFs, including unpadded days 1 and 2, and the 15 and 16 December publications. Its article slug does not reflect the publication month. The [16 December PDF](https://www.rbz.co.zw/documents/Exchange_Rates/2026/December/RATES_16_DECEMBER_2026.pdf) gives an official USD/ZWG mid of 26.3951. Its bid was 25.8672 and its ask was 26.9230.

When the existing HTML sources cannot supply the current publication, try at most two newer weekday PDF paths in a four-day Harare lookback. Construct the path on RBZ's fixed HTTPS host from the publication date. Advance to an earlier candidate on HTTP 404 only. Reject redirects and cap the body and extraction output. The API image uses Poppler to extract the first page with a subprocess time limit. Require an exact date match, the interbank and ZWG headings, USD as the first and only USD row, a unit USD base and a correctly rounded bid/ask midpoint. Keep the best validated HTML source on fallback failure. Existing freshness, anomaly review, manual overrides and order snapshots still apply.

The parser accepted first-page text extracted by PyMuPDF from the actual 15 and 16 December PDF files. The production Poppler command and source availability from the isolated API container still require qualification.
