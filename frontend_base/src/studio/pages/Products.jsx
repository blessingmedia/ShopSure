import React, { useEffect } from "react";
import { Search, ArrowDownUp } from "lucide-react";
import { PageHeading, PrimaryButton, EmptyState } from "../components/StudioUI";
import StudioProductCard from "../components/StudioProductCard";
import useScreenState from "../../hooks/useScreenState";
import { filterListings } from "../domain";
export default function Products({ products, route, onEdit, onMenu }) {
  const [filters, setFilters] = useScreenState("studio-products", {
    query: "",
    status: "All",
    sort: "newest",
  });
  useEffect(() => {
    if (route.filter) setFilters((f) => ({ ...f, status: route.filter }));
  }, [route.filter]);
  const results = filterListings(products, filters);
  return (
    <div className="studio-page">
      <PageHeading
        title="Products"
        description="Manage listings, stock and drafts."
      />
      <label className="studio-search">
        <Search size={21} />
        <input
          type="search"
          aria-label="Search Studio products"
          placeholder="Search products…"
          value={filters.query}
          onChange={(e) => setFilters({ ...filters, query: e.target.value })}
        />
      </label>
      <div className="studio-filter-chips" aria-label="Listing filters">
        {[
          "All",
          "Published",
          "Drafts",
          "Low stock",
          "Archived",
          "Submitted for Review",
          "Changes Required",
        ].map((status) => (
          <button
            key={status}
            aria-pressed={filters.status === status}
            onClick={() => setFilters({ ...filters, status })}
          >
            {status}
          </button>
        ))}
      </div>
      <PrimaryButton onClick={() => onEdit(null)}>Add product</PrimaryButton>
      <div className="studio-list-toolbar">
        <p role="status">
          {results.length} {results.length === 1 ? "product" : "products"}
        </p>
        <label>
          <ArrowDownUp size={16} />
          <span className="sr-only">Sort listings</span>
          <select
            aria-label="Sort listings"
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
          >
            <option value="newest">Newest first</option>
            <option value="name">Name A–Z</option>
            <option value="price">Price low to high</option>
            <option value="stock">Stock low to high</option>
          </select>
        </label>
      </div>
      {results.length ? (
        <div className="studio-product-grid">
          {results.map((p) => (
            <StudioProductCard
              key={p.id}
              product={p}
              onEdit={onEdit}
              onMenu={onMenu}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No listings match"
          description="Try another name or listing status."
          action={
            <button
              className="studio-soft-button"
              onClick={() =>
                setFilters({ query: "", status: "All", sort: "newest" })
              }
            >
              Clear filters
            </button>
          }
        />
      )}
    </div>
  );
}
