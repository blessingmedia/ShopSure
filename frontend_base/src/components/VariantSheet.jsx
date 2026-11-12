import { measurementText } from "../domain/measurements";
import { useMoney } from "./Currency";
import React, { useState } from "react";
import { Sheet } from "./UI";

import { resolveVariant } from "../domain/commerce";
export function SizeGuide({ product: p }) {
  const [unit, setUnit] = useState("cm");
  return (
    <div className="guide">
      <div className="choices" aria-label="Measurement units">
        <button aria-pressed={unit === "cm"} onClick={() => setUnit("cm")}>
          cm
        </button>
        <button aria-pressed={unit === "in"} onClick={() => setUnit("in")}>
          in
        </button>
      </div>
      <p>
        DEMO measurements — verify with ShopSure before ordering. No fit
        guarantee.
      </p>
      <p>
        Measure with a soft tape, keeping it level. Chest: fullest point; waist:
        natural waist; hips: fullest point. For shoes measure heel to longest
        toe while standing, then compare both feet.
      </p>
      {p.measurements ? (
        <p>
          <strong>One Size dimensions: </strong>
          {measurementText(p.measurements, unit)}
        </p>
      ) : (
        <>
          <p>
            {p.id === "buckle-belt" && (
              <>
                Belt sizes are buckle-to-middle-hole lengths. UK/US entries
                below show approximate waist inches; EU shows belt
                centimetres.{" "}
              </>
            )}
            Chart refers to <strong>body measurements</strong> for clothing and
            foot length for shoes, not garment dimensions. Allow for ease and
            compare a garment you own. Conversions are illustrative{" "}
            {p.category === "Men"
              ? "menswear alpha sizing; numbered conversions need brand verification."
              : "international equivalents."}
          </p>
          <table>
            <thead>
              <tr>
                <th>Size</th>
                <th>UK</th>
                <th>US</th>
                <th>EU</th>
                <th>{unit}</th>
              </tr>
            </thead>
            <tbody>
              {p.sizeChart.map((r) => (
                <tr key={r.size}>
                  <td>{r.size}</td>
                  <td>{r.uk}</td>
                  <td>{r.us}</td>
                  <td>{r.eu}</td>
                  <td>{measurementText(r.measurement, unit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p>{p.fit}</p>
      <p>
        <strong>Material:</strong> {p.material}
        <br />
        <strong>Care:</strong> {p.care}
      </p>
      <p>
        Between sizes or unsure? Contact ShopSure support from your account.
        Retailer measurements must be confirmed before production.
      </p>
    </div>
  );
}
export function VariantPicker({
  product: p,
  initial = {},
  onConfirm,
  label = "Confirm variant",
}) {
  const { money, cents } = useMoney();
  const [size, setSize] = useState(
    initial.size || (p.sizes[0] === "One Size" ? "One Size" : ""),
  );
  const [color, setColor] = useState(
    initial.color || (p.colors.length === 1 ? p.colors[0].name : ""),
  );
  const [error, setError] = useState(""),
    [guide, setGuide] = useState(false);
  const v = p.variants.find((v) => v.size === size && v.color === color);
  return (
    <div className="variant-picker">
      <p className="font-bold">
        {p.name} · {cents(p.priceCents)}
      </p>
      <h4>Color {p.colors.length > 1 ? "— required" : ""}</h4>
      <div className="choices">
        {p.colors.map((c) => (
          <button
            key={c.name}
            disabled={
              !!size &&
              !p.variants.some(
                (v) => v.size === size && v.color === c.name && v.stock > 0,
              )
            }
            aria-pressed={color === c.name}
            onClick={() => {
              setColor(c.name);
              setError("");
            }}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="flex justify-between items-center">
        <h4>Size — {p.sizes[0] === "One Size" ? "One Size" : "required"}</h4>
        <button
          className="text-brand-700 underline"
          onClick={() => setGuide(!guide)}
        >
          Size Guide
        </button>
      </div>
      <div className="choices">
        {p.sizes.map((s) => (
          <button
            key={s}
            disabled={
              !p.variants.some(
                (v) =>
                  v.size === s && (!color || v.color === color) && v.stock > 0,
              )
            }
            aria-pressed={size === s}
            onClick={() => {
              setSize(s);
              setError("");
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {guide && <SizeGuide product={p} />}
      <p className="text-xs my-3">
        {v
          ? `${v.stock} in demo stock · SKU ${v.sku}`
          : "Choose the options above."}
      </p>
      {p.measurements && (
        <p className="text-xs my-3">{p.measurements}</p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button
        className="primary"
        onClick={() => {
          try {
            resolveVariant(p, { size, color });
            onConfirm({ size, color });
          } catch (e) {
            setError(e.message);
          }
        }}
      >
        {label}
      </button>
    </div>
  );
}
export default function VariantSheet({ request, onClose, onConfirm }) {
  return (
    <Sheet
      open={!!request}
      onClose={onClose}
      title={request?.line ? "Edit your selection" : "Choose your fit"}
    >
      {request && (
        <VariantPicker
          key={request.product.id + "-" + (request.line?.sku || "new")}
          product={request.product}
          initial={request.line || request.opts}
          onConfirm={onConfirm}
        />
      )}
    </Sheet>
  );
}
