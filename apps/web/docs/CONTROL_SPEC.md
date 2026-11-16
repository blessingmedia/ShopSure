# SHOPSURE CONTROL — FINAL FRONTEND IMPLEMENTATION
## Superadmin Workspace · Premium SaaS UX · ReUI · Motion · Platform Governance

You are the Principal React Engineer, Product Designer, Motion Designer and Quality Engineer responsible for completing ShopSure's final major frontend workspace.

**Your mission:** Implement ShopSure Control, the Superadmin workspace, inside the existing ShopSure prototype.

The result must closely reproduce our eight approved reference designs while providing genuinely functional administrative controls, intuitive user journeys, polished interactions, reliable shared state and exceptional desktop/mobile usability.

Treat this as work for an ambitious fashion-commerce startup preparing to demonstrate its entire platform to stakeholders.

Do not produce another static prototype.

Do not stop at generating components.

**Build → interact → inspect → identify flaws → improve → retest.**

Continue this cycle until the scoped functionality and quality gates are satisfied.

---

## 1. EXISTING REPOSITORY

Project:

`C:\Users\User\Documents\aiDo\ShopSure`

Frontend:

`C:\Users\User\Documents\aiDo\ShopSure\frontend_base`

Existing workspaces:

- Customer — green mobile marketplace
- Retailer Studio — blue merchant workspace
- ShopSure Courier — delivery operations
- ShopSure Collect — Collection Centre operations
- ShopSure Operations — Admin workspace
- ShopSure Control — Superadmin workspace to implement

The current frontend already contains established typography, iconography, themes, routing, animations, domain services and shared state.

The Operations workspace recently received a successful ReUI-powered visual refresh.

**Do not rebuild these foundations.**

### First actions

1. Inspect Git status, branches and recent commits.
2. Verify that the latest completed work is present.
3. Read AGENTS.md and existing project architecture instructions.
4. Inspect the Operations workspace and shared UI components.
5. Identify the existing role/permission and configuration models.
6. Inspect the eight approved Superadmin references.
7. Identify gaps between the references and the existing system.

The latest previously reported main commit was `275e388`, but inspect actual Git history rather than assuming that is still HEAD.

Preserve all existing committed and uncommitted work.

Use the repository's normal feature-branch and merge workflow. Integrate into main only after verification and without overwriting unrelated changes.

---

## 2. DESIGN SYSTEM — EXACT CONTINUITY

The user has approved eight ShopSure Control reference screens:

1. Platform Overview
2. Administrators
3. Roles & Permissions
4. Platform Configuration
5. Audit Logs
6. System Health
7. Access Reviews
8. Settings

Use the supplied images as the visual source of truth.

If the images are not accessible in your environment, identify the missing references explicitly.

### ReUI and installed design skills

ReUI MCP has previously been registered and authorized.

Inspect the currently available MCP connections and installed design skills.

Use ReUI components and available design guidance where these genuinely improve the implementation.

Reuse existing ReUI components, design tokens and established UI patterns before introducing new components.

Do not reinstall working dependencies or execute remote installation scripts unnecessarily.

Do not introduce another competing component library.

### Identity

Keep:

- Official ShopSure green logo
- Emerald `#006B3E`
- Warm ivory `#F8F9F7`
- Soft mint `#EAF5ED`
- Charcoal `#17211C`
- Existing typography
- Existing iconography
- Established light/dark themes
- Refined spacing and corner radii

Superadmin should feel like the premium counterpart of ShopSure Operations, not another unrelated product.

### Quality

The design must be:

- Professional
- Minimal
- Distinctive
- Highly legible
- Visually balanced
- Responsive
- Accessible
- Smoothly animated
- Carefully finished

No generic AI dashboard aesthetics, decorative sparkles, oversized gradients, glassmorphism, pointless statistics, giant illustrations or unnecessary descriptions.

**Do not sacrifice functionality for aesthetic effects.**

