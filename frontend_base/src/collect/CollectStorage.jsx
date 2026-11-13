import React, { useRef, useState } from "react";
import { Archive, ArrowRight } from "lucide-react";
import { useCollect } from "./CollectContext";
import { shelfAvailability } from "../domain/collect";
import { Card, Button, Notice, ParcelSummary, CheckList } from "./CollectUI";
export function StorageLocationPicker({ packageType, value, onSelect }) {
  const { state, user, fieldErrors } = useCollect();
  const slots = shelfAvailability(state, user, packageType),
    zones = [...new Set(slots.map((s) => s.zoneName))];
  const renderZone = (zone) => (
    <section key={zone} className="cl-storage-zone">
      <h3>{zone}</h3>
      <div className="cl-shelves">
        {slots
          .filter((s) => s.zoneName === zone)
          .map((slot) => (
            <button
              type="button"
              key={slot.locationId}
              disabled={!slot.available}
              aria-pressed={value === slot.id || value === slot.locationId}
              onClick={() => onSelect(slot)}
            >
              <Archive size={22} aria-hidden="true" />
              <strong>{slot.id}</strong> <small>{slot.reason}</small>{" "}
              <span>
                {slot.occupied} of {slot.capacity} slots
              </span>
            </button>
          ))}
      </div>
    </section>
  );
  const suitable = zones.filter((z) =>
      slots.some((s) => s.zoneName === z && s.compatible),
    ),
    other = zones.filter((z) => !suitable.includes(z));
  return (
    <div className="cl-storage-picker" data-collect-field="shelf" tabIndex={-1}>
      {suitable.map(renderZone)}
      {!!other.length && (
        <details className="cl-policy">
          <summary>Other storage locations</summary>
          {other.map(renderZone)}
        </details>
      )}
      {fieldErrors.shelf && (
        <p className="cl-field-error">{fieldErrors.shelf}</p>
      )}
      {!slots.some((s) => s.available) && (
        <Notice warning>
          No suitable space is available. Keep the parcel secured and contact
          your supervisor.
        </Notice>
      )}
    </div>
  );
}
export function RelocateParcel({ parcel: p }) {
  const { act, busy, nav, message } = useCollect();
  const [selected, setSelected] = useState(null),
    [moved, setMoved] = useState(false),
    [error, setError] = useState("");
  const operation = useRef(crypto.randomUUID());
  return (
    <>
      <Card>
        <ParcelSummary parcel={p} />
        <p>
          Currently on <strong>Shelf {p.shelf}</strong>
        </p>
      </Card>
      <h2>Choose the new location</h2>
      <StorageLocationPicker
        packageType={p.packageType}
        value={selected?.locationId}
        onSelect={(slot) => {
          setSelected(slot);
          setMoved(false);
          setError("");
        }}
      />
      <Notice>
        This records a physical move inside your centre. The parcel remains in
        centre custody.
      </Notice>
      <CheckList
        labels={[
          [
            "moved",
            `I physically moved the parcel ${selected ? `from ${p.shelf} to ${selected.displayCode}` : "to the selected location"}`,
          ],
        ]}
        values={{ moved }}
        onChange={(v) => setMoved(v.moved)}
      />
      {error && <p className="cl-field-error">{error}</p>}
      <Button
        disabled={busy || !selected || !moved}
        onClick={async () => {
          if (!selected) {
            setError("Choose a new storage location.");
            return;
          }
          if (
            await act("relocateCollectParcel", p.parcelId, {
              locationId: selected.locationId,
              physicallyMoved: moved,
              operationId: operation.current,
            })
          ) {
            message(`Parcel moved to Shelf ${selected.displayCode}.`);
            nav({ tab: "Parcels", screen: "detail", parcelId: p.parcelId });
          }
        }}
      >
        <ArrowRight size={21} />
        Confirm storage move
      </Button>
      <Button
        secondary
        onClick={() =>
          nav({ tab: "Parcels", screen: "detail", parcelId: p.parcelId })
        }
      >
        Cancel without moving
      </Button>
    </>
  );
}
export function StorageLayout() {
  const { state, user } = useCollect();
  return (
    <div className="cl-storage-layout">
      {shelfAvailability(state, user).map((l) => (
        <div key={l.locationId}>
          <strong>{l.id}</strong>
          <span>
            {l.zoneName} · {l.occupied}/{l.capacity} slots
          </span>
          <small>
            {l.parcelIds.join(", ") || "No parcel stored"} ·{" "}
            {l.acceptedPackageTypes.join(", ").toLowerCase()}
          </small>
        </div>
      ))}
      <p>
        Only Centre Management configures layouts. Operators can record physical
        parcel moves from Parcel details.
      </p>
    </div>
  );
}
