import React, { useState } from "react";
import { useCatalog } from "../studio/CatalogProvider";
const assignmentActor = {
  id: "smarthandoff-assignment-fixture",
  role: "admin",
  demo: true,
};
const collector = {
  id: "collector-demo-1",
  name: "ShopSure sample collector",
  role: "collector",
};
export default function SmartHandoffHarness({ onBack }) {
  const { pickupBatches, smartAssign, smartVerify } = useCatalog();
  const [selected, setSelected] = useState(""),
    [code, setCode] = useState(""),
    [counts, setCounts] = useState({}),
    [reasons, setReasons] = useState({}),
    [checked, setChecked] = useState(false),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  if (
    !import.meta.env.DEV ||
    new URLSearchParams(window.location.search).get("demoTools") !== "1"
  )
    return null;
  const b =
    pickupBatches.find((b) => b.batchId === selected) ||
    pickupBatches.find((b) => b.handoffState === "PENDING_COLLECTION") ||
    pickupBatches[0];
  const act = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="workflow">
      <header>
        <button onClick={onBack}>Back to demo profiles</button>
        <h1>SmartHandoff test harness</h1>
      </header>
      <div className="workflow-body">
        <p className="demo-note">
          DEVELOPMENT ONLY. Local assignment and collector simulation. This is
          not a courier dashboard or production collector access. No real scan,
          identity check or physical verification occurs.
        </p>
        <label className="field">
          Pickup batch
          <select
            value={b?.batchId || ""}
            onChange={(e) => {
              setSelected(e.target.value);
              setCode("");
              setChecked(false);
              setCounts({});
              setReasons({});
              setMessage("");
            }}
          >
            <option value="">Choose collection</option>
            {pickupBatches.map((x) => (
              <option key={x.batchId} value={x.batchId}>
                {x.reference} / {x.retailerId} / {x.handoffState}
              </option>
            ))}
          </select>
        </label>
        {!b ? (
          <p>
            No ready collection. Confirm an order and make goods ready in Studio
            first.
          </p>
        ) : (
          <>
            <section className="panel">
              <h2>{b.reference}</h2>
              <p>Retailer: {b.retailerId}</p>
              <p>Collector fixture: {collector.id}</p>
              <p>{b.handoffState}</p>
              {b.handoffState === 'PENDING_COLLECTION' && b.assignedCourierId !== collector.id && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      const now = Date.now();
                      await smartAssign(
                        assignmentActor,
                        b.batchId,
                        collector.id,
                        { start: now - 60000, end: now + 3600000 },
                      );
                      setMessage(
                        "Demo collector assigned for one hour. The retailer can display the real pickup QR.",
                      );
                    })
                  }
                >
                  Assign demo collector
                </button>
              )}
            </section>
            {b.assignedCourierId && b.handoffState === "PENDING_COLLECTION" && (
              <>
                <label className="field">
                  Scanned or manual demo credential
                  <textarea
                    rows="4"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </label>
                <button
                  className="secondary"
                  onClick={() => {
                    setCode(
                      JSON.stringify({
                        type: "SHOPSURE_PICKUP_DEMO",
                        version: 1,
                        batchId: b.batchId,
                        credentialId: b.credential.credentialId,
                        value: b.credential.value,
                      }),
                    );
                    setMessage(
                      "QR payload read by a local simulation. Review garment variants, quantities and condition before verification.",
                    );
                  }}
                >
                  Simulate QR scan (demo)
                </button>
                {b.collectionItems.map((i) => (
                  <section className="panel" key={i.itemId}>
                    <h2>{i.name}</h2>
                    <p>
                      {i.color} / {i.size} / expected {i.expectedQuantity}
                    </p>
                    <label className="field">
                      Accepted quantity for {i.name} {i.size}
                      <input
                        type="number"
                        min="0"
                        max={i.expectedQuantity}
                        step="1"
                        value={counts[i.itemId] ?? i.expectedQuantity}
                        onChange={(e) =>
                          setCounts((x) => ({
                            ...x,
                            [i.itemId]:
                              e.target.value === ""
                                ? ""
                                : Number(e.target.value),
                          }))
                        }
                      />
                    </label>
                    {(counts[i.itemId] ?? i.expectedQuantity) <
                      i.expectedQuantity && (
                      <label className="field">
                        Missing or damaged goods reason
                        <input
                          value={reasons[i.itemId] || ""}
                          onChange={(e) =>
                            setReasons((x) => ({
                              ...x,
                              [i.itemId]: e.target.value,
                            }))
                          }
                        />
                      </label>
                    )}
                  </section>
                ))}
                <label className="field">
                  <span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setChecked(e.target.checked)}
                    />{" "}
                    I checked the retailer, exact variants, accepted quantities
                    and good condition (demo).
                  </span>
                </label>
                <button
                  className="primary"
                  disabled={busy || !checked || !code}
                  onClick={() =>
                    act(async () => {
                      await smartVerify(
                        collector,
                        code,
                        b.collectionItems.map((i) => ({
                          itemId: i.itemId,
                          acceptedQuantity:
                            counts[i.itemId] ?? i.expectedQuantity,
                          condition: "Good",
                          exceptionReason: reasons[i.itemId] || "",
                        })),
                      );
                      setMessage(
                        "Collector verification recorded. Custody has NOT transferred. The retailer must confirm physical handover.",
                      );
                    })
                  }
                >
                  Verify accepted goods (demo)
                </button>
              </>
            )}
            {b.handoffState === "COURIER_VERIFIED" && (
              <p className="panel">
                Awaiting retailer acknowledgment in Studio. No stock has been
                deducted from on-hand yet.
              </p>
            )}
            {b.handoffState === "COLLECTED" && (
              <p className="panel">
                Handover closed. Retrieve the persistent receipt from the
                retailer collection details. Packaging and dispatch remain
                pending.
              </p>
            )}
          </>
        )}
        {message && (
          <p role="status" className="demo-note">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
