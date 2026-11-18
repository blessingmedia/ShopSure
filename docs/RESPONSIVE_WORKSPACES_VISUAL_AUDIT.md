# Responsive Operations and Control review

18 November 2026. These remain the existing approved responsive React workspaces;
no native imitation, framework replacement or dashboard rewrite was introduced.
Browser data is an isolated local development fixture, separate from phone data.

Normal Me -> Developer tools -> provisioned account actions opened authorized
Operations/Control. Each of Operations' nine sections and Control's eight sections
was opened through its mobile navigation at 390 x 844. All 17 routes rendered
without page-level horizontal overflow or browser page errors. Initial captures
were visually inspected; overview and navigation were also captured in Dark,
and both overviews at desktop 1440 x 1000 in Light/Dark. This is a route/layout
review, not a claim that every administrative mutation was re-executed.

- Operations: Overview, Orders, Retailers, Shipments, Pickup Centres,
  Invitations, Support, Reports and Settings.
- Control: Platform Overview, Administrators, Roles & Permissions,
  Configuration, Audit Logs, System Health, Access Reviews and Settings.

The narrow Operations toolbar compressed three filters plus Export until labels
were clipped. The existing toolbar now wraps selects onto readable rows and
keeps Export content-sized. No component geometry, domain action or desktop
navigation was replaced. Orders/Shipments/Support/Reports captures were refreshed;
readable widths and no page overflow were rechecked. Long option labels remain
available in each native select menu.

Evidence: `verification/responsive-workspaces/operations/` and `control/`.
Dark navigation/desktop captures confirm the glossy official brand asset remains
in both workspaces. Native uses the same approved dark artwork via BrandLogo.
113 web tests and C1-C4 pass. Production build passes (2,489 modules), with existing ReUI module-directive
and main-chunk-size warnings. No runtime page error was observed.
Physical Samsung checks also passed for both native launchers: open configured
web URL, see restricted access before the proper separate browser demo session,
choose the provisioned Admin or Superadmin through normal UI, inspect the
authorized workspace, then close back to its native launcher. Control correctly
denied the Operations Admin session. Browser auth is not native SSO.

`WebBrowser.openBrowserAsync(url, { createTask: false })` fixes the observed return
to Expo Go Home under the SDK's default separate task. TypeScript/lint, C1-C4
and final Android export pass after this change. Phone evidence in each directory:
`native-launch-phone.png`, `native-authorized-phone.png`; Operations also has
`native-orders-phone.png`, Control `native-return-phone.png`. These browser
screenshots are not evidence of native-rendered dashboard content.
