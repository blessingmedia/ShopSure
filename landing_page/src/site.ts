import configuration from "./site-config.json";

// Public destinations only. Credentials never belong in this configuration.
export function publicUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

export const site = {
  ...configuration,
  launchStatus:
    configuration.launchStatus === "controlled-pilot" ? "controlled-pilot" : "pilot-preparation",
  pilotLabel:
    configuration.launchStatus === "controlled-pilot" ? "CONTROLLED PILOT" : "PILOT IN PREPARATION",
  pilotSummary:
    configuration.launchStatus === "controlled-pilot"
      ? "Controlled pilot. Coverage varies by location."
      : "Pilot operations in preparation.",
  publicOrigin: publicUrl(configuration.publicOrigin)
    ? new URL(publicUrl(configuration.publicOrigin)).origin
    : "",
  appDownloadUrl: publicUrl(configuration.appDownloadUrl),
  interactiveDemoUrl: publicUrl(configuration.interactiveDemoUrl),
  instagramUrl: publicUrl(configuration.instagramUrl),
  returnsPolicyUrl: publicUrl(configuration.returnsPolicyUrl),
  contactEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuration.contactEmail)
    ? configuration.contactEmail
    : "",
  formEndpoints: Object.fromEntries(
    Object.entries(configuration.formEndpoints).map(([key, value]) => [key, publicUrl(value)]),
  ) as typeof configuration.formEndpoints,
};

export type Page = "home" | "retailers" | "privacy" | "terms" | "not-found";
export type Inquiry = "customer" | "retailer" | "investor" | "contact";
export function pageForPath(pathname: string): Page {
  const normalized = pathname.replace(/\/index\.html$/, "/").replace(/\/+$/, "") || "/";
  const routes: Record<string, Page> = {
    "/": "home",
    "/retailers": "retailers",
    "/privacy": "privacy",
    "/terms": "terms",
  };
  return routes[normalized] || "not-found";
}
export const towns = ["Harare", "Norton", "Chegutu", "Kadoma", "Kwekwe", "Gweru"];
export const categories = [
  "Women's fashion",
  "Men's fashion",
  "Jewelry",
  "Bags",
  "Shoes",
  "Fashion accessories",
];

export const questions = [
  {
    q: "Is ShopSure free?",
    a: `Yes. Joining and browsing ShopSure is free for customers. Product prices and applicable delivery charges are separate. ${site.appDownloadUrl ? "Use the free app link on this page to find the public application." : "Public app access is not open yet; we are preparing the pilot."}`,
  },
  {
    q: "Can I shop directly on the website?",
    a: "The website introduces ShopSure and its features. The complete shopping experience is designed for the mobile app. The screens here are genuine frontend demonstrations, not a live catalog or a way to place an order.",
  },
  {
    q: "Which towns does ShopSure cover?",
    a: `Our initial pilot focuses on the Harare–Gweru corridor, including Norton, Chegutu, Kadoma and Kwekwe. Availability depends on the specific approved fulfillment location. ${site.pilotSummary} This is not a nationwide delivery service.`,
  },
  {
    q: "How much does delivery cost?",
    a: "Delivery is to be calculated according to eligible fulfillment routes and shown before an order is confirmed. Charges will vary by location. Pilot routes, fees and collection locations are still being finalized.",
  },
  {
    q: "Which payment methods are supported?",
    a: "Mobile money, cards, USD cash where supported, and approved collection/payment options are planned pilot capabilities. No payment-provider partnerships are being claimed. Available methods will be shown clearly at checkout as the pilot expands.",
  },
  {
    q: "Can I sell my products on ShopSure?",
    a: "Fashion retailers can prepare an application covering their business, town and product category. Applications will be reviewed before approval. Retailer commercial terms and onboarding requirements will be shared before a retailer commits; sales are not guaranteed.",
  },
  {
    q: "How do I choose the right size?",
    a: "The product frontend demonstrates size selection and a size-guide entry point. The intended experience includes available variants and relevant retailer-supplied measurements. Fit information should be checked for each item; sizes can vary between retailers.",
  },
  {
    q: "What happens if something goes wrong with my order?",
    a: "ShopSure is intended to manage customer-facing support and coordinate order issues, rather than ask customers to negotiate with retailers. Support channels, escalation steps and the returns policy will be published before live orders open. Applicable consumer rights remain unaffected.",
  },
];

export function metadata(page: Page) {
  const descriptions: Record<Page, { title: string; description: string; path: string }> = {
    home: {
      title: "ShopSure Zimbabwe | Discover Fashion Across Towns",
      description:
        "Discover women's and men's fashion, shoes, bags, jewelry and accessories from participating Zimbabwean retailers. ShopSure brings style closer to home.",
      path: "/",
    },
    retailers: {
      title: "Sell on ShopSure | Fashion Retailers in Zimbabwe",
      description:
        "Explore ShopSure Studio and prepare your retailer application. Organize fashion products, sizes, stock and orders for the Harare–Gweru pilot.",
      path: "/retailers",
    },
    privacy: {
      title: "Privacy Policy | ShopSure",
      description:
        "How this ShopSure introduction website handles inquiry drafts, configured forms and your information.",
      path: "/privacy",
    },
    terms: {
      title: "Website Terms & Pilot Information | ShopSure",
      description:
        "Understand the ShopSure pilot, demonstration screens and website terms before joining or applying.",
      path: "/terms",
    },
    "not-found": {
      title: "Page Not Found | ShopSure",
      description:
        "This ShopSure page could not be found. Return home to explore the fashion marketplace or visit the retailer guide.",
      path: "/404.html",
    },
  };
  const info = descriptions[page];
  const socialImagePath = `/brand/${page === "retailers" ? "retailers-social" : "shopsure-social"}.jpg`;
  return {
    ...info,
    socialImage: site.publicOrigin ? `${site.publicOrigin}${socialImagePath}` : socialImagePath,
    socialImageAlt:
      page === "retailers"
        ? "ShopSure Studio — Your next customer might be in another town."
        : "ShopSure — Style closer to home.",
    canonical: site.publicOrigin && page !== "not-found" ? `${site.publicOrigin}${info.path}` : "",
    robots: site.publicOrigin && page !== "not-found" ? "index, follow" : "noindex, nofollow",
  };
}
