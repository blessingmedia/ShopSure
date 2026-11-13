// Domain codes are stable; operators see a task and recovery, never a stack trace.
const messages = {
  PROFILE_NAME: [
    "toast",
    "Check your name",
    "Enter your full name, between 2 and 80 characters.",
    "fullName",
  ],
  PROFILE_EMAIL: [
    "toast",
    "Check your email",
    "Enter a valid email address.",
    "email",
  ],
  PROFILE_PHONE: [
    "toast",
    "Check your phone number",
    "Enter a valid phone number with country or local dialing code.",
    "phone",
  ],
  PROFILE_PHOTO: [
    "toast",
    "Choose another photo",
    "Use a JPEG, PNG or WebP profile photo.",
    "avatarUrl",
  ],
  AUTHORIZATION_REFRESH: [
    "toast",
    "Refresh collection details",
    "Close and reopen Collect, then scan again. Keep the parcel secured.",
  ],
  CENTRE_UNAVAILABLE: [
    "dialog",
    "Centre is unavailable",
    "Handovers are paused for this centre. Keep parcels secured and contact Centre Management.",
  ],
  WRONG_CODE_TYPE: [
    "toast",
    "Wrong code type",
    "This code is for receiving a parcel, not customer collection. Ask the customer to show their collection code.",
    "code",
  ],
  INVALID_CODE: [
    "toast",
    "Code not recognized",
    "Check the code and try again. Ask the customer to open their ShopSure collection code.",
    "code",
  ],
  EXPIRED_CODE: [
    "toast",
    "Collection code expired",
    "Ask the customer to contact ShopSure for a new code. Keep the parcel secured.",
    "code",
  ],
  WRONG_CENTRE: [
    "dialog",
    "Wrong Collection Centre",
    "This parcel belongs to another centre. Check the collection address with the customer. Do not hand over a local parcel.",
  ],
  ALREADY_COLLECTED: [
    "dialog",
    "Parcel already collected",
    "This parcel was released earlier and cannot be released again. You can view the original collection record.",
  ],
  BLOCKED_EXCEPTION: [
    "dialog",
    "Parcel on hold",
    "An unresolved issue blocks handover. Keep the parcel secured and view the issue for Operations follow-up.",
  ],
  WRONG_PARCEL: [
    "dialog",
    "Different parcel selected",
    "This code does not match the parcel you opened. Check the parcel label and ask for the matching collection code.",
  ],
  NOT_READY: [
    "dialog",
    "Parcel is not ready",
    "Complete receiving, inspection and storage before customer collection.",
  ],
  HOLDER_AUTHORIZATION: [
    "dialog",
    "Collector could not be verified",
    "The collector PIN does not match. Check it with the customer. Do not release the parcel until authorization is confirmed.",
    "holderAnswer",
  ],
  VALIDATION_EXPIRED: [
    "toast",
    "Scan the code again",
    "The verification window has ended. Scan the customer code again before checking and handing over the parcel.",
  ],
  SHIFT_UNRESOLVED: [
    "dialog",
    "Finish the active handover",
    "You have unfinished receiving or collection checks. Resume that work, cancel verification, or report an issue before ending your shift.",
  ],
  RECEIVING_UNRESOLVED: [
    "dialog",
    "Receiving already in progress",
    "Finish or report the current parcel before starting another receipt. Your existing receiving checks are saved.",
  ],
  STORAGE_CONFLICT: [
    "dialog",
    "Check storage records",
    "The recorded storage locations conflict. Keep the parcel secured and ask Operations to review them.",
  ],
  STORAGE_FULL: [
    "toast",
    "Choose another shelf",
    "This shelf is full or unavailable. Select an available location for this package.",
    "shelf",
  ],
  STORAGE_TYPE: [
    "toast",
    "Choose a suitable location",
    "This location is for a different package size. Choose one of the suitable shelves shown below.",
    "shelf",
  ],
  STORAGE_FOREIGN: [
    "dialog",
    "Location belongs to another centre",
    "Use a storage location configured for your assigned centre. No parcel has been moved.",
  ],
  OFFLINE: [
    "toast",
    "Reconnect before confirming",
    "Your draft is retained. Reconnect, then retry the action. No handover has been confirmed.",
  ],
  OFF_DUTY: [
    "toast",
    "Begin your shift",
    "Turn on your shift in Profile before receiving or releasing parcels.",
  ],
  RECEIVING_INVALID: [
    "toast",
    "Check the expected parcel",
    "This parcel is not on your receiving manifest. Check the ID and confirm the arrival with the assigned courier.",
    "incomingCode",
  ],
  RECEIVING_CHECKS: [
    "toast",
    "Complete the receiving checks",
    "Check the parcel, seal, count and condition, then confirm physical placement. Nothing has been received yet.",
  ],
  RELEASE_CHECKS: [
    "toast",
    "Complete the safety checks",
    "Check the parcel, condition and collector before confirming physical handover.",
  ],
  NETWORK: [
    "toast",
    "Changes were not saved",
    "Your draft is retained. Check your connection and retry. No new receipt or release is confirmed.",
  ],
  UNKNOWN: [
    "toast",
    "Action could not be completed",
    "Keep the parcel secured and retry. If this continues, contact Operations.",
  ],
};
export function feedbackFor(error) {
  let code = error?.code;
  if (!messages[code]) {
    const text = String(error?.message || "");
    code = /offline|reconnect/i.test(text)
      ? "OFFLINE"
      : /shift before/i.test(text)
        ? "OFF_DUTY"
        : /manifest|expected parcel|already been received/i.test(text)
          ? "RECEIVING_INVALID"
          : /storage|conflict/i.test(text)
            ? "STORAGE_CONFLICT"
            : /fetch|network|save|storage is full|server|revision|updating this collection/i.test(
                  text,
                )
              ? "NETWORK"
              : "UNKNOWN";
  }
  const [kind, title, body, field] = messages[code];
  return {
    kind,
    title,
    body,
    field,
    code,
    severity: "error",
    context: error?.context || {},
  };
}
