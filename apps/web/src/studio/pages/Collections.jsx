import React, { useState } from "react";
import { ArrowLeft, ArrowUp, ArrowDown, Plus, Eye } from "lucide-react";
import { useCatalog } from "../CatalogProvider";
import {
  PageHeading,
  Dialog,
  Field,
  ImageUploader,
  PrimaryButton,
  EmptyState,
} from "../components/StudioUI";
export default function Collections({
  collections,
  products,
  user,
  onNavigate,
  onNotify,
}) {
  const { saveCollection, reorderCollections } = useCatalog(),
    [editing, setEditing] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await saveCollection(user, editing);
      setEditing(null);
      onNotify("Collection saved. Public preview is up to date.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="studio-page">
      <button
        className="studio-back"
        onClick={() => onNavigate({ tab: "Store" })}
      >
        <ArrowLeft size={16} />
        Back to store
      </button>
      <PageHeading
        title="Collections"
        description="Shape your edit. Only published items appear publicly."
      />
      <PrimaryButton
        onClick={() =>
          setEditing({
            id: "collection-" + crypto.randomUUID(),
            sellerId: user.sellerId,
            name: "",
            productIds: [],
            image: "",
          })
        }
      >
        Create collection
      </PrimaryButton>
      {collections.length ? (
        collections.map((c, i) => (
          <div className="studio-collection-edit-row" key={c.id}>
            <div>
              <button
                onClick={() => {
                  setEditing(structuredClone(c));
                  setError("");
                }}
              >
                <strong>{c.name}</strong>
                <small>{c.productIds.length} selected products · Edit</small>
              </button>
            </div>
            <button
              className="studio-icon-button"
              aria-label={`Move ${c.name} up`}
              disabled={i === 0}
              onClick={() =>
                reorderCollections(user, c.id, -1).catch((e) =>
                  onNotify(e.message),
                )
              }
            >
              <ArrowUp size={17} />
            </button>
            <button
              className="studio-icon-button"
              aria-label={`Move ${c.name} down`}
              disabled={i === collections.length - 1}
              onClick={() =>
                reorderCollections(user, c.id, 1).catch((e) =>
                  onNotify(e.message),
                )
              }
            >
              <ArrowDown size={17} />
            </button>
            <button
              className="studio-icon-button"
              aria-label={`Preview ${c.name}`}
              onClick={() =>
                onNavigate({ tab: "Store", view: "public", collectionId: c.id })
              }
            >
              <Eye size={17} />
            </button>
          </div>
        ))
      ) : (
        <EmptyState
          title="Create your first collection"
          description="Group related products into a considered edit."
        />
      )}
      {editing && (
        <Dialog title="Edit collection" onClose={() => setEditing(null)}>
          <Field label="Collection name">
            <input
              maxLength="60"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
          </Field>
          <ImageUploader
            images={editing.image ? [editing.image] : []}
            multiple={false}
            label="Collection cover image"
            onChange={(images) =>
              setEditing({ ...editing, image: images[0] || "" })
            }
          />
          <fieldset>
            <legend className="studio-field-label">
              Include your products
            </legend>
            {products.map((p) => (
              <label key={p.id} className="studio-field-checkbox">
                <input
                  type="checkbox"
                  checked={editing.productIds.includes(p.id)}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      productIds: e.target.checked
                        ? [...editing.productIds, p.id]
                        : editing.productIds.filter((id) => id !== p.id),
                    })
                  }
                />
                <span>
                  {p.name}
                  <small className="block text-xs">{p.status}</small>
                </span>
              </label>
            ))}
          </fieldset>
          {error && (
            <p role="alert" className="studio-error">
              {error}
            </p>
          )}
          <PrimaryButton icon={Plus} disabled={busy} onClick={save}>
            {busy ? "Saving…" : "Save collection"}
          </PrimaryButton>
        </Dialog>
      )}
    </div>
  );
}
