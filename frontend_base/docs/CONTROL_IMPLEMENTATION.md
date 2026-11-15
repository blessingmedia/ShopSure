# ShopSure Control

`/control` is a lazy-loaded Superadmin workspace with eight pages: overview,
administrators, roles, configuration, audit, health, access reviews and settings.
Choose Platform Oversight in Partner & staff demo (`/?controlLogin=1`). Entry
opens a user-initiated tab; navigation and deep links remain in that tab. Blocked
popups have a same-tab link. Admins use `/operations`; access is not inherited.

## Structure

- `src/control/domain.js`: deterministic governance actions and selectors.
- `src/domain/platformAccess.js`: shared demo-grant checks.
- `src/control/ControlWorkspace.jsx`: route, responsive rail/drawer, search,
  notifications, mutation feedback and shared context.
- `AccessPages.jsx`: administrators, role reviews and access reviews.
- `GovernancePages.jsx`: overview, configuration, audit, health and preferences.
- `ControlUI.jsx`: installed ReUI/shadcn compositions and mobile record cards.
- `monitoring.js`: disconnected/provider/explicit-fixture adapter.

The canonical CatalogProvider snapshot owns governance metadata under `control`.
It extends existing profile identities, retains staff assignments and uses the
existing `operations.invitations` collection. Accepted invitations provide new
demo identities; `control.accounts` stores grant overrides rather than a second
independent user database. Shared persistence serializes writes, checks revision
conflicts and propagates changes through BroadcastChannel and server polling.

## Effective policies

Marketplace pause blocks new checkout, reservation and SmartHandoff order
creation. Existing fulfillment stays available. Categories constrain customer
catalog visibility and retailer listing choices/saves; removing any non-archived
listing's category is blocked. Vintage can be enabled as an unused category.
Default currency affects shoppers without a personal preference; conversions
remain illustrative and accounting stays USD. Minimum age changes retailer
application validation. Review target appears in Operations retailer approvals.
Invitation expiry applies to Control invitations and resends. Platform update
notifications use recorded configuration events. Approval and custody
verification are protected policies; the pilot corridor is read-only until an
approved route extension exists.

## UI and ReUI

Reused installed Button/Badge and added Card, Input, Skeleton, Dialog,
AlertDialog and ReUI DataGrid with its registry pagination example. Native
controls retain the project's accessible browser-choice contract. Radix dialogs
own focus, Escape and layering; destructive decisions use AlertDialog.

Registry examples: https://reui.io/docs/components/radix/data-grid and
https://reui.io/docs/components/radix/badge . Codex ReUI OAuth is authorized;
ReUI MCP tools were not exposed in this session, so the documented shadcn registry
fallback was used. No remote installer was rerun. Generated Tailwind 4 utility
syntax was translated to equivalent Tailwind 3 syntax, retaining primitive
dimensions and motion. Shared HSL tokens remain authoritative.

Light/dark/system use the existing ThemeProvider, including device preference
changes. Personal name/timezone/date/notification preferences persist separately
from versioned platform configuration. Reduced-motion rules cover custom
indicators and overlays. No page-wide entrance or table-row stagger is used.

## Backend transition

All authorization, invitations and audits are browser-demo behavior. Production
requires server-authoritative identity/session validation, role/scoped grants,
authenticated invitation acceptance and real delivery, concurrency-controlled
configuration APIs, append-only audit storage and a trusted monitoring adapter.
Monitoring defaults to unknown; fixture mode is explicitly labeled. No live
uptime, payment connection, Google authentication or email delivery is claimed.

The original request and eight reference images are backed up in
`CONTROL_SPEC.md` and `verification/control/references`.

## Final integration details

Selected Administrator, Audit and Access Review records use full-screen Radix detail sheets on mobile and inline detail panels on desktop. The rail scrolls independently on short screens; tablet expansion and persisted collapse remain operable. Shared pending-state guards prevent conflicting confirmation/preferences submissions.

The installed tailwindcss-animate plugin enables the registry's original 100ms overlay animations on Tailwind 3. Permission matrix columns scroll inside their own region without widening the page. Vite was patched to 6.4.6 to remove the development-server advisory; the full dependency audit is clean. Final verification and retained ReUI exceptions are recorded in CONTROL_QA.md.
