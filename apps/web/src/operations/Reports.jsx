// Existing native filters and exports retain their established business contracts.
import React, { useState } from "react";
import {
  Download,
  Package,
  CheckCircle,
  Truck,
  TriangleAlert,
} from "lucide-react";
import { useOperations } from "./OperationsContext";
import { Card, Badge, money, Table, date } from "./OperationsUI";
import { VolumeChart } from "./Overview";
import { inRange, orderTotal } from "./domain";
import { initializeCollectStorage } from "../domain/collectStorage";
import { BusinessInsights } from "./BusinessInsights";
export default function Reports() {
  const { s, operations, download, query } = useOperations(),
    [days, setDays] = useState(7),
    [category, setCategory] = useState(
      query.get("category") === "customers"
        ? "Customers & revenue"
        : "Operations",
    );
  const orders = s.orders.filter((o) => inRange(o.createdAt, days)),
    completed = orders.filter((o) =>
      ["Collected", "Delivered"].includes(o.status),
    ),
    exceptions = s.exceptions.filter((e) => inRange(e.at || e.createdAt, days));
  const counts = Object.entries(
    orders.reduce((a, o) => ({ ...a, [o.status]: (a[o.status] || 0) + 1 }), {}),
  );
  const colours = ["#006b3e", "#58a67d", "#b2d7bc", "#d5a95a", "#879b90"];
  let start = 0;
  const stops = counts.map(([_, n], i) => {
    const end = start + (n / Math.max(orders.length, 1)) * 100;
    const v = `${colours[i % colours.length]} ${start}% ${end}%`;
    start = end;
    return v;
  });
  const reportRows =
    category === "Customers & revenue"
      ? (s.customerActivity?.accounts || [])
          .filter(
            (a) => inRange(a.createdAt, days) || inRange(a.lastActiveAt, days),
          )
          .map((a) => ({
            reference: `Shopper ${a.key.slice(0, 8)}`,
            registered: date(a.createdAt),
            lastSignIn: date(a.lastActiveAt),
          }))
      : category === "Retailers"
        ? operations.retailers
            .filter((r) => inRange(r.submittedAt || r.reviewedAt, days))
            .map((r) => ({
              reference: r.id,
              name: r.name,
              status: r.status,
              date: date(r.submittedAt || r.reviewedAt),
            }))
        : category === "Collection Centres"
          ? initializeCollectStorage(s).collectionCentres.map((c) => ({
              reference: c.centreId,
              name: c.name,
              status: c.operationalStatus,
              parcels: s.parcels.filter(
                (p) =>
                  p.centreId === c.centreId &&
                  inRange(p.receivedAt || p.createdAt, days),
              ).length,
            }))
          : category === "Fulfillment"
            ? s.shipments
                .filter((sh) => inRange(sh.createdAt, days))
                .map((sh) => ({
                  reference: sh.shipmentId,
                  order: sh.orderId,
                  status: sh.status,
                  date: date(sh.createdAt),
                }))
            : orders.map((o) => ({
                reference: o.id,
                destination: o.town,
                status: o.status,
                total: money(orderTotal(o)),
                date: date(o.createdAt),
              }));
  const keys = Object.keys(reportRows[0] || { reference: "", status: "" });
  return (
    <>
      <div className="op-page-actions">
        <div className="op-toolbar">
          <select
            aria-label="Report category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {[
              "Operations",
              "Customers & revenue",
              "Orders",
              "Fulfillment",
              "Retailers",
              "Collection Centres",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <select
            aria-label="Report date range"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </div>
        <button
          className="op-button primary"
          onClick={() =>
            download(
              reportRows,
              keys,
              `${category.toLowerCase().replaceAll(" ", "-")}-${days}-days`,
            )
          }
        >
          <Download size={16} />
          Export report
        </button>
      </div>
      {category === "Customers & revenue" ? (
        <BusinessInsights days={days} />
      ) : (
        <>
          <div className="op-metrics">
            {[
              ["Recorded orders", orders.length, Package],
              ["Completed orders", completed.length, CheckCircle],
              [
                "Awaiting fulfillment",
                orders.filter(
                  (o) =>
                    !["Collected", "Delivered", "Cancelled"].includes(o.status),
                ).length,
                Truck,
              ],
              ["Recorded exceptions", exceptions.length, TriangleAlert],
            ].map(([title, n, Icon]) => (
              <div className="op-card op-metric" key={title}>
                <span className="op-metric-icon">
                  <Icon size={26} />
                </span>
                <span>
                  <strong>{n}</strong>
                  <span>{title}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="op-report-grid">
            <Card
              title="Order volume trend"
              aside={<Badge>{`${days} days`}</Badge>}
            >
              <VolumeChart orders={s.orders} days={days} />
              <p className="op-footnote">
                Orders created per calendar day in Africa/Harare. Zero means no
                recorded orders, not a service outage.
              </p>
            </Card>
            <Card title="Orders by status">
              <div
                className="op-donut"
                style={{
                  background: stops.length
                    ? `conic-gradient(${stops.join(",")})`
                    : "#edf1ee",
                }}
                role="img"
                aria-label={
                  counts.map(([k, v]) => `${k}: ${v}`).join(", ") ||
                  "No orders in this range"
                }
              >
                <div>
                  <strong>{orders.length}</strong>
                  <span>Orders</span>
                </div>
              </div>
              <div className="op-legend">
                {counts.map(([key, n], i) => (
                  <div key={key}>
                    <span style={{ background: colours[i % colours.length] }} />
                    <span>{key}</span>
                    <strong>{n}</strong>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}
      <Card title={`${category} report`}>
        <Table
          rows={reportRows}
          keyOf={(r) => r.reference}
          columns={keys.map((k) => ({
            key: k,
            title: k[0].toUpperCase() + k.slice(1),
            value: (r) => r[k],
          }))}
        />
      </Card>
      <p className="op-footnote">
        Date range applies to order creation, shipment creation, retailer
        submission/review, and centre parcel receipt timestamps. Centre
        configuration is current. Revenue totals are order amounts, not captured
        payments. On-time delivery rates are unavailable without promised and
        actual delivery timestamps.
      </p>
    </>
  );
}
