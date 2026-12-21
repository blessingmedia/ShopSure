import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { IconAction } from "./catalog";
import { apiOrigin, liveAuth } from "./live-api";
import { useLiveShop } from "./live-shop";
import { StudioIllustratedEmpty } from "./studio-artwork";
import { WorkspaceStatus } from "./workspace-ui";
import { Button, Card, Field, Heading, Label, Notice, Photo, Row, Screen, Skeleton, money, useTokens } from "./ui";

const path = "/api/retailer/studio/orders";
const stages = ["Open", "Ready", "Completed", "Canceled"] as const;
type Stage = (typeof stages)[number];
type Line = { name: string; size?: string | null; colour?: string | null; quantity: number; product_id?: string; photo_key?: string };
type Order = {
  id: string; ready: boolean; closed: boolean; created_at: string; subtotal_minor: number;
  method: "pickup" | "delivery"; status: string; items: Line[];
};
type Page = { orders: Order[]; total: number; open: number; next: string | null };

const harare = { timeZone: "Africa/Harare" } as const;
const harareDate = new Intl.DateTimeFormat("en-CA", { ...harare, year: "numeric", month: "2-digit", day: "2-digit" });
const prettyDate = new Intl.DateTimeFormat("en-GB", { ...harare, day: "numeric", month: "short", year: "numeric" });
const prettyTime = new Intl.DateTimeFormat("en-GB", { ...harare, hour: "2-digit", minute: "2-digit" });
const orderReference = (id: string) => "#SS-" + id.slice(0, 8).toUpperCase();

function localDay(value: string) {
  const when = new Date(value);
  const now = new Date();
  if (harareDate.format(when) === harareDate.format(now)) return "Today";
  if (harareDate.format(when) === harareDate.format(now.getTime() - 86_400_000)) return "Yesterday";
  return prettyDate.format(when);
}
function orderStatus(order: Order) {
  if (!order.closed) return order.ready ? "Ready" : "To pack";
  return ({
    pilot_canceled: "Canceled",
    pilot_delivered: "Delivered",
    pilot_released: "Collected",
    pilot_ready_for_pickup: "At collection centre",
    pilot_in_transit: "In transit",
    pilot_assigned: "Assigned",
    pilot_packed: "Handed to ShopSure",
  } as Record<string, string>)[order.status] ?? "With ShopSure";
}

function Thumbnail({ line, cookie }: { line?: Line; cookie: string }) {
  const t = useTokens();
  return (
    <View style={{ width: 48 }}>
      {line?.product_id && line.photo_key && apiOrigin && cookie ? (
        <Photo label={line.name} fit="contain" aspectRatio={1} headers={{ Cookie: cookie }}
          name={new URL(`/api/retailer/products/${line.product_id}/photo/${line.photo_key}`, apiOrigin).href} />
      ) : (
        <View style={{ height: 48, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: t.accent }}>
          <Ionicons name="cube-outline" size={20} color={t.muted} aria-hidden />
        </View>
      )}
    </View>
  );
}