---

## 3. WORKSPACE ENTRY AND NAVIGATION

Superadmin uses a restricted governance workspace at:

`/control`

Following the existing Operations pattern, authorized Superadmin login or workspace selection should open ShopSure Control in a new browser tab when initiated by the user.

Do not repeatedly open new tabs during navigation.

Preserve the existing session.

Allow authorized deep links and refreshes.

Unauthorized users must not gain access through direct URL navigation.

### Desktop navigation

Use the approved sidebar:

- Platform Overview
- Administrators
- Roles & Permissions
- Configuration
- Audit Logs
- System Health
- Access Reviews

Settings and profile remain at the bottom.

### Responsive navigation

Desktop:
Persistent sidebar.

Compact desktop/tablet:
Collapsible sidebar with functional tooltips and reliable vertical scrolling.

Mobile:
Clean top header and accessible navigation drawer.

**The sidebar must never become clipped or leave navigation items inaccessible.**

Use the improved ShopSure Operations sidebar architecture wherever possible.

### Important

Admin and Superadmin remain distinct permission levels.

Superadmin can govern operational access and platform configuration, but an Admin account does not automatically inherit Superadmin privileges.

---

# 4. PLATFORM OVERVIEW

Recreate the approved Platform Overview design.

The screen must answer:

**Is ShopSure functioning, who has access, and what requires my attention?**

### Summary

Show derived values for:

- Active administrators
- Provisioned partners
- Pending access reviews
- Critical incidents

Do not hardcode values independently from the underlying records.

### Platform services

Display:

- Authentication
- Catalog
- Orders
- Logistics
- Notifications
- Identity verification

Use appropriate states:

Operational, Degraded, Unavailable, Monitoring not configured.

Never interpret missing monitoring data as proof that a service is operational.

### Security & access

Provide functional shortcuts to:

- Privileged access reviews
- Administrator invitations
- Recent role changes
- Pending configuration requests

### Audit activity

Display actual demo audit events from shared state.

Selecting an event opens its details.

### Governance reminders

Show meaningful scheduled reviews and unresolved governance tasks where corresponding records exist.

No fake compliance claims.

---

# 5. ADMINISTRATORS

Implement the approved Administrators master-detail layout.

### Required functionality

- Search administrators.
- Filter by status.
- Select an account.
- View role and scope.
- View account activity.
- Review permissions.
- View related audit events.
- Suspend or reactivate accounts when authorized.
- Invite an administrator.

### Invitations

Use the existing invitation infrastructure.

Create pending invitations with:

- Intended account
- Proposed role
- Access scope
- Invitation expiry
- Review status

The invitation must not immediately activate privileged access.

Use the current shared permission model.

If real email delivery is unavailable, provide a clearly labeled demo invitation mechanism.

### Safeguards

- Require confirmation before suspension.
- Prevent accidental self-suspension.
- Prevent removing the last active Superadmin.
- Record privileged changes.
- Avoid exposing passwords or authentication secrets.

Do not create unnecessary multi-stage approval systems for harmless profile updates.

---

# 6. ROLES & PERMISSIONS

Reproduce the approved Roles & Permissions screen.

Use the existing ShopSure roles:

- Customer
- Retailer
- Deliverer
- Pickup Centre
- Admin
- Superadmin

Also support established scoped assignments such as Centre Manager or Courier Supervisor where the current domain requires them.

### Permission matrix

Display readable capability boundaries.

For example:

- Browse marketplace
- Manage own listings
- Handle assigned shipments
- Verify collection
- Manage operational assignments
- Approve retailers
- Manage platform configuration
- Review privileged access

Keep the matrix understandable.

On mobile, transform it into role-specific capability views rather than a tiny, unusable table.

### Critical rule

**The matrix is primarily a visibility and review interface—not a collection of checkboxes that instantly grants privileges.**

For a requested elevated role change:

