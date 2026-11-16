import BrandLogo from "../components/BrandLogo";
import { configuration } from "../control/domain";
import { useCatalog } from "../studio/CatalogProvider";
import { CurrencyNotice } from "../components/Currency";
import React, { useEffect } from "react";
import { ASSET, categories } from "../data/catalog";
import { CategoryIcon, ScreenHeading } from "../components/UI";
import ProductCard from "../components/ProductCard";
import ProductImage from "../components/ProductImage";
import { ArrowRight } from "lucide-react";
import CatalogFilters from "../components/CatalogFilters";
import { emptyFilters, filterCatalog } from "../domain/discovery";
import useScreenState from "../hooks/useScreenState";
const categoryPhotography = {
  Women: {
    image: "clean-dress.webp",
    alt: "Emerald dress with flowing sleeves",
    position: "50% 40%",
  },
  Men: {
    image: "supplied-royal-blazer.webp",
    alt: "Man styled in a tailored royal blue blazer and white trousers",
    position: "50% 28%",
  },
  Jewelry: {
    image: "accessory-necklace.webp",
    alt: "Gold-tone pendant necklace",
    position: "50% 50%",
  },
  Bags: {
    image: "clean-bag.webp",
    alt: "Structured black fashion handbag",
    position: "50% 50%",
  },
  Shoes: {
    image: "clean-other.webp",
    alt: "Black leather loafers",
    position: "50% 65%",
  },
  Accessories: {
    image: "accessory-sunglasses.webp",
    alt: "Classic fashion sunglasses",
    position: "50% 50%",
  },
};
export default function BrowseScreen({
  type,
  onCategory,
  onSearch,
  onOpen,
  onAdd,
  favorites,
  onFavorite,
  onGo,
  newOnly = false,
}) {
  const { products, smartState } = useCatalog();
  const configuredCategories = configuration(smartState).categories.map(
    (id) =>
      categories.find((c) => c.id === id) || { id, label: id, icon: "Women" },
  );
  const [filters, setFilters] = useScreenState("browse-" + type, {
    ...emptyFilters,
  });
  useEffect(() => {
    if (newOnly) setFilters((f) => ({ ...f, newOnly: true }));
  }, [newOnly]);
  const pool =
      type === "wishlist"
        ? products.filter((p) => favorites.includes(p.id))
        : products,
    results = filterCatalog(pool, filters);
  return (
    <div className="h-full bg-white flex flex-col min-h-0">
      <header className="browse-header">
        <BrandLogo lightSrc={ASSET + "logo-header.webp"} />
        <button aria-label="Search" onClick={onSearch}>
          Search
        </button>
      </header>
      <CurrencyNotice />
      <div className="scroll-area flex-1 overflow-y-auto pb-[108px]">
        {type === "categories" ? (
          <>
            <ScreenHeading
              eyebrow="Find your fit"
              title="Shop by category"
              description="Discover fashion from Zimbabwe’s local sellers, curated for your everyday and every occasion."
            />
            <div className="category-grid">
              {configuredCategories.map((c, index) => (
                <button
                  key={c.id}
                  aria-label={`Shop ${c.label}`}
                  onClick={() => onCategory(c.id)}
                  className="category-tile"
                >
                  <ProductImage
                    src={
                      ASSET +
                      (
                        categoryPhotography[c.id] || {
                          image: "clean-blazer.webp",
                          alt: "Vintage fashion collection",
                          position: "center",
                        }
                      ).image
                    }
                    alt={
                      (
                        categoryPhotography[c.id] || {
                          image: "clean-blazer.webp",
                          alt: "Vintage fashion collection",
                          position: "center",
                        }
                      ).alt
                    }
                    width="400"
                    height="500"
                    loading={index < 2 ? "eager" : "lazy"}
                    style={{
                      objectPosition: (
                        categoryPhotography[c.id] || {
                          image: "clean-blazer.webp",
                          alt: "Vintage fashion collection",
                          position: "center",
                        }
                      ).position,
                    }}
                  />
                  <span className="category-caption">
                    <CategoryIcon name={c.icon} size={23} />
                    <strong>{c.label}</strong>
                  </span>
                  <ArrowRight
                    className="category-arrow"
                    size={21}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <ScreenHeading
              title={
                type === "wishlist"
                  ? "Saved styles"
                  : "Trending · The ShopSure edit"
              }
              description={
                type === "wishlist"
                  ? "Choose your size before moving a saved piece to your bag."
                  : "Curated fashion, with filters that work for your fit."
              }
            />
            <div className="px-4">
              <CatalogFilters
                items={pool}
                filters={filters}
                onChange={setFilters}
                category={filters.category}
                count={results.length}
                allowCategory
              />
              {results.length ? (
                <div className="grid grid-cols-2 gap-3">
                  {results.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      favorite={favorites.includes(p.id)}
                      onFavorite={onFavorite}
                      onOpen={onOpen}
                      onAdd={onAdd}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty">
                  <h2>
                    {type === "wishlist" && !pool.length
                      ? "Nothing saved yet"
                      : "No styles match these filters"}
                  </h2>
                  <p>
                    {type === "wishlist" && !pool.length
                      ? "Save a heart on a product to find it here."
                      : "Try another size, color or price range."}
                  </p>
                  <button
                    className="secondary"
                    onClick={() => setFilters({ ...emptyFilters })}
                  >
                    Reset filters
                  </button>
                  <button className="primary" onClick={() => onGo("home")}>
                    Browse styles
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
