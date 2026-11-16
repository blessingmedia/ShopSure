import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  TriangleAlert,
  Clock,
  PackageCheck,
} from "lucide-react";
import { Button, Card, Manifest, Notice, Badge, Tile, date } from "./CourierUI";

export default function Handoff({
  assignment: a,
  onAction,
  busy,
  onIssue,
  onReceipt,
  onCancel,
}) {
  const b = a.batch,
    draftKey = "shopsure-courier-inspect-" + b.batchId;
  const [items, setItems] = useState(() => {
      try {
        return (
          JSON.parse(localStorage.getItem(draftKey)) ||
          b.inspectedItems ||
          b.collectionItems.map((i) => ({
            itemId: i.itemId,
            acceptedQuantity: i.expectedQuantity,
            condition: "Good",
            exceptionReason: "",
          }))
        );
      } catch {
        return b.collectionItems.map((i) => ({
          itemId: i.itemId,
          acceptedQuantity: i.expectedQuantity,
          condition: "Good",
          exceptionReason: "",
        }));
      }
    }),
    [checked, setChecked] = useState(false);
  const update = (id, patch) =>
    setItems((old) => {
      const next = old.map((i) => (i.itemId === id ? { ...i, ...patch } : i));
      try {
        localStorage.setItem(draftKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  const accepted = ["COURIER_ACCEPTED", "HANDOVER_COMPLETED"].includes(
      a.currentStatus,
    ),
    inspected = a.currentStatus === "MANIFEST_INSPECTED";
  return (
    <>
      <Notice>
        <CheckCircle2 size={30} />
        <div>
          <h2>
            {a.currentStatus === "HANDOVER_COMPLETED"
              ? "Handover completed"
              : "Demo pickup code verified"}
          </h2>
          <p>
            {accepted
              ? "Your confirmation is recorded."
              : "Check the physical goods before confirming receipt."}
          </p>
        </div>
      </Notice>
      <Card>
        <div className="c-row">
          <Tile />
          <div>
            <p>Pickup batch</p>
            <h2>{b.reference}</h2>
          </div>
          <Badge status={a.currentStatus} />
        </div>
        <details className="c-disclosure">
          <summary>Collection details</summary>
          <dl className="c-details">
            <div>
              <dt>Retailer</dt>
              <dd>{a.retailerName}</dd>
            </div>
            <div>
              <dt>Pickup point</dt>
              <dd>{a.origin}</dd>
            </div>
            <div>
              <dt>Destination</dt>
              <dd>{a.destination}</dd>
            </div>
            <div>
              <dt>Window</dt>
              <dd>{date(a.authorizedWindow?.end)}</dd>
            </div>
          </dl>
        </details>
      </Card>
      <Manifest batch={b} />
      {!accepted && !inspected && (
        <Card>
          <h2>Check received goods</h2>
          {b.collectionItems.map((i) => {
            const v = items.find((x) => x.itemId === i.itemId);
            return (
              <div className="c-form c-inspection" key={i.itemId}>
                <h3>
                  {i.name} · {i.size}
                </h3>
                <label>
                  Accepted quantity (expected {i.expectedQuantity})
                  <input
                    type="number"
                    min="0"
                    max={i.expectedQuantity}
                    step="1"
                    value={v.acceptedQuantity}
                    onChange={(e) =>
                      update(i.itemId, {
                        acceptedQuantity:
                          e.target.value === "" ? "" : Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  Condition
                  <select
                    value={v.condition}
                    onChange={(e) =>
                      update(i.itemId, {
                        condition: e.target.value,
                        acceptedQuantity:
                          e.target.value === "Good" ? v.acceptedQuantity : 0,
                      })
                    }
                  >
                    <option>Good</option>
                    <option>Damaged</option>
                    <option>Wrong item</option>
                    <option>Incorrect size/color</option>
                  </select>
                </label>
                {v.acceptedQuantity < i.expectedQuantity && (
                  <label>
                    What is different?
                    <select
                      value={v.exceptionReason}
                      onChange={(e) =>
                        update(i.itemId, { exceptionReason: e.target.value })
                      }
                      required
                    >
                      <option value="">Choose a reason</option>
                      {[
                        "Missing units",
                        "Damaged goods",
                        "Wrong item",
                        "Incorrect size/color",
                        "Refused collection",
                      ].map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            );
          })}
          <label className="c-check">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            I checked the retailer, quantities, variants and physical condition.
          </label>
          <Button
            disabled={busy || !checked}
            onClick={() => onAction("inspectGoods", a.assignmentId, items)}
          >
            Save goods check <ChevronRight size={20} />
          </Button>
        </Card>
      )}
      <Card>
        <h2>SmartHandoff acknowledgment</h2>
        <div className="c-ack">
          <div className={accepted ? "done" : ""}>
            <CheckCircle2 />
            <strong>Courier confirmation</strong>
            <small>{accepted ? "Complete" : "Not confirmed"}</small>
          </div>
          <div
            className={a.currentStatus === "HANDOVER_COMPLETED" ? "done" : ""}
          >
            <Clock />
            <strong>Retailer acknowledgment</strong>
            <small>
              {a.currentStatus === "HANDOVER_COMPLETED"
                ? "Complete"
                : "Pending"}
            </small>
          </div>
        </div>
        {inspected && (
          <Button
            disabled={busy}
            onClick={() => onAction("acceptGoods", a.assignmentId)}
          >
            Confirm received goods <ChevronRight size={20} />
          </Button>
        )}
        {a.currentStatus === "COURIER_ACCEPTED" && (
          <>
            <Notice>
              <Clock size={22} /> Awaiting retailer confirmation in Retailer
              Studio.
            </Notice>
          </>
        )}
        {a.currentStatus === "HANDOVER_COMPLETED" && (
          <Button onClick={onReceipt}>
            <PackageCheck size={20} /> View handover receipt
          </Button>
        )}
        {a.currentStatus !== "HANDOVER_COMPLETED" && (
          <Button secondary onClick={onCancel}>
            Cancel handoff
          </Button>
        )}
        <Button secondary onClick={onIssue}>
          <TriangleAlert size={18} /> Report discrepancy
        </Button>
        <p className="c-caption">
          Both parties confirm before custody changes.
        </p>
      </Card>
    </>
  );
}
