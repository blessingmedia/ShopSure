// Existing native table/select contracts are retained as requested; this refresh adds visual styling and actual observed metrics.
import React, { useState } from "react";
import {
  Package,
  Truck,
  TriangleAlert,
  ClipboardCheck,
  Store,
  UserPlus,
  ArrowUpRight,
  Check,
  MapPin,
} from "lucide-react";
import { useOperations } from "./OperationsContext";
import { Card, Badge, Empty } from "./OperationsUI";
import { metrics, dailyOrders, invitationStatus } from "./domain";
import { towns } from "../data/config";
import { initializeCollectStorage } from "../domain/collectStorage";
import { BusinessPulse } from "./BusinessInsights";

export function VolumeChart({ orders, days = 7 }) {
  const values = dailyOrders(orders, days),
    max = Math.max(4, ...values.map((v) => v.value));
  const points = values
    .map(
      (v, i) =>
        `${48 + (i * 552) / (values.length - 1)},${205 - (v.value / max) * 165}`,
    )
    .join(" ");
  return (
    <div className="op-chart">
      <svg
        viewBox="0 0 640 260"
        role="img"
        aria-label={`Daily order volume: ${values.map((v) => `${v.label}: ${v.value}`).join("; ")}`}
      >
        <defs>
          <linearGradient id="volume-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#00834b" stopOpacity=".18" />
            <stop offset="100%" stopColor="#00834b" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line
              x1="48"
              x2="600"
              y1={205 - i * 41.25}
              y2={205 - i * 41.25}
              stroke="#e5eae6"
            />
            <text x="30" y={210 - i * 41.25} textAnchor="end">
              {Math.round((max * i) / 4)}
            </text>
          </g>
        ))}
        <polygon points={`48,205 ${points} 600,205`} fill="url(#volume-fill)" />
        <polyline
          points={points}
          fill="none"
          stroke="#00834b"
          strokeWidth="2.5"
        />
        {values.map((v, i) => (
          <g key={v.at}>
            <circle
              cx={48 + (i * 552) / (values.length - 1)}
              cy={205 - (v.value / max) * 165}
              r="4"
              fill="white"
              stroke="#00834b"
              strokeWidth="2"
            >
              <title>
                {v.label}: {v.value} orders
              </title>
            </circle>
            {(days === 7 || i % 5 === 0 || i === days - 1) && (
              <text
                x={48 + (i * 552) / (values.length - 1)}
                y="238"
                textAnchor="middle"
              >
                {v.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
export default function Overview() {
  const { s, operations, go, cases } = useOperations(),
    [days, setDays] = useState(7);
  const m = metrics(s, operations.retailers),
    centres = initializeCollectStorage(s).collectionCentres;
  const attention = s.orders
    .filter((o) => !["Collected", "Delivered", "Cancelled"].includes(o.status))
    .slice(0, 5);
  const tasks = [
    ...s.catalog
      .filter((p) => p.status === "Submitted for Review")
      .slice(0, 1)
      .map((p) => ({
        title: "Product listing review",
        body: p.name,
        icon: Package,
        priority: "Medium",
        route: "retailers?tab=products",
      })),
    ...operations.retailers
      .filter((r) => ["Pending", "In review"].includes(r.status))
      .slice(0, 1)
      .map((r) => ({
        title: "Retailer application review",
        body: `${r.name} is awaiting review.`,
        icon: Store,
        priority: "High",
        route: `retailers/${r.id}`,
      })),
    ...cases
      .filter((c) => c.status !== "Resolved")
      .slice(0, 1)
      .map((c) => ({
        title: c.title,
        body: c.relatedId || "Review the operational case.",
        icon: TriangleAlert,
        priority: c.priority,
        route: `support/${c.id}`,
      })),
    ...(s.operations?.invitations || [])
      .filter((i) => invitationStatus(i) === "Pending")
      .slice(0, 1)
      .map((i) => ({
        title: "Staff invitation pending",
        body: i.name,
        icon: UserPlus,
        priority: "Medium",
        route: `invitations/${i.id}`,
      })),
  ];
  const stats = [
    ["Orders today", m.today, Package, "orders"],
    [
      "Awaiting dispatch",
      m.awaiting,
      Truck,
      "shipments?status=PENDING_COLLECTION",
    ],
    [
      "Delivery exceptions",
      m.exceptions,
      TriangleAlert,
      "support?physical=open",
    ],
    [
      "Pending approvals",
      m.pending,
      ClipboardCheck,
      "retailers?status=Pending",
    ],
  ];
  return (
    <>
      <div className="op-metrics">
        {stats.map(([title, value, Icon, route]) => (
          <button
            key={title}
            className="op-metric op-card"
            onClick={() => go(route)}
          >
            <span
              className={`op-metric-icon ${title === "Delivery exceptions" ? "amber" : ""}`}
            >
              <Icon size={29} strokeWidth={1.6} />
            </span>
            <span>
              <strong>{value}</strong>
              <span>{title}</span>
            </span>
            <ArrowUpRight size={15} className="op-metric-arrow" />
          </button>
        ))}
      </div>
      <BusinessPulse />
      <div className="op-overview-grid">
        <Card
          title="Orders requiring attention"
          aside={
            <button className="op-text-button" onClick={() => go("orders")}>
              View all <ArrowUpRight size={14} />
            </button>
          }
        >
          {attention.length ? (
            <div className="op-table-wrap">
              <table className="op-table op-attention">
                <thead>
                  <tr>
                    {["Order ID", "From", "To", "Status", "Next step"].map(
                      (t) => (
                        <th key={t}>{t}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {attention.map((o) => (
                    <tr key={o.id}>
                      <td data-label="Order ID">
                        <button
                          className="op-link"
                          onClick={() => go(`orders/${o.id}`)}
                        >
                          {o.id}
                        </button>
                      </td>
                      <td data-label="From">
                        {o.quote?.groups?.[0]?.origin ||
                          o.fulfillmentGroups?.[0]?.origin ||
                          "Harare"}
                      </td>
                      <td data-label="To">{o.town}</td>
                      <td data-label="Status">
                        <Badge>{o.status}</Badge>
                      </td>
                      <td data-label="Next step">
                        <button
                          className="op-link"
                          onClick={() => go(`orders/${o.id}`)}
                        >
                          Review order <ArrowUpRight size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No orders need attention">
              All recorded orders are complete.
            </Empty>
          )}
        </Card>
        <Card title="Action required">
          {tasks.length ? (
            <div className="op-task-list">
              {tasks.map((t, i) => (
                <button className="op-task" key={i} onClick={() => go(t.route)}>
                  <span className="op-task-icon">
                    <t.icon size={23} />
                  </span>
                  <span>
                    <strong>{t.title}</strong>
                    <small>{t.body}</small>
                  </span>
                  <Badge>{t.priority}</Badge>
                  <ArrowUpRight size={15} />
                </button>
              ))}
            </div>
          ) : (
            <Empty title="You’re all caught up">
              New review tasks and operational cases will appear here.
            </Empty>
          )}
        </Card>
        <Card
          title="Daily order volume"
          aside={
            <select
              aria-label="Chart date range"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
            </select>
          }
        >
          <VolumeChart orders={s.orders} days={days} />
          <p className="op-footnote">Recorded demo orders · Africa/Harare</p>
        </Card>
        <Card title="Corridor status" aside={<Badge>Demo coverage</Badge>}>
          <div className="op-corridor">
            {towns.map((t) => {
              const c = centres.find((c) => c.town === t),
                active = c?.operationalStatus === "ACTIVE";
              return (
                <div key={t}>
                  <span className={active ? "active" : ""}>
                    {active ? <Check size={18} /> : <MapPin size={17} />}
                  </span>
                  <strong>{t}</strong>
                  <small>{active ? "Centre active" : "Not verified"}</small>
                </div>
              );
            })}
          </div>
          <p className="op-footnote">
            Centre readiness from configured records. No live vehicle tracking.
          </p>
        </Card>
      </div>
    </>
  );
}
