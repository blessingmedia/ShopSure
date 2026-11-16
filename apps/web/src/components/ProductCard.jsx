import { mediaUrl } from "../studio/domain";
import React from "react";
import { Heart, ShoppingCart } from "lucide-react";
import { motion } from "framer-motion";
import { ASSET } from "../data/catalog";
import { productBadges } from "../domain/discovery";
import { useMoney } from "./Currency";
import ProductImage from "./ProductImage";
export default function ProductCard({
  product: p,
  favorite,
  onFavorite,
  onOpen,
  onAdd,
}) {
  const { cents } = useMoney(),
    sizes = [
      ...new Set(p.variants.filter((v) => v.stock > 0).map((v) => v.size)),
    ];
  return (
    <motion.article
      layout="position"
      initial={false}
      transition={{ duration: 0.16 }}
      className="product-card"
      data-product-id={p.id}
    >
      <div className="product-media">
        <button
          aria-label={`View ${p.name}`}
          onClick={() => onOpen(p)}
          className="product-photo-button"
        >
          <ProductImage
            src={mediaUrl(p.image)}
            alt={p.imageAlt || p.name}
            className="product-image"
            width="400"
            height="500"
          />
        </button>
        <div className="product-badges">
          {productBadges(p).map((b) => (
            <span
              key={b}
              className={`catalog-badge ${b === "SALE" ? "sale" : ""}`}
            >
              {b}
            </span>
          ))}
        </div>
        <motion.button
          whileTap={{ scale: 0.94 }}
          className={`wishlist-button ${favorite ? "saved" : ""}`}
          aria-label={`Save ${p.name}`}
          aria-pressed={!!favorite}
          onClick={() => onFavorite(p.id)}
        >
          <Heart
            size={20}
            strokeWidth={1.8}
            fill={favorite ? "currentColor" : "none"}
          />
        </motion.button>
      </div>
      <div className="product-copy">
        <button className="product-title" onClick={() => onOpen(p)}>
          {p.name}
        </button>
        <div className="product-price">
          <strong>{cents(p.priceCents)}</strong>
          {p.originalCents > p.priceCents && (
            <del>{cents(p.originalCents)}</del>
          )}
        </div>
        <div className="product-actions">
          <span>
            {sizes.length === 1 && sizes[0] === "One Size"
              ? "One Size"
              : sizes.length
                ? `${sizes.length} sizes available`
                : "Options unavailable"}
          </span>
          <button
            aria-label={`Add ${p.name} to cart`}
            onClick={(e) => onAdd(p, e)}
          >
            <ShoppingCart size={20} strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </motion.article>
  );
}
