# Collect operational feedback

The subsequent [premium experience pass](COLLECT_PREMIUM_EXPERIENCE.md) updates focused navigation, credential issuance and the verification/completion UI. Historical counts and captures below describe the earlier refinement.


The domain throws stable `collectError` codes. `collectErrorPresentation.js` maps these to plain task/recovery text. `CollectFeedback.jsx` uses the shared `FeedbackToast` renderer; Collect suppresses the competing legacy app toast while its workspace is open. No raw exception or stack trace is rendered to staff.

| Surface | Use and behavior |
|---|---|
| Toast | Wrong-purpose/unknown/expired code, offline retry, unavailable shelf and successful saves. Anchored to the workspace viewport outside scrolling content; one message at a time, dismissible, 4.5s success/9s error. Errors use alert semantics, success polite status. |
| Inline validation | Blank incoming ID, package count, customer code and collector authorization. Associated with the field using invalid/description attributes; focus moves to the relevant control. |
| Persistent banner | Offline, pending save, failed synchronization, camera condition, unavailable centre and selected parcel issue. Outside scroll; remains visible while the condition applies. |
| Native modal | Wrong centre, collected parcel, held parcel, wrong parcel, collector authorization failure, unresolved shift, storage conflict and signout decision. Named/described dialog, native focus containment, Escape close and focus restoration. |

Wrong-purpose guidance specifically explains that incoming credentials cannot collect a customer's parcel and asks for the customer collection code. Already-collected guidance offers the original collection record. Unknown exceptions receive a safe recovery instruction. Network failures retain the draft and do not announce a completed handover. Structured diagnostic logs contain operation/code/parcel context, not scanned credentials or collector PINs.

## Scanner

Rear-camera preference, supported torch control, image upload and manual fallback remain available. Live decode, uploaded image and typed code all call the same domain validator. Manual typing pauses the camera; retry reopens it while retaining typed text. Permission/startup problems have a persistent camera banner and actionable retry/manual entry. Tracks and decoder callbacks are cleaned up on exit; each scanner owns its video node so delayed cleanup cannot stop a replacement instance. Camera frames are not uploaded or stored.

## Interruptions and recovery

Receiving Back moves storage to inspection to identification and preserves that parcel's draft. Changing parcel starts fresh checks. Release checks are bound to the parcel and verification timestamp; collector PIN stays component-local. Pending mutations block conflicting navigation. Offline receive/release fail before recording custody; reconnect then retry. Persistence failure keeps input. Storage movement and issue reporting invalidate previous verification. Unresolved receiving/verification blocks shift end with a resume action. Issue escalation records the existing shared Operations exception without claiming external delivery.

The baseline hidden error is preserved in `verification/collect-refinement/before-hidden-error.png` and `before-metrics.json`. The regression asserts that the actionable alert's entire rectangle lies inside the viewport; `after-wrong-code.png` shows the correction. Native modal and workspace accessibility scans are asserted in browser tests.
