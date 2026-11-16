# SmartHandoff in parallel tabs

Retailer and courier remain independent actors. No handoff control switches profiles or workspaces.

1. Retailer marks the order ready and displays its pickup QR or short code.
2. Courier verifies that code, inspects the goods and confirms receipt.
3. Retailer collection updates live from QR to **Confirm handover**.
4. Retailer confirms. Both tabs show completion and the same receipt.
5. Courier continues to hub drop-off in the courier tab.

The courier waiting state says which party acts next. The retailer confirmation stays at the top; supporting details remain collapsible.

Shared collection state uses the local demo server, with IndexedDB caches, BroadcastChannel, polling and focus refresh. See SHARED_DEMO_SERVER.md for migration and test isolation. Each existing tab captures its own demo session and workspace in sessionStorage, so selecting another profile elsewhere or refreshing either tab does not replace its identity. Legacy local sessions remain available as the initial profile for a new tab; they cannot overwrite an established tab session.

The parallel-tab regression verifies real short-code entry, both confirmations, live state updates, role persistence through reload, and absence of role-switch controls. It runs with BroadcastChannel and with focus fallback.

Previous demo role-switch controls and instructions have been removed. No existing order, receipt or inventory is reset.

Verification: 62 domain tests passed; 8 courier/repeat browser scenarios passed; both dedicated parallel-tab scenarios passed after isolating the saved courier screen. Build passed. The parallel cases use the retailer's actual short code, not the generated-code shortcut.

Screenshots: verification/parallel-retailer-confirm.png, verification/parallel-courier-waiting.png, verification/parallel-retailer-complete.png and verification/parallel-courier-complete.png.

## Retry a pending courier confirmation

Use **Cancel handoff** in the courier assignment's Next action card or handoff screen, then **Cancel and retry**. This withdraws only the pending courier confirmation. The same batch stays assigned, reserved stock stays held and a fresh pickup credential appears in the retailer tab. Match the batch reference, copy its new short pickup code, and use **Enter code manually** in Courier. Old codes are invalidated. A retailer-confirmed receipt cannot be undone with this action.

The audit records COURIER_CONFIRMATION_WITHDRAWN. Quantity checks and the two-party confirmation must be repeated. A completed courier confirmation no longer makes every SmartHandoff progress step appear complete while the retailer is still pending.

Verification includes two new domain regressions for withdrawal, authorization, stock preservation, idempotent retry and rejection after finalization, plus a parallel-tab browser regression that rejects the old short code and completes the same batch with the refreshed retailer code.
