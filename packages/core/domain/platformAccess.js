// Shared browser-demo grants. Production must enforce these on the server.
export function platformGrant(s, user) {
  return s.control?.accounts?.[user?.id];
}
export function hasPlatformAccess(s, user, role = user?.role) {
  if (
    !user?.id ||
    !role ||
    (user.expiresAt != null && user.expiresAt <= Date.now())
  )
    return false;
  const grant = platformGrant(s, user);
  return (
    (!grant || grant.status === "Active") &&
    (grant?.role || user.role) === role &&
    user.role === role &&
    (!grant?.scope ||
      !["pickup", "deliverer"].includes(role) ||
      grant.scope === (role === "pickup" ? user.centreId : user.organizationId))
  );
}
export function requirePlatformAccess(s, user) {
  if (!hasPlatformAccess(s, user))
    throw Error(
      "Your workspace access has changed. Sign in with an authorized profile.",
    );
}