1. Select the account.
2. Choose the permitted role/scope.
3. Review the change.
4. Submit or confirm through the authorized process.
5. Apply only when required approval conditions are satisfied.
6. Record the outcome.

Prevent ordinary customer registration from granting privileged roles.

Retailer access requires approval.

Courier and Collection Centre access remains invitation-only.

Avoid introducing a complex custom policy language or visual permission-rule builder.

Reuse existing role and capability structures.

---

# 7. PLATFORM CONFIGURATION

Implement the approved Configuration reference.

Configuration categories:

- Marketplace
- Retailer onboarding
- Fulfillment
- Access policies
- Notifications
- Integrations

### Editable operational policies

Use a structured, versioned configuration model for supported settings.

Examples:

- Marketplace status
- Supported product categories
- Active pilot corridor
- Default currency
- Retailer review target
- Minimum retailer age requirement
- Retailer approval requirement
- Relevant fulfillment settings
- Notification preferences

### Change workflow

- Load existing configuration.
- Edit a supported setting.
- Validate input.
- Show unsaved changes.
- Preview the difference.
- Discard or review.
- Confirm consequential changes.
- Save through the shared configuration service.
- Record an audit event.

### Prevent invalid changes

Examples:

- Unsupported corridor destinations.
- Invalid numeric thresholds.
- Removing an actively used category without an appropriate migration plan.
- Disabling safety-critical verification without authorization.
- Unrecognized currency configuration.

Use simple deterministic validation.

### Very important

A setting must affect the corresponding existing functionality.

Changing a supported product category should update the relevant platform configuration, not just a text label on this screen.

Do not create fake platform controls disconnected from Customer, Retailer, Courier, Collect or Operations.

### Boundaries

Do not build an arbitrary SQL editor, secret manager, infrastructure terminal or unrestricted deployment console.

Backend secrets, database migrations and deployment credentials are not ordinary dashboard configuration fields.

Document which settings still require production backend APIs.

---

# 8. AUDIT LOGS

Implement the approved Audit Logs reference.

### Required features

- Search.
- Date filtering.
- Actor filtering.
- Event-type filtering.
- Result filtering.
- Pagination.
- Event details.
- Related-record navigation.
- Actual CSV export.

### Audit records

Capture important governance operations:

- Invitations
- Role changes
- Permission reviews
- Configuration changes
- Account suspension
- Access revocation
- Other approved privileged actions

Each event should include:

- Stable event ID
- Actor
- Action
- Target resource
- Timestamp
- Outcome
- Safe metadata
- Previous/new values where relevant

Audit entries must not be editable or deletable through ordinary UI.

Do not reveal passwords, tokens, API secrets or full identity documents.

For the current prototype, preserve deterministic demo records and generated events.

For production, document the need for append-only, server-authoritative audit storage.

---

# 9. SYSTEM HEALTH

Implement the approved System Health screen.

This must be operationally honest.

### Services

- Authentication
- Catalog
- Orders
- Logistics
- Notifications
- Identity verification

Use actual available signals where integrations exist.

Otherwise show:

**Monitoring not connected**

Do not fabricate live uptime, CPU, latency, error rates or operational status.

### Required features

- Refresh monitoring state.
- View service details.
- View current incidents.
- Review incident history.
- Inspect monitoring connections.

Use a simple monitoring adapter/interface.

Avoid building a new observability platform.

### Error states

Clearly distinguish:

- Operational
- Degraded
- Unavailable
- Unknown / not connected

If a monitoring provider fails, the dashboard must not misleadingly display green operational status.

### Demo

Provide a clearly identified fixture mode to demonstrate warning and incident states without presenting them as genuine production telemetry.

Keep technical diagnostics available through details, not cluttering the main screen.

---

# 10. ACCESS REVIEWS

Implement the approved Access Reviews screen.

Access Reviews and Roles & Permissions are different.

