import { collectError } from "./collectErrors.js";
// One capacity unit is one parcel slot in this pilot. Package class is an
// explicit compatibility constraint, not a substitute for future dimensions.
export const packageTypes = ["SMALL", "STANDARD", "MEDIUM", "OVERSIZED"];
const layouts = {
  kadoma: [
    [
      "A",
      "Small parcels",
      ["SMALL", "STANDARD"],
      ["A-01", "A-02", "A-03", "A-04"],
    ],
    [
      "B",
      "Medium parcels",
      ["MEDIUM"],
      ["B-03", "B-04", "B-05", "B-06", "B-07"],
    ],
    ["C", "Oversized parcels", ["OVERSIZED"], ["C-01", "C-02", "C-03"]],
  ],
  gweru: [
    [
      "A",
      "Counter storage",
      ["SMALL", "STANDARD", "MEDIUM"],
      ["A-01", "A-02", "A-03"],
    ],
    ["O", "Oversized bay", ["OVERSIZED"], ["O-01", "O-02"]],
  ],
};
export function updateStorageOccupancy(s) {
  for (const location of s.storageLocations)
    location.occupiedCapacity = s.parcelStorageAssignments.filter(
      (a) =>
        a.assignmentStatus === "ACTIVE" &&
        a.storageLocationId === location.locationId,
    ).length;
}
export function initializeCollectStorage(state, now = Date.now()) {
  if (state.collectStorageVersion === 1) return state;
  const s = structuredClone(state);
  s.collectStorageVersion = 1;
  s.collectionCentres = [];
  s.storageZones = [];
  s.storageLocations = [];
  s.parcelStorageAssignments = [];
  for (const [centreId, zones] of Object.entries(layouts)) {
    const centre = {
      centreId,
      name: `${centreId === "kadoma" ? "Kadoma" : "Gweru"} Collection Centre`,
      town: centreId === "kadoma" ? "Kadoma" : "Gweru",
      operationalStatus: "ACTIVE",
      configuredStorageLocations: [],
    };
    s.collectionCentres.push(centre);
    for (const [zone, zoneName, acceptedPackageTypes, codes] of zones) {
      const zoneId = `${centreId}:${zone}`;
      s.storageZones.push({ zoneId, centreId, zoneName, status: "ACTIVE" });
      for (const displayCode of codes) {
        const locationId = `${centreId}:${displayCode}`;
        centre.configuredStorageLocations.push(locationId);
        s.storageLocations.push({
          locationId,
          centreId,
          zoneId,
          displayCode,
          capacity: 1,
          occupiedCapacity: 0,
          acceptedPackageTypes,
          status: "ACTIVE",
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  }
  for (const p of s.parcels || []) {
    if (!p.collectStatus || !p.centreId) continue;
    p.packageType ||=
      p.shelf?.startsWith("B-") && p.centreId === "kadoma"
        ? "MEDIUM"
        : p.shelf?.startsWith("C-")
          ? "OVERSIZED"
          : "SMALL";
    if (p.custody !== "CENTRE" || !p.shelf || p.collectStatus === "COLLECTED")
      continue;
    const locationId = `${p.centreId}:${p.shelf}`;
    let location = s.storageLocations.find((l) => l.locationId === locationId);
    if (!location) {
      // Preserve recorded physical custody without making an unverified legacy
      // shelf eligible for new placement.
      location = {
        locationId,
        centreId: p.centreId,
        zoneId: `${p.centreId}:legacy`,
        displayCode: p.shelf,
        capacity: 1,
        occupiedCapacity: 0,
        acceptedPackageTypes: packageTypes,
        status: "UNAVAILABLE",
        createdAt: now,
        updatedAt: now,
      };
      s.storageLocations.push(location);
      s.collectionCentres
        .find((c) => c.centreId === p.centreId)
        ?.configuredStorageLocations.push(locationId);
      if (!s.storageZones.some((z) => z.zoneId === location.zoneId))
        s.storageZones.push({
          zoneId: location.zoneId,
          centreId: p.centreId,
          zoneName: "Legacy layout — management review",
          status: "UNAVAILABLE",
        });
    }
    const assignmentId = `SA-MIGRATED-${p.parcelId}`;
    s.parcelStorageAssignments.push({
      assignmentId,
      centreId: p.centreId,
      parcelId: p.parcelId,
      storageLocationId: locationId,
      assignedBy: p.inspection ? "recorded-receiving-staff" : "demo-fixture",
      assignedAt: p.receivedAt || now,
      removedAt: null,
      assignmentStatus: "ACTIVE",
      operationId: `MIGRATE-${p.parcelId}`,
      seeded: !!p.seeded,
    });
    p.storageAssignmentId = assignmentId;
  }
  updateStorageOccupancy(s);
  return s;
}
export function storageAvailability(state, user, type) {
  const s = initializeCollectStorage(state);
  const centre = s.collectionCentres.find((c) => c.centreId === user.centreId);
  return s.storageLocations
    .filter((l) => l.centreId === user.centreId)
    .map((l) => {
      const assignments = s.parcelStorageAssignments.filter(
        (a) =>
          a.assignmentStatus === "ACTIVE" &&
          a.storageLocationId === l.locationId,
      );
      const compatible = !type || l.acceptedPackageTypes.includes(type);
      const active =
        centre?.operationalStatus === "ACTIVE" &&
        l.status === "ACTIVE" &&
        s.storageZones.some(
          (z) => z.zoneId === l.zoneId && z.status === "ACTIVE",
        );
      return {
        ...l,
        id: l.displayCode,
        occupied: assignments.length,
        parcelIds: assignments.map((a) => a.parcelId),
        zoneName: s.storageZones.find((z) => z.zoneId === l.zoneId)?.zoneName,
        compatible,
        available: active && compatible && assignments.length < l.capacity,
        reason: !active
          ? "Unavailable"
          : assignments.length >= l.capacity
            ? "Occupied"
            : !compatible
              ? "Different package size"
              : "Available",
      };
    });
}
export function placeInStorage(s, p, user, reference, now, operationId) {
  const location = storageAvailability(s, user, p.packageType).find(
    (l) => l.locationId === reference || l.displayCode === reference,
  );
  if (!location)
    throw collectError(
      "STORAGE_FOREIGN",
      "Storage location is not available at your centre.",
    );
  if (
    location.reason === "Unavailable" ||
    location.occupied >= location.capacity
  )
    throw collectError(
      "STORAGE_FULL",
      "This shelf is full or unavailable. Choose another location.",
    );
  if (!location.compatible)
    throw collectError(
      "STORAGE_TYPE",
      "This package type does not fit this location. Choose a compatible shelf.",
    );
  if (
    s.parcelStorageAssignments.some(
      (a) => a.parcelId === p.parcelId && a.assignmentStatus === "ACTIVE",
    )
  )
    throw Error(
      "Parcel already has an active storage assignment. Use relocation.",
    );
  const assignment = {
    assignmentId: `SA-${crypto.randomUUID()}`,
    centreId: user.centreId,
    parcelId: p.parcelId,
    storageLocationId: location.locationId,
    assignedBy: user.id,
    assignedAt: now,
    removedAt: null,
    assignmentStatus: "ACTIVE",
    operationId,
    seeded: false,
  };
  s.parcelStorageAssignments.push(assignment);
  p.storageAssignmentId = assignment.assignmentId;
  p.shelf = location.displayCode;
  updateStorageOccupancy(s);
  return assignment;
}
export function removeFromStorage(s, p, user, now, reason) {
  const active = s.parcelStorageAssignments.filter(
    (a) => a.parcelId === p.parcelId && a.assignmentStatus === "ACTIVE",
  );
  if (active.length !== 1 || active[0].centreId !== user.centreId)
    throw collectError(
      "STORAGE_CONFLICT",
      "Conflicting storage records. Keep the parcel secured and contact Operations.",
    );
  Object.assign(active[0], {
    assignmentStatus: "REMOVED",
    removedAt: now,
    removedBy: user.id,
    removalReason: reason,
  });
  updateStorageOccupancy(s);
}
export function configureStorage(state, user, input, c) {
  if (!(
    (user?.id === "admin-demo" && user.role === "admin") ||
    (user?.id === "superadmin-demo" && user.role === "superadmin")
  ))
    throw Error("Authorized centre management or admin required.");
  const s = initializeCollectStorage(state, c?.now);
  const next = structuredClone(s),
    l = next.storageLocations.find((l) => l.locationId === input.locationId);
  if (!l) throw Error("Unknown configured storage location.");
  const capacity = input.capacity ?? l.capacity;
  const types = input.acceptedPackageTypes ?? l.acceptedPackageTypes;
  if (
    !Number.isInteger(capacity) ||
    capacity < Math.max(1, l.occupiedCapacity) ||
    !Array.isArray(types) ||
    !types.length ||
    types.some((t) => !packageTypes.includes(t)) ||
    (input.status && !["ACTIVE", "UNAVAILABLE"].includes(input.status))
  )
    throw Error(
      "Storage configuration must preserve capacity and valid package types.",
    );
  if (
    next.parcelStorageAssignments.some(
      (a) =>
        a.storageLocationId === l.locationId &&
        a.assignmentStatus === "ACTIVE" &&
        !types.includes(
          next.parcels.find((p) => p.parcelId === a.parcelId)?.packageType,
        ),
    )
  )
    throw Error(
      "Relocate incompatible stored parcels before changing this location.",
    );
  Object.assign(l, {
    capacity,
    acceptedPackageTypes: types,
    status: input.status || l.status,
    updatedAt: c?.now ?? Date.now(),
  });
  next.handoffAudit.push({
    eventId: `SC-${crypto.randomUUID()}`,
    type: "STORAGE_CONFIGURED",
    entityId: l.locationId,
    actorId: user.id,
    at: l.updatedAt,
  });
  return next;
}
