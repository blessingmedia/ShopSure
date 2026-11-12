import React from "react";
import { Box, ClipboardList, AlertTriangle, ChevronRight } from "lucide-react";
import {
  PageHeading,
  Panel,
  TextLink,
  PrimaryButton,
} from "../components/StudioUI";
import StudioProductCard from "../components/StudioProductCard";
import StudioOrderRow from "../components/StudioOrderRow";
import { fulfillmentStatus, lowStockVariants } from "../domain";
export default function Overview({
  store,
  products,
  orders,
  onNavigate,
  onEdit,
  onMenu,
  onOrder,
}) {
  const active = products.filter((p) => p.status === "Published"),
    newOrders = orders.filter((o) => fulfillmentStatus(o, store.id) === "New"),
    low = active.reduce((s, p) => s + lowStockVariants(p).length, 0);
  const attention = newOrders.slice(0, 2);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Africa/Harare",
    }).format(Date.now()),
  );
  return (
    <div className="studio-page">
      <div className="studio-overview-heading">
        <PageHeading
          title={
            <>
              Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}
              , <span>{store.name}</span>
            </>
          }
          description="Here’s what’s happening with your store."
        />
      </div>
      <div className="studio-overview-metrics">
        {[
          {
            label: "Active products",
            count: active.length,
            Icon: Box,
            tab: "Products",
            filter: "Published",
          },
          {
            label: "Availability confirmations",
            count: newOrders.length,
            Icon: ClipboardList,
            tab: "Orders",
            filter: "New",
          },
          {
            label: "Collection requests",
            count: orders.filter(
              (o) =>
                fulfillmentStatus(o, store.id) ===
                "Ready for ShopSure collection",
            ).length,
            Icon: ClipboardList,
            tab: "Orders",
            filter: "Ready",
          },
          {
            label: "Low-stock variants",
            count: low,
            Icon: AlertTriangle,
            tab: "Products",
            filter: "Low stock",
            amber: true,
          },
        ].map(({ label, count, Icon, tab, filter, amber }) => (
          <button
            className="studio-overview-stat"
            key={label}
            onClick={() => onNavigate({ tab, filter })}
          >
            <span className={`studio-metric-icon ${amber ? "amber" : ""}`}>
              <Icon size={22} />
            </span>
            <strong>{count}</strong>
            <span className="studio-stat-label">{label}</span>
            <ChevronRight className="studio-metric-chevron" size={15} />
          </button>
        ))}
      </div>
      <PrimaryButton onClick={() => onEdit(null)}>Add product</PrimaryButton>
      <Panel
        title="Orders needing your confirmation"
        action={
          <TextLink onClick={() => onNavigate({ tab: "Orders" })}>
            View all
          </TextLink>
        }
      >
        {attention.length ? (
          attention.map((o) => (
            <StudioOrderRow
              key={o.id}
              order={o}
              sellerId={store.id}
              products={products}
              onOpen={onOrder}
              compact
            />
          ))
        ) : (
          <p className="studio-demo-caption">
            You’re all caught up. New assigned orders will appear here.
          </p>
        )}
      </Panel>
      <Panel title="Ready for ShopSure collection">
        {orders
          .filter(
            (o) =>
              fulfillmentStatus(o, store.id) ===
              "Ready for ShopSure collection",
          )
          .slice(0, 2)
          .map((o) => (
            <StudioOrderRow
              key={o.id}
              order={o}
              sellerId={store.id}
              products={products}
              onOpen={onOrder}
              compact
            />
          ))}
      </Panel>
      <Panel
        title="Your products"
        action={
          <TextLink onClick={() => onNavigate({ tab: "Products" })}>
            View all
          </TextLink>
        }
      >
        <div className="studio-product-grid">
          {[
            products.find((p) => p.id === "tailored-blazer"),
            products.find((p) => p.id === "pleated-maxi-dress"),
          ]
            .filter(Boolean)
            .map((p) => (
              <StudioProductCard
                key={p.id}
                product={p}
                onEdit={onEdit}
                onMenu={onMenu}
                overview
              />
            ))}
        </div>
      </Panel>
      <p className="studio-demo-caption">
        Local demo workspace · prices, sales and operational activity are
        simulated.
      </p>
    </div>
  );
}