Roles define capabilities.

Access Reviews determine whether individual accounts should retain existing access.

### Required features

- View accounts requiring review.
- Search and filter.
- Select an account.
- Inspect role and scope.
- View last activity.
- Add review notes.
- Confirm access.
- Request changes.
- Revoke access through a controlled action.
- View review history.

### Review lifecycle

Pending → Confirmed

or

Pending → Change requested → Resolved

or

Pending → Access revoked

Use the simplest existing workflow that supports these states.

### Security

- Revoke requires explicit confirmation.
- Review decisions are audited.
- Users cannot silently approve their own privilege escalation.
- Prevent removal of the final active Superadmin.
- Avoid exposing unnecessary account data.

Do not introduce fake risk scores or overcomplicated security-scoring engines.

---

# 11. SETTINGS

Implement the approved personal Settings screen.

This must remain distinct from Platform Configuration.

### Features

- Profile information
- Appearance
- Notifications
- Security-related account links
- Timezone and date preferences

### Appearance

Support:

- Light
- Dark
- System

Reuse the established theme implementation from ShopSure Operations.

Do not create duplicate theme systems.

Ensure all Superadmin screens look polished in both light and dark modes.

### Account information

Display authenticated account information.

Allow appropriate profile edits.

Do not let the user casually edit their own privileged role or account-verification state.

Preserve preference changes across appropriate sessions.

---

# 12. SHARED PLATFORM INTEGRATION

This is a strict requirement.

ShopSure Control must not be a disconnected dashboard.

Changes must propagate to the appropriate workspaces.

Examples:

Administrator suspended
→ Operations access is restricted.

Retailer approval policy updated
→ Retailer onboarding uses the updated permitted configuration.

Invitation accepted
→ Authorized workspace access is activated.

Collection Centre scope revoked
→ The operator loses access to that centre.

Privileged action completed
→ Audit Logs reflect it.

Monitoring integration not configured
→ System Health displays the correct unknown state.

Use existing services and shared data.

Do not create a second platform-user database inside the frontend.

Use stable identifiers.

Avoid duplicating role or configuration state across independent components.

### Simple architecture

Prefer:

- Existing centralized domain services
- Shared selectors/hooks
- One versioned configuration model
- One audit-event model
- Existing role/permission infrastructure
- Existing invitation infrastructure

Do not introduce microservices, AI agents, workflow engines or unnecessary orchestration.

**KISS, YAGNI and Single Responsibility Principle apply throughout.**

---

# 13. USER EXPERIENCE — EVERY DETAIL MATTERS

The application should feel premium without being complicated.

### Typography

Reuse the same established font system as Operations.

Create clear distinctions between:

- Page titles
- Section headings
- Table headers
- Body content
- Supporting text
- Status labels
- Financial/numeric values

No artificially tiny desktop text.

### Information hierarchy

Every screen should make three things obvious:

1. Where am I?
2. What needs attention?
3. What can I safely do next?

### Buttons

One prominent action where appropriate.

Secondary actions should remain visually subordinate.

Destructive actions must be clearly distinguished.

### Tables

Readable spacing, sensible column widths, correct alignment, hover/selected states and meaningful row actions.

### Empty states

Give useful recovery actions where applicable.

### Errors

Use plain language.

Examples:

"Unable to save this configuration. Try again."

"This account must be reviewed before access can change."

"You cannot suspend the last active Superadmin."

"Monitoring isn't connected for this service."

Do not expose technical error codes to ordinary users.

### Feedback

Use the existing shared toast, validation and dialog system.

Feedback must be visible even when the user is scrolled down.

Do not stack multiple overlapping toasts.

---

# 14. MOTION DESIGN — TASTEFUL 2026 QUALITY

Use the project's existing animation system.

Motion must support comprehension and make interactions feel responsive.

### Required refinements

