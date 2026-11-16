import React, { useState } from "react";
import { Save, Info } from "lucide-react";
import { useCatalog } from "../CatalogProvider";
import {
  Dialog,
  Field,
  ImageUploader,
  PrimaryButton,
  Badge,
} from "../components/StudioUI";
export default function StoreSettings({
  type,
  store,
  user,
  products,
  operations,
  onClose,
  onSaved,
}) {
  const { saveStore, reset } = useCatalog(),
    [draft, setDraft] = useState(() => structuredClone(store)),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirmReset, setConfirmReset] = useState(false);
  const change = (patch) => setDraft({ ...draft, ...patch }),
    title = {
      details: "Storefront details",
      hours: "Business hours",
      returns: "Return policy",
      payout: "Payment settings",
      review: "ShopSure review status",
      corridor: "Delivery corridor",
      account: "Account settings",
    }[type];
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      if (type === "payout" && !draft.payout.reference.startsWith("DEMO-"))
        throw Error(
          "Use a fictional reference starting with DEMO-. Do not enter real payment details.",
        );
      await saveStore(user, draft);
      onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const editable = [
    "details",
    "hours",
    "returns",
    "payout",
    "account",
  ].includes(type);
  return (
    <Dialog title={title} onClose={onClose}>
      {type === "details" && (
        <>
          <Field label="Store display name">
            <input
              maxLength="70"
              value={draft.name}
              onChange={(e) => change({ name: e.target.value })}
            />
          </Field>
          <Field label="Store description">
            <textarea
              rows="4"
              maxLength="500"
              value={draft.description}
              onChange={(e) => change({ description: e.target.value })}
            />
          </Field>
          <Field label="Approved location">
            <input readOnly value={draft.location} />
          </Field>
          <p className="studio-demo-caption">
            Location and dispatch origin changes require ShopSure review. Your
            configured origin is {draft.origin}.
          </p>
          <ImageUploader
            images={draft.cover ? [draft.cover] : []}
            label="Store cover image"
            multiple={false}
            onChange={(images) => change({ cover: images[0] || "" })}
          />
          <ImageUploader
            images={draft.logo ? [draft.logo] : []}
            label="Store logo image"
            multiple={false}
            onChange={(images) => change({ logo: images[0] || null })}
          />
        </>
      )}
      {type === "account" && (
        <>
          <div className="studio-info">
            <Info size={20} />
            <p>
              This provisioned demo profile is {user.name}. No password or
              privileged credential is stored here.
            </p>
          </div>
          <Field label="Store display name">
            <input
              maxLength="70"
              value={draft.name}
              onChange={(e) => change({ name: e.target.value })}
            />
          </Field>
          <p className="studio-demo-caption">
            Retailer membership: {user.sellerId} · approved fixture. Identity
            and security settings require the future identity service.
          </p>
        </>
      )}
      {type === "hours" && (
        <>
          <p className="studio-review-facts">
            ShopSure uses this availability to plan collection. It is not a
            customer delivery-time promise.
          </p>
          {["weekdays", "saturday", "sunday"].map((day) => (
            <Field
              key={day}
              label={
                day === "weekdays"
                  ? "Monday–Friday"
                  : day === "saturday"
                    ? "Saturday"
                    : "Sunday"
              }
            >
              <input
                maxLength="40"
                value={draft.hours[day]}
                onChange={(e) =>
                  change({ hours: { ...draft.hours, [day]: e.target.value } })
                }
              />
            </Field>
          ))}
        </>
      )}
      {type === "returns" && (
        <>
          <div className="studio-info">
            <Info size={20} />
            <p>
              ShopSure mediates all returns. Approved return eligibility, refund
              terms and operational timelines still require business
              configuration. Retailer notes cannot override the platform policy.
            </p>
          </div>
          <Field
            label="Collection instructions for ShopSure"
            hint="Internal collection instructions; ShopSure handles packaging and labeling."
          >
            <textarea
              rows="4"
              maxLength="500"
              value={draft.packagingNotes || ""}
              onChange={(e) => change({ packagingNotes: e.target.value })}
            />
          </Field>
        </>
      )}
      {type === "payout" && (
        <>
          <p className="studio-info">
            Fictional settlement preferences only. No payment provider is
            connected. Never enter a real bank account or phone number.
          </p>
          <Field label="Demo payout method">
            <select
              value={draft.payout.method}
              onChange={(e) =>
                change({ payout: { ...draft.payout, method: e.target.value } })
              }
            >
              <option>Bank transfer</option>
              <option>EcoCash demo</option>
              <option>Manual demo settlement</option>
            </select>
          </Field>
          <Field
            label="Fictional payout reference"
            hint="Must start with DEMO-."
          >
            <input
              maxLength="40"
              value={draft.payout.reference}
              onChange={(e) =>
                change({
                  payout: { ...draft.payout, reference: e.target.value },
                })
              }
            />
          </Field>
          <Field label="Settlement preference">
            <select
              value={draft.payout.currency}
              onChange={(e) =>
                change({
                  payout: { ...draft.payout, currency: e.target.value },
                })
              }
            >
              <option>USD</option>
            </select>
          </Field>
        </>
      )}
      {type === "corridor" && (
        <>
          <p className="studio-review-facts">
            ShopSure-supported pilot corridor. Areas and road distances are
            illustrative, not live operational promises.
          </p>
          <div className="studio-panel">
            <strong>
              {Object.keys(operations.shipping.routeKm).join(" → ")}
            </strong>
            <p className="studio-review-facts">
              Collection origin: {store.origin}. Make confirmed goods available
              at your store or an agreed ShopSure collection point. ShopSure
              handles packaging, labeling and all customer communication.
            </p>
          </div>
          <p className="studio-info">
            Platform-managed demonstration pricing: USD 0.029 per road
            kilometre, grouped by dispatch origin. Retailers cannot override
            this rate or promise coverage beyond configured locations.
          </p>
        </>
      )}
      {type === "review" && (
        <>
          <div className="studio-info">
            <Info size={20} />
            <p>
              Store review:{" "}
              {operations.retailers.find((r) => r.id === user.sellerId)
                ?.status || "Not approved"}
              . This reflects a demo fixture, not independent business
              verification.
            </p>
          </div>
          {[
            "Published",
            "Submitted for Review",
            "Changes Required",
            "Draft",
            "Archived",
          ].map((status) => (
            <div className="studio-stock-row" key={status}>
              <Badge status={status} />
              <strong>
                {products.filter((p) => p.status === status).length}
              </strong>
            </div>
          ))}
          <p className="studio-demo-caption">
            Submit draft listings from the product editor. Platform Operations
            reviews them in its Listings workspace; submission does not
            automatically publish.
          </p>
        </>
      )}
      {type === "review" &&
        import.meta.env.DEV &&
        new URLSearchParams(window.location.search).get("demoTools") ===
          "1" && (
          <details className="dev-fixture-tools">
            <summary>Development catalog fixture</summary>
            {confirmReset ? (
              <>
                <p>
                  Reset all Studio catalog, store and inventory edits on this
                  device? Purchases, reservations and open issues prevent a
                  reset. Customer order records, cart and wishlist remain.
                </p>
                <button
                  className="studio-outline-button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await reset();
                      onSaved();
                      onClose();
                    } catch (e) {
                      setError(e.message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Confirm catalog reset
                </button>
              </>
            ) : (
              <button
                className="studio-outline-button"
                onClick={() => setConfirmReset(true)}
              >
                Reset Studio catalog fixture
              </button>
            )}
          </details>
        )}
      {error && (
        <p role="alert" className="studio-error">
          {error}
        </p>
      )}
      {editable && (
        <PrimaryButton icon={Save} disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Save changes"}
        </PrimaryButton>
      )}
    </Dialog>
  );
}
