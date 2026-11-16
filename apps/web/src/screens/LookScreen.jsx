import { mediaUrl } from "../studio/domain";
import { useCatalog } from "../studio/CatalogProvider";
import React, { useEffect, useRef, useState } from "react";
import { ASSET, lookIds } from "../data/catalog";
import { VariantPicker } from "../components/VariantSheet";
import { resolveVariant } from "../domain/commerce";
import { useMoney, CurrencyNotice } from "../components/Currency";
import useScreenState from "../hooks/useScreenState";
const hotspots = {
  "tailored-blazer": { x: 68, y: 33, label: "Emerald blazer" },
  "ivory-camisole": { x: 49, y: 28, label: "Ivory camisole" },
  "classic-handbag": { x: 28, y: 61, label: "Black handbag" },
};
export default function LookScreen({ onBack, onOpen, onComplete }) {
  const { allProducts: products } = useCatalog();
  const { cents } = useMoney(),
    items = lookIds.map((id) => products.find((p) => p.id === id));
  const [choices, setChoices] = useScreenState("look-selections", {}),
    [active, setActive] = useState(null),
    [error, setError] = useState("");
  const options = useRef(null);
  useEffect(() => {
    if (active)
      options.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "nearest",
      });
  }, [active]);
  const missing = items.filter((p) => {
    if (p.status && p.status !== "Published") return true;
    try {
      resolveVariant(p, choices[p.id] || {});
      return false;
    } catch {
      return true;
    }
  });
  return (
    <div className="workflow">
      <header>
        <button onClick={onBack}>← Back</button>
        <h1>The Emerald Edit</h1>
      </header>
      <CurrencyNotice />
      <div className="workflow-body">
        <div className="look-photo">
          <img
            src={ASSET + "editorial.webp"}
            width="1024"
            height="1536"
            alt="Model wearing the emerald blazer and ivory camisole with a black handbag"
          />
          {items.map((p, i) => (
            <button
              key={p.id}
              data-look-hotspot={p.id}
              style={{
                left: hotspots[p.id].x + "%",
                top: hotspots[p.id].y + "%",
                transform: "translate(-50%,-50%)",
              }}
              aria-label={`Configure ${p.name}`}
              aria-pressed={active === p.id}
              onClick={() => setActive(p.id)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <p className="look-styling-note">
          Included: blazer, camisole and handbag. Trousers, shoes and jewelry
          are styling only.
        </p>
        {items.map((p, i) => (
          <div
            className={`look-item ${active === p.id ? "look-selected" : ""}`}
            key={p.id}
            data-look-item={p.id}
          >
            <img src={mediaUrl(p.image)} alt={p.name} width="80" height="100" />
            <div>
              <button onClick={() => setActive(p.id)}>
                <strong>
                  {i + 1}. {p.name}
                </strong>
              </button>
              <p>{cents(p.priceCents)}</p>
              <button
                className="text-brand-700 underline"
                onClick={() => setActive(p.id)}
              >
                {choices[p.id]
                  ? `${choices[p.id].color} / ${choices[p.id].size} · Change`
                  : "Choose options"}
              </button>
              <button className="look-details-link" onClick={() => onOpen(p)}>
                Full product details
              </button>
            </div>
          </div>
        ))}
        {active && (
          <section id="look-options" ref={options} className="panel">
            <VariantPicker
              key={active}
              product={items.find((p) => p.id === active)}
              initial={choices[active]}
              label="Save outfit selection"
              onConfirm={(choice) => {
                setChoices({ ...choices, [active]: choice });
                setActive(null);
                setError("");
              }}
            />
          </section>
        )}
        <div className="total">
          <span>Complete look · 3 items</span>
          <strong>{cents(items.reduce((s, p) => s + p.priceCents, 0))}</strong>
        </div>
        {missing.length > 0 && (
          <p role="status" className="look-styling-note">
            Choose valid options for {missing.map((p) => p.name).join(", ")} to
            add the complete look.
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button
          className="primary"
          disabled={missing.length > 0}
          onClick={(event) => {
            try {
              items.forEach((p) => resolveVariant(p, choices[p.id]));
              onComplete(items, choices, event);
            } catch (e) {
              setError(e.message);
            }
          }}
        >
          Add Complete Look to Cart
        </button>
      </div>
    </div>
  );
}
