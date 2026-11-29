import React, { useEffect, useState } from "react";
import { Alert, AppState, Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import {
  customerTracking,
  cancelSmartOrder,
} from "@shopsure/core/domain/smartHandoff.js";
import { canCancelDemoOrder } from "@shopsure/core/domain/orderState.js";
import { centres } from "@shopsure/core/data/config.js";
import { context, useDemo } from "./state";
import { canShop, CustomerAccess } from "./customer-access";
import {
  Button,
  Card,
  CopyCode,
  Empty,
  Heading,
  Label,
  Notice,
  Photo,
  Row,
  Screen,
  money,
  useTokens,
} from "./ui";
import { CheckoutProgress } from "./bag-ui";
import { ShoppingEmpty } from "./discovery-ui";
import { orderGroup, orderGroupTitle } from "./profile-ui";
import { CredentialQR } from "./qr";

type OrderStage = {
  label: string;
  hint: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
};
const stages: Record<string, OrderStage> = {
  Placed: {
    label: "Order placed",
    hint: "Your retailer will check that your items are available.",
    icon: "receipt-outline",
  },
  Confirmed: {
    label: "Items confirmed",
    hint: "Your retailer has confirmed your items and will prepare them for pickup.",
    icon: "checkmark-circle-outline",
  },
  "Preparing for ShopSure collection": {
    label: "Getting ready",
    hint: "Your retailer is preparing your items for pickup.",
    icon: "bag-handle-outline",
  },
  Preparing: {
    label: "Getting ready",
    hint: "Your items are being prepared for the next delivery step.",
    icon: "bag-handle-outline",
  },
  Packing: {
    label: "Being packed",
    hint: "Your items are being packed for dispatch.",
    icon: "cube-outline",
  },
  "Handed Over": {
    label: "Getting ready",
    hint: "A handover has been recorded. Check the updates below for the next step.",
    icon: "cube-outline",
  },
  "Collected by ShopSure": {
    label: "Picked up from the retailer",
    hint: "Your items are with our team for packing. They have not been dispatched yet.",
    icon: "cube-outline",
  },
  "Processing at ShopSure": {
    label: "Being packed",
    hint: "Your parcel is being prepared for dispatch.",
    icon: "cube-outline",
  },
  Dispatched: {
    label: "Dispatched",
    hint: "Your parcel has left for its next delivery stage. Check here for recorded updates.",
    icon: "car-outline",
  },
  "In Transit": {
    label: "On the way",
    hint: "Your parcel is travelling to its destination. Check here for recorded updates.",
    icon: "car-outline",
  },
  "Ready for Pickup": {
    label: "Ready to collect",
    hint: "Your parcel is waiting at the collection centre. See the collection details below before you go.",
    icon: "storefront-outline",
  },
  "Out for Delivery": {
    label: "Out for delivery",
    hint: "Your parcel is on its final delivery leg. Keep your delivery contact available.",
    icon: "car-outline",
  },
  Collected: {
    label: "Collected",
    hint: "Collection is complete. Keep your order details for your records.",
    icon: "checkmark-circle-outline",
  },
  Delivered: {
    label: "Delivered",
    hint: "Delivery has been recorded. Keep your order details for your records.",
    icon: "checkmark-circle-outline",
  },
  Cancelled: {
    label: "Cancelled",
    hint: "This order is closed. No payment was taken.",
    icon: "close-circle-outline",
  },
};
export function orderStage(status: string): OrderStage {
  return (
    stages[status] ||
    (/issue|exception|partial|unavailable/i.test(status)
      ? {
          label: "An item needs attention",
          hint: "An item issue needs review. You can ask for help with this order below.",
          icon: "alert-circle-outline",
        }
      : {
          label: "Update recorded",
          hint: "Check the recorded updates below, or ask for help with this order.",
          icon: "receipt-outline",
        })
  );
}
const shortReference = (id: string) =>
  id.startsWith("ORDER-") ? `Order ${id.slice(-8).toUpperCase()}` : id;
const date = (value?: number) =>
  value
    ? new Date(value).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Harare",
      })
    : "";
const help = (orderId: string) =>
  router.push({ pathname: "/support", params: { orderId } });

function Status({ status }: { status: string }) {
  const t = useTokens(),
    stage = orderStage(status);
  return (
    <View style={{ gap: 8 }}>
      <Row>
        <Ionicons name={stage.icon} size={23} color={t.primary} />
        <Label strong>{stage.label}</Label>
      </Row>
      <Label>{stage.hint}</Label>
    </View>
  );
}

