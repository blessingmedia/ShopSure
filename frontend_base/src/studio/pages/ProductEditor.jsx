// Existing native product controls retain keyboard/mobile behavior and now read shared category policy.
import { configuration } from "../../control/domain";
import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Eye, Save, Send } from "lucide-react";
import { useCatalog } from "../CatalogProvider";
import {
  Field,
  PageHeading,
  ImageUploader,
  PrimaryButton,
} from "../components/StudioUI";
import { validateListing } from "../domain";
import ProductCard from "../../components/ProductCard";
const sizesFor = (c) =>
  c === "Shoes"
    ? ["39", "40", "41", "42", "43"]
    : ["Women", "Men"].includes(c)
      ? ["S", "M", "L"]
      : ["One Size"];
export default function ProductEditor({
  product,
  user,
  onBack,
  onSaved,
  onPreview,
  stockOnly = false,
}) {
  const { saveProduct, stores, reportStockDiscrepancy, smartState } =
      useCatalog(),
    [step, setStep] = useState(stockOnly ? 1 : 0),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [stockMode, setStockMode] = useState("available"),
    [discrepancy, setDiscrepancy] = useState({
      sku: "",
      count: "",
      reason: "",
    }),
    [stockNotice, setStockNotice] = useState("");
  const [draft, setDraft] = useState(() =>
    product
      ? structuredClone(product)
      : {
          id: "listing-" + crypto.randomUUID(),
          name: "",
          category: "Women",
          description: "",
          sellerId: user.sellerId,
          seller: stores[user.sellerId].name,
          origin: stores[user.sellerId].origin,
          priceCents: 0,
          originalCents: null,
          price: 0,
          gallery: [],
          image: "",
          colors: [],
          sizes: ["S", "M", "L"],
          variants: [],
          material: "",
          care: "",
          fit: "Demo measurements require ShopSure verification; no fit guarantee.",
          measurements: "",
          sizeChart: [],
          status: "Draft",
          isNew: false,
          ratingSource: "demo",
        },
  );
  const [price, setPrice] = useState(
      product ? (product.priceCents / 100).toFixed(2) : "",
    ),
    [compare, setCompare] = useState(
      product?.originalCents ? (product.originalCents / 100).toFixed(2) : "",
    ),
    [colors, setColors] = useState(
      product?.colors.map((c) => c.name).join(", ") || "",
    ),
    [sizes, setSizes] = useState(draft.sizes.join(", "));
  const update = (patch) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError("");
  };
  const build = () => {
    const colorNames = [
        ...new Set(
          colors
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
        ),
      ],
      sizeNames = [
        ...new Set(
          sizes
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
        ),
      ];
    if (colorNames.length > 10 || sizeNames.length > 16)
      throw Error("Use up to 10 colors and 16 sizes.");
    if (
      colorNames.some((c) => c.length > 32) ||
      sizeNames.some((s) => s.length > 20)
    )
      throw Error("Keep color names under 32 characters and sizes under 20.");
    const variants = colorNames.flatMap((color, c) =>
      sizeNames.map((size, s) => {
        const existing = draft.variants.find(
          (v) => v.size === size && v.color === color,
        );
        return (
          existing || {
            sku: `${draft.id}-variant-${encodeURIComponent(color)}-${encodeURIComponent(size)}`,
            color,
            size,
            stock: 0,
          }
        );
      }),
    );
    const cents = /^\d+(\.\d{1,2})?$/.test(price)
      ? Math.round(Number(price) * 100)
      : NaN;
    const originalCents =
      compare === ""
        ? null
        : /^\d+(\.\d{1,2})?$/.test(compare)
          ? Math.round(Number(compare) * 100)
          : NaN;
    return {
      ...draft,
      priceCents: cents,
      price: cents / 100,
      originalCents,
      image: draft.gallery[0] || "",
      colors: colorNames.map((name) => ({
        name,
        hex: product?.colors.find((c) => c.name === name)?.hex || "#758378",
      })),
      sizes: sizeNames,
      variants: variants.map((v) => ({
        ...v,
        stockInputMode: stockMode === "onHand" ? "onHand" : "available",
        onHand:
          stockMode === "onHand"
            ? (v.onHand ?? v.stock)
            : v.stock + (v.reserved || 0),
        stock:
          stockMode === "onHand"
            ? (v.onHand ?? v.stock) - (v.reserved || 0)
            : v.stock,
      })),
      sizeChart:
        sizeNames[0] === "One Size"
          ? []
          : sizeNames.map((size) => ({
              size,
              uk: "Verify",
              us: "Verify",
              eu: "Verify",
              measurement:
                draft.measurements ||
                "Measurements awaiting ShopSure confirmation",
            })),
    };
  };
  const next = () => {
    try {
      if (step === 0) {
        if (
          !draft.name.trim() ||
          !draft.gallery.length ||
          !Number.isFinite(Number(price)) ||
          Number(price) <= 0
        )
          throw Error(
            "Add a name, photograph and valid positive price before continuing.",
          );
        if (compare && Number(compare) <= Number(price))
          throw Error("Compare-at price must exceed the selling price.");
      } else {
        const input = build();
        if (input.variants.some((v) => v.onHand < (v.reserved || 0)))
          throw Error(
            "On-hand stock cannot be below reserved units. Report a stock discrepancy for ShopSure review.",
          );
        const p = validateListing(
          input,
          user,
          "Draft",
          configuration(smartState).categories,
        );
        setDraft({ ...p, status: draft.status });
      }
      setError("");
      setStep(step + 1);
    } catch (e) {
      setError(e.message);
    }
  };
  const save = async (target) => {
    setError("");
    setSaving(true);
    try {
      const p = await saveProduct(user, build(), target);
      onSaved(p);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };
  let preview;
  try {
    preview = build();
  } catch {}
  return (
    <div className="studio-page">
      <button className="studio-back" onClick={onBack}>
        <ArrowLeft size={16} />
        Back to products
      </button>
      <PageHeading
        title={product ? "Edit product" : "Add product"}
        description="Create a considered listing. Every detail stays with this draft."
      />
      <ol className="studio-editor-steps">
        {["1 · Details", "2 · Variants", "3 · Review"].map((label, i) => (
          <li key={label} aria-current={step === i ? "step" : undefined}>
            {label}
          </li>
        ))}
      </ol>
      {step === 0 && (
        <>
          <Field label="Product name">
            <input
              maxLength="100"
              value={draft.name}
              onChange={(e) => update({ name: e.target.value })}
            />
          </Field>
          <div className="studio-fields-pair">
            <Field label="Category">
              <select
                value={draft.category}
                onChange={(e) => {
                  update({ category: e.target.value });
                  if (!product) setSizes(sizesFor(e.target.value).join(", "));
                }}
              >
                {configuration(smartState).categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Subcategory (optional)">
              <input
                maxLength="50"
                value={draft.subcategory || ""}
                onChange={(e) => update({ subcategory: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Description">
            <textarea
              rows="4"
              maxLength="2000"
              value={draft.description}
              onChange={(e) => update({ description: e.target.value })}
            />
          </Field>
          <ImageUploader
            images={draft.gallery}
            onChange={(gallery) => update({ gallery, image: gallery[0] || "" })}
          />
          <div className="studio-fields-pair">
            <Field label="Price (USD)">
              <input
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </Field>
            <Field
              label="Compare-at price (USD)"
              hint="Optional; must be higher than price."
            >
              <input
                inputMode="decimal"
                value={compare}
                onChange={(e) => setCompare(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Material">
            <input
              maxLength="300"
              value={draft.material}
              onChange={(e) => update({ material: e.target.value })}
            />
          </Field>
          <Field label="Care instructions">
            <textarea
              rows="2"
              maxLength="500"
              value={draft.care}
              onChange={(e) => update({ care: e.target.value })}
            />
          </Field>
        </>
      )}
      {step === 1 && (
        <>
          <Field
            label="Colors"
            hint="Separate color names with commas, for example Emerald, Ivory."
          >
            <input
              value={colors}
              maxLength="200"
              onChange={(e) => setColors(e.target.value)}
            />
          </Field>
          <Field
            label="Sizes"
            hint="Use garment sizes, shoe sizes or One Size. Separate with commas."
          >
            <input
              value={sizes}
              maxLength="200"
              onChange={(e) => setSizes(e.target.value)}
            />
          </Field>
          <p className="studio-demo-caption">
            Available quantity is per SKU. Zero makes a combination unavailable.
            Existing SKU identities are preserved.
          </p>
          <Field label="Stock entry">
            <select
              value={stockMode}
              onChange={(e) => {
                setDraft((d) => ({
                  ...d,
                  variants: build().variants.map((v) => ({
                    ...v,
                    stock: v.stock,
                    onHand: v.onHand,
                  })),
                }));
                setStockMode(e.target.value);
              }}
            >
              <option value="available">Available quantity</option>
              <option value="onHand">On-hand stock</option>
            </select>
          </Field>
          <p className="studio-demo-caption">
            Available = on hand minus reserved. Reserved goods must remain
            available for their existing orders.
          </p>
          {preview?.variants.map((v) => (
            <label className="studio-stock-row" key={v.sku}>
              <span>
                {v.color} / {v.size}
                <small>{v.sku}</small>
                <small>
                  {v.stock} available / {v.reserved || 0} reserved / {v.onHand}{" "}
                  on hand
                  {v.stockHold && " / Sales paused for ShopSure review"}
                </small>
              </span>
              <input
                aria-label={`${draft.name || "Product"} ${v.color} ${v.size} ${stockMode === "onHand" ? "on-hand stock" : "available quantity"}`}
                type="number"
                min="0"
                step="1"
                max="9999"
                value={
                  Number.isFinite(stockMode === "onHand" ? v.onHand : v.stock)
                    ? stockMode === "onHand"
                      ? v.onHand
                      : v.stock
                    : ""
                }
                onChange={(e) => {
                  const list = build().variants.map((x) =>
                    x.sku === v.sku
                      ? {
                          ...x,
                          ...(stockMode === "onHand"
                            ? {
                                onHand:
                                  e.target.value === ""
                                    ? NaN
                                    : Number(e.target.value),
                              }
                            : {}),
                          stock:
                            e.target.value === ""
                              ? NaN
                              : stockMode === "onHand"
                                ? Number(e.target.value) - (x.reserved || 0)
                                : Number(e.target.value),
                        }
                      : x,
                  );
                  update({ variants: list });
                }}
              />
            </label>
          ))}
          {product && (
            <details className="studio-stock-discrepancy">
              <summary>Stock below reserved? Report a discrepancy</summary>
              <p className="studio-demo-caption">
                This pauses sales of the affected variant while ShopSure reviews
                the count. Existing reservations and custody records remain
                intact.
              </p>
              <Field label="Variant with discrepancy">
                <select
                  value={discrepancy.sku}
                  onChange={(e) =>
                    setDiscrepancy((d) => ({ ...d, sku: e.target.value }))
                  }
                >
                  <option value="">Choose variant</option>
                  {product.variants.map((v) => (
                    <option key={v.sku} value={v.sku}>
                      {v.color} / {v.size}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Actual on-hand count">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={discrepancy.count}
                  onChange={(e) =>
                    setDiscrepancy((d) => ({ ...d, count: e.target.value }))
                  }
                />
              </Field>
              <Field label="Discrepancy reason">
                <textarea
                  value={discrepancy.reason}
                  onChange={(e) =>
                    setDiscrepancy((d) => ({ ...d, reason: e.target.value }))
                  }
                />
              </Field>
              <button
                className="studio-outline-button"
                onClick={async () => {
                  try {
                    await reportStockDiscrepancy(
                      user,
                      product.id,
                      discrepancy.sku,
                      discrepancy.count === ""
                        ? NaN
                        : Number(discrepancy.count),
                      discrepancy.reason,
                    );
                    setStockNotice(
                      "Stock discrepancy recorded. ShopSure will review; this variant is paused for new sales.",
                    );
                    setError("");
                  } catch (e) {
                    setError(e.message);
                  }
                }}
              >
                Report stock discrepancy
              </button>
              {stockNotice && <p role="status">{stockNotice}</p>}
            </details>
          )}
          <Field
            label="Low-stock threshold (optional)"
            hint="Alert when a variant reaches this available quantity. Default: 3."
          >
            <input
              type="number"
              min="0"
              max="9999"
              step="1"
              value={draft.lowStockThreshold ?? ""}
              onChange={(e) =>
                update({
                  lowStockThreshold:
                    e.target.value === "" ? undefined : Number(e.target.value),
                })
              }
            />
          </Field>
          <Field
            label="Product measurements"
            hint="Include units and distinguish body or garment measurements."
          >
            <textarea
              rows="3"
              maxLength="800"
              value={draft.measurements || ""}
              onChange={(e) => update({ measurements: e.target.value })}
            />
          </Field>
          <Field label="Fit notes">
            <textarea
              rows="2"
              maxLength="500"
              value={draft.fit}
              onChange={(e) => update({ fit: e.target.value })}
            />
          </Field>
        </>
      )}
      {step === 2 && (
        <>
          <p className="studio-info">
            Preview your listing as shoppers will see it. Submitting for review
            keeps it private until ShopSure approves it.
          </p>
          <div className="studio-preview-card">
            {preview && (
              <ProductCard
                product={preview}
                onOpen={() => onPreview(preview)}
                onAdd={() => onPreview(preview)}
                onFavorite={() => onPreview(preview)}
              />
            )}
          </div>
          <button
            className="studio-outline-button w-full"
            onClick={() => onPreview(preview)}
          >
            <Eye size={16} className="inline mr-2" />
            Full customer preview
          </button>
          <div className="studio-review-facts">
            <p>
              {preview?.variants.length} variants ·{" "}
              {preview?.variants.reduce((s, v) => s + (v.stock || 0), 0)} units
            </p>
            <p>{draft.material || "Material not yet provided"}</p>
            <p>Dispatch origin: {draft.origin} · local simulation only</p>
          </div>
          <PrimaryButton
            icon={Send}
            disabled={saving}
            onClick={() => save("Submitted for Review")}
          >
            {saving ? "Saving…" : "Submit for ShopSure review"}
          </PrimaryButton>
          {product?.status === "Published" && (
            <PrimaryButton
              icon={Save}
              disabled={saving}
              onClick={() => save("Published")}
            >
              Save published changes
            </PrimaryButton>
          )}
          <button
            className="studio-outline-button w-full"
            disabled={saving}
            onClick={() => save("Draft")}
          >
            Save draft
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="studio-error">
          {error}
        </p>
      )}
      <div className="studio-editor-footer">
        {step > 0 && (
          <button
            className="studio-outline-button"
            onClick={() => setStep(step - 1)}
          >
            <ArrowLeft className="inline" size={15} /> Previous
          </button>
        )}
        {step < 2 && (
          <PrimaryButton icon={ArrowRight} onClick={next}>
            Continue
          </PrimaryButton>
        )}
      </div>
    </div>
  );
}
