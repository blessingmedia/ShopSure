# Linear mirror | 23 Dec 2026

[Dr BennyT ShopSure project](https://linear.app/docbennyt/project/shopsure-c82de49dcc7f). Snapshot after connector readback, 44 issues. The [board](TASKS.md) controls sequencing and evidence. Five Done records include the isolated milestone. DR-211's old target date has elapsed. DR-217 was narrowed to remaining onboarding, mail and staff acceptance. DR-219–222 track new operating requirements. DR-223 parks expansion. Never use an old issue's date as authorisation.

Existing issues may contain completed subtasks. For example DR-199 still asks for authenticated staff edit propagation, database reads and failure cases. DR-201 extends beyond Shop and Bag. DR-204 requires proof across direct routes. Keep the residual work until verified. When closing, link evidence and move only genuinely new scope to a successor. Use connector only. No browser fallback.

| Issue | Snapshot | Scope |
|---|---|---|
| [DR-180](https://linear.app/docbennyt/issue/DR-180) | Done | [Baseline] Shared API, staff routing and audited retailer edit deployed |
| [DR-181](https://linear.app/docbennyt/issue/DR-181) | Done | [Baseline] Idempotent catalogue seed and 12 isolated demo orders shipped |
| [DR-182](https://linear.app/docbennyt/issue/DR-182) | Done | Create a separate scoped pickup-operator identity without disturbing dashboard logins |
| [DR-183](https://linear.app/docbennyt/issue/DR-183) | Done | Implement final secure pickup release for eligible demo orders |
| [DR-184](https://linear.app/docbennyt/issue/DR-184) | In Progress | Give staff a complete demonstrative order lifecycle and workable order view |
| [DR-185](https://linear.app/docbennyt/issue/DR-185) | In Progress | Implement production-backed product and variant CRUD for staff workspaces |
| [DR-186](https://linear.app/docbennyt/issue/DR-186) | In Progress | Make variant stock adjustment atomic, audited and consistent across orders |
| [DR-187](https://linear.app/docbennyt/issue/DR-187) | Todo | Complete retailer lifecycle administration beyond sample-name editing |
| [DR-188](https://linear.app/docbennyt/issue/DR-188) | In Progress | Manage pickup centres and scoped staff assignments through live APIs |
| [DR-189](https://linear.app/docbennyt/issue/DR-189) | In Progress | Build superadmin staff access governance and prevent privilege escalation |
| [DR-190](https://linear.app/docbennyt/issue/DR-190) | In Progress | Replace dashboard summary cards with truthful shared PostgreSQL aggregates |
| [DR-191](https://linear.app/docbennyt/issue/DR-191) | In Progress | Implement bounded server-side search, filtering and pagination |
| [DR-192](https://linear.app/docbennyt/issue/DR-192) | In Progress | Expose genuine superadmin-only API, DB and VPS system health |
| [DR-193](https://linear.app/docbennyt/issue/DR-193) | In Progress | Make sensitive audit activity browsable and tamper-resistant |
| [DR-194](https://linear.app/docbennyt/issue/DR-194) | In Progress | Remove remaining dead navigation and frontend-only demo claims |
| [DR-195](https://linear.app/docbennyt/issue/DR-195) | In Progress | Production safety: reproducible release identity, rollback and minimum viable DB recovery |
| [DR-196](https://linear.app/docbennyt/issue/DR-196) | Todo | Run live cross-dashboard investor walkthrough and adversarial RBAC checks |
| [DR-197](https://linear.app/docbennyt/issue/DR-197) | In Progress | Create accessible, consistent dashboard notifications and action feedback |
| [DR-198](https://linear.app/docbennyt/issue/DR-198) | In Progress | Harden shared API error contract and mutation reliability for dashboard and mobile |
| [DR-199](https://linear.app/docbennyt/issue/DR-199) | In Progress | Connect Expo mobile app to shared live API for a real customer vertical slice |
| [DR-200](https://linear.app/docbennyt/issue/DR-200) | In Progress | Adapt shared notification semantics to React Native after dashboard proof |
| [DR-201](https://linear.app/docbennyt/issue/DR-201) | In Progress | Replace primary mobile demo storefront, bag and checkout state with shared live API |
| [DR-202](https://linear.app/docbennyt/issue/DR-202) | In Progress | Run systematic real-device tap-through across every core ShopSure role and fix defects |
| [DR-203](https://linear.app/docbennyt/issue/DR-203) | In Progress | Make ShopSure Android data-lite and click-responsive on weak Zimbabwe networks |
| [DR-204](https://linear.app/docbennyt/issue/DR-204) | In Progress | Safely gate reachable Paynow sandbox checkout until the payment phase |
| [DR-205](https://linear.app/docbennyt/issue/DR-205) | In Progress | Complete remaining mobile core workflows and keep role boundaries consistent with staff dashboards |
| [DR-206](https://linear.app/docbennyt/issue/DR-206) | In Progress | Harden core API and PostgreSQL for Black Friday bursts before expanding core workflows |
| [DR-207](https://linear.app/docbennyt/issue/DR-207) | In Progress | Complete retailer application, private document upload and admin approval end to end |
| [DR-208](https://linear.app/docbennyt/issue/DR-208) | In Progress | Require real product photo sets, secure upload and publish validation across Studio and staff |
| [DR-209](https://linear.app/docbennyt/issue/DR-209) | In Progress | Complete customer checkout information and server-authoritative quote/order contract |
| [DR-210](https://linear.app/docbennyt/issue/DR-210) | In Progress | Run Cloudflare security-audit pre-pilot gate and enforce role/data isolation |
| [DR-211](https://linear.app/docbennyt/issue/DR-211) | Todo | Qualify and run the owner-approved real-user Android pilot after release gates |
| [DR-212](https://linear.app/docbennyt/issue/DR-212) | Todo | Validate marketplace value and ROI assumptions; resolve optional product decisions before handover |
| [DR-213](https://linear.app/docbennyt/issue/DR-213) | In Progress | Integrate and verify centralized USD/ZiG pricing across Control, checkout and mobile |
| [DR-214](https://linear.app/docbennyt/issue/DR-214) | In Progress | Implement and verify Google customer sign-in on Android (Apple deferred) |
| [DR-215](https://linear.app/docbennyt/issue/DR-215) | Todo | Qualify and publish ShopSure Android on Google Play Store |
| [DR-216](https://linear.app/docbennyt/issue/DR-216) | Todo | Qualify ShopSure for Apple iPhones using the shared iOS application |
| [DR-217](https://linear.app/docbennyt/issue/DR-217) | Backlog | Owner acceptance • transactional mail, onboarding, recovery, moderation and staff access |
| [DR-218](https://linear.app/docbennyt/issue/DR-218) | Done | ShopSure • Signed Samsung QA through build 106 — verified delivery record |
| [DR-219](https://linear.app/docbennyt/issue/DR-219) | Todo | SmartHandoff • invite-only Deliverer and Collection shifts, parcel custody and order release |
| [DR-220](https://linear.app/docbennyt/issue/DR-220) | Todo | Commerce • retailer and order invoices, bulk and repeat pricing, credits |
| [DR-221](https://linear.app/docbennyt/issue/DR-221) | Todo | Governance • approve and link public policies, record acceptance and messaging consent |
| [DR-222](https://linear.app/docbennyt/issue/DR-222) | Todo | Operations • configurable currencies, integration monitoring and period PDF exports |
| [DR-223](https://linear.app/docbennyt/issue/DR-223) | Backlog | Expansion • Shop by Image freemium and optional campaign automation |
