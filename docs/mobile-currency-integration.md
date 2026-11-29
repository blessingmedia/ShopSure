# Unified display currency — integration checkpoint

Remote frontend baseline: 090015ccce211978fe177907f061e4b4f71b3b05. Engineering inspected read-only at 014302c23c13c4896d100bb65576d86894b26e50 and deploy/production-demo at af8cdf9784f50661ce4a921edbc7a000fd3d9ab9. No published FX endpoint or response schema was found. Existing catalogue/cart values and checkout quotes are USD minor units. This checkpoint defines only a normalized UI model and injectable reader, not a wire contract. Production has no rate reader: USD remains active and ZiG cannot be selected. Do not wire an invented endpoint.

One provider above the navigation holds device preference, a shared versioned rate, deduplicated refresh, expiry and foreground refresh; a failed source preserves a last rate only when the adapter explicitly permits it. Rate is memory-only pending a server cache policy; no fixture fallback or persistent rate cache in production. ZiG amounts are always display estimates. The selector does not mutate product, cart, checkout or order data. Historical amounts and signed quotes retain canonical USD. Retailer base prices remain USD; customer-facing price and analytics require published authoritative fields.

Integration gate: Codex must publish public effective rate path/schema, decimal representation, version, validity and offline rules, display and payment eligibility, checkout request and quote/receipt currency/minor-unit semantics, order snapshot fields, retailer authorized pricing preview and rounding policy. The future adapter maps confirmed data into the existing provider. Do not enable real ZiG quotation before signed backend quote support. No backend or production settings changed. Source checkpoint; tests and fixture lab follow.


## Explicit browser fixture lab

Stop the old Metro server (Ctrl+C in the UI worktree only), then run `node apps/mobile/scripts/screen-lab.mjs start-currency-lab` and open http://localhost:8082/screen-lab. Open Shop, tap Display currency, choose ZiG, and use the Screen Lab controls to change simulated rate versions. The fixture source requires web + __DEV__ + both explicit lab flags + no API or exact loopback API. It is not loaded by native resolution; production web builds cannot enable it. Fixture scenario and display preference use separate localStorage keys. No fixture exchange-rate fallback is available for any real API origin.

The API-connected browser suite uses the same native UI and intercepts only existing API routes. It exercises the four widths in both color schemes, initial USD vs ZiG screenshots, updated/manual/stale rates, source failure, unavailable rates, preference reload, authenticated bag, original historical USD totals and signed USD quote expiry/reconfirmation. The server fixture models the EXISTING USD quote contract; no speculative ZWG quote schema is invented. Browser results are pending. Live retailer base price is USD; no conversion of private settlement balances or invented customer price is implemented.


## Published retailer preview

For an active product, Studio now reads its public product detail once when managed and shows the authoritative USD customer-facing price separately from the private USD base. The shared selected currency can display an equivalent estimate; no markup inference, draft quotation, or settlement calculation. Refresh is read-only, and the retailer test asserts the base stays unchanged. The formatter unit tests use the repository's existing .test.tsx discovery pattern. The first shared-provider checkpoint passed native typecheck, lint, existing tests and Android export in hosted CI. Latest fixture and retailer verification remains pending.
