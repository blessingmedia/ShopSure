import React, { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { useLiveShop } from "./live-shop";
import { Button, Card, Empty, Heading, Label, Notice, Screen, Skeleton } from "./ui";

type StudioOrder = {
  id: string;
  ready: boolean;
  items: { name: string; size?: string | null; colour?: string | null; quantity: number }[];
};

const ordersPath = "/api/retailer/studio/orders";

export function LiveStudioOrders({ mode = "screen", onViewOrders }: {
  mode?: "screen" | "embedded" | "summary";
  onViewOrders?: () => void;
} = {}) {
  const shop = useLiveShop();
  const enabled = shop?.studioFulfilment && shop.pilotRetailer;
  const [orders, setOrders] = useState<StudioOrder[]>();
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
            <Empty title="No open orders for this shop" action="Refresh orders" onPress={() => void refresh()} />
          )}
          {!!orders?.length && !error && summary && (
            <Card>
              <Heading>Orders needing attention</Heading>
              <Label>{awaiting?.length} awaiting readiness</Label>
              <Label>{orders.length - (awaiting?.length ?? 0)} ready for ShopSure pickup</Label>
              {awaiting?.slice(0, 2).map((order) => (
                <Label key={order.id}>{order.items[0]?.name ?? "Order " + order.id.slice(0, 8).toUpperCase()}</Label>
              ))}
              {onViewOrders && <Button title="View orders" variant="secondary" onPress={onViewOrders} />}
            </Card>
          )}
          {!!orders?.length && !error && !summary && (
            <Button title="Refresh orders" variant="outline" disabled={busy} onPress={() => void refresh()} />
          )}
          {!summary && orders?.map((order) => (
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
