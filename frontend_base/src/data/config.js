// Editable illustrative ROAD route positions along the requested pilot corridor.
// Not GPS/straight-line distances or a verified operational tariff.
export const shippingConfig = {
  rateMilliDollars: 29,
  routeKm: {
    Harare: 0,
    Norton: 40,
    Chegutu: 105,
    Kadoma: 141,
    Kwekwe: 213,
    Gweru: 276,
  },
  homeTowns: ["Harare", "Norton", "Chegutu", "Kadoma", "Kwekwe", "Gweru"],
};
export const towns = Object.keys(shippingConfig.routeKm);
export const centres = towns.map((town) => ({
  id: town.toLowerCase(),
  town,
  name: `${town} Demo Collection Hub`,
  address: `Demo highway collection point, ${town} — location unverified`,
  enabled: true,
  roadKm: shippingConfig.routeKm[town],
}));
import { courierProfiles } from "../domain/courier.js";
export const profiles = [
  { id: "customer-demo", role: "customer", name: "Tariro Demo" },
  {
    id: "retailer-demo",
    role: "retailer",
    name: "Boutique Operations",
    sellerId: "boutique",
  },
  ...courierProfiles,
  {
    id: "pickup-demo",
    role: "pickup",
    name: "Gweru Collection Team",
    centreId: "gweru",
  },
  { id: "admin-demo", role: "admin", name: "Platform Operations" },
  { id: "superadmin-demo", role: "superadmin", name: "Platform Oversight" },
];
export const timelines = {
  pickup: [
    "Placed",
    "Packing",
    "Handed Over",
    "In Transit",
    "Ready for Pickup",
    "Collected",
  ],
  home: ["Placed", "Packing", "Handed Over", "In Transit", "Delivered"],
};
export const initialOperations = {
  centres,
  retailers: [
    { id: "boutique", name: "ShopSure Boutique", status: "Approved" },
    { id: "new-retailer", name: "Demo Fashion Studio", status: "Pending" },
  ],
  invitations: [],
  admins: [{ id: "admin-demo", name: "Platform Operations", active: true }],
  audit: [],
  settings: { maintenance: false },
  shipping: shippingConfig,
};
