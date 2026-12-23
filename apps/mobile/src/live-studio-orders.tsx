import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { useLiveShop } from "./live-shop";
import { StudioIllustratedEmpty } from "./studio-artwork";
import { StudioOrderHistory } from "./live-studio-order-history";
import { Button, Card, Empty, Heading, Label, Notice, Screen, Skeleton } from "./ui";

type StudioOrder = {
  id: string;
  ready: boolean;
  items: { name: string; size?: string | null; colour?: string | null; quantity: number }[];
};

const ordersPath = "/api/retailer/studio/orders";
const orderFilters = ["All", "Needs preparation", "Ready"] as const;
type OrderFilter = (typeof orderFilters)[number];

type StudioOrdersProps = {
  mode?: "screen" | "embedded" | "summary";
  onViewOrders?: (id?: string) => void;
  onViewProducts?: () => void;
  selectedOrder?: string;
};

export function LiveStudioOrders(props: StudioOrdersProps = {}) {
  const shop = useLiveShop();
  return shop?.studioOrderHistory ? <StudioOrderHistory {...props} /> : <LegacyStudioOrders {...props} />;
}

function LegacyStudioOrders({ mode = "screen", onViewOrders, onViewProducts }: StudioOrdersProps) {
  const shop = useLiveShop();
  const enabled = shop?.studioFulfilment && shop.pilotRetailer;
  const [orders, setOrders] = useState<StudioOrder[]>();
  const [filter, setFilter] = useState<OrderFilter>("All");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      if (failure instanceof ApiFailure && [401, 403].includes(failure.status)) {
        setOrders(undefined);
      }
      setError(
        failure instanceof ApiFailure && failure.outcomeUnknown
          ? "ShopSure could not confirm readiness. Refresh the orders before trying again."
          : (failure as Error).message,
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function refresh() {
    return run(async () => {
      const result = await shop!.requestWithSession<{ orders: StudioOrder[] }>(ordersPath);
      setOrders(result.orders);
    });
  }

  useEffect(() => {
    if (enabled) void refresh();
  }, [enabled]);

  function markReady(id: string) {
    return run(async () => {
      const saved = await shop!.requestWithSession<StudioOrder>(
        ordersPath + "/" + encodeURIComponent(id) + "/readiness",
        "POST",
        {},
      );
      setOrders((current) => current?.map((order) => order.id === id ? saved : order));
    });
  }

  const summary = mode === "summary";
  const awaiting = orders?.filter((order) => !order.ready);
  const visibleOrders = filter === "All"
    ? orders
    : orders?.filter(({ ready }) => ready === (filter === "Ready"));
  const content = (
    <>
      {!enabled ? (
        <Empty
          title="Studio orders unavailable"
          action="Open Studio catalogue"
          onPress={() => router.replace("/pilot-studio")}
        />
      ) : (
        <>
          {error && <Notice message={error} retry={() => void refresh()} retryLabel="Refresh orders" />}
          {!orders && !error && <Skeleton />}
          {orders?.length === 0 && !error && (
            <>
              <Heading>Open orders</Heading>
              <StudioIllustratedEmpty
                artwork={summary ? "parcel" : "orders"}
                title="No open orders for this shop"
                detail={summary ? undefined : "New orders will appear when customers check out."}
                action={summary ? undefined : onViewProducts ? "View products" : undefined}
                onPress={onViewProducts}
                compact={summary}
              />
              {!summary && <Button title="Refresh orders" variant="outline" disabled={busy} onPress={() => void refresh()} />}
            </>
          )}
          {!!orders?.length && !error && summary && (
            <Card>
              <Heading>Orders needing attention</Heading>
              <Label>{awaiting?.length} awaiting readiness</Label>
              <Label>{orders.length - (awaiting?.length ?? 0)} ready for ShopSure pickup</Label>
              {awaiting?.slice(0, 2).map((order) => (
                <Label key={order.id}>{order.items[0]?.name ?? "Order " + order.id.slice(0, 8).toUpperCase()}</Label>
              ))}
              {onViewOrders && <Button title="View orders" variant="secondary" onPress={() => onViewOrders()} />}
            </Card>
          )}
          {!!orders?.length && !error && !summary && (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {orderFilters.map((name) => (
                  <Button key={name} title={name} shape="pill" selected={filter === name}
                    variant={filter === name ? "secondary" : "outline"} onPress={() => setFilter(name)} />
                ))}
              </View>
              <Button title="Refresh orders" variant="outline" disabled={busy} onPress={() => void refresh()} />
            </View>
          )}
          {!summary && !error && !!orders?.length && visibleOrders?.length === 0 && (
            <Empty title={filter === "Ready" ? "No orders ready for handoff" : "No orders need preparation"}
              action="Show all orders" onPress={() => setFilter("All")} />
          )}
          {!summary && visibleOrders?.map((order) => (
            <Card key={order.id}>
              <Heading>Order {order.id.slice(0, 8).toUpperCase()}</Heading>
              {order.items.map((item, index) => (
                <Label key={index}>
                  {[item.quantity + " × " + item.name, item.size, item.colour].filter(Boolean).join(" · ")}
                </Label>
              ))}
              {order.ready ? (
                <Label strong>Ready for ShopSure pickup</Label>
              ) : (
                <Button
                  title="Mark ready for pickup"
                  disabled={busy || !!error}
                  onPress={() => void markReady(order.id)}
                />
              )}
            </Card>
          ))}
        </>
      )}
    </>
  );
  return mode === "screen"
    ? <Screen title="Studio orders" density="compact">{content}</Screen>
    : content;
}
