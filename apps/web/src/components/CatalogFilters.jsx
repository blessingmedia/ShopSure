// Existing native filters preserve keyboard/mobile selection while reading shared category policy.
import { useCatalog } from "../studio/CatalogProvider";
import { configuration } from "../control/domain";
import React from "react";
import { categories } from "../data/catalog";
import { emptyFilters } from "../domain/discovery";
export default function CatalogFilters({
  items,
  filters: f,
  onChange,
  category = "All",
  count,
  allowCategory = false,
  featuredLabel = "ShopSure edit",
}) {
  const configuredCategories = configuration(
    useCatalog().smartState,
  ).categories.map(
    (id) => categories.find((c) => c.id === id) || { id, label: id },
  );
  const scoped =
      category === "All" ? items : items.filter((p) => p.category === category),
    colors = [...new Set(scoped.flatMap((p) => p.colors.map((c) => c.name)))],
    sizes = [...new Set(scoped.flatMap((p) => p.sizes))];
  const change = (key, value) => onChange({ ...f, [key]: value });
  const active = [
    "minPrice",
    "maxPrice",
    "color",
    "size",
    "inStock",
    "newOnly",
  ].filter((k) => !!f[k]).length;
  return (
    <section className="catalog-filters" aria-label="Catalog filters">
      <div className="filter-summary">
        <span role="status">
          {count} {count === 1 ? "style" : "styles"}
        </span>
        <label>
          Sort
          <select
            aria-label="Sort products"
            value={f.sort || "featured"}
            onChange={(e) => change("sort", e.target.value)}
          >
            <option value="featured">{featuredLabel}</option>
            <option value="newest">New arrivals first</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="name">Name: A to Z</option>
          </select>
        </label>
      </div>
      <details>
        <summary>Filters{active ? ` (${active})` : ""}</summary>
        <div className="filter-fields">
          {allowCategory && (
            <label>
              Category
              <select
                aria-label="Filter category"
                value={f.category || "All"}
                onChange={(e) => change("category", e.target.value)}
              >
                <option>All</option>
                {configuredCategories.map((c) => (
                  <option key={c.id}>{c.id}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Min price (USD)
            <input
              aria-label="Minimum price USD"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={f.minPrice === "" ? "" : Number(f.minPrice) / 100}
              onChange={(e) =>
                change(
                  "minPrice",
                  e.target.value === ""
                    ? ""
                    : Math.round(Number(e.target.value) * 100),
                )
              }
            />
          </label>
          <label>
            Max price (USD)
            <input
              aria-label="Maximum price USD"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={f.maxPrice === "" ? "" : Number(f.maxPrice) / 100}
              onChange={(e) =>
                change(
                  "maxPrice",
                  e.target.value === ""
                    ? ""
                    : Math.round(Number(e.target.value) * 100),
                )
              }
            />
          </label>
          <label>
            Color
            <select
              aria-label="Filter color"
              value={f.color || ""}
              onChange={(e) => change("color", e.target.value)}
            >
              <option value="">Any color</option>
              {colors.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Size
            <select
              aria-label="Filter size"
              value={f.size || ""}
              onChange={(e) => change("size", e.target.value)}
            >
              <option value="">Any size</option>
              {sizes.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="filter-checks">
          <label>
            <input
              type="checkbox"
              checked={!!f.inStock}
              onChange={(e) => change("inStock", e.target.checked)}
            />{" "}
            In stock
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!f.newOnly}
              onChange={(e) => change("newOnly", e.target.checked)}
            />{" "}
            New arrivals only
          </label>
        </div>
        {f.minPrice !== "" &&
          f.maxPrice !== "" &&
          Number(f.minPrice) > Number(f.maxPrice) && (
            <p role="alert" className="error">
              Minimum price exceeds maximum price.
            </p>
          )}
        <button
          className="secondary"
          onClick={() => onChange({ ...emptyFilters })}
        >
          Clear filters
        </button>
      </details>
    </section>
  );
}