- Subtle sidebar active-indicator movement
- Responsive button press feedback
- Smooth tab transitions
- Refined dropdown/menu entrances
- Elegant detail-panel transitions
- Controlled modal and drawer animations
- Immediate save feedback
- Subtle status-change feedback
- Smooth theme switching where appropriate
- Stable list filtering and selection

### Constraints

Routine motion: approximately 150–250ms.

Use springs selectively for dialogs, drawers and tactile elements.

No unnecessary page-wide opacity fades.

No blank screen before animation.

No random staggered table rows.

No confetti.

No exaggerated bouncing.

No distracting gradients or glowing security effects.

Respect reduced-motion preferences.

Prioritize frame stability, responsiveness and clarity.

---

# 15. RESPONSIVENESS — FIRST-CLASS MOBILE EXPERIENCE

Desktop reference target:

1440 × 900.

Also support:

- 1280 × 800
- 1024 × 768
- 768 × 1024
- 412 × 915
- 390 × 844
- 375 × 667
- 360 × 800

### Desktop

Persistent sidebar, readable tables and contextual detail panels.

### Tablet

Collapsible sidebar and adaptive layouts.

### Mobile

Compact header, functional navigation drawer, record cards, full-screen or sheet-based detail views, accessible primary actions.

Do not shrink desktop permission matrices or audit tables to unreadable sizes.

Do not create horizontal overflow.

Avoid nested scrolling traps.

Important actions must remain accessible.

The sidebar/drawer must always permit navigation to every workspace.

Maintain consistent light/dark theme behavior.

Test browser zoom and increased text size.

---

# 16. END-TO-END TEST SCENARIOS

Run actual browser journeys.

Do not rely only on unit tests.

### A. Superadmin access

- Authorized user signs in.
- ShopSure Control opens.
- Unauthorized Admin cannot access `/control`.
- Direct navigation and refresh work.
- Sign-out invalidates relevant access.

### B. Administrator invitation

- Invite a fictional administrator.
- Confirm invitation is pending.
- Simulate authorized acceptance.
- Verify role and scope.
- Confirm audit event.

### C. Privileged role change

- Request a role change.
- Inspect review state.
- Approve through an authorized flow.
- Verify access changes.
- Verify audit history.
- Confirm forbidden escalation is blocked.

### D. Account suspension

- Suspend an eligible administrator.
- Verify relevant access is restricted.
- Reactivate through an authorized action.
- Ensure the last Superadmin cannot be removed.

### E. Configuration

- Change a supported setting.
- Review the difference.
- Save.
- Refresh.
- Verify persistence.
- Verify the relevant workspace observes the new setting.
- Verify invalid values are rejected.

### F. Audit Logs

- Perform a privileged action.
- Find it through search.
- Filter by actor/event.
- Open details.
- Export records.
- Verify export contents.

### G. System Health

- View monitoring connections.
- Refresh.
- Test configured/unconfigured signals.
- Inspect a demo warning.
- Verify an unavailable monitor is not marked healthy.

### H. Access Reviews

- Open a pending review.
- Confirm access or request change.
- Verify status.
- Verify audit record.
- Test revocation restrictions.

### I. Settings

- Change appearance.
- Save preferences.
- Refresh.
- Verify settings persist.
- Confirm Operations and Control themes behave consistently without unnecessary coupling.

### J. Responsive UX

At desktop, tablet and mobile:

- Navigate every screen.
- Open dialogs.
- Search and filter.
- Select records.
- Use forms.
- Open the mobile drawer.
- Test long content.
- Test dark mode.
- Test reduced motion.

No hidden controls, blank screens, clipped labels or broken layouts.

---

# 17. VISUAL QUALITY ASSURANCE

You must inspect the running app.

Use Chrome/Chromium and browser automation where available.

Capture the eight screens at:

1440 × 900
768 × 1024
390 × 844

Also capture:

- Light mode
- Dark mode
- Modal states
- Selected records
- Error feedback
- Mobile navigation
- Confirmation states