export function StudioOrderHistory({ mode = "embedded", selectedOrder, onViewOrders, onViewProducts }: {
  mode?: "screen" | "embedded" | "summary";
  selectedOrder?: string;
  onViewOrders?: (id?: string) => void;
  onViewProducts?: () => void;
}) {
  const shop = useLiveShop();
  const [stage, setStage] = useState<Stage>("Open");
  const [descending, setDescending] = useState(true);
  const [query, setQuery] = useState("");
  const [reference, setReference] = useState("");
  const [expanded, setExpanded] = useState<string | undefined>(selectedOrder);
  const [review, setReview] = useState("");
  const [page, setPage] = useState<Page>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cookie, setCookie] = useState("");
  const lock = useRef(false);
  const readEpoch = useRef(0);
  const request = useRef(shop?.requestWithSession);
  request.current = shop?.requestWithSession;
  const summary = mode === "summary";
  const parameters = new URLSearchParams({ stage: stage.toLowerCase(), direction: descending ? "desc" : "asc", reference });
  const search = parameters.toString();

  async function load(more = false) {
    if (!request.current || (more && (lock.current || !page?.next))) return;
    const epoch = ++readEpoch.current;
    setBusy(true);
    setError("");
    lock.current = true;
    try {
      const result = await request.current<Page>(
        `${path}/page?${search}${more ? "&after=" + encodeURIComponent(page!.next!) : ""}`,
      );
      if (epoch !== readEpoch.current) return;
      setPage((current) => more && current ? {
        ...result,
        orders: Array.from(new Map([...current.orders, ...result.orders].map((order) => [order.id, order])).values()),
      } : result);
    } catch (failure) {
      if (epoch !== readEpoch.current) return;
      if (failure instanceof ApiFailure && [401, 403].includes(failure.status)) setPage(undefined);
      setError("Order information could not be refreshed.");
    } finally {
      if (epoch === readEpoch.current) { setBusy(false); lock.current = false; }
    }
  }

  useEffect(() => {
    void load();
    return () => { readEpoch.current++; lock.current = false; };
  }, [search]);

  useEffect(() => {
    let current = true;
    void liveAuth?.getCookie().then((value) => { if (current) setCookie(value ?? ""); }).catch(() => {});
    return () => { current = false; };
  }, [shop?.profile.value?.email]);

  async function ready(order: Order) {
    if (!request.current || lock.current || order.ready || order.closed) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await request.current(path + "/" + order.id + "/readiness", "POST", {});
      await load();
    } catch {
      await load();
      setError("Readiness could not be confirmed. Check the refreshed order before retrying.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  const order = page?.orders.find(({ id }) => id === review);
  const rows = summary ? page?.orders.slice(0, 4) : page?.orders;
  const grouped = new Map<string, Order[]>();
  for (const row of rows ?? []) {
    const key = localDay(row.created_at);
    grouped.set(key, [...(grouped.get(key) ?? []), row]);
  }
  const hasFilters = !!reference;
  const content = order ? (
    <Card>
      <Row>
        <Heading>{orderReference(order.id)}</Heading>
        <Button title="Back to orders" variant="outline" onPress={() => setReview("")} />
      </Row>
      <Label strong>{orderStatus(order)}</Label>
      <Label>{order.method === "pickup" ? "ShopSure collection" : "ShopSure delivery"} · {money(order.subtotal_minor)}</Label>
      {order.items.map((line, index) => <Row key={index}>
        <Thumbnail line={line} cookie={cookie} />
        <View style={{ flex: 1, gap: 4 }}>
          <Label strong>{line.name}</Label>
          <Label meta>{[line.quantity + " units", line.size, line.colour].filter(Boolean).join(" · ")}</Label>
        </View>
      </Row>)}
      {!!error && <Notice message={error} retry={() => void load()} />}
      {!order.ready && !order.closed && <Button title="Mark ready for pickup" disabled={busy || !!error} onPress={() => void ready(order)} />}
    </Card>
  ) : (
    <>
      <Row>
        <Heading>{summary ? page?.open ? `Open orders (${page.open})` : "Open orders" : "Orders"}</Heading>
        {summary && !!page?.open && onViewOrders
          ? <Button title="View all" variant="outline" onPress={() => onViewOrders()} />
          : <IconAction name="refresh-outline" label="Refresh orders" disabled={busy} onPress={() => void load()} />}
      </Row>
      {!summary && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
        {stages.map((value) => <Button key={value} title={value} selected={stage === value}
          variant={stage === value ? "primary" : "outline"}
          onPress={() => { setStage(value); setPage(undefined); setExpanded(undefined); }} />)}
      </View>}
      {!!error && <Notice message={error} retry={() => void load()} />}
      {!page && !error && <Skeleton />}
      {!summary && !!page && (stage !== "Open" || page.open > 0 || hasFilters) && <>
        <Label strong>{page.total.toLocaleString()} {stage.toLowerCase()} orders</Label>
        <Row>
          <View style={{ flex: 1 }}><Field label="Search by order number" hideLabel value={query}
            onChangeText={setQuery} placeholder="Search by order number" returnKeyType="search"
            onSubmitEditing={() => setReference(query.trim().replace(/^#?SS-/i, ""))} /></View>
          <Button title="Search" variant="outline" onPress={() => setReference(query.trim().replace(/^#?SS-/i, ""))} />
          <Button title={descending ? "Newest" : "Oldest"} accessibilityLabel={descending ? "Sort oldest first" : "Sort newest first"}
            icon="swap-vertical-outline" variant="outline" onPress={() => setDescending(!descending)} />
        </Row>
      </>}
      {page?.orders.length === 0 && !error && (stage === "Open" && !hasFilters
        ? <StudioIllustratedEmpty artwork={summary ? "parcel" : "orders"} title={summary ? "No open orders yet" : "No open orders"}
            detail={summary ? undefined : "New orders will appear here when customers check out."}
            action={summary ? undefined : "View products"} onPress={onViewProducts} compact={summary} />
        : <Card><Label strong>{hasFilters ? "No matching orders" : `No ${stage.toLowerCase()} orders`}</Label>
            {hasFilters && <Button title="Clear search" onPress={() => { setQuery(""); setReference(""); }} />}</Card>)}
      {Array.from(grouped, ([day, orders]) => (
        <View key={day} style={{ gap: 6 }}>
          {!summary && <Label strong>{day} ({orders.length})</Label>}
          {orders.map((row) => {
            const isExpanded = !summary && (expanded ?? rows?.[0]?.id) === row.id;
            const quantity = row.items.reduce((sum, line) => sum + line.quantity, 0);
            return (
              <Card key={row.id} spacing="compact">
                <Pressable accessibilityRole="button" accessibilityLabel={`${summary ? "Review" : isExpanded ? "Collapse" : "Expand"} ${orderReference(row.id)}`}
                  accessibilityState={summary ? undefined : { expanded: isExpanded }}
                  onPress={() => summary ? onViewOrders?.(row.id) : setExpanded(isExpanded ? "" : row.id)}
                  style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Thumbnail line={row.items[0]} cookie={cookie} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Label strong>{orderReference(row.id)}</Label>
                    <Label meta>{localDay(row.created_at)}, {prettyTime.format(new Date(row.created_at))}</Label>
                    {!summary && <Label meta>{quantity} {quantity === 1 ? "item" : "items"}</Label>}
                  </View>
                  <View style={{ gap: 4, alignItems: "flex-end" }}>
                    <Label strong>{money(row.subtotal_minor)}</Label>
                    <WorkspaceStatus label={orderStatus(row)} tone={!row.closed ? row.ready ? "active" : "attention" : "neutral"} />
                  </View>
                </Pressable>
                {isExpanded && <>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                    {row.items.slice(0, 3).map((line, index) => <Thumbnail key={index} line={line} cookie={cookie} />)}
                    <Label meta>{quantity} {quantity === 1 ? "item" : "items"} in this order</Label>
                  </View>
                  <Button title="Review order" onPress={() => setReview(row.id)} />
                </>}
              </Card>
            );
          })}
        </View>
      ))}
      {!summary && !!page?.next && <Button title="Load more orders" variant="outline" disabled={busy} onPress={() => void load(true)} />}
    </>
  );
  return mode === "screen" ? <Screen title="Studio orders" density="compact">{content}</Screen> : content;
}