function Timeline({ events, complete }: { events: any[]; complete: boolean }) {
  const t = useTokens(),
    [expanded, setExpanded] = useState(false);
  const latest = [...events].reverse(),
    visible = expanded ? latest : latest.slice(0, 3);
  return (
    <Card>
      <Heading>Order updates</Heading>
      {!latest.length ? (
        <Label>No updates have been recorded yet.</Label>
      ) : (
        visible.map((event, index) => (
          <View
            key={`${event.at}-${index}`}
            style={{ flexDirection: "row", gap: 12 }}
          >
            <View style={{ alignItems: "center", width: 24 }}>
              <Ionicons
                name={
                  index === 0 ? "radio-button-on" : "checkmark-circle-outline"
                }
                size={22}
                color={index === 0 ? t.primary : t.muted}
              />
              {index < visible.length - 1 && (
                <View
                  style={{
                    width: 1,
                    flex: 1,
                    minHeight: 20,
                    backgroundColor: t.border,
                  }}
                />
              )}
            </View>
            <View style={{ flex: 1, gap: 4, paddingBottom: 12 }}>
              <Label strong={index === 0}>
                {orderStage(event.status).label}
                {index === 0 ? " · Latest" : ""}
              </Label>
              <Label meta>{date(event.at)}</Label>
            </View>
          </View>
        ))
      )}
      {latest.length > 3 && (
        <Row>
          <Button
            title={
              expanded
                ? "Show recent updates"
                : `See all ${latest.length} updates`
            }
            variant="secondary"
            shape="pill"
            onPress={() => setExpanded(!expanded)}
          />
        </Row>
      )}
      <Label meta>
        {complete
          ? "Order history."
          : "Delivery times are awaiting confirmation."}
      </Label>
    </Card>
  );
}

function CollectionDetails({
  parcel,
  orderId,
  centre,
}: {
  parcel: any;
  orderId: string;
  centre: string;
}) {
  const t = useTokens();
  const token = parcel.collectionCredential;
  // Real wall-clock time is required to hide expired collection credentials.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // Refresh on expiry and on returning from the background; this is a security clock.
    const refresh = () => setNow(Date.now());
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    const remaining = token?.expiresAt - now;
    const timer =
      remaining > 0
        ? setTimeout(refresh, Math.min(remaining + 10, 2147483647))
        : undefined;
    return () => {
      subscription.remove();
      if (timer) clearTimeout(timer);
    };
  }, [token?.expiresAt, now]);
  if (parcel.releaseReceiptId)
    return (
      <Card>
        <Row>
          <Ionicons
            name="checkmark-circle-outline"
            size={24}
            color={t.primary}
          />
          <Heading>Collection receipt</Heading>
        </Row>
        <Label>Collected from {centre}</Label>
        {!!parcel.releasedAt && <Label meta>{date(parcel.releasedAt)}</Label>}
        <Label strong>
          Receipt {parcel.releaseReceiptId.slice(-8).toUpperCase()}
        </Label>
        <Row>
          <CopyCode
            value={parcel.releaseReceiptId}
            title="Copy receipt reference"
            hint="Copied. Keep this reference with your order details."
          />
        </Row>
      </Card>
    );
  if (parcel.collectStatus !== "READY") return null;
  const usable =
    parcel.custody === "CENTRE" &&
    parcel.shelf &&
    token?.purpose === "CUSTOMER_COLLECTION" &&
    typeof token.value === "string" &&
    token.value.length > 0 &&
    typeof token.holderAnswer === "string" &&
    token.holderAnswer.length > 0 &&
    token.authorizationVersion === 2 &&
    !token.redeemedAt &&
    token.expiresAt > now;
  return (
    <Card>
      <Heading>Collect your parcel</Heading>
      <Label strong>{centre}</Label>
      {usable ? (
        <>
          <Label>
            Show this code to the collection team, then give them your separate
            PIN. Your parcel is collected only after the team releases it to
            you.
          </Label>
          <CredentialQR value={token.value} label="Customer collection QR" />
          <Label strong>Collection code</Label>
          <Text selectable style={{ color: t.foreground, fontSize: 14 }}>
            {token.value}
          </Text>
          <Row>
            <CopyCode
              value={token.value}
              title="Copy collection code"
              hint="Copied. Show this code to the collection team."
            />
          </Row>
          <Label strong>Your separate PIN: {token.holderAnswer}</Label>
          <Label meta>Keep your code and PIN private until you collect.</Label>
        </>
      ) : (
        <>
          <Label>
            {token?.expiresAt <= now
              ? "Your collection code has expired."
              : "Your collection code needs to be checked."}{" "}
            Ask for help before travelling to collect.
          </Label>
          <Button
            title="Get help with collection"
            variant="secondary"
            shape="pill"
            onPress={() => help(orderId)}
          />
        </>
      )}
    </Card>
  );
}

