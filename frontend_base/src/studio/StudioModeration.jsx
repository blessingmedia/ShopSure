import React, { useState } from "react";
import { useCatalog } from "./CatalogProvider";
export default function StudioModeration({ user }) {
  const { allProducts, moderateProduct } = useCatalog(),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const pending = allProducts.filter(
    (p) => p.status === "Submitted for Review",
  );
  return (
    <section>
      <h2>Listing review queue</h2>
      <p className="demo-note">
        Local ShopSure moderation simulation. Only this assigned staff profile
        can approve submitted listings.
      </p>
      {pending.length ? (
        pending.map((p) => (
          <div className="panel" key={p.id}>
            <h3 className="font-bold">{p.name}</h3>
            <p>
              {p.category} · Seller {p.sellerId} · $
              {(p.priceCents / 100).toFixed(2)}
            </p>
            <p>{p.description}</p>
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await moderateProduct(user, p.id, "Published");
                  setMessage(p.name + " approved and visible in Shopping.");
                } catch (e) {
                  setMessage(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Approve {p.name}
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await moderateProduct(user, p.id, "Changes Required");
                  setMessage("Changes requested for " + p.name);
                } catch (e) {
                  setMessage(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Request changes for {p.name}
            </button>
          </div>
        ))
      ) : (
        <p className="panel">No submitted listings need review.</p>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
