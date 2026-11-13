# Collect employee workspace, notifications and dashboard metrics

## Problems corrected

The Collect bell was hardwired to `nav({tab: "Parcels"})` with the Incoming filter. It never opened an inbox. The profile was a view of a fixed demo account definition and an unrelated stock avatar. The compact metrics put the icon, number and label in one narrow horizontal row; the label was squeezed into several short lines.

The initial browser regression reproduced the notification defect. Before captures cover Collect, Courier Tasks, Retailer Overview and Insights at 360x800, 375x667, 390x844 and 412x915 under `verification/collect-employee/before/`.

## Notification drawer

The bell now opens the app's existing shared `Sheet` component. Opening it retains the current route and scroll position. Only selecting a notification opens its parcel or issue. The inbox shows centre-scoped incoming parcels, unresolved issues and actual non-seeded custody updates. Private customer notifications are not exposed to staff. The empty inbox has a clear empty state.

Read status is persisted per authenticated employee in `collectNotificationReads`; marking one employee's items read cannot affect another employee. Mark all read clears the badge, including after refresh. Notification visibility preferences control the badge, without deleting the inbox.

The shared Sheet now handles Escape and focus containment even when a control disappears after an update. This fixes the focus loss observed after marking every item read. Close restores focus to the bell. The notification drawer uses the same visual treatment as the rest of the app.

## Employee profile

`collectEmployeeProfiles` stores personal fields by authenticated employee ID: full name, contact email, phone and photo. The fixed staff definition remains the authority for employee reference, invitation, account status, role and centre. A profile save cannot edit those assignment fields or another person's record.

An employee can edit personal details while off duty. Saving does not change duty state. No personal name is invented for the unnamed fixture account; an employee can add their own name and photo. The old unrelated stock photo is replaced by personal initials or a neutral person icon until a photo is saved.

Photo input accepts validated JPEG, PNG or WebP images through the existing image reader and creates a 256px WebP thumbnail before persistence. External image URLs and SVG/data formats are rejected. Personal contact fields are validated and rendered as plain text. Save failures retain the entered values. Cancel discards unsaved changes. Role and centre remain read-only, managed by the employee's supervisor.

New custody events and receipts record the employee's saved name. Earlier receipts retain the actor name recorded at the time. Existing custody, storage, release authorization and unresolved-shift safeguards remain in effect.

An interruption test exposed a queued offline profile save that could finish on reconnection. Collect actions now reject immediately when the browser is explicitly offline; profile and notification domain operations also enforce offline rejection. Staff retry explicitly after reconnection. Field-specific error toasts clear when the corresponding field is edited.

## Shared dashboard stats

`DashboardMetric` supplies one reusable composition for Collect, Courier Tasks/Route/History and Retailer Overview/Insights. The number has its own line, with a restrained icon at the right. Labels use the full card width with readable 14-15px type. Counts use tabular figures. Cards have consistent spacing, touch targets, focus and pressed states. The workspaces retain their emerald or blue accents and existing navigation actions.

Currency separates its small unit from the numeric amount. Larger values span the grid when necessary, instead of breaking a monetary amount over lines. Obsolete styles for the replaced metric compositions were removed. The remaining Courier main landmark was changed to a content div because the app already supplies its top-level main landmark; the full accessibility sweep caught that duplicate landmark.

## Verification and evidence

- New domain tests: employee edits while off duty, locked assignments, contact/photo validation, centre privacy, independent read state, immutable prior receipts, new actor names and offline rejection.
- New browser scenarios: drawer/read/refresh/notification actions, empty inbox at Gweru, editable employee profile/photo, invalid-name recovery, offline save/retry, cancel, refresh and shift changes.
- Visual review: four requested phone sizes, actual Chrome renders, no metric-card or application horizontal overflow. Drawer, employee editor and dashboard accessibility scans are asserted.
- Existing Collect receiving/release, scanner, duplicate-code, storage and shift journeys plus Customer, Courier and Retailer regressions are run again.

The final Impeccable detector reported four font-family warnings for the existing Inter declarations. Inter is intentionally retained to preserve ShopSure typography.

Unit result: **90 passed, 0 failed**. Browser result: **36 passed, 0 failed, 0 skipped**, in one combined 9.8-minute run. Production build: **passed**, with the existing Vite bundle-size advisory. Raw results and logs are in `verification/collect-employee/`. No application page/console errors were recorded by the five new browser scenarios.

## Boundaries

This uses the existing shared demo persistence, not a production identity provider. Contact email edits do not change login credentials. Production still needs employee authentication, server-side assignment/record authorization and private photo storage/retention. In-app updates are not external push delivery. No physical Android hardware certification or production deployment is claimed.
