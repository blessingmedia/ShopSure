import { useCatalog } from "../studio/CatalogProvider";
import React, { useEffect, useRef, useState } from "react";
import { Search, X, ArrowLeft } from "lucide-react";

import { filterCatalog, emptyFilters } from "../domain/discovery";
import ProductCard from "../components/ProductCard";
import CatalogFilters from "../components/CatalogFilters";
import useScreenState from "../hooks/useScreenState";
const suggestions = ["blazer", "dress", "hoodie", "handbag", "sunglasses"];
export default function SearchScreen({
  onBack,
  onOpen,
  onAdd,
  onFavorite,
  favorites,
}) {
  const { products } = useCatalog();
  const [query, setQuery] = useScreenState("search-query", ""),
    [debounced, setDebounced] = useState(query),
    [filters, setFilters] = useScreenState("search-filters", {
      ...emptyFilters,
    }),
    input = useRef(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 180);
    return () => clearTimeout(timer);
  }, [query]);
  const results = filterCatalog(products, { ...filters, query: debounced }),
    setTerm = (q) => {
      setQuery(q);
      setDebounced(q);
    };
  return (
    <div className="workflow">
      <header>
        <button onClick={onBack} aria-label="Back">
          <ArrowLeft size={21} />
        </button>
        <form
          className="search-form"
          onSubmit={(e) => {
            e.preventDefault();
            setDebounced(query);
            input.current?.blur();
          }}
        >
          <Search size={20} />
          <input
            ref={input}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            aria-label="Search products"
            placeholder="Search fashion"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setTerm("")}
            >
              <X size={18} />
            </button>
          )}
        </form>
      </header>
      <div className="workflow-body scroll-area">
        <h1>Search styles</h1>
        {!query ? (
          <>
            <p className="text-sm mt-3">Try a product or category</p>
            <div className="choices">
              {suggestions.map((t) => (
                <button key={t} onClick={() => setTerm(t)}>
                  {t}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="search-status" role="status">
              {debounced !== query
                ? "Updating results…"
                : `${results.length} results for “${query}”`}
            </p>
            <CatalogFilters
              items={products}
              filters={filters}
              onChange={setFilters}
              count={results.length}
              category={filters.category}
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
                <h2>No matching styles</h2>
                <p>Try “blazer”, “Women” or a broader size range.</p>
                <button
                  className="secondary"
                  onClick={() => {
                    setFilters({ ...emptyFilters });
                    setTerm("");
                  }}
                >
                  Clear search and filters
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
