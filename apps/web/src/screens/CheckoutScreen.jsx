import { useCatalog } from "../studio/CatalogProvider";
import React, { useState } from "react";

import { useMoney, CurrencyNotice } from "../components/Currency";
import { formatCurrency } from "../domain/currency";
import { demoAddressAreas, validateDeliveryAddress } from "../domain/delivery";
import {
  fulfillmentGroups,
  quoteShipping,
  subtotalCents,
  validateCart,
  readDemo,
  writeDemo,
} from "../domain/commerce";
import useScreenState from "../hooks/useScreenState";
export default function CheckoutScreen({
  cart,
  user,
  operations,
  onBack,
  onOrder,
}) {
  const { products } = useCatalog();
  const { cents } = useMoney(),
    [draft, setDraft] = useScreenState("checkout-draft", () => ({
      town: "Harare",
      method: "pickup",
      centreId: "",
      address: {
        name: user.name,
        street: "",
        phone: "",
        area: "",
        instructions: "",
      },
      step: 0,
      remember: false,
    })),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(() => readDemo("saved-addresses", []));
  const { town, method, centreId, address, step, remember } = draft,
    update = (values) => {
      setDraft({ ...draft, ...values });
      setError("");
    },
    addressChange = (key, value) =>
      update({ address: { ...address, [key]: value } });
  const centres = operations.centres.filter(
      (c) => c.enabled && c.town === town,
    ),
    centre = centres.find((c) => c.id === centreId),
    areas = demoAddressAreas[town] || [],
    area = areas.find((a) => a.id === address.area),
    groups = fulfillmentGroups(cart, products),
    subtotal = subtotalCents(cart, products);
  const canHome =
    operations.shipping.homeTowns.includes(town) && areas.length > 0;
  const quote =
    method === "home" && !area
      ? {
          error:
            "Address coverage is not confirmed. Select a demo service area or choose pickup.",
          groups: [],
          cents: 0,
        }
      : quoteShipping(
          groups,
          method === "pickup" && centre ? centre.id : town,
          {
            ...operations.shipping,
            routeKm: {
              ...operations.shipping.routeKm,
              ...Object.fromEntries(
                operations.centres.map((c) => [
                  c.id,
                  c.roadKm ?? operations.shipping.routeKm[c.town],
                ]),
              ),
            },
          },
        );
  const validate = () => {
    const errors = validateCart(cart, products);
    if (!cart.length || errors.length)
      throw Error(errors[0] || "Your bag is empty.");
    if (method === "home")
      validateDeliveryAddress(town, address, operations.shipping.homeTowns);
    if (method === "pickup" && !centre)
      throw Error("Choose an available pickup centre.");
    if (quote.error) throw Error(quote.error);
  };
  const advance = () => {
    try {
      validate();
      if (!step) {
        if (method === "home" && remember) {
          const entry = { ...address, town, id: Date.now().toString() };
          const next = [
            entry,
            ...saved.filter(
              (a) => a.street !== entry.street || a.town !== town,
            ),
          ].slice(0, 5);
          setSaved(next);
          writeDemo("saved-addresses", next);
        }
        update({ step: 1 });
      } else {
        onOrder({
          town,
          method,
          centreId: centre?.id,
          address: method === "home" ? address : null,
          quote,
          subtotalCents: subtotal,
          totalCents: subtotal + quote.cents,
        });
        setDraft({ ...draft, step: 0 });
      }
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <div className="workflow">
      <header>
        <button onClick={() => (step ? update({ step: 0 }) : onBack())}>
          ← Back
        </button>
        <h1>{step ? "Review & demo order" : "Delivery & collection"}</h1>
      </header>
      <CurrencyNotice />
      <div className="workflow-body">
        <p className="demo-note">
          Demo ordering only. Use fictional details. No payment is processed or
          retailer notified.
        </p>
        <ol className="checkout-progress" aria-label="Checkout steps">
          <li aria-current={!step ? "step" : undefined}>1. Delivery details</li>
          <li aria-current={step ? "step" : undefined}>
            2. Review & demo order
          </li>
        </ol>
        {!step ? (
          <>
            <label className="field">
              Delivery town
              <select
                value={town}
                onChange={(e) =>
                  update({
                    town: e.target.value,
                    centreId: "",
                    address: { ...address, area: "" },
                  })
                }
              >
                {Object.keys(operations.shipping.routeKm).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <div className="choices">
              <button
                aria-pressed={method === "pickup"}
                onClick={() => update({ method: "pickup" })}
              >
                Pickup centre
              </button>
              <button
                disabled={!canHome}
                aria-pressed={method === "home"}
                onClick={() => update({ method: "home" })}
              >
                Home delivery
              </button>
            </div>
            {method === "pickup" ? (
              <>
                <h2>Choose your pickup location</h2>
                {!centres.length && (
                  <p>
                    No configured pickup location here. Choose another town.
                  </p>
                )}
                {centres.map((c) => (
                  <button
                    className="panel text-left w-full"
                    key={c.id}
                    aria-pressed={centreId === c.id}
                    onClick={() => update({ centreId: c.id })}
                  >
                    <strong>{c.name}</strong>
                    <p>{c.address}</p>
                  </button>
                ))}
              </>
            ) : (
              <>
                <p className="privacy-caption">
                  Address delivery is limited to explicitly configured demo
                  areas. Town selection alone does not confirm service to your
                  street.
                </p>
                {saved.length > 0 && (
                  <label className="field">
                    Saved demo addresses
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const entry = saved.find(
                          (a) => a.id === e.target.value,
                        );
                        if (entry) update({ town: entry.town, address: entry });
                      }}
                    >
                      <option value="">Choose a saved address</option>
                      {saved.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.street}, {a.town}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="field">
                  Service area
                  <select
                    value={address.area}
                    onChange={(e) => addressChange("area", e.target.value)}
                  >
                    <option value="">Select a demo service area</option>
                    {areas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                    <option value="outside">
                      Address outside listed areas — quotation required
                    </option>
                  </select>
                </label>
                {[
                  ["name", "Recipient name"],
                  ["street", "Full street address, suburb and directions"],
                  ["phone", "Phone for ShopSure delivery"],
                  ["instructions", "Delivery instructions (optional)"],
                ].map(([key, label]) => (
                  <label className="field" key={key}>
                    {label}
                    <input
                      type={key === "phone" ? "tel" : "text"}
                      autoComplete="off"
                      maxLength={key === "instructions" ? 240 : 120}
                      value={address[key] || ""}
                      onChange={(e) => addressChange(key, e.target.value)}
                    />
                  </label>
                ))}
                <label className="remember-address">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => update({ remember: e.target.checked })}
                  />{" "}
                  Save these fictional demo details on this device
                </label>
              </>
            )}
          </>
        ) : (
          <>
            <h2>Shipping and item review</h2>
            {cart.map((l) => {
              const p = products.find((p) => p.id === l.id);
              return (
                <div className="quote-row" key={l.sku}>
                  <span>
                    {p?.name}
                    <small>
                      {l.color} · {l.size} × {l.qty}
                    </small>
                  </span>
                  <strong>{cents((p?.priceCents || 0) * l.qty)}</strong>
                </div>
              );
            })}
            <section className="panel">
              <h2>
                {method === "pickup" ? "Pickup collection" : "Home delivery"}
              </h2>
              <p>
                {method === "pickup"
                  ? `${centre?.name}, ${town}`
                  : `${address.name}, ${address.street}, ${town}`}
              </p>
              {method === "home" && (
                <p>
                  {area?.label} · {address.phone}
                  {address.instructions ? ` · ${address.instructions}` : ""}
                </p>
              )}
              <button className="secondary" onClick={() => update({ step: 0 })}>
                Edit delivery details
              </button>
            </section>
            <p className="demo-note">
              Simulated payment: demo order in USD. No funds are collected. This
              is not a live payment authorization.
            </p>
          </>
        )}
        <section className="panel">
          <h2>Distance quotation</h2>
          <p className="privacy-caption">
            Illustrative road-route matrix · USD 0.029/km per
            retailer/dispatch-origin group. Home estimates end at the configured
            town route point; street routing and operating coverage need
            verification.
          </p>
          {quote.error ? (
            <p role="status">{quote.error}</p>
          ) : (
            quote.groups.map((g) => (
              <div className="quote-row" key={g.key}>
                <span>
                  {g.origin} → {town}
                  <small>
                    {g.sellerId} · {g.distanceKm} km
                  </small>
                </span>
                <strong>{cents(g.cents)}</strong>
              </div>
            ))
          )}
          <p className="privacy-caption">
            Service times are awaiting operational confirmation.
          </p>
        </section>
        <div className="quote-row">
          <span>Items</span>
          <span>{cents(subtotal)}</span>
        </div>
        <div className="quote-row">
          <span>Shipping · {groups.length} group(s)</span>
          <span>{quote.error ? "Quotation required" : cents(quote.cents)}</span>
        </div>
        <div className="total">
          <span>Estimated total</span>
          <strong>{quote.error ? "—" : cents(subtotal + quote.cents)}</strong>
        </div>
        {!quote.error && (
          <p className="usd-settlement">
            Demo order currency: USD ·{" "}
            {formatCurrency(subtotal + quote.cents, "USD")}. No discount is
            applied.
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" onClick={advance}>
          {step ? "Place demo order" : "Review shipping & items"}
        </button>
      </div>
    </div>
  );
}
