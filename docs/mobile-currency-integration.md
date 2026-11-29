# DR-213 mobile integration

Frontend base 3336028a9fdf17e4ef1c327faa26c6f0268c25e1; engineering contract ced7ca3b72d1e0ce536ebde6ba3c745e42a438da. Only the exact shared exchange-rate.js blob from engineering is imported, unchanged, into the frontend branch. No branch merge or backend files, migrations, policy or production configuration changed. The connector provides remote Git object operations only; local clone was blocked by DNS. A real integration worktree and browser inspection are not yet verified.

- GET /api/exchange-rate uses the existing liveRequest transport without credentials. A single existing provider validates and caches the response in memory for 60 seconds (client revalidation interval, not source freshness). Disabled/unavailable/malformed responses clear the rate. Network failure retains last known rate as estimates only, and prevents new ZiG quotes. Preference persists independently; offline cold start defaults to USD until a confirmed rate returns.
- Shared convertMinor is used for display units, rounded before quantity; signed quote and historical amounts are formatted without conversion. Original USD flat quote request retained; ZWG wrapper matches published contract. A new quote requires explicit confirmation. Uncertain confirmation preserves signed fields and idempotency key. Payment disabled.
- Existing retailer published price preview uses the shared formatter, private base stays USD.
- Local browser lab must intercept the published endpoint. Standalone Screen Lab keeps separate fixture controls. No fixture in live API builds.
- Prior browser run 46260402332 job 141341221023 failed before recorded steps; logs unavailable (404). Billing cause not independently confirmed. Commit uses skip ci to avoid repeated hosted workflows; local QA required. No claims of screenshot acceptance.

Potential integration overlap: live-api public read, live-shop order typing, live-pilot-checkout, live-screens and currency state. Navigation/root structure unchanged. Retailer Studio's published preview unchanged. Shared helper imported by exact blob SHA. No changes to engineering branch.
