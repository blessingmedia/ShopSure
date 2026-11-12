// New catalog fixtures based on the five user-supplied fashion photographs.
// Prices, stock, materials and measurements are illustrative, not merchant data.
const clothing = [
  {
    id: "ivory-coord-set",
    name: "Ivory Relaxed Co-ord",
    category: "Women",
    priceCents: 6800,
    image: "supplied-ivory-coord.webp",
    color: "Ivory",
    hex: "#f1eee5",
    sellerId: "boutique",
    origin: "Harare",
    includes:
      "Long-sleeve button shirt and wide-leg trousers. Shoes, jewelry and watch are styling pieces.",
    material: "Demo: linen-look woven fabric; actual composition unverified.",
    source: "Screenshot 2026-10-20 013031.png",
  },
  {
    id: "ochre-weekend-set",
    name: "Ochre Weekend Set",
    category: "Men",
    priceCents: 4800,
    image: "supplied-ochre-set.webp",
    color: "Ochre",
    hex: "#b77737",
    sellerId: "urban",
    origin: "Kadoma",
    includes:
      "Short-sleeve crew-neck top and matching drawstring trousers. Shoes, sunglasses and jewelry are not included.",
    material: "Demo: soft cotton-blend knit; actual composition unverified.",
    source: "images (3).jpg",
  },
  {
    id: "slate-polo-set",
    name: "Slate Polo & Trouser Set",
    category: "Men",
    priceCents: 4600,
    image: "supplied-slate-set.webp",
    color: "Slate / White",
    hex: "#626783",
    sellerId: "urban",
    origin: "Kadoma",
    includes:
      "Contrast-collar slate polo and white side-stripe trousers. Footwear, sunglasses and jewelry are not included.",
    material:
      "Demo: cotton-blend polo and stretch-woven trousers; composition unverified.",
    source: "images (2).jpg",
  },
  {
    id: "sky-blue-wrap-suit",
    name: "Sky Blue Wrap Suit",
    category: "Women",
    priceCents: 7800,
    image: "supplied-sky-suit.webp",
    color: "Sky Blue",
    hex: "#8cbcf4",
    sellerId: "boutique",
    origin: "Harare",
    includes:
      "Tie-waist wrap blazer and matching tailored trousers. Clutch, shoes and jewelry are styling pieces.",
    material: "Demo: suiting blend; actual composition unverified.",
    source: "68c92117-a9fb-47fa-80e9-1e750a067830.png",
  },
  {
    id: "royal-check-blazer",
    name: "Royal Blue Check Blazer",
    category: "Men",
    priceCents: 6400,
    image: "supplied-royal-blazer.webp",
    color: "Royal Blue",
    hex: "#204593",
    sellerId: "urban",
    origin: "Kadoma",
    includes:
      "Windowpane-check blazer only. Shirt, white trousers, pocket square, watch and loafers are not included.",
    material: "Demo: textured suiting blend; actual composition unverified.",
    source: "7965071b-6b3d-4cd9-b8d8-77bed0aa757f.png",
  },
];
const accessories = [
  {
    id: "classic-sunglasses",
    name: "Classic Frame Sunglasses",
    category: "Accessories",
    priceCents: 1600,
    image: "accessory-sunglasses.webp",
    color: "Black",
    hex: "#202020",
    measurements:
      "Frame width 145 mm; lens width 52 mm; bridge 20 mm; temple length 145 mm (demo).",
    material: "Demo: acetate-look frame; lens specification unverified.",
    includes:
      "One pair of fashion sunglasses. No UV protection, optical performance or safety certification is claimed.",
  },
  {
    id: "buckle-belt",
    name: "Classic Buckle Belt",
    category: "Accessories",
    priceCents: 1800,
    image: "accessory-belt.webp",
    color: "Black / Gold",
    hex: "#24201c",
    sizes: ["80 cm", "90 cm", "100 cm"],
    material: "Demo: synthetic leather strap and gold-tone alloy buckle.",
    includes:
      "One belt. Select length in centimetres to the middle hole; compare your existing belt. Strap width 3 cm (demo).",
    fit: "Demo belt lengths refer to buckle pin to centre hole, not total strap length. Measure a belt that fits; UK/US columns show approximate waist inches and EU shows belt centimetres. Verify the actual hole range before ordering.",
  },
  {
    id: "coin-pendant",
    name: "Everyday Pendant Necklace",
    category: "Jewelry",
    priceCents: 1400,
    image: "accessory-necklace.webp",
    color: "Gold",
    hex: "#bd9749",
    measurements:
      "Chain 45 cm plus 5 cm extender; pendant diameter 15 mm (demo).",
    material:
      "Demo: gold-tone alloy; plating and metal composition unverified.",
    includes:
      "One pendant necklace. No precious-metal or hypoallergenic claim is made.",
  },
].map((p) => ({ ...p, sellerId: "boutique", origin: "Harare" }));
export const additionalProducts = [...clothing, ...accessories].map(
  (p, index) => {
    const sizes =
      p.sizes || (p.measurements ? ["One Size"] : ["S", "M", "L", "XL"]);
    return {
      ...p,
      price: p.priceCents / 100,
      gallery: [p.image],
      description: `Demo listing: ${p.includes} Price, materials, stock and sizing require retailer verification.`,
      seller: p.sellerId === "urban" ? "Urban Street ZW" : "ShopSure Boutique",
      colors: [{ name: p.color, hex: p.hex }],
      sizes,
      variants: sizes.map((size, i) => ({
        sku: `${p.id}-0-${i}`,
        color: p.color,
        size,
        stock: i === 3 ? 0 : 5 + i,
      })),
      tag: "NEW",
      badges: ["NEW"],
      rating: null,
      reviews: 0,
      sold: 0,
      care: "Demo: follow the verified item care label; avoid harsh cleaning agents.",
      fit:
        p.fit ||
        (p.measurements
          ? "Demo dimensions only. Compare with an accessory you already wear; dimensions and fit must be verified before ordering."
          : "Demo sizing only. Measure your body and compare the chart; co-ord sets use one shared size for both pieces. No fit guarantee."),
      sizeChart:
        p.id === "buckle-belt"
          ? sizes.map((size, i) => ({
              size,
              uk: `${30 + i * 4}-${32 + i * 4} in`,
              us: `${30 + i * 4}-${32 + i * 4} in`,
              eu: String(80 + i * 10),
              measurement: `Buckle to middle hole: ${80 + i * 10} cm (demo)`,
            }))
          : p.measurements
            ? []
            : sizes.map((size, i) => ({
                size,
                uk:
                  p.category === "Men" ? String(36 + i * 2) : String(8 + i * 2),
                us:
                  p.category === "Men" ? String(36 + i * 2) : String(4 + i * 2),
                eu:
                  p.category === "Men"
                    ? String(46 + i * 2)
                    : String(36 + i * 2),
                measurement: `Chest ${p.category === "Men" ? 92 + i * 6 : 84 + i * 6}-${p.category === "Men" ? 97 + i * 6 : 89 + i * 6}; waist ${p.category === "Men" ? 76 + i * 6 : 66 + i * 6}-${p.category === "Men" ? 81 + i * 6 : 71 + i * 6} cm (demo)`,
              })),
      mediaSource: p.source
        ? "User-supplied photograph; original branding retained."
        : "Generated demo product photograph.",
    };
  },
);