Compare against the approved references.

Apply this loop:

**Screenshot → critique → correction → screenshot → validation.**

Look specifically for:

- Accurate spacing
- Crisp typography
- Icon alignment
- Sidebar quality
- Table density
- Card proportions
- Theme consistency
- Correct status colors
- Natural page scrolling
- Accessible form controls
- Clear primary actions
- Subtle motion
- Mobile usability

Fix visual flaws even when tests already pass.

Do not settle for generic approximations.

---

# 18. IMPLEMENTATION STRATEGY

Keep the work sequential and pragmatic.

### Phase 1 — Audit
Inspect existing code, references, ReUI resources, roles and shared services.

### Phase 2 — Workspace shell
Implement authorized routing, navigation and responsive layout.

### Phase 3 — Overview and Administrators
Build functional screens with shared records.

### Phase 4 — Roles and Access Reviews
Implement safe, scoped access workflows.

### Phase 5 — Configuration
Implement supported platform settings with validation and persistence.

### Phase 6 — Audit Logs and System Health
Connect governance events and monitoring interfaces.

### Phase 7 — Settings and themes
Complete personal preferences and dark/light/system appearance.

### Phase 8 — Motion and visual polish
Refine interaction details across all eight screens.

### Phase 9 — Browser QA
Execute workflows and capture screenshots.

### Phase 10 — Regression
Verify Operations, Customer, Retailer, Courier and Collect remain functional.

Do not stop after planning.

Make actual code changes and test them.

---

# 19. DELIVERY REQUIREMENTS

Run the existing project build and test commands.

At minimum:

`npm run build`

Run the relevant unit and browser tests.

Inspect the browser console.

Fix runtime errors and relevant test failures.

Document any existing unrelated failures separately.

### Documentation

Create:

`docs/CONTROL_IMPLEMENTATION.md`

`docs/CONTROL_PERMISSIONS.md`

`docs/CONTROL_QA.md`

Keep documentation concise and implementation-specific.

### Final report

Return:

1. Implemented screens.
2. Files created/modified.
3. ReUI and shared components reused.
4. Shared-state integrations.
5. Functional governance flows.
6. Responsive and theme improvements.
7. Animations implemented.
8. Actual browser tests executed.
9. Screenshot evidence.
10. Build and test results.
11. Known demo limitations.
12. Remaining backend integration requirements.

Never claim a test passed unless executed.

Never describe browser-only demo authorization as production security.

---

# 20. STRICT QUALITY GATES

The Superadmin frontend is complete only when:

- All eight screens are implemented.
- All navigation works.
- Desktop, tablet and mobile layouts are polished.
- Light and dark themes are consistent.
- Administrator invitations work in demo state.
- Role changes respect permission boundaries.
- Superadmin cannot accidentally remove the final trusted owner.
- Configuration changes are validated and persisted.
- Audit events are recorded and searchable.
- Access Reviews function correctly.
- System Health distinguishes real monitoring from demo fixtures.
- All important actions give immediate feedback.
- Error states are understandable.
- No important controls are hidden or inert.
- No blank animation transitions exist.
- Existing workspaces remain functional.
- Browser journeys pass.
- Build succeeds.
- Screens visually match the approved references.

## FINAL INSTRUCTION

This is the final major frontend workspace before ShopSure transitions to backend engineering.

Work with the discipline of an experienced product team.

Use ReUI where it improves quality.

Reuse existing architecture.

Avoid unnecessary abstraction.

Make every visible control purposeful.

Make every privileged action accountable.

Make every screen beautiful and easy to understand.

**Build an exceptional Superadmin experience that allows the ShopSure team to manage the platform's authorized operations and configuration without routinely requiring a developer for ordinary administrative changes.**

Implement. Inspect. Test. Refine. Verify.

Do not replace genuine engineering quality with generic UI decoration.