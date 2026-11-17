import { StudioStore } from "./studio-store";
import { StudioInsights } from "./studio-insights";
import { StudioOrders } from "./studio-orders";
import React, { useState } from "react";
import { useDemo } from "./state";
import { StudioProducts } from "./studio-products";
import {
  StudioHeader,
  StudioNavigation,
  StudioOverview,
} from "./studio-overview";
import { Screen, Empty } from "./ui";
export function Studio() {
  const { state } = useDemo(),
    [tab, setTab] = useState("Overview"),
    [days, setDays] = useState(30),
    [listingFilters, setListingFilters] = useState({
      query: "",
      status: "All",
      sort: "newest",
    });
  if (!state) return null;
  const user = state.session;
  if (
    user?.role !== "retailer" ||
    state.stores[user.sellerId!]?.status !== "Approved"
  )
    return (
      <Screen title="Studio">
        <Empty title="Approved retailer access required" />
      </Screen>
    );
  const products = state.catalog.filter((p) => p.sellerId === user.sellerId),
    orders = state.orders.filter((o: any) =>
      o.lines.some((l: any) => l.sellerId === user.sellerId),
    );
  return (
    <Screen
      title="Retailer Studio"
      contentKey={tab}
      density="compact"
      header={<StudioHeader />}
      footerVariant="navigation"
      footer={<StudioNavigation tab={tab} onSelect={setTab} />}
    >
      {tab === "Overview" && (
        <StudioOverview
          store={state.stores[user.sellerId!]}
          products={products}
          orders={orders}
          onTab={setTab}
        />
      )}
      {tab === "Insights" && (
        <StudioInsights
          products={products}
          orders={orders}
          sellerId={user.sellerId!}
          days={days}
          onDays={setDays}
          onProducts={() => setTab("Products")}
          onOrders={() => setTab("Orders")}
        />
      )}
      {tab === "Products" && (
        <StudioProducts
          products={products}
          filters={listingFilters}
          onFilters={setListingFilters}
        />
      )}
      {tab === "Orders" && <StudioOrders />}
      {tab === "Store" && <StudioStore onInsights={() => setTab("Insights")} />}
    </Screen>
  );
}
export { Listing } from "./studio-editor";
export { StoreSettings } from "./studio-store";
