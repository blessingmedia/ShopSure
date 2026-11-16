import { products } from "../data/catalog.js";
export const STUDIO_VERSION = 1;
export function createStudioSeed(now = Date.now()) {
  const catalog = products.map((p, i) => ({
    ...p,
    status: "Published",
    createdAt: now - i * 60000,
    updatedAt: now,
  }));
  const dress = catalog.find((p) => p.id === "pleated-maxi-dress");
  dress.createdAt = now - 30000;
  catalog.find((p) => p.id === "ivory-coord-set").createdAt = now - 60000;
  catalog.find((p) => p.id === "classic-handbag").createdAt = now - 90000;
  catalog.find((p) => p.id === "ivory-camisole").createdAt = now - 600000;
  const template = catalog[0];
  catalog.push({
    ...template,
    id: "studio-seasonal-draft",
    name: "Seasonal Blazer Edit",
    status: "Draft",
    createdAt: now - 900000,
    variants: template.variants.map((v) => ({
      ...v,
      sku: "draft-" + v.sku,
      stock: 0,
    })),
  });
  catalog.push({
    ...template,
    id: "studio-archive-edit",
    name: "Previous Season Blazer",
    status: "Archived",
    createdAt: now - 990000,
    variants: template.variants.map((v) => ({
      ...v,
      sku: "archive-" + v.sku,
      stock: 0,
    })),
  });
  catalog.push({
    ...template,
    id: "studio-review-sample",
    name: "Studio Review Sample",
    status: "Submitted for Review",
    createdAt: now - 999000,
    variants: template.variants.map((v) => ({ ...v, sku: "review-" + v.sku })),
  });
  return {
    version: STUDIO_VERSION,
    seededAt: now,
    catalog,
    stores: {
      boutique: {
        id: "boutique",
        name: "Emerald Boutique",
        location: "Harare, Zimbabwe",
        origin: "Harare",
        description:
          "Modern, elegant and affordable fashion for the confident you. Curated styles for every occasion.",
        cover: "studio-store-cover.webp",
        logo: null,
        status: "Approved",
        hours: {
          weekdays: "09:00–17:00",
          saturday: "09:00–13:00",
          sunday: "Closed",
        },
        payout: {
          method: "Bank transfer",
          reference: "DEMO-EB",
          currency: "USD",
        },
      },
    },
    collections: [
      {
        id: "workwear",
        sellerId: "boutique",
        name: "Workwear",
        productIds: ["tailored-blazer", "ivory-camisole"],
        image: "clean-blazer.webp",
      },
      {
        id: "dresses",
        sellerId: "boutique",
        name: "Dresses",
        productIds: ["pleated-maxi-dress", "elegant-dress"],
        image: "studio-pleated-dress.webp",
      },
      {
        id: "accessories",
        sellerId: "boutique",
        name: "Accessories",
        productIds: ["classic-handbag", "gold-hoops", "coin-pendant"],
        image: "clean-bag.webp",
      },
    ],
    notifications: [
      {
        id: "seed-stock",
        sellerId: "boutique",
        title: "Two dress variants need attention",
        body: "Review the Pleated Maxi Dress inventory before your next dispatch.",
        route: { tab: "Products", filter: "Low stock" },
        at: now,
        read: false,
      },
      {
        id: "seed-review",
        sellerId: "boutique",
        title: "Your store is approved",
        body: "Emerald Boutique can publish reviewed fashion listings.",
        route: { tab: "Store" },
        at: now - 3600000,
        read: false,
      },
    ],
    audit: [],
  };
}
export function createStudioOrders(now = Date.now()) {
  const states = [
    "New",
    "New",
    "Available",
    "Available",
    "Ready for ShopSure collection",
    "Ready for ShopSure collection",
    "Collected by ShopSure",
    "Collected by ShopSure",
  ];
  const productIds = [
    "tailored-blazer",
    "pleated-maxi-dress",
    "ivory-coord-set",
    "ivory-camisole",
    "pleated-maxi-dress",
    "classic-handbag",
    "tailored-blazer",
    "pleated-maxi-dress",
  ];
  return states.map((state, i) => {
    const p = products.find((p) => p.id === productIds[i]),
      v = p.variants.find((v) => v.stock > 0),
      id = `SS-STUDIO-${1028 + i}`;
    const createdAt =
      now - (i < 6 ? (i + 1) * 3600000 : (i === 6 ? 2 : 12) * 86400000);
    const completed = i > 5;
    const lines = [
      {
        id: p.id,
        sku: v.sku,
        key: v.sku,
        name: p.name,
        color: v.color,
        size: v.size,
        qty: completed ? 3 : 1,
        priceCents: p.priceCents,
        sellerId: p.sellerId,
      },
    ];
    if (completed) {
      const bag = products.find((p) => p.id === "classic-handbag");
      lines.push({
        id: bag.id,
        sku: bag.variants[0].sku,
        name: bag.name,
        color: "Black",
        size: "One Size",
        qty: 2,
        priceCents: bag.priceCents,
        sellerId: "boutique",
      });
    }
    return {
      id,
      studioFixture: true,
      customerId: "anonymous-studio-repeat",
      createdAt,
      ...(completed ? { completedAt: createdAt + 3600000 } : {}),
      status: completed
        ? "Collected"
        : state === "New"
          ? "Placed"
          : "Confirmed",
      method: "pickup",
      town: "Gweru",
      centreId: "gweru",
      centreName: "Gweru Demo Collection Hub",
      delivererId: "studio-courier",
      currency: "USD",
      lines,
      subtotalCents: lines.reduce((s, l) => s + l.qty * l.priceCents, 0),
      totalCents: lines.reduce((s, l) => s + l.qty * l.priceCents, 0),
      quote: {
        cents: 0,
        groups: [
          {
            key: "boutique-Harare",
            sellerId: "boutique",
            origin: "Harare",
            distanceKm: 276,
            cents: 0,
          },
        ],
      },
      events: [{ status: "Placed", at: createdAt }],
      fulfillment: {
        boutique: {
          status: state,
          availabilityStatus: state === "New" ? "Pending" : "Available",
          ...([
            "Ready for ShopSure collection",
            "Collected by ShopSure",
          ].includes(state)
            ? { collectionStatus: state }
            : {}),
          updatedAt: createdAt,
          handoffRef: `HO-${id}-boutique`,
          events: [{ status: state, at: createdAt }],
        },
      },
    };
  });
}
