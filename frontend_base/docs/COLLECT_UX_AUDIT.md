# Collect UX audit and refinement

The subsequent [premium experience pass](COLLECT_PREMIUM_EXPERIENCE.md) updates focused navigation, credential issuance and the verification/completion UI. Historical counts and captures below describe the earlier refinement.


Verified locally on 13 November 2026. This work refines the existing Collect workspace against the supplied 11-screen reference set; the emerald/mint/ivory identity, official logo and existing role layouts are retained.

## Defects and causes

| Priority | Observed defect / root cause | Correction |
|---|---|---|
| High | Wrong incoming credential submitted in the customer scanner produced a scroll-top error outside the viewport. Baseline alert y=-103, bottom=-35 after scrolling. | One viewport feedback layer; stable error codes and actionable copy. Field errors stay beside their input. |
| High | Every centre shared one hardcoded shelf list; occupancy had no assignment ledger or package compatibility. | Separate persisted centre/zone/location records and an assignment ledger; current capacity and compatibility checked inside each commit. |
| High | Receiving Back returned to the tab instead of the prior step. Checks could survive a change of parcel. | Step-aware Back; drafts bound to parcel, with physical placement invalidated when relevant inputs change. |
| High | A tab switch could race a pending confirmation. | Serialized operation lock, disabled navigation and a visible saving banner until persistence settles. |
| Medium | Serious errors, shift blocks and signout warnings shared ordinary scroll content. | Named native modal dialogs with focus containment, Escape and focus restoration; persistent conditions outside scroll. |
| Medium | Manual code typing competed with camera activity; camera failures duplicated local errors. | Pause camera for manual entry, centralize recoverable errors and retain explicit camera retry. |
| Medium | Collect declared Inter without loading the application's actual Inter Variable font. Small labels and shrinking filter chips reduced readability. | Scoped local font loading, 16px base, readable labels, wrapping filters and touch controls. |
| Medium | A rapid retry temporarily left two outgoing/incoming alert toasts. | One keyed operational notification, replaced in place. |
| Medium | Storage movement had no physical confirmation/history and could leave an older verification valid. | Confirm physical relocation, append removal/new assignment and audit event, invalidate previous verification. |

## Screens refined

Dashboard; live scanner; parcels; parcel details/timeline; receiving/inspection; storage assignment; collection verification; release confirmation; history; profile/shift; exception reporting. Additional receipt, storage-layout and relocation views use the same UI components.

Typography and controls were reviewed in initial and scrolled states at 360x800, 375x667, 390x844 and 412x915. Icons remain Lucide SVGs. Existing profile/parcel imagery is reused. Shelf cards expose zone, capacity, occupancy and incompatibility. Buttons and filters have usable touch areas; field values and long labels wrap without horizontal overflow. Scanner preview preserves aspect ratio. VisualViewport insets help keep feedback clear of the keyboard, but physical Android keyboard behavior remains a device-validation requirement.

Motion remains restrained: approximately 150-180ms transitions, press/selection feedback, saving indication and toast entrance/dismissal. Reduced motion is respected. No success is shown before the persistence promise resolves.

The final Impeccable detector returned three warnings for Inter declarations only. Inter is intentionally retained because reference fidelity and consistency with Courier/Studio govern this scoped refinement. No unrelated design replacement was made.

## Verification and limits

See [E2E results](COLLECT_E2E_QA.md), [storage model](COLLECT_STORAGE_MODEL.md) and [error handling](COLLECT_ERROR_HANDLING.md). Before/after proof and the full capture matrix are under `verification/collect-refinement/`. Screenshots were inspected visually; this is not a pixel-difference certification. These are configured demo centres, not a surveyed warehouse layout. Real production identity, transactions and physical devices remain external dependencies.
