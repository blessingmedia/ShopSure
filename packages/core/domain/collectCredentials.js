// Explicit pilot fixtures. No secret is calculated from an order reference.
// Production must issue, store and validate this factor on the trusted server.
export const collectorPinFixtures = Object.freeze({
  "PKG-1028-A": "684219",
  "PKG-1032-A": "391746",
  "PKG-1035-A": "827463",
  "PKG-1038-A": "572816",
  "PKG-1040-A": "946283",
  "PKG-1041-A": "238795",
  "PKG-1050-A": "761492",
  "PKG-1050-B": "429637",
  "PKG-1011-A": "813526",
  "PKG-1012-A": "367941",
  "PKG-1013-A": "592738",
  "PKG-1014-A": "724185",
  "PKG-1015-A": "185963",
  "PKG-1043-A": "458731",
  "PKG-1044-A": "936172",
});
export function collectorPin(parcelId) {
  if (collectorPinFixtures[parcelId]) return collectorPinFixtures[parcelId];
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  return String(random[0] % 1000000).padStart(6, "0");
}
export function upgradeCollectAuthorization(state) {
  if (state.collectAuthorizationVersion === 2) return state;
  const next = structuredClone(state);
  for (const p of next.parcels || []) {
    if (
      !p.collectionCredential ||
      p.collectionCredential.authorizationVersion === 2
    )
      continue;
    p.collectionCredential.holderAnswer = collectorPin(p.parcelId);
    p.collectionCredential.authorizationVersion = 2;
  }
  next.collectAuthorizationVersion = 2;
  next.collectVerifications = {};
  return next;
}
