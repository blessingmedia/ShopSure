export async function seedCustomerOrder(
  page,
  { status = "Ready for Pickup", expired = false } = {},
) {
  await page.addInitScript(
    ({ status, expired }) => {
      if (localStorage.getItem("shopsure-quality-fixture")) return;
      const now = Date.now(),
        id = "SS-QUALITY",
        line = {
          id: "tailored-blazer",
          sku: "tailored-blazer-0-1",
          key: "tailored-blazer-0-1",
          name: "Emerald Tailored Blazer",
          color: "Emerald",
          size: "M",
          qty: 1,
          priceCents: 4500,
          sellerId: "boutique",
        };
      const order = {
        id,
        customerId: "customer-demo",
        status,
        createdAt: now,
        method: "pickup",
        town: "Gweru",
        centreId: "gweru",
        centreName: "Gweru Demo Collection Hub",
        subtotalCents: 4500,
        totalCents: 5300,
        currency: "USD",
        lines: [line],
        quote: {
          cents: 800,
          groups: [
            {
              key: "boutique-Harare",
              sellerId: "boutique",
              origin: "Harare",
              distanceKm: 276,
              cents: 800,
            },
          ],
        },
        events: [
          { status: "Placed", at: now - 1000 },
          { status, at: now },
        ],
        token:
          status === "Ready for Pickup"
            ? {
                value: "DEMO-QUALITY-CODE",
                expires: expired ? now - 1000 : now + 86400000,
                used: false,
              }
            : undefined,
      };
      localStorage.setItem("shopsure-demo-v2-orders", JSON.stringify([order]));
      localStorage.setItem(
        "shopsure-demo-v2-customer-session",
        JSON.stringify({
          id: "customer-demo",
          role: "customer",
          name: "Fixture Shopper",
        }),
      );
      localStorage.setItem(
        "shopsure-demo-v2-inventory",
        JSON.stringify({ "tailored-blazer-0-1": 6 }),
      );
      localStorage.setItem("shopsure-quality-fixture", "1");
    },
    { status, expired },
  );
}
