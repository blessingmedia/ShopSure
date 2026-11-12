import { additionalProducts } from "./additionalProducts.js";
export const ASSET = (import.meta.env?.BASE_URL || "/") + "assets/";
export const categories = [
  ["Women", "Women", "dress", "clean-blazer.webp"],
  ["Men", "Men", "shirt", "clean-hoodie.webp"],
  ["Jewelry", "Jewelry", "gem", "clean-earrings.webp"],
  ["Bags", "Bags", "bag", "clean-bag.webp"],
  ["Shoes", "Shoes", "shoe", "clean-other.webp"],
  ["Accessories", "Accessories", "gem", "clean-scarf.webp"],
].map(([id, label, icon, image]) => ({ id, label, icon: id, image }));
const seed = [
  [
    "tailored-blazer",
    "Emerald Tailored Blazer",
    "Women",
    4500,
    6200,
    "blazer",
    ["Emerald"],
    ["S", "M", "L", "XL"],
    "boutique",
    "Harare",
  ],
  [
    "ivory-camisole",
    "Ivory Camisole",
    "Women",
    1800,
    null,
    "top",
    ["Ivory"],
    ["S", "M", "L", "XL"],
    "boutique",
    "Harare",
  ],
  [
    "classic-handbag",
    "Structured Handbag",
    "Bags",
    4200,
    5800,
    "bag",
    ["Black"],
    ["One Size"],
    "boutique",
    "Harare",
  ],
  [
    "oversized-hoodie",
    "Oversized Hoodie",
    "Men",
    2800,
    null,
    "hoodie",
    ["Black", "Grey"],
    ["S", "M", "L", "XL"],
    "urban",
    "Kadoma",
  ],
  [
    "linen-shirt",
    "Linen Shirt",
    "Men",
    3250,
    null,
    "shirt",
    ["Cream"],
    ["S", "M", "L", "XL"],
    "urban",
    "Kadoma",
  ],
  [
    "elegant-dress",
    "Emerald Midi Dress",
    "Women",
    5400,
    null,
    "dress",
    ["Emerald"],
    ["S", "M", "L", "XL"],
    "boutique",
    "Harare",
  ],
  [
    "mens-loafers",
    "Leather Loafers",
    "Shoes",
    3800,
    null,
    "other",
    ["Black"],
    ["39", "40", "41", "42", "43"],
    "steps",
    "Harare",
  ],
  [
    "gold-hoops",
    "Gold-tone Hoops",
    "Jewelry",
    1200,
    null,
    "earrings",
    ["Gold"],
    ["One Size"],
    "boutique",
    "Harare",
  ],
  [
    "silk-scarf",
    "Sage Satin Scarf",
    "Accessories",
    1450,
    null,
    "scarf",
    ["Sage"],
    ["One Size"],
    "boutique",
    "Harare",
  ],
];
const originalProducts = seed.map(
  (
    [
      id,
      name,
      category,
      priceCents,
      originalCents,
      art,
      colors,
      sizes,
      sellerId,
      origin,
    ],
    i,
  ) => ({
    id,
    name,
    category,
    priceCents,
    originalCents,
    price: priceCents / 100,
    original: originalCents ? originalCents / 100 : undefined,
    image: `clean-${art}.webp`,
    gallery: [
      `clean-${art}.webp`,
      ...(id === "tailored-blazer"
        ? ["editorial.webp"]
        : [`clean-${art}-alt.webp`]),
    ],
    colorImages:
      art === "hoodie"
        ? {
            Black: ["clean-hoodie.webp", "clean-hoodie-alt.webp"],
            Grey: ["clean-hoodie-grey.webp"],
          }
        : null,
    description:
      "An easy-to-style piece from the ShopSure demo fashion edit. Product details, materials, measurements and reviews are illustrative and need retailer verification.",
    sellerId,
    seller:
      sellerId === "boutique"
        ? "ShopSure Boutique"
        : sellerId === "urban"
          ? "Urban Street ZW"
          : "Steps Zimbabwe",
    origin,
    colors: colors.map((name) => ({
      name,
      hex: {
        Emerald: "#075b43",
        Ivory: "#f0e9da",
        Black: "#222",
        Grey: "#999",
        Cream: "#ddd3bf",
        Gold: "#b99945",
        Sage: "#a5b69e",
      }[name],
    })),
    sizes,
    variants: colors.flatMap((color, c) =>
      sizes.map((size, s) => ({
        sku: `${id}-${c}-${s}`,
        color,
        size,
        stock: s === 3 && c === 0 ? 0 : 6 + s,
      })),
    ),
    rating: 4.7,
    sold: 64 + i * 7,
    reviews: 12,
    tag: originalCents ? "SALE" : i < 2 ? "NEW" : null,
    badges: originalCents ? ["SALE"] : i < 2 ? ["NEW"] : [],
    material:
      category === "Bags"
        ? "Demo: synthetic leather"
        : category === "Jewelry"
          ? "Demo: gold-tone alloy"
          : category === "Shoes"
            ? "Demo: leather upper"
            : "Demo: cotton blend; verify composition with ShopSure",
    care: "Demo: gentle care; follow the verified garment label.",
    fit: "Illustrative sizing only. Compare a well-fitting garment. Fit varies by brand and cut; no fit guarantee.",
    measurements:
      category === "Bags"
        ? "28 × 20 × 11 cm; handle drop 12 cm, strap drop 48 cm"
        : category === "Jewelry"
          ? "Hoop diameter 20 mm; not a ring"
          : category === "Accessories"
            ? "70 × 70 cm"
            : null,
    sizeChart:
      category === "Shoes"
        ? sizes.map((size, j) => ({
            size,
            uk: String(5 + j),
            us: String(6 + j),
            eu: size,
            measurement: `${24.5 + j * 0.5} cm foot length`,
          }))
        : sizes[0] === "One Size"
          ? []
          : sizes.map((size, j) => ({
              size,
              uk: category === "Men" ? String(34 + j * 2) : String(8 + j * 2),
              us: category === "Men" ? String(34 + j * 2) : String(4 + j * 2),
              eu: category === "Men" ? String(44 + j * 2) : String(36 + j * 2),
              measurement: `Chest ${84 + j * 6}–${89 + j * 6}; waist ${66 + j * 6}–${71 + j * 6} cm`,
            })),
  }),
);
const mergedProducts = [
  ...originalProducts.slice(0, 2),
  ...additionalProducts.slice(0, 5),
  ...originalProducts.slice(2),
  ...additionalProducts.slice(5),
];
const freshIds = new Set([
  "ivory-camisole",
  "sky-blue-wrap-suit",
  "royal-check-blazer",
  "classic-sunglasses",
  "coin-pendant",
]);
const studioDress = {
  ...originalProducts.find(p => p.id === "elegant-dress"),
  id: "pleated-maxi-dress", name: "Pleated Maxi Dress", priceCents: 3800, price: 38,
  image: "studio-pleated-dress.webp", gallery: ["studio-pleated-dress.webp"],
  colors: [{name:"Beige",hex:"#dac6aa"}], sizes:["S","M","L"],
  variants:["S","M","L"].map((size,i)=>({sku:`pleated-maxi-dress-0-${i}`,size,color:"Beige",stock:[5,2,3][i]})),
  colorImages:null, seller:"Emerald Boutique", source:"Isolated product photography from supplied Studio Products reference", originalCents:null, original:undefined,
};
export const products = [...mergedProducts, studioDress].map((p) => ({
  ...p,
  isNew: freshIds.has(p.id),
  ratingSource: "demo",
}));
export const lookIds = ["tailored-blazer", "ivory-camisole", "classic-handbag"];
export const money = (number) => "$" + Number(number).toFixed(2);
export const cents = (value) => money(value / 100);
export const getProduct = (id) => products.find((p) => p.id === id);
