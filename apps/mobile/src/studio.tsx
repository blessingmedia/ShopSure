import { StudioOrders } from "./studio-orders";
import React, { useState } from "react";
import { router } from "expo-router";
import { calculateInsights } from "@shopsure/core/studio/domain.js";
import { useDemo } from "./state";
import { StudioProducts } from "./studio-products";
import {
  StudioHeader,
  StudioNavigation,
  StudioOverview,
} from "./studio-overview";
import {
  Screen,
  Card,
  Heading,
  Label,
  Button,
  Field,
  Row,
  Empty,
  money,
} from "./ui";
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
      {tab === "Insights" && (
        <>
          <Row>
            {[7, 30, 90].map((value) => (
              <Button
                key={value}
                title={`${value} days`}
                variant={value === days ? "studio" : "secondary"}
                onPress={() => setDays(value)}
              />
            ))}
          </Row>
          <Card>
            <Heading>Recorded demo sales</Heading>
            <Label>
              Completed sales{" "}
              {money(
                calculateInsights(orders, user.sellerId, days).revenueCents,
              )}
            </Label>
            <Label>
              {calculateInsights(orders, user.sellerId, days).orders} completed
              orders · {calculateInsights(orders, user.sellerId, days).units}{" "}
              units
            </Label>
            <Label meta>
              Derived from persisted demonstration records; no production
              revenue is claimed.
            </Label>
          </Card>
        </>
      )}
      {tab === "Overview" && (
        <StudioOverview
          store={state.stores[user.sellerId!]}
          products={products}
          orders={orders}
          onTab={setTab}
        />
      )}
      {tab === "Insights" && (
        <>
          <Heading>{state.stores[user.sellerId!].name}</Heading>
          <Card>
            <Label>
              {products.filter((p) => p.status === "Published").length}
              published products
            </Label>
            <Label>{orders.length} assigned demo orders</Label>
            <Label meta>
              Insights use recorded orders only. Open Orders for fulfillment
              details.
            </Label>
          </Card>
          <Button
            title="Review inventory"
            variant="studio"
            onPress={() => setTab("Products")}
          />
          <Button
            title="Review fulfillment"
            variant="secondary"
            onPress={() => setTab("Orders")}
          />
        </>
      )}
      {tab === "Products" && (
        <StudioProducts
          products={products}
          filters={listingFilters}
          onFilters={setListingFilters}
        />
      )}
      {tab === "Orders" && <StudioOrders />}
      {tab === "Store" && (
        <Card>
          <Heading>{state.stores[user.sellerId!].name}</Heading>
          <Label>{state.stores[user.sellerId!].description}</Label>
          <Label>{state.stores[user.sellerId!].location} · Approved</Label>
          <Button
            title="Retailer profile / settings"
            variant="studio"
            onPress={() => router.push("/store-settings")}
          />
        </Card>
      )}
    </Screen>
  );
}
export { Listing } from "./studio-editor";
export function StoreSettings() {
  const { state, mutate } = useDemo(),
    [description, setDescription] = useState(
      state?.stores[state?.session?.sellerId || ""]?.description || "",
    ),
    [notice, setNotice] = useState("");
  const user = state?.session;
  if (user?.role !== "retailer")
    return (
      <Screen title="Store settings">
        <Empty title="Retailer access required" />
      </Screen>
    );
  return (
    <Screen title="Store settings">
      <Label>
        Store approval, seller identity and logistics permissions are managed by
        ShopSure.
      </Label>
      <Field
        label="Store description"
        value={description}
        onChangeText={setDescription}
        multiline
      />
      <Button
        title="Save description"
        variant="studio"
        onPress={() =>
          void mutate((s) => ({
            ...s,
            stores: {
              ...s.stores,
              [user.sellerId!]: {
                ...s.stores[user.sellerId!],
                description: description.trim().slice(0, 1000),
              },
            },
          }))
            .then(() => setNotice("Store description saved."))
            .catch((e) => setNotice(e.message))
        }
      />
      <Label>{notice}</Label>
    </Screen>
  );
}
