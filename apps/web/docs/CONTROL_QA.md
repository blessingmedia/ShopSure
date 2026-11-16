# Control verification

## Final results

- All 113 unit tests passed; production build passed on Vite 6.4.6.
- Full dependency audit: zero vulnerabilities, including development packages.
- 38 distinct browser scenarios passed across targeted confirmation/regression runs. This is an aggregate, not one uninterrupted 38-test run.
- All eight Control screens passed layout and axe checks at 1440x900, 768x1024 and 390x844 in light/dark: 48 screen checks plus an axe check on the mobile selected-record dialog. Final visual confirmation passed both selected tests.
- No lint or standalone typecheck script is configured. Vite provides compile validation. Existing main-bundle size and ignored React Compiler directive warnings remain; Control is lazy-loaded.

## Covered journeys

Control coverage includes unsigned/expired/unauthorized entry, invalid-route recovery, protected final-owner access, pending/accepted invitations, actual new Admin Operations actions, denied Admin Control entry, live suspension/reactivation, role review and old-session invalidation, actual audit CSV export, review history and stale-scope protection, configuration validation/version checks, customer checkout pause, and explicitly labeled monitoring fixtures.

Configured categories/currency/review targets were checked in Customer, Studio and Operations. Preferences, light/dark/system, logout, tablet expansion, persisted rail collapse, short-desktop scrolling, mobile drawer/detail sheets, keyboard search, increased root text size and reduced motion were exercised. Regression coverage includes customer journeys, retailer Studio, Operations, Collect receive/store/verify/release, and repeat Courier orders/credential recovery.

Browser testing exposed and corrected label associations, icon-only search naming, CSV helper usage, new Admin authorization, mobile sheet spacing and matrix label compression. Courier tests now wait for persisted acknowledgement before reload and reauthenticate after shared-session signout. Opaque QR frames are excluded from browser fixture localStorage initialization. Restarting the stale development server applied the installed Tailwind configuration correctly. A fresh DevTools Control entry check reported no console errors or warnings.

## ReUI checks and evidence

Two local self-check rounds are recorded in verification/control/reui-check-*. C1/C3 are clean. C2 retains two existing shopping/theme timings: App.jsx cart flight (0.78 seconds) and styles.css motion-fast (160ms). C4 flags retained native controls, existing Framer Motion and real expiry/audit clocks; file comments explain these contracts. Installed overlay motion remains owned by its primitive; custom indicators respect reduced motion. OAuth is authorized, but live ReUI MCP tools/checklist were unavailable in this session. The installed local checklist and documented registry were used.

verification/control contains the 48 screen captures, mobile navigation, selected records, invitation/role/destructive confirmations, validation errors, tablet navigation and explicit demo incident evidence. Its references folder contains all eight approved source images. Local traces/reports/runtime data are ignored; only deliberate screenshots are committed.

## Limits

This remains a browser demo. Production needs trusted identity/session APIs, server-enforced grants, invitation delivery/acceptance, append-only audit storage, configuration concurrency enforcement and a real monitoring adapter. Google configuration is prepared for later connection; Google login is not active.
