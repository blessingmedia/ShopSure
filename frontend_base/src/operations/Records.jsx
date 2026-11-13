import React, { useState } from "react";
import { Plus, ArrowUpRight, Truck } from "lucide-react";
import { useOperations } from "./OperationsContext";
import {
  Card,
  Table,
  Badge,
  Modal,
  Field,
  Timeline,
  date,
  money,
  label,
  Empty,
} from "./OperationsUI";
import { orderTotal, inRange, eligibleCouriers } from "./domain";
import { organizations, courierProfiles } from "../domain/courier";

export function Orders() {
  const { s, go, id, query } = useOperations(),
    [days, setDays] = useState(0);
  const order = id && s.orders.find((o) => o.id === id);
  const columns = [
    { key: "id", title: "Order ID", value: (o) => o.id },
    {
      key: "retailer",
      title: "Retailer",
      value: (o) =>
        [
          ...new Set(
            o.lines.map((l) => s.stores[l.sellerId]?.name || l.sellerId),
          ),
        ].join(", "),
    },
    { key: "destination", title: "Destination", value: (o) => o.town },
    {
      key: "status",
      title: "Status",
      value: (o) => o.status,
      render: (o) => <Badge>{o.status}</Badge>,
    },
    { key: "total", title: "Total", value: (o) => money(orderTotal(o)) },
    { key: "date", title: "Created", value: (o) => date(o.createdAt) },
  ];
  return (
    <>
      <Card
        title="All orders"
        aside={
          <span className="op-muted">{s.orders.length} shared records</span>
        }
      >
        <Table
          rows={s.orders.filter((o) => inRange(o.createdAt, days))}
          columns={columns}
          onOpen={(o) => go(`orders/${o.id}`)}
          initialStatus={query.get("status") || ""}
          exportName="orders"
          extra={
            <select
              aria-label="Order date range"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value="0">All dates</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
            </select>
          }
        />
      </Card>
      {id &&
        (order ? (
          <Modal title={`Order ${order.id}`} wide onClose={() => go("orders")}>
            <div className="op-detail-summary">
              <Badge>{order.status}</Badge>
              <strong>{money(orderTotal(order))}</strong>
              <span>{date(order.createdAt)}</span>
            </div>
            <div className="op-info-grid">
              <Field label="Fulfillment method">
                <p>
                  {label(order.method)} · {order.town}
                </p>
              </Field>
              <Field label="Payment state">
                <p>
                  {order.paymentStatus || "No payment confirmation recorded"}
                </p>
              </Field>
            </div>
            <h3>Fulfillment groups</h3>
            {(order.fulfillmentGroups || []).map((g) => (
              <div className="op-inset" key={g.groupId}>
                <strong>{s.stores[g.retailerId]?.name || g.retailerId}</strong>
                <p>
                  {g.origin} · {label(g.availabilityStatus)} ·{" "}
                  {label(g.collectionStatus)}
                </p>
                <ul>
                  {order.lines
                    .filter((l) => g.orderLineIds.includes(l.orderLineId))
                    .map((l) => (
                      <li key={l.orderLineId}>
                        {l.qty} × {l.name} · {l.color} / {l.size}{" "}
                        <strong>{money(l.priceCents * l.qty)}</strong>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
            <h3>Shipments & exceptions</h3>
            {s.shipments
              .filter((sh) => sh.orderId === order.id)
              .map((sh) => (
                <button
                  key={sh.shipmentId}
                  className="op-record-link"
                  onClick={() => go(`shipments/${sh.shipmentId}`)}
                >
                  {sh.shipmentId}
                  <Badge>{sh.status}</Badge>
                  <ArrowUpRight size={15} />
                </button>
              ))}
            <div className="op-actions">
              <button
                className="op-button"
                onClick={() => go(`support?order=${order.id}&create=1`)}
              >
                <Plus size={16} />
                Request fulfillment review
              </button>
            </div>
            <h3>Recorded milestones</h3>
            <Timeline
              events={[
                ...(order.events || []),
                ...s.handoffAudit.filter((e) => e.entityId === order.id),
              ]}
            />
            <p className="op-footnote">
              Customer contact and collection credentials are restricted to the
              relevant fulfillment workflows.
            </p>
          </Modal>
        ) : (
          <Modal title="Order not found" onClose={() => go("orders")}>
            <Empty title="This order is unavailable">
              Check the reference or return to the order list.
            </Empty>
          </Modal>
        ))}
    </>
  );
}
export function Shipments() {
  const { s, go, id, query, act, busy } = useOperations(),
    [town, setTown] = useState(""),
    [assign, setAssign] = useState(null),
    [courier, setCourier] = useState(""),
    [org, setOrg] = useState(""),
    [reason, setReason] = useState("");
  const batches = s.pickupBatches.map((b) => ({
    ...b,
    id: b.batchId,
    kind: "Pickup batch",
    status: b.handoffState,
    origin: b.pickupLocation?.origin || b.origin || "Harare",
    destination:
      b.destination ||
      s.orders.find((o) => o.id === b.orderId)?.town ||
      "Processing hub",
    packages: b.collectionItems?.length || b.items?.length || 0,
    courierId: b.assignedCourierId,
  }));
  const rows = [
    ...batches,
    ...s.shipments.map((sh) => ({
      ...sh,
      id: sh.shipmentId,
      kind: "Shipment",
      origin:
        sh.origin ||
        s.orders.find((o) => o.id === sh.orderId)?.quote?.groups?.[0]?.origin ||
        "Not recorded",
      destination:
        sh.destination ||
        s.orders.find((o) => o.id === sh.orderId)?.town ||
        "Not recorded",
      packages: s.parcels.filter((p) => p.shipmentId === sh.shipmentId).length,
      courierId: s.deliveryAssignments?.find(
        (a) => a.shipmentId === sh.shipmentId,
      )?.assignedCourierId,
    })),
  ];
  const record = rows.find((r) => r.id === id);
  const columns = [
    { key: "id", title: "Reference", value: (r) => r.id },
    { key: "kind", title: "Stage", value: (r) => r.kind },
    {
      key: "route",
      title: "Route",
      value: (r) => `${r.origin} → ${r.destination}`,
    },
    {
      key: "courier",
      title: "Assigned courier",
      value: (r) =>
        courierProfiles.find((p) => p.id === r.courierId)?.name || "Unassigned",
    },
    { key: "packages", title: "Packages / lines", value: (r) => r.packages },
    {
      key: "status",
      title: "Status",
      value: (r) => r.status,
      render: (r) => <Badge>{r.status}</Badge>,
    },
  ];
  const eligible = assign ? eligibleCouriers(assign) : [];
  return (
    <>
      <div className="op-banner">
        <Truck size={18} />
        <span>
          Assignments coordinate work. Physical custody changes only through
          verified SmartHandoff and Collect.
        </span>
      </div>
      <Card title="Shipments & pickup coordination">
        <Table
          rows={rows.filter(
            (r) => !town || r.origin === town || r.destination === town,
          )}
          columns={columns}
          onOpen={(r) => go(`shipments/${r.id}`)}
          initialStatus={query.get("status") || ""}
          exportName="shipments"
          extra={
            <select
              aria-label="Filter corridor town"
              value={town}
              onChange={(e) => setTown(e.target.value)}
            >
              <option value="">All corridor towns</option>
              {["Harare", "Norton", "Chegutu", "Kadoma", "Kwekwe", "Gweru"].map(
                (t) => (
                  <option key={t}>{t}</option>
                ),
              )}
            </select>
          }
        />
      </Card>
      {id && (
        <Modal
          title={record?.id || "Shipment not found"}
          wide
          onClose={() => go("shipments")}
        >
          {record ? (
            <>
              <div className="op-detail-summary">
                <Badge>{record.status}</Badge>
                <span>{record.kind}</span>
              </div>
              <div className="op-info-grid">
                <Field label="Route">
                  <p>
                    {record.origin} → {record.destination}
                  </p>
                </Field>
                <Field label="Courier organization">
                  <p>
                    {organizations.find(
                      (o) => o.organizationId === record.organizationId,
                    )?.organizationName ||
                      courierProfiles.find((c) => c.id === record.courierId)
                        ?.organizationId ||
                      "Unassigned"}
                  </p>
                </Field>
              </div>
              <p>{record.packages} recorded packages / lines</p>
              {record.orderId && (
                <button
                  className="op-record-link"
                  onClick={() => go(`orders/${record.orderId}`)}
                >
                  Related order · {record.orderId}
                  <ArrowUpRight size={16} />
                </button>
              )}
              <div className="op-actions">
                {record.kind === "Pickup batch" &&
                  record.status === "PENDING_COLLECTION" && (
                    <button
                      className="op-button primary"
                      onClick={() => {
                        setAssign(record);
                        setCourier("");
                        setOrg("");
                        setReason("");
                      }}
                    >
                      Assign courier
                    </button>
                  )}
                <button
                  className="op-button"
                  onClick={() => go(`support?order=${record.id}&create=1`)}
                >
                  Report exception
                </button>
              </div>
              <h3>Custody & assignment timeline</h3>
              <Timeline
                events={s.handoffAudit.filter((e) => e.entityId === record.id)}
              />
              <h3>Related parcels</h3>
              {s.parcels
                .filter((p) => p.shipmentId === record.id)
                .map((p) => (
                  <div className="op-record-link" key={p.parcelId}>
                    <strong>{p.parcelId}</strong>
                    <Badge>{p.collectStatus || p.status}</Badge>
                    <span>Custody: {label(p.custody)}</span>
                  </div>
                ))}
            </>
          ) : (
            <Empty title="This shipment is unavailable" />
          )}
        </Modal>
      )}
      {assign && (
        <Modal
          title={assign.courierId ? "Reassign courier" : "Assign courier"}
          onClose={() => setAssign(null)}
        >
          <p className="op-muted">
            {assign.id} · {assign.origin}. Collection authorization expires in
            four hours.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(
                "assign",
                { id: assign.id, courierId: courier, reason },
                "Courier assignment saved",
              ).then((ok) => {
                if (ok) setAssign(null);
              });
            }}
          >
            <Field label="Delivery organization">
              <select
                required
                value={org}
                onChange={(e) => {
                  setOrg(e.target.value);
                  setCourier("");
                }}
              >
                <option value="">Select organization</option>
                {organizations
                  .filter((o) =>
                    eligible.some((p) => p.organizationId === o.organizationId),
                  )
                  .map((o) => (
                    <option key={o.organizationId} value={o.organizationId}>
                      {o.organizationName}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Authorized courier">
              <select
                required
                value={courier}
                onChange={(e) => setCourier(e.target.value)}
              >
                <option value="">Select courier</option>
                {eligible
                  .filter((p) => p.organizationId === org)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </Field>
            {assign.courierId && (
              <Field label="Reassignment reason">
                <textarea
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                />
              </Field>
            )}
            <p className="op-footnote">
              Confirming replaces any previous pending collection authorization.
              No physical handover is recorded.
            </p>
            <button className="op-button primary" disabled={busy}>
              {busy ? "Saving…" : "Confirm assignment"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
