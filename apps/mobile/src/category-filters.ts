import type { LiveProduct } from "./live-shop";

// Legacy title aliases are discovery hints only. Never persist them on a listing.
const aliases: Record<string, Record<string, RegExp>> = {
  Women: {
    Dresses: /\bdress(es)?\b/i,
    Suits: /\bsuits?\b/i,
    Shirts: /\bshirts?\b/i,
    Tops: /\btops?\b/i,
  },
  Men: {
    Shirts: /\bshirts?\b/i,
    Hoodies: /\bhoodies?\b/i,
    Sets: /\bsets?\b/i,
    Blazers: /\bblazers?\b/i,
    Trousers: /\btrousers\b/i,
    Tees: /\btees?\b/i,
  },
  Shoes: { Loafers: /\bloafers?\b/i, Sneakers: /\bsneakers?\b/i },
  Jewelry: {
    Necklaces: /\b(necklaces?|pendants?)\b/i,
    Rings: /\brings?\b/i,
    Earrings: /\b(earrings?|hoops?)\b/i,
    Bracelets: /\bbracelets?\b/i,
  },
  Bags: {
    Totes: /\b(totes?|shopper)\b/i,
    "Top handle": /\btop[- ]handle\b/i,
    "Mini bags": /\bmini\b/i,
    Travel: /\btravel\b/i,
    Crossbody: /\bcrossbody\b/i,
    Shoulder: /\bshoulder\b/i,
  },
  Accessories: {
    Sunglasses: /\b(shades|sunglasses)\b/i,
    Belts: /\bbelts?\b/i,
    Scarves: /\b(scarf|scarves)\b/i,
    Hats: /\b(hats?|caps?)\b/i,
  },
};
export function childLabel(p: LiveProduct, category: string) {
  const names = Object.entries(aliases[category] ?? {}).filter(([, test]) =>
    test.test(p.name),
  );
  return p.subcategory || (names.length === 1 ? names[0][0] : "");
}
export function matchesSku(
  p: LiveProduct,
  f: { size: string; colour: string; stock: boolean },
) {
  return p.variants.some(
    (v) =>
      (!f.size || v.size === f.size) &&
      (!f.colour || (v.colour || v.color) === f.colour) &&
      (!f.stock || v.inStock),
  );
}