export function Orders() {
  const { state, mutate, busy } = useDemo(),
    t = useTokens();
  const { confirmed, id, group } = useLocalSearchParams<{
    confirmed?: string;
    id?: string;
    group?: string;
  }>();
  const [error, setError] = useState(""),
    [referenceOpen, setReferenceOpen] = useState(false);
  if (!state) return null;
  if (!canShop(state)) return <CustomerAccess intent={{ next: "orders" }} />;
  const detail = !!(id || confirmed),
    orders = state.orders.filter(
      (o: any) =>
        o.customerId === state.session?.id &&
        (!id || o.id === id) &&
        (!confirmed || o.id === confirmed) && (!orderGroupTitle(group)||orderGroup(o.status)===group),
    );
  return (
    <Screen title={detail ? "Order details" : "My orders"} density="compact">
      {!!error && <Notice message={error} />}
      {!!confirmed && orders.length > 0 && (
        <Card>
          <CheckoutProgress step={3}/>
          <Heading>Order placed</Heading>
          <Label>Your items are reserved. No money was collected.</Label>
        </Card>
      )}
      {!detail&&orderGroupTitle(group)&&<Row><Label strong>{orderGroupTitle(group)}</Label><Button title="All orders" variant="outline" onPress={()=>router.replace("/orders")}/></Row>}
      {!orders.length&&(detail?<Empty title="This order is unavailable" action="View my orders" onPress={()=>router.replace("/orders")}/>:<ShoppingEmpty kind="orders"
        title={orderGroupTitle(group)?"No orders in this stage":"Your first order awaits"}
        description={orderGroupTitle(group)?"Orders will appear here when they reach this stage.":"Find something you love. Once you place an order, track its journey and collection details right here."}
        action={orderGroupTitle(group)?"View all orders":"Discover styles"} onPress={()=>router.replace(orderGroupTitle(group)?"/orders":"/(tabs)")}
        secondary={orderGroupTitle(group)?undefined:{title:"View my bag",onPress:()=>router.push("/(tabs)/bag")}}/>)}
      {orders.map((order: any) => {
        const groups = order.smartHandoff
          ? customerTracking(state, order).groups
          : [];
        const parcels = state.parcels.filter(
          (p: any) => p.orderId === order.id,
        );
        const centre =
          centres.find((c: any) => c.id === order.centreId)?.name ||
          order.centreName ||
          `${order.town || order.destination} collection centre`;
        const totalItems = order.lines.reduce(
          (n: number, line: any) => n + line.qty,
          0,
        );
        const open = () =>
          router.push({ pathname: "/order/[id]", params: { id: order.id } });
        if (!detail)
          return (
            <Card key={order.id}>
              <Row>
                <Label strong>{shortReference(order.id)}</Label>
                <Label meta>
                  {date(order.createdAt || order.events?.[0]?.at)}
                </Label>
              </Row>
              <Status status={order.status} />
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ width: 64 }}>
                  <Photo
                    name={
                      order.lines[0]?.image ||
                      state.catalog.find((p) => p.id === order.lines[0]?.id)
                        ?.image ||
                      ""
                    }
                    height={80}
                    fit="cover"
                    label={order.lines[0]?.name || "Ordered item"}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Label>
                    {order.lines[0]?.name || "Your items"}
                    {order.lines.length > 1
                      ? ` + ${order.lines.length - 1} more`
                      : ""}
                  </Label>
                  <Label strong>{money(order.totalCents || 0)}</Label>
                  <Label meta>
                    {totalItems} {totalItems === 1 ? "item" : "items"} ·{" "}
                    {order.method === "pickup" ? "Collection" : "Home delivery"}{" "}
                    · {order.town || order.destination}
                  </Label>
                </View>
              </View>
              <Row>
                <Button
                  title={
                    parcels.some((parcel: any) => parcel.releaseReceiptId)
                      ? "View order & receipt"
                      : "View order"
                  }
                  icon="chevron-forward"
                  shape="pill"
                  variant="secondary"
                  onPress={open}
                />
              </Row>
            </Card>
          );
        return (
          <React.Fragment key={order.id}>
            <Card>
              <Heading>{shortReference(order.id)}</Heading>
              <Label meta>
                {date(order.createdAt || order.events?.[0]?.at)}
              </Label>
              <Status status={order.status} />
              <Label>
                {order.method === "pickup"
                  ? `Collection at ${centre}`
                  : `Home delivery · ${order.deliveryAddress?.street || order.address || order.town}`}
              </Label>
              {groups.length > 1 &&
                groups.map((group: any, index: number) => (
                  <View key={group.groupId} style={{ gap: 4 }}>
                    <Label strong>Parcel group {index + 1}</Label>
                    <Label>{orderStage(group.status).label}</Label>
                  </View>
                ))}
              <Label meta>No payment was collected.</Label>
            </Card>
            {order.method === "pickup" &&
              parcels.map((parcel: any) => (
                <CollectionDetails
                  key={parcel.parcelId}
                  parcel={parcel}
                  orderId={order.id}
                  centre={centre}
                />
              ))}
            <Card>
              <Heading>Your items</Heading>
              {order.lines.map((line: any) => (
                <View
                  key={line.orderLineId || line.sku}
                  style={{ flexDirection: "row", gap: 12 }}
                >
                  <View style={{ width: 56 }}>
                    <Photo
                      name={
                        line.image ||
                        state.catalog.find((p) => p.id === line.id)?.image ||
                        ""
                      }
                      height={70}
                      fit="cover"
                      label={line.name}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Label strong>{line.name}</Label>
                    <Label meta>
                      {line.color} · {line.size} · Qty {line.qty}
                    </Label>
                    {typeof line.priceCents === "number" && (
                      <Label>{money(line.priceCents * line.qty)}</Label>
                    )}
                  </View>
                </View>
              ))}
              {typeof order.subtotalCents === "number" && (
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <Label>Items</Label>
                  <Label>{money(order.subtotalCents)}</Label>
                </View>
              )}
              {typeof order.shippingCents === "number" && (
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <Label>Delivery</Label>
                  <Label>{money(order.shippingCents)}</Label>
                </View>
              )}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Label strong>Order total</Label>
                <Label strong>{money(order.totalCents || 0)}</Label>
              </View>
            </Card>
            <Timeline
              events={order.events || []}
              complete={["Collected", "Delivered", "Cancelled"].includes(
                order.status,
              )}
            />
            <Card>
              <Heading>Need a hand?</Heading>
              <Label>
                Ask about an item, delivery or collection. Your order reference
                will be included.
              </Label>
              <Row>
                <Button
                  title="Help with this order"
                  icon="chatbubble-ellipses-outline"
                  variant="secondary"
                  shape="pill"
                  onPress={() => help(order.id)}
                />
              </Row>
              {order.smartHandoff && canCancelDemoOrder(order) && (
                <Row>
                  <Button
                    title="Cancel order"
                    variant="secondary"
                    shape="pill"
                    disabled={busy}
                    onPress={() =>
                      Alert.alert(
                        "Cancel this order?",
                        "Reserved stock will be released. No payment or refund is processed.",
                        [
                          { text: "Keep order", style: "cancel" },
                          {
                            text: "Cancel order",
                            style: "destructive",
                            onPress: () =>
                              void mutate((s) =>
                                cancelSmartOrder(
                                  s,
                                  s.session,
                                  order.id,
                                  context(),
                                ),
                              ).catch((e) => setError(e.message)),
                          },
                        ],
                      )
                    }
                  />
                </Row>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Full order reference"
                accessibilityState={{ expanded: referenceOpen }}
                onPress={() => setReferenceOpen(!referenceOpen)}
                style={{
                  minHeight: 44,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <Label>Full order reference</Label>
                <Ionicons
                  name={referenceOpen ? "chevron-up" : "chevron-down"}
                  size={18}
                  color={t.muted}
                />
              </Pressable>
              {referenceOpen && (
                <>
                  <Text selectable style={{ color: t.muted, fontSize: 12 }}>
                    {order.id}
                  </Text>
                  <Row>
                    <CopyCode
                      value={order.id}
                      title="Copy full reference"
                      hint="Copied. Share this reference when asking for help."
                    />
                  </Row>
                </>
              )}
            </Card>
          </React.Fragment>
        );
      })}
    </Screen>
  );
}
