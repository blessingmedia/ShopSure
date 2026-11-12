import React, { useMemo } from "react";
import {
  BarChart3,
  ClipboardList,
  Box,
  Users,
  ChevronRight,
} from "lucide-react";
import useScreenState from "../../hooks/useScreenState";
import { calculateInsights, lowStockVariants, studioMoney } from "../domain";
import {
  PageHeading,
  Panel,
  TextLink,
  StudioImage,
  EmptyState,
  Badge,
} from "../components/StudioUI";
import RevenueChart from "../components/RevenueChart";
export default function Insights({
  orders,
  products,
  user,
  onEdit,
  onNavigate,
}) {
  const [days, setDays] = useScreenState("studio-insights-days", 7);
  const data = useMemo(
    () => calculateInsights(orders, user.sellerId, days),
    [orders, user.sellerId, days],
  );
  const alerts = products.filter(
    (p) => p.status === "Published" && lowStockVariants(p).length,
  );
  const kpis = [
    {
      label: "Completed sales",
      value: studioMoney(data.revenueCents),
      Icon: BarChart3,
      caption:
        data.changePercent == null
          ? "No prior sales for comparison"
          : `${data.changePercent >= 0 ? "+" : ""}${data.changePercent}% vs. previous ${days} days`,
    },
    {
      label: "Orders",
      value: data.orders,
      Icon: ClipboardList,
      caption: "Completed in this range",
    },
    {
      label: "Units sold",
      value: data.units,
      Icon: Box,
      caption: "Completed retailer items",
    },
    {
      label: "Returning shoppers",
      value: data.returningPercent == null ? "—" : `${data.returningPercent}%`,
      Icon: Users,
      caption: "Anonymous repeat demo buyers",
      amber: true,
    },
  ];
  const ranking = (title) => (
    <Panel
      title={title}
      action={
        <TextLink
          onClick={() => onNavigate({ tab: "Products", filter: "Published" })}
        >
          View all
        </TextLink>
      }
    >
      {data.top.length ? (
        data.top.slice(0, 3).map((p, i) => (
          <button
            className="studio-ranking-row"
            key={p.id}
            onClick={() => onEdit(products.find((x) => x.id === p.id))}
          >
            <span>{i + 1}</span>
            <StudioImage
              image={
                products.find((x) => x.id === p.id)?.image ||
                "clean-blazer.webp"
              }
              alt={p.name}
            />
            <div>
              <strong>{p.name}</strong>
              <small>{p.units} units sold</small>
            </div>
            <span className="studio-ranking-value">
              {title === "Best sellers"
                ? `${data.revenueCents ? Math.round((p.revenueCents / data.revenueCents) * 100) : 0}%`
                : studioMoney(p.revenueCents)}
              <span className="studio-bar">
                <span
                  style={{
                    width:
                      (data.top[0]?.revenueCents
                        ? (p.revenueCents / data.top[0].revenueCents) * 100
                        : 0) + "%",
                  }}
                />
              </span>
            </span>
          </button>
        ))
      ) : (
        <EmptyState
          title="No completed sales"
          description="Completed retailer items will appear in this date range."
        />
      )}
    </Panel>
  );
  return (
    <div className="studio-page">
      <PageHeading
        title="Insights"
        description="See how your store is performing."
        action={
          <select
            className="studio-date-select"
            aria-label="Insights date range"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        }
      />
      <div className="studio-insight-metrics">
        {kpis.map(({ label, value, Icon, caption, amber }) => (
          <div className="studio-metric" key={label}>
            <span className={`studio-metric-icon ${amber ? "amber" : ""}`}>
              <Icon size={22} />
            </span>
            <span>{label}</span>
            <strong>{value}</strong>
            <p>{caption}</p>
          </div>
        ))}
      </div>
      <Panel title="Revenue trend">
        <div className="studio-chart-summary">
          <p className="studio-demo-caption">Completed merchandise value</p>
          <div>
            <strong>{studioMoney(data.revenueCents)}</strong>
            <p>Last {days} days · USD</p>
          </div>
        </div>
        <RevenueChart points={data.points} />
      </Panel>
      {ranking("Top performing products")}
      <div className="studio-insight-lower">
        {ranking("Best sellers")}
        <Panel
          title="Inventory alerts"
          action={
            <TextLink
              onClick={() =>
                onNavigate({ tab: "Products", filter: "Low stock" })
              }
            >
              View all
            </TextLink>
          }
        >
          {alerts.length ? (
            alerts.slice(0, 3).map((p) => (
              <button
                className="studio-alert-row"
                key={p.id}
                onClick={() => onEdit(p)}
              >
                <StudioImage image={p.image} alt={p.name} />
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    {lowStockVariants(p)
                      .map((v) => `${v.size}: ${v.stock}`)
                      .join(" · ")}
                  </small>
                  <Badge status="Low stock" />
                </span>
                <ChevronRight size={17} />
              </button>
            ))
          ) : (
            <p className="studio-demo-caption">
              All published variants are above the low-stock threshold.
            </p>
          )}
        </Panel>
      </div>
      <p className="studio-demo-caption">
        Demo analytics: gross item value on Delivered/Collected orders, before
        delivery fees, refunds or payouts. Dates use Africa/Harare. Comparisons
        use the preceding equal-length period. Returning shoppers are anonymous
        demo buyers with more than one completed order; no visitor/conversion
        data is claimed.
      </p>
    </div>
  );
}
