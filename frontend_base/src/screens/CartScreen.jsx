import { mediaUrl } from "../studio/domain";
import { useCatalog } from "../studio/CatalogProvider";
import { CurrencyNotice, useMoney } from "../components/Currency";
import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Minus, Plus, Trash2, ArrowRight, ArrowLeft } from "lucide-react";
import "./cart.css";
import { subtotalCents, validateCart } from "../domain/commerce";
export default function CartScreen({
  items,
  onBack,
  onBrowse,
  onChangeQty,
  onRemove,
  onCheckout,
  onEdit,
}) {
  const { products } = useCatalog();
  const getProduct = (id) => products.find((p) => p.id === id);
  const { cents } = useMoney();
  const reduced = useReducedMotion();
  const errors = validateCart(items, products);
  return (
    <div className="workflow has-tabs shopping-bag">
      <header>
        <button onClick={onBack}>
          <ArrowLeft size={18} /> Back
        </button>
        <h1>My bag ({items.reduce((s, l) => s + l.qty, 0)})</h1>
      </header>
      <CurrencyNotice />
      <div className="workflow-body">
        {!items.length ? (
          <div className="empty">
            <h2>Your bag is waiting.</h2>
            <p>Find something you love.</p>
            <button className="primary" onClick={onBrowse}>
              Explore products
            </button>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {items.map((l) => {
              const p = getProduct(l.id);
              const variant = p?.variants.find((v) => v.sku === l.sku);
              return (
                <motion.article
                  layout={reduced ? false : "position"}
                  initial={false}
                  exit={reduced ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  key={l.key}
                  className="bag-item"
                >
                  <img
                    src={mediaUrl(p?.image || "clean-bag.webp")}
                    alt={p?.name || "Unavailable item"}
                  />
                  <div className="bag-item-copy">
                    <h2>{p?.name || "Unavailable item"}</h2>
                    <p>
                      {l.color} · {l.size}
                    </p>
                    <strong>
                      {cents(p?.priceCents || 0)} <span>each</span>
                    </strong>
                    {variant && variant.stock < l.qty && (
                      <p className="error">Review available stock</p>
                    )}
                  </div>
                  <div className="bag-item-actions">
                    {p && (
                      <button className="bag-edit" onClick={() => onEdit(p, l)}>
                        Edit size / color
                      </button>
                    )}
                    <div
                      className="bag-quantity"
                      aria-label={`Quantity for ${p?.name || "unavailable item"}`}
                    >
                      <button
                        aria-label={`Decrease ${p?.name} quantity`}
                        disabled={l.qty <= 1}
                        onClick={() => onChangeQty(l.key, -1)}
                      >
                        <Minus size={16} />
                      </button>
                      <motion.span
                        key={l.qty}
                        initial={reduced ? false : { y: 3 }}
                        animate={{ y: 0 }}
                        transition={{ duration: 0.15 }}
                        aria-live="polite"
                      >
                        {l.qty}
                      </motion.span>
                      <button
                        aria-label={`Increase ${p?.name} quantity`}
                        disabled={!variant || l.qty >= variant.stock}
                        onClick={() => onChangeQty(l.key, 1)}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    <button
                      className="bag-remove"
                      onClick={() => onRemove(l.key)}
                      aria-label={`Remove ${p?.name || "unavailable item"}`}
                    >
                      <Trash2 size={17} />
                      <span>Remove</span>
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        )}
        {errors.map((e) => (
          <p className="error" key={e}>
            {e}
          </p>
        ))}
      </div>
      {!!items.length && (
        <footer className="workflow-footer">
          <div className="total">
            <span>Items subtotal</span>
            <strong>{cents(subtotalCents(items, products))}</strong>
          </div>
          <p className="bag-shipping">Shipping calculated at checkout.</p>
          <button
            className="primary"
            disabled={!!errors.length}
            onClick={onCheckout}
          >
            Continue to Checkout <ArrowRight size={18} />
          </button>
        </footer>
      )}
    </div>
  );
}
