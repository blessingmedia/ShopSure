import React, { useState } from "react";
import { ScanLine, TriangleAlert, CircleCheck, Archive } from "lucide-react";
import { useCollect } from "./CollectContext";
import {
  Button,
  Card,
  Notice,
  ParcelSummary,
  CheckList,
  Stepper,
  ParcelCard,
} from "./CollectUI";
import { shelfAvailability } from "../domain/collect";
import ScanCamera from "./ScanCamera";
export default function CollectReceiving() {
  const {
    state,
    user,
    parcels,
    act,
    nav,
    route,
    busy,
    receiving,
    draft,
    setDraft,
    message,
  } = useCollect();
  const [scanning, setScanning] = useState(false);
  const p = parcels.find(
    (p) =>
      p.parcelId === (receiving?.parcelId || route.parcelId || draft.parcelId),
  );
  const step = receiving ? (route.screen === "storage" ? 2 : 1) : 0;
  const input = draft.inspection || { count: 1 };
  const update = (inspection) =>
    setDraft((d) => ({ ...d, parcelId: p?.parcelId, inspection }));
  const identify = async (code) => {
    const next = await act("identifyIncoming", code);
    if (!next) return false;
    const id = next.collectReceiving[user.id].parcelId;
    setDraft((d) => ({ ...d, parcelId: id }));
    setScanning(false);
    nav({ tab: "Parcels", screen: "receive", parcelId: id });
    return true;
  };
  if (scanning) return <ScanCamera incoming onVerify={identify} />;
  return (
    <>
      <Stepper step={step} />
      {step === 0 ? (
        <>
          <button
            className="cl-card cl-receive-scan"
            onClick={() => setScanning(true)}
          >
            <ScanLine size={49} />
            <h2>Scan incoming parcel</h2>
            <p>Identify the ShopSure shipment assigned to your centre.</p>
          </button>
          <form
            className="cl-form"
            onSubmit={(e) => {
              e.preventDefault();
              identify(draft.code || p?.parcelId || "");
            }}
          >
            <label>
              Or enter parcel ID
              <input
                placeholder="PKG-1043-A"
                required
                value={
                  draft.code ??
                  (p?.collectStatus === "INCOMING" ? p.parcelId : "")
                }
                onChange={(e) =>
                  setDraft((d) => ({ ...d, code: e.target.value }))
                }
              />
            </label>
            <Card>
              <h2>Expected arrival</h2>
              {parcels
                .filter((p) => p.collectStatus === "INCOMING")
                .map((p) => (
                  <ParcelCard
                    key={p.parcelId}
                    parcel={p}
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        code: p.parcelId,
                        parcelId: p.parcelId,
                      }))
                    }
                  />
                ))}
              {!parcels.some((p) => p.collectStatus === "INCOMING") && (
                <p>
                  No expected parcels. Wait for an authorized courier manifest.
                </p>
              )}
            </Card>
            <Notice>
              Receiving requires the assigned courier, parcel identifier, seal
              and package count to match the manifest.
            </Notice>
            <Button disabled={busy}>Continue to inspection</Button>
          </form>
        </>
      ) : !p ? (
        <Notice warning>
          Receiving parcel unavailable. Return to Parcels.
        </Notice>
      ) : (
        <>
          <Card>
            <ParcelSummary parcel={p} />
            <p className="cl-muted">
              Expected seal: {p.expectedSeal} · {p.packageCount} package
            </p>
          </Card>
          {step === 1 ? (
            <>
              <h2>Inspect the physical parcel</h2>
              <Card>
                <CheckList
                  labels={[
                    ["parcel", "Correct parcel identifier"],
                    ["seal", "Seal intact and reference matches"],
                    ["undamaged", "No visible damage or discrepancies"],
                    ["courier", "Authorized courier handoff verified"],
                  ]}
                  values={input}
                  onChange={update}
                />
                <label className="cl-label">
                  Package count
                  <input
                    type="number"
                    min="1"
                    value={input.count}
                    onChange={(e) =>
                      update({ ...input, count: e.target.value })
                    }
                  />
                </label>
                <label className="cl-label">
                  Receiving notes (optional)
                  <textarea
                    maxLength={1000}
                    value={input.notes || ""}
                    onChange={(e) =>
                      update({ ...input, notes: e.target.value })
                    }
                  />
                </label>
              </Card>
              <Notice>
                If the parcel is damaged, the seal is broken or counts differ,
                report a mismatch and keep it secured.
              </Notice>
              <Button
                disabled={
                  busy ||
                  !input.parcel ||
                  !input.seal ||
                  !input.undamaged ||
                  !input.courier ||
                  Number(input.count) !== p.packageCount
                }
                onClick={() =>
                  nav({
                    tab: "Parcels",
                    screen: "storage",
                    parcelId: p.parcelId,
                  })
                }
              >
                Continue to storage
              </Button>
            </>
          ) : (
            <>
              <h2>Choose an available shelf</h2>
              <p className="cl-muted">
                Store the parcel securely and record its exact location.
              </p>
              <div className="cl-shelves">
                {shelfAvailability(state, user).map((slot) => (
                  <button
                    disabled={!slot.available}
                    aria-pressed={draft.shelf === slot.id}
                    key={slot.id}
                    onClick={() =>
                      setDraft((d) => ({ ...d, shelf: slot.id, stored: false }))
                    }
                  >
                    <Archive size={20} aria-hidden="true" />
                    <strong>{slot.id}</strong>
                    <small>{slot.available ? "Available" : "Occupied"}</small>
                  </button>
                ))}
              </div>
              {draft.shelf && (
                <Notice>
                  Shelf {draft.shelf} selected. Capacity will be rechecked when
                  saved.
                </Notice>
              )}
              <Card>
                <h2>Receiving checks</h2>
                <CheckList
                  labels={[
                    ["parcel", "Correct parcel identifier"],
                    ["seal", "Package count and seal checked"],
                    ["courier", "Courier handoff verified"],
                  ]}
                  values={input}
                  onChange={update}
                />
                <CheckList
                  labels={[
                    [
                      "stored",
                      `Parcel physically placed on Shelf ${draft.shelf || "…"}`,
                    ],
                  ]}
                  values={draft}
                  onChange={setDraft}
                />
              </Card>
              <Button
                disabled={busy || !draft.shelf || !draft.stored}
                onClick={async () => {
                  const next = await act("receiveAndStore", p.parcelId, {
                    ...input,
                    shelf: draft.shelf,
                    stored: draft.stored,
                  });
                  if (next) {
                    setDraft({});
                    message(
                      "Parcel received and stored. One inward receipt recorded.",
                    );
                    nav({
                      tab: "Parcels",
                      screen: "detail",
                      parcelId: p.parcelId,
                    });
                  }
                }}
              >
                <CircleCheck size={22} />
                Confirm received &amp; stored
              </Button>
            </>
          )}
          <Button
            secondary
            onClick={() =>
              nav({ tab: "Parcels", screen: "exception", parcelId: p.parcelId })
            }
          >
            <TriangleAlert size={20} />
            Report mismatch
          </Button>
          <Button
            secondary
            onClick={() => {
              message("Receiving draft saved. Resume from Scan or Parcels.");
              nav({ tab: "Scan" });
            }}
          >
            Save and finish later
          </Button>
        </>
      )}
    </>
  );
}
