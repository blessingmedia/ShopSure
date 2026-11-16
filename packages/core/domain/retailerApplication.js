export function validateApplication(input, now = new Date(), minimumAge = 18) {
  if (
    !input.name?.trim() ||
    !input.origin ||
    !input.documentType ||
    !input.documentSelected ||
    !input.selfieChecked
  )
    throw Error("Complete business details and both demo identity checks.");
  const dob = new Date(input.dob + "T00:00:00Z");
  const today = now.toISOString().slice(0, 10);
  const cutoff = new Date(today + "T00:00:00Z");
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - minimumAge);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.dob || "") ||
    !Number.isFinite(dob.getTime()) ||
    dob.toISOString().slice(0, 10) !== input.dob ||
    dob > cutoff ||
    dob.getUTCFullYear() < 1900
  )
    throw Error(
      `The accepted identity document must show a valid date of birth confirming eligibility (${minimumAge}+).`,
    );
  // Persist only business data and mock results. Never persist DOB or uploaded files.
  return {
    name: input.name.trim(),
    origin: input.origin,
    description: input.description?.trim() || "",
    documentType: input.documentType,
    documentStatus: "Mock document check",
    identityStatus: "Mock identity/liveness check",
    adultStatus: "Demo document DOB check passed",
    status: "Pending",
    submittedAt: now.getTime(),
  };
}
export function reviewApplication(user, application, decision) {
  if (!["admin", "superadmin"].includes(user?.role))
    throw Error("Authorized demo administrator required.");
  if (
    application.status !== "Pending" ||
    !["Approved", "Changes requested"].includes(decision)
  )
    throw Error("Invalid application review.");
  return {
    ...application,
    status: decision,
    reviewedAt: Date.now(),
    reviewedBy: user.id,
  };
}

export function approvedApplicationFor(user, retailers) {
  return user?.id
    ? retailers.find((r) => r.customerId === user.id && r.status === "Approved")
    : undefined;
}
