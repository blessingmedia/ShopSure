# Control verification

The implementation is verified against the approved references and the actual
shared demo records; counts and live-service health are not fabricated.

## Executed

- Production build passed. Existing main-bundle warning remains; installed
  DataGrid's React Compiler directives are harmless on the current Vite/React 18
  build and are reported as ignored. Control is lazy-loaded.
- All 108 unit tests passed during the first integrated build.
- Runtime dependency audit: zero vulnerabilities.
- Control browser layout/accessibility sweep: all eight screens at 1440×900,
  768×1024 and 390×844 in light/dark, 48 axe checks, plus mobile drawer, keyboard
  search, short-desktop scroll, collapsed rail and increased root text size.
- Administrator browser flow: pending invitation, explicit demo acceptance,
  newly invited Operations entry, denied Admin access to Control, live suspension
  and reactivation, reviewed role change, invalidated old session and CSV export.

Further scenario and regression results are recorded below as verification
finishes. No lint or standalone typecheck command is configured in this project.

## Evidence

`verification/control` contains screenshots named by screen, theme and viewport,
plus mobile navigation, destructive confirmation and configuration error states.
`references` contains the eight original approved designs for comparison.

Initial browser runs exposed field-label association problems, icon-only search
naming and the wrong CSV helper contract. Those defects were corrected before
the successful scenarios listed above. Test traces remain in ignored local
Playwright output directories; committed screenshots are deliberate evidence.

Configuration/review/health/settings browser journey passed: paused checkout is
blocked in the customer workspace, invalid age is rejected, valid policy persists,
change requests resolve with history, demo incidents are clearly labeled and
can be switched off, and dark/system themes and profile preferences survive
refresh. All 112 unit tests now pass, including privileged-invitation isolation,
unknown/failed/partial monitoring signals, active-category migration protection
and configured retailer age. The permission review also tightened stale-role
checks and preserves governance during the existing catalog reset fixture.
