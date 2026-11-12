// Explicit illustrative service areas, not a claim of operating coverage.
export const demoAddressAreas = Object.fromEntries(
  ["Harare", "Norton", "Chegutu", "Kadoma", "Kwekwe", "Gweru"].map((town) => [
    town,
    [
      {
        id: town.toLowerCase() + "-central",
        label: "Town centre demo zone (unverified)",
      },
    ],
  ]),
);
export function validateDeliveryAddress(town, address, homeTowns) {
  if (
    !homeTowns.includes(town) ||
    !demoAddressAreas[town]?.some((zone) => zone.id === address.area)
  )
    throw Error(
      "Address coverage is not confirmed. Choose a supported demo service area or pickup centre.",
    );
  if (
    address.name.trim().length < 2 ||
    address.street.trim().length < 8 ||
    !/^\+?[\d\s-]{9,15}$/.test(address.phone)
  )
    throw Error(
      "Enter a recipient, full street address and valid demo phone number.",
    );
  return true;
}
