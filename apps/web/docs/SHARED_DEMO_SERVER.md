# Shared local demo data

## Why matching pickup codes failed

Chrome, Edge and isolated previews have independent IndexedDB databases and BroadcastChannels, even at the same URL. Independent sample runs reused human references such as PB-0006 with different internal batch IDs and credentials. Same-browser tests did not reproduce that separation.

## Current behavior

The Vite dev/preview server exposes `/_shopsure/demo-state`. Every connected browser uses one server-backed snapshot. The first browser to initialize the empty server imports its existing snapshot. Other browsers adopt that canonical dataset; their original browser-only snapshot is retained in IndexedDB under `snapshots/pre-shared-backup`. Existing datasets are not silently merged because matching order references can describe different reservations and receipts.

The shared snapshot persists at `.local-demo/shared-state.json`, excluded from source control and Vite's file watcher. Reload Courier first to import its current order, then reload Retailer and reopen the collection from All orders. Use the retailer's newly displayed short code.

Roles and screens remain tab-local. No workflow control switches role. Browser snapshots remain available as offline reading caches. Server writes require a matching revision; a concurrent update causes the domain operation to be reapplied to the latest snapshot or rejected by its existing state/ownership checks. Old pickup codes, duplicate acknowledgments and finalized handoff cancellation retain their existing checks.

Browsers poll for shared changes every 1.5 seconds while visible, with same-profile BroadcastChannel and focus refresh for quicker updates. This is a local demo transport, not a production authentication/API implementation. A static host without this endpoint retains the standalone browser-only prototype behavior.

## Test isolation

Browser tests receive a unique test workspace through `tests/browser/fixtures/shared-demo.js`. These workspaces live in server memory and never write the user's shared snapshot. Additional browser contexts use the same test namespace only when intentionally testing collaboration. The visual-review script also uses a test namespace.

## Verification

- Reproduced the original failure with independent browser profiles before the change.
- Actual Chrome courier and Edge retailer: read the retailer short code, verify goods, withdraw, rotate credential, retry, acknowledge and reload both roles successfully.
- Six targeted browser scenarios passed: independent-browser handoff/retry, two parallel-tab modes, pending withdrawal retry, repeated demos and expired-code renewal.
- 65 domain/transport tests passed, including revision conflicts, persistence across store recreation, namespace isolation and rejected malformed/cross-origin writes.
- Production build passed; existing main-bundle size advisory remains.

Screenshots: `docs/verification/cross-browser-courier.png` and `docs/verification/cross-browser-retailer.png`.
