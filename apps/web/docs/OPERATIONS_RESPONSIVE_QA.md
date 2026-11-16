# Operations responsive QA

Responsive behavior is implemented in the isolated `src/operations/operations.css` stylesheet. Desktop uses a 236px sidebar, multi-column overview, partner master/detail and semantic data tables. At narrower widths the sidebar becomes a keyboard-accessible modal drawer. Mobile uses record cards, stacked reports, a compact header/search sheet and full-screen dialogs. Retailer review actions stay available in the detail view. The marketplace phone shell and bottom navigation do not appear in Operations.

## Browser viewport sweep

The Operations Playwright test renders all nine areas at each of these actual viewport sizes at normal browser scale:

| Viewport | Purpose |
| --- | --- |
| 320 × 720 | Narrow mobile |
| 360 × 800 | Mobile |
| 375 × 667 | Short mobile |
| 390 × 844 | Mobile detail/navigation |
| 412 × 915 | Large mobile |
| 768 × 1024 | Portrait tablet |
| 1024 × 768 | Landscape tablet |
| 1280 × 800 | Compact desktop |
| 1440 × 900 | Primary reference proportions |
| 1920 × 1080 | Large desktop |

The test asserts `scrollWidth <= clientWidth + 1` on the workspace at every area/viewport combination. It also exercises the mobile navigation drawer and captures actual screenshots under `docs/verification/operations/`.

Native dialogs contain focus and close with Escape. Search has arrow/Enter navigation; table sorting has a mobile select control. Reduced-motion CSS disables optional transitions. Desktop/tablet layouts and the 320px mobile screenshot were visually inspected during refinement. Automated axe checks and their final results are recorded in `OPERATIONS_E2E_RESULTS.md`; passing automated checks is not a claim of complete WCAG certification.
