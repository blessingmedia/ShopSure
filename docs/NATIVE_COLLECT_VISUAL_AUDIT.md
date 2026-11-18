# Native Collect visual audit

The approved rendered web workspace is the reference. Native uses the existing
Expo primitives and theme tokens; no framework or custody-service replacement.
This checkpoint does not certify pixel-perfect parity or final all-role acceptance.

| Screen | Native refinement | Evidence in verification/native-collect |
| --- | --- | --- |
| Scan | Focused collection entry, actual ready/today counts, saved-work recovery and separate incoming entry | web/scan-light.png; before/scan.png; after/scan-light.png and scan-dark.png |
| Parcels | Centre-scoped search, real status counts, compact tappable rows, meaningful empty action | web/parcels-populated-light.png; before/parcels.png; after/parcels-light.png and parcels-dark.png |
| Parcel detail | Approved sealed-parcel illustration, compact facts, actual journey, expandable full identifiers and real receipt copy | web/parcel-detail-light.png; after/parcel-compact-light.png |
| Receiving | Purpose-specific code, separate inspection/count checks, compatible capacity-checked shelf and physical placement | after/receiving-verified-dark.png and received-and-stored-dark.png |
| Storage move | Focused location step, occupied/available states and explicit physical confirmation | web/relocate-light.png; after/relocate-focused-light.png and relocated-back-a02-light.png |
| History | Real scoped custody/storage events, search, compact rows and working date/status filters | web/history-light.png; before/history.png; after/history-light.png, history-dark.png and history-all-dates-light.png |
| Profile/settings | Provisioned identity, separate editing/notifications, shift controls and compact settings rows | web/profile-light.png; before/profile.png; after/profile-light.png and profile-dark.png |
| Issues | Retained through Profile support and parcel/history issue filters; no false resolution or message delivery | before/exceptions.png; after/issues-light.png |

Before captures are Dark. Light/Dark phone captures are actual Samsung SM-S928N
renders; browser references are kept separately. Expo Go's floating Tools button
is development UI. Main-list captures were refreshed after reducing row density. Earlier receiving,
notification and relocation captures record the executed journey before the final
compact row/detail treatment; use the named main/detail captures for visual comparison.

## Physical work executed

- Found the real PB-0003 parcel by search, copied its incoming code through the
  app, pasted into the matching focused field and verified. The QA helper guards
  foreground and focused fields and never reads the system clipboard.
- Checked identifier, seal, condition, courier and package count; selected
  available A-02; confirmed physical placement and receiving. Parcel
  PA-2bd058f3-c417-4110-8e32-b035ce1edb2b is now READY in Gweru centre custody.
  Stored history and its receiving receipt reopen correctly.
- Moved A-02 -> A-01 -> A-02 through the shared relocation command with separate
  physical confirmation. Both moves remain recorded; no arbitrary reset.
- Chose the dedicated ShopSure-QA blazer photograph for a staff avatar, saved,
  reopened, removed and saved again. Final avatar is empty; display name is
  Gweru Collection Team and centre/staff permissions are unchanged. No personal
  photographs were selected or retained in evidence.
- Ended and restarted shift, opened storage, security and support guidance,
  marked an actual notification read and opened its parcel.
- Android's three-button alert limit initially omitted All dates. Replaced it
  with compact inline choices; All dates was then selected on the phone. The
  regression also verifies that 45-day-old scoped activity can be revealed.

PB-0003 belongs to the legacy anonymous studio fixture. It is not reassigned to
a customer account and is not claimed customer-collected. The separate fresh
signed-in PB-0004 order completed collection through normal shared commands; see
CUSTOMER_E2E_ACCEPTANCE.md for its exact reference, safeguards and evidence.

## Checks

83 native / 113 web / 16 shared-core tests pass. TypeScript, native lint, C1-C4
and the ReUI audit checklist pass. Initial loading remains owned by the existing
root Skeleton/error/retry gate; these local lists do not add artificial loaders.
Real/injected clocks read actual event dates and date-filter cutoffs. Current
Android Hermes export is recorded in MOBILE_QA.md. No dependency changes.

## Final density and error follow-up

Parcels and History now use grouped rows and horizontal outlined filter chips,
closer to the rendered prototype; Light phone captures are refreshed. Scan avoids
repeating the brand in its page heading. Show all activity also resets the date
cutoff, including older records. Scanner/relocation errors belong to their local
component; receiving, release and issue errors appear once by their action.
The final phone rerun confirmed one inline used-code error and working Retry;
the existing transient repository toast is separate. Grouped Dark Scan, Parcels,
History and Profile screenshots are refreshed and visually inspected. Evidence:
`after/final-used-code-rejected-light.png` and `after/*-dark.png`.
