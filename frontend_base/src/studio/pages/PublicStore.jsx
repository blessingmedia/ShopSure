import React from "react";
import { ArrowLeft } from "lucide-react";
import ProductCard from "../../components/ProductCard";
import { StoreIdentity } from "./Store";
import { PageHeading, EmptyState } from "../components/StudioUI";
export default function PublicStore({
  store,
  products,
  collections,
  collectionId,
  onNavigate,
  onOpen,
  onAdd,
  onFavorite,
  favorites,
}) {
  const published = products.filter((p) => p.status === "Published"),
    collection = collections.find((c) => c.id === collectionId),
    visible = collection
      ? published.filter((p) => collection.productIds.includes(p.id))
      : published;
  return (
    <div className="studio-page studio-public-preview">
      <button
        className="studio-back"
        onClick={() => onNavigate({ tab: "Store" })}
      >
        <ArrowLeft size={16} />
        Back to Studio
      </button>
      <PageHeading
        title="Public store preview"
        description="The same listings, photos and collections shoppers can browse."
      />
      <StoreIdentity store={store} />
      <div className="studio-filter-chips">
        <button
          aria-pressed={!collection}
          onClick={() => onNavigate({ tab: "Store", view: "public" })}
        >
          All styles
        </button>
        {collections.map((c) => (
          <button
            key={c.id}
            aria-pressed={c.id === collectionId}
            onClick={() =>
              onNavigate({ tab: "Store", view: "public", collectionId: c.id })
            }
          >
            {c.name}
          </button>
        ))}
      </div>
      {collection && <h2 className="font-bold my-3">{collection.name}</h2>}
      {visible.length ? (
        <div className="studio-product-grid">
          {visible.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onOpen={onOpen}
              onAdd={onAdd}
              onFavorite={onFavorite}
              favorite={favorites.includes(p.id)}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title="This edit is being prepared"
          description="Published products added to this collection will appear here."
        />
      )}
    </div>
  );
}
