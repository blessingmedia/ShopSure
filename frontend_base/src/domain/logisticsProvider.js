import { authorize } from "./courier.js";
/** External statuses are observations; only ShopSure verification can finalize custody. */
export function recordProviderEvent(state, user, input) {
  const a = authorize(state, user, input.assignmentId);
  if (
    !input.providerEventId ||
    !input.providerReference ||
    input.organizationId !== a.organizationId
  )
    throw Error(
      "Provider event identity and organization must match the delegated assignment.",
    );
  const key = input.organizationId + ":" + input.providerEventId;
  if (state.providerEvents?.some((e) => e.deduplicationKey === key))
    return state;
  const canonical = {
    accepted: "ASSIGNMENT_ACCEPTED",
    rejected: "ASSIGNMENT_REJECTED",
    collected: "COLLECTION_REPORTED",
    transit: "TRANSIT_REPORTED",
    delivered: "DELIVERY_REPORTED",
    exception: "EXCEPTION_REPORTED",
  }[input.status];
  if (!canonical || !Number.isFinite(input.at))
    throw Error("Unsupported provider status or timestamp.");
  return {
    ...state,
    providerEvents: [
      ...(state.providerEvents || []),
      {
        deduplicationKey: key,
        providerEventId: input.providerEventId,
        providerReference: input.providerReference,
        organizationId: a.organizationId,
        assignmentId: a.assignmentId,
        type: canonical,
        at: input.at,
        receivedAt: Date.now(),
        provenance: "EXTERNAL_PROVIDER_OBSERVATION",
        verificationRequired: ["collected", "delivered"].includes(input.status),
      },
    ],
  };
}
export function providerAssignment(state, user, id) {
  const a = authorize(state, user, id);
  return {
    assignmentId: a.assignmentId,
    organizationId: a.organizationId,
    assignmentType: a.assignmentType,
    origin: a.origin,
    destination: a.destination,
    authorizedWindow: a.authorizedWindow,
    pickupBatchId: a.pickupBatchId,
    shipmentId: a.shipmentId,
    parcelId: a.parcelId,
  };
}
