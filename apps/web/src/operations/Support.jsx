import React, { useState } from "react";
import { Plus, ArrowUpRight } from "lucide-react";
import { useOperations } from "./OperationsContext";
import {
  Card,
  Table,
  Badge,
  Modal,
  Field,
  Timeline,
  date,
  Empty,
} from "./OperationsUI";
export default function Support() {
  const { s, cases, id, query, go, act, busy } = useOperations(),
    [create, setCreate] = useState(query.has("create")),
    [note, setNote] = useState(""),
    [status, setStatus] = useState("");
  const selected = cases.find((c) => c.id === id),
    refs = [
      ...s.orders.map((o) => o.id),
      ...s.pickupBatches.map((b) => b.batchId),
      ...s.shipments.map((sh) => sh.shipmentId),
      ...s.parcels.map((p) => p.parcelId),
    ];
  const openRelated = (ref) =>
    s.orders.some((o) => o.id === ref)
      ? `orders/${ref}`
      : s.shipments.some((sh) => sh.shipmentId === ref) ||
          s.pickupBatches.some((b) => b.batchId === ref)
        ? `shipments/${ref}`
        : s.parcels.some((p) => p.parcelId === ref)
          ? `centres/${s.parcels.find((p) => p.parcelId === ref).centreId}`
          : `centres/${ref}`;
  return (
    <>
      <div className="op-page-actions">
        <p className="op-muted">
          Investigate issues without bypassing fulfillment or verified release.
        </p>
        <button className="op-button primary" onClick={() => setCreate(true)}>
          <Plus size={17} />
          New case
        </button>
      </div>
      <Card title="Support & exceptions">
        <Table
          rows={
            query.get("physical") === "open"
              ? cases.filter((c) =>
                  s.exceptions.some(
                    (e) =>
                      (e.exceptionId || e.id) === c.id &&
                      e.status !== "RESOLVED",
                  ),
                )
              : cases
          }
          initialStatus={query.get("status") || ""}
          exportName="support"
          columns={[
            { key: "id", title: "Reference", value: (c) => c.id },
            { key: "title", title: "Subject", value: (c) => c.title },
            { key: "category", title: "Category", value: (c) => c.category },
            {
              key: "related",
              title: "Related to",
              value: (c) => c.relatedId || "General enquiry",
            },
            {
              key: "priority",
              title: "Priority",
              value: (c) => c.priority,
              render: (c) => <Badge>{c.priority}</Badge>,
            },
            {
              key: "status",
              title: "Status",
              value: (c) => c.status,
              render: (c) => <Badge>{c.status}</Badge>,
            },
            {
              key: "assigned",
              title: "Assigned to",
              value: (c) => c.assignedTo || "Unassigned",
            },
            { key: "date", title: "Created", value: (c) => date(c.createdAt) },
          ]}
          onOpen={(c) => {
            setNote("");
            setStatus(c.status);
            go(`support/${c.id}`);
          }}
          empty="No support cases recorded"
        />
      </Card>
      {id && (
        <Modal
          title={selected?.id || "Case not found"}
          wide
          onClose={() => go("support")}
        >
          {selected ? (
            <>
              <h3>{selected.title}</h3>
              <div className="op-detail-summary">
                <Badge>{selected.priority}</Badge>
                <Badge>{selected.status}</Badge>
                <span>{selected.source || "Operations case"}</span>
              </div>
              <p>{selected.description}</p>
              {s.exceptions.some(
                (e) =>
                  (e.exceptionId || e.id) === selected.id &&
                  e.status !== "RESOLVED",
              ) && (
                <div className="op-banner">
                  The related physical exception remains open. Case notes and
                  resolution do not clear its custody block.
                </div>
              )}
              {selected.relatedId && (
                <button
                  className="op-record-link"
                  onClick={() => go(openRelated(selected.relatedId))}
                >
                  Related record · {selected.relatedId}
                  <ArrowUpRight size={16} />
                </button>
              )}
              <p className="op-muted">
                Assigned to: {selected.assignedTo || "Unassigned"}
              </p>
              <button
                className="op-button"
                disabled={busy}
                onClick={() =>
                  act(
                    "caseUpdate",
                    { id: selected.id, assign: true, sources: cases },
                    "Case assigned to you",
                  )
                }
              >
                Assign to me
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  act(
                    "caseUpdate",
                    {
                      id: selected.id,
                      status: status || selected.status,
                      note,
                      sources: cases,
                    },
                    "Case updated",
                  ).then((ok) => {
                    if (ok) setNote("");
                  });
                }}
              >
                <Field label="Case status">
                  <select
                    value={status || selected.status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {[
                      "Open",
                      "In progress",
                      "Awaiting information",
                      "Resolved",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Internal note / resolution">
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    required={(status || selected.status) === "Resolved"}
                    maxLength={1000}
                    placeholder="Record the investigation or resolution. Internal only."
                  />
                </Field>
                <button className="op-button primary" disabled={busy}>
                  Save case update
                </button>
              </form>
              <h3>Case notes & events</h3>
              <Timeline
                events={(selected.notes || []).map((n) => ({
                  ...n,
                  type: "Internal note",
                }))}
              />
              <p className="op-footnote">
                Resolving this case does not clear physical custody exceptions
                or release a parcel.
              </p>
            </>
          ) : (
            <Empty title="Case unavailable" />
          )}
        </Modal>
      )}
      {create && (
        <Modal
          title="Create operational case"
          onClose={() => {
            setCreate(false);
            if (query.has("create")) go("support");
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              act(
                "case",
                Object.fromEntries(f),
                "Operational case created",
              ).then((ok) => {
                if (ok) {
                  setCreate(false);
                  go("support");
                }
              });
            }}
          >
            <Field label="Subject">
              <input name="title" maxLength={100} required />
            </Field>
            <Field label="Category">
              <select name="category">
                {[
                  "Customer order problem",
                  "Delivery exception",
                  "Damaged parcels",
                  "Missing goods",
                  "Collection verification",
                  "Listing concern",
                  "Storage discrepancy",
                  "Failed handoff",
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label="Priority">
              <select name="priority">
                <option>Medium</option>
                <option>High</option>
                <option>Low</option>
              </select>
            </Field>
            <Field label="Related record">
              <select name="relatedId" defaultValue={query.get("order") || ""}>
                <option value="">General enquiry</option>
                {refs.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </Field>
            <Field label="Description">
              <textarea
                name="description"
                minLength={8}
                maxLength={1000}
                required
              />
            </Field>
            <button className="op-button primary" disabled={busy}>
              Create case
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
