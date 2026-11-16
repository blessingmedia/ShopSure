# November UI refresh

Main includes prior Operations, SmartHandoff and Collect commits. Existing role, custody, review and invitation rules remain intact.

The supplied video references informed a sage canvas, mint navigation, pastel metrics and paired charcoal/green theme. The desktop sidebar scrolls independently while settings/profile stay reachable; collapse and theme preferences persist. Operations under the logo was removed. Customer auth uses an editorial desktop layout and scrollable mobile form with validation, password visibility, pending state and reduced-motion support.

## Metrics

Signup/login observations begin with this version; historical activity is not backfilled. SHA-256 contact keys identify demo observations. Analytics adds no raw contact strings, names or passwords. These are pseudonymous demo records, not a production identity service. Inactivity is a 30-day sign-in proxy among accounts registered at least 30 days earlier, not confirmed churn. Order value excludes cancelled orders. Sales/revenue require explicit CAPTURED/REFUNDED payment records; missing feeds show unavailable. Existing staff invitations remain in Operations > Invitations.

## Google sign-in

Customer sign-in remains fictional demo access. The Google button explains the missing connection. VITE_GOOGLE_AUTH_URL supports a server-owned OAuth start endpoint. Setting a URL alone does not implement OAuth or replace demo sessions. Production needs Google client registration, approved redirects, server callback/token validation, state/PKCE, secure cookie sessions and integration of authenticated identities into app authorization. No Google credentials/backend were supplied.

## ReUI

Registered globally with Codex and ran the official installer. Installed the ReUI skill and public registry Badge, Button and badge example. Public registry access succeeded. ReUI OAuth timed out waiting for browser authorization; authenticated live MCP access is not verified. Run `codex mcp login reui` and finish browser authorization, then restart the Codex session.

Installed references: https://reui.io/docs/components/radix/badge and https://ui.shadcn.com/docs/components/button . React 18, Vite and Tailwind 3 retained; generated Tailwind 4 tokens adapted to HSL tokens. Native tables/dialogs and commerce contracts retained as explicitly requested.

## Verification

100 unit tests, production build and runtime dependency audit passed (zero vulnerabilities). Evidence: docs/verification/ui-refresh. Short-desktop scroll/collapse, mobile 320/390, both themes and signup-to-admin activity tested. Initial dark Settings contrast issue corrected. No dedicated lint/typecheck script exists. Existing bundle-size warning remains. OAuth and production payment connections require backend configuration.

## Design checks and retained contracts

ReUI C1/C3: clean. C2 retains App.jsx:122 cart-flight duration 0.78 from the existing shopping flow. Saved C4 results identify native tables/selects preserving keyboard/filter/export contracts and clocks enforcing expiry/audit/analytics windows and demo IDs; existing Framer Motion remains under MotionConfig reducedMotion=user. File comments explain retained contracts. Installed Button/Badge own their original primitive styling. Impeccable's single detector pass flagged the existing Inter font, retained for product consistency. Live get_audit_checklist was unavailable because OAuth did not complete; installed quality/security/accessibility/scroll guidance was reviewed locally. Lint/typecheck are not configured; Vite build provides compile validation.

Motion: auth arrow uses transform 200ms; pending spinner runs only during actual sign-in; reduced-motion rules remove rotation. Existing route and native dialog entries use opacity/transform 200ms. No decorative table entrance or fake busy delay.

States: existing shared loading/error/retry/empty contracts retained. Auth covers validation, recovery, missing Google connection, busy and double-submit handling. Analytics explains empty/immature cohorts and missing payment feeds and shares workspace persistence feedback. Public registry installs succeeded; authenticated MCP requires browser authorization.

Final checks: nine selected browser scenarios passed across the confirmation/regression runs, including the rerun checkout journey. All nine Operations screens passed axe on desktop and mobile; Settings also passed in both themes. UI refresh confirmation passed both browser tests. Build and all 100 unit tests passed; the final analytics empty-feed refinement passed its three targeted tests. Review covered metric semantics, auth boundaries, shared-store serialization, expiry guards, focus/scroll behavior and secret-free installer configuration.


## ReUI connection update - 15 November 2026

Browser authorization subsequently succeeded and Codex reports ReUI enabled with OAuth. Live MCP tools were still absent from this session's available tool inventory, so Control used the documented public registry fallback and locally installed skill/checklists. The timeout described above is historical. Current implementation and verification: CONTROL_IMPLEMENTATION.md and CONTROL_QA.md.
