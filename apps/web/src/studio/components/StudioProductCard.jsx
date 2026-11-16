import React from "react";
import { motion } from "framer-motion";
import { MoreVertical, Package } from "lucide-react";
import { StudioImage, Badge } from "./StudioUI";
import { lowStockVariants, studioMoney } from "../domain";
export default function StudioProductCard({
  product: p,
  onEdit,
  onMenu,
  overview = false,
}) {
  const stock = p.variants.reduce((s, v) => s + v.stock, 0),
    status = p.variants.some((v) => v.stockHold)
      ? "Stock issue"
      : p.status === "Published" && stock === 0
        ? "Out of stock"
        : p.status === "Published" && lowStockVariants(p).length
          ? "Low stock"
          : p.status;
  return (
    <motion.article
      layout="position"
      initial={false}
      transition={{ duration: 0.16 }}
      className="studio-product-card"
      data-studio-product={p.id}
    >
      <div className="studio-product-photo">
        <button aria-label={`Edit ${p.name}`} onClick={() => onEdit(p)}>
          <StudioImage image={p.image} alt={p.name} width="400" height="300" />
        </button>
        <button
          className="studio-product-overflow"
          aria-label={`Actions for ${p.name}`}
          onClick={(e) => onMenu(p, e)}
        >
          <MoreVertical size={20} />
        </button>
      </div>
      <div className="studio-product-copy">
        <button className="studio-product-title" onClick={() => onEdit(p)}>
          {p.name}
        </button>
        <strong className="studio-product-price">
          {studioMoney(p.priceCents)}
        </strong>
        <div className="studio-product-meta">
          <span>
            <Package size={16} />
            Available: {stock}
          </span>
          {overview ? (
            <button
              className="studio-soft-button"
              onClick={() => onEdit(p, true)}
            >
              Edit stock
            </button>
          ) : (
            <Badge status={status} />
          )}
        </div>
        <p className="studio-demo-caption">
          {p.variants.reduce((n, v) => n + (v.onHand ?? v.stock), 0)} on hand /{" "}
          {p.variants.reduce((n, v) => n + (v.reserved || 0), 0)} reserved
        </p>
        {!overview && (
          <button
            className="studio-soft-button"
            onClick={() => onEdit(p, true)}
          >
            Edit stock
          </button>
        )}
      </div>
    </motion.article>
  );
}
