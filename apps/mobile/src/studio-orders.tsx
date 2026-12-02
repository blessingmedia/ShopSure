import React, { useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import {
  fulfillmentStatus,
  transitionFulfillment,
} from "@shopsure/core/studio/domain.js";
import * as Smart from "@shopsure/core/domain/smartHandoff.js";
import * as Courier from "@shopsure/core/domain/courier.js";
import { context, useDemo } from "./state";
import {
  Button,
  Card,
  CopyCode,
  Empty,
  Field,
  Heading,
  Label,
  money,
  Notice,
  Photo,
  Screen,
  useTokens,
} from "./ui";
import { StudioBadge } from "./studio-products";
import { CredentialQR } from "./qr";

export const shortReference = (id: string) =>
  id.startsWith("ORDER-")
    ? `Order ${id.slice(-8).toUpperCase()}`
    : id.replace("SS-STUDIO-", "SS-");
const stages: Record<string, { label: string; hint: string; action: string }> =
  {
    New: {
      label: "Check stock",
      hint: "Check that you have every item shown below.",
      action: "Confirm items available",
    },
    Available: {
      label: "Prepare for pickup",
      hint: "Set these items aside. ShopSure handles packing and delivery.",
      action: "Items ready for pickup",
    },
    "Ready for ShopSure collection": {
      label: "Ready for pickup",
      hint: "Keep the items ready for the assigned ShopSure courier.",
      action: "Show pickup details",
    },
    "Collection verification pending": {
      label: "Review handover",
      hint: "The courier has checked the goods. Review what they accepted before you confirm.",
      action: "Review handover",
    },
    "Collected by ShopSure": {
      label: "Handed to ShopSure",
      hint: "ShopSure has received the goods. You can view the handover receipt.",
      action: "View handover receipt",
    },
    Cancelled: {
      label: "Cancelled",
      hint: "This order is closed. Do not prepare these items.",
      action: "View details",
    },
    Exception: {
      label: "Needs ShopSure review",
      hint: "An item issue needs ShopSure’s attention.",
      action: "View issue",
    },
    Unavailable: {
      label: "Item unavailable",
      hint: "ShopSure is reviewing the reported stock issue.",
      action: "View issue",
    },
  };
const stageFor = (order: any, sellerId: string) =>
  stages[fulfillmentStatus(order, sellerId)] || {
    label: "Order history",
    hint: "View the recorded order details.",
    action: "View details",
  };
const bucket = (order: any, sellerId: string) => {
  const status = fulfillmentStatus(order, sellerId);
  return status === "New"
    ? "Check stock"
    : status === "Available"
      ? "Prepare"
      : [
            "Ready for ShopSure collection",
            "Collection verification pending",
          ].includes(status)
        ? "Pickup"
        : status === "Cancelled"
          ? "Cancelled"
          : ["Exception", "Unavailable"].includes(status)
            ? "Issues"
            : "Completed";
};
function Item({ line }: { line: any }) {
  const { state } = useDemo();
  const product = state?.catalog.find((p) => p.id === line.id);
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ width: 64 }}>
        <Photo
          name={product?.image || "clean-blazer.webp"}
          label={line.name}
          height={80}
          fit="contain"
        />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Label strong>{line.name}</Label>
        <Label meta>
          {line.color} / {line.size} · Qty {line.qty}
        </Label>
        <Label>{money(line.priceCents * line.qty)}</Label>
      </View>
    </View>
  );
}

export function StudioOrders() {
  const { state } = useDemo(),
    t = useTokens();
  const [filter, setFilter] = useState("All"),
    [query, setQuery] = useState("");
  if (!state || state.session?.role !== "retailer") return null;
  const sellerId = state.session.sellerId!;
  const orders = state.orders.filter((o: any) =>
    o.lines.some((l: any) => l.sellerId === sellerId),
  );
  const visible = orders.filter(
    (o: any) =>
      (filter === "All" || bucket(o, sellerId) === filter) &&
      `${o.id} ${o.lines
        .filter((l: any) => l.sellerId === sellerId)
        .map((l: any) => l.name)
        .join(" ")}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <Heading>Orders</Heading>
      <Label meta>
        Check stock, set items aside, then hand them to ShopSure.
      </Label>
      <Field
        label="Search orders"
        value={query}
        onChangeText={setQuery}
        placeholder="Order reference or product"
        autoCapitalize="none"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[
            "All",
            "Check stock",
            "Prepare",
            "Pickup",
            "Completed",
            "Issues",
            "Cancelled",
          ].map((value) => (
            <Button
              key={value}
              title={`${value} (${value === "All" ? orders.length : orders.filter((o: any) => bucket(o, sellerId) === value).length})`}
              accessibilityLabel={`Order filter ${value}`}
              selected={value === filter}
              variant={value === filter ? "studio" : "outline"}
              onPress={() => setFilter(value)}
            />
          ))}
        </View>
      </ScrollView>
      {!visible.length && (
        <Empty
          title={orders.length ? "No orders match" : "No orders yet"}
          icon="receipt-outline"
          description={orders.length ? "Clear your filters to see all orders." : "New customer orders will appear here."}
          action={orders.length ? "Clear order filters" : "Review products"}
          onPress={() =>
            orders.length
              ? (setQuery(""), setFilter("All"))
              : router.push("/studio")
          }
        />
      )}
      {visible.map((order: any) => {
        const info = stageFor(order, sellerId);
        const lines = order.lines.filter((l: any) => l.sellerId === sellerId);
        return (
          <Card key={order.id}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <View style={{ flex: 1 }}>
                <Label strong>{shortReference(order.id)}</Label>
              </View>
              <StudioBadge
                status={fulfillmentStatus(order, sellerId)}
                label={info.label}
              />
            </View>
            <Item line={lines[0]} />
            {lines.length > 1 && (
              <Label meta>
                + {lines.length - 1} more{" "}
                {lines.length === 2 ? "item" : "items"}
              </Label>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${info.action} · ${order.id}`}
              onPress={() =>
                router.push({
                  pathname: "/studio-order",
                  params: { id: order.id },
                })
              }
              style={{
                minHeight: 44,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Text
                style={{
                  fontFamily: "Inter-SemiBold",
                  fontSize: 14,
                  color: t.primary,
                }}
              >
                {info.action}
              </Text>
              <Ionicons name="chevron-forward" size={20} color={t.primary} />
            </Pressable>
          </Card>
        );
      })}
    </>
  );
}

export function StudioOrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, mutate, busy } = useDemo();
  const t = useTokens();
  const [error, setError] = useState(""),
    [showIssue, setShowIssue] = useState(false),
    [reason, setReason] = useState(""),
    [sku, setSku] = useState("");
  const pending = useRef(false),
    retry = useRef<(() => void) | undefined>(undefined);
  if (!state) return null;
  const user = state.session;
  const order =
    user?.role === "retailer" &&
    state.orders.find(
      (o: any) =>
        o.id === id && o.lines.some((l: any) => l.sellerId === user.sellerId),
    );
  if (!order || state.stores[user!.sellerId!]?.status !== "Approved")
    return (
      <Screen title="Order">
        <Empty
          title="This order is unavailable"
          action="Return to Studio"
          onPress={() => router.replace("/studio")}
        />
      </Screen>
    );
  const lines = order.lines.filter((l: any) => l.sellerId === user!.sellerId),
    status = fulfillmentStatus(order, user!.sellerId),
    info = stageFor(order, user!.sellerId!);
  const batches = state.pickupBatches.filter(
    (b: any) =>
      b.retailerId === user!.sellerId &&
      b.status !== "CANCELLED" &&
      b.collectionItems.some((i: any) => i.orderId === id),
  );
  const act = async (fn: (s: any) => any) => {
    if (pending.current) return;
    pending.current = true;
    setError("");
    retry.current = () => void act(fn);
    try {
      await mutate(fn);
      setShowIssue(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
    }
  };
  const advance = () =>
    void act((s) =>
      order.smartHandoff
        ? status === "New"
          ? Smart.retailerConfirm(s, s.session, id, context())
          : Smart.retailerReady(s, s.session, id, context())
        : {
            ...s,
            orders: s.orders.map((o: any) =>
              o.id === id
                ? transitionFulfillment(
                    o,
                    s.session,
                    status === "New"
                      ? "Available"
                      : "Ready for ShopSure collection",
                    context().now,
                  )
                : o,
            ),
          },
    );
  return (
    <Screen
      title={shortReference(id)}
      density="compact"
      footer={
        ["New", "Available"].includes(status) ? (
          <View style={{ alignItems: "flex-end" }}>
            <Button
              title={info.action}
              variant="studio"
              disabled={busy}
              onPress={advance}
            />
          </View>
        ) : undefined
      }
    >
      <Card>
        <Heading>{info.label}</Heading>
        <Label>{info.hint}</Label>
      </Card>
      {error && <Notice message={error} retry={retry.current} />}
      <Heading>Your items</Heading>
      {lines.map((line: any) => (
        <Card key={line.orderLineId || line.sku}>
          <Item line={line} />
        </Card>
      ))}
      {batches.map((batch: any) => (
        <Card key={batch.batchId}>
          <Label strong>ShopSure pickup · {batch.reference}</Label>
          <Label meta>
            {batch.handoffState === "COLLECTED"
              ? "Handover complete. Your receipt is ready."
              : batch.handoffState === "COURIER_VERIFIED"
                ? "Courier checks complete. Your confirmation is needed."
                : batch.assignedCourierId
                  ? "An assigned courier will check the items at pickup."
                  : "Waiting for ShopSure to assign a courier."}
          </Label>
          <View style={{ alignItems: "flex-start" }}>
            <Button
              title={
                batch.handoffState === "COLLECTED"
                  ? "View handover receipt"
                  : batch.handoffState === "COURIER_VERIFIED"
                    ? "Review handover"
                    : "Show pickup details"
              }
              variant="outline"
              onPress={() =>
                router.push({
                  pathname: "/studio-pickup",
                  params: { id: batch.batchId },
                })
              }
            />
          </View>
        </Card>
      ))}
      {status === "New" && (
        <Card>
          <Label strong>Something missing or damaged?</Label>
          <Label meta>
            Report the affected item so ShopSure can review it. Do not mark it
            available.
          </Label>
          <View style={{ alignItems: "flex-start" }}>
            <Button
              title="Report an item issue"
              variant="outline"
              onPress={() => setShowIssue(!showIssue)}
            />
          </View>
          {showIssue && (
            <>
              <Label strong>Choose the affected item</Label>
              {lines.map((l: any) => (
                <Button
                  key={l.sku}
                  title={`${l.name} · ${l.size} / ${l.color}`}
                  selected={(sku || lines[0].sku) === l.sku}
                  variant={
                    (sku || lines[0].sku) === l.sku ? "studio" : "outline"
                  }
                  onPress={() => setSku(l.sku)}
                />
              ))}
              {order.smartHandoff && (
                <Field
                  label="What is wrong with this item?"
                  value={reason}
                  onChangeText={setReason}
                  multiline
                  maxLength={1000}
                />
              )}
              <Label meta>
                {order.smartHandoff
                  ? "This pauses new sales of the affected option. Existing order reservations stay protected while ShopSure reviews it."
                  : "This demo order will be cancelled because an item is unavailable. ShopSure handles customer follow-up. No real message or refund is sent."}
              </Label>
              <Button
                title="Send issue to ShopSure"
                variant="studio"
                disabled={busy || (order.smartHandoff && !reason.trim())}
                onPress={() =>
                  Alert.alert(
                    "Report this item?",
                    order.smartHandoff
                      ? "ShopSure will review the issue. New sales of this option will be paused."
                      : "Mark this item unavailable and cancel this demo order? No real message or refund will be sent.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Report issue",
                        onPress: () =>
                          void act((s) => {
                            const current = s.orders.find(
                              (o: any) => o.id === id,
                            );
                            if (!current)
                              throw Error("This order is no longer available.");
                            return current.smartHandoff
                              ? Smart.reportAvailabilityIssue(
                                  s,
                                  s.session,
                                  id,
                                  sku || lines[0].sku,
                                  reason,
                                  context(),
                                )
                              : {
                                  ...s,
                                  orders: s.orders.map((o: any) =>
                                    o.id === id
                                      ? transitionFulfillment(
                                          o,
                                          s.session,
                                          "Unavailable",
                                          context().now,
                                          sku || lines[0].sku,
                                        )
                                      : o,
                                  ),
                                };
                          }),
                      },
                    ],
                  )
                }
              />
            </>
          )}
        </Card>
      )}
      {order.exception && <Notice message={order.exception} />}
      {status === "Exception" &&
        state.exceptions
          .filter(
            (e: any) => e.orderId === id && e.retailerId === user!.sellerId,
          )
          .map((e: any) => (
            <Card key={e.exceptionId}>
              <Label strong>Reported issue</Label>
              <Label>{e.reason}</Label>
              <Label meta>
                ShopSure review:{" "}
                {e.status === "OPEN" ? "Awaiting review" : e.status}
              </Label>
            </Card>
          ))}
      <Card>
        <Label strong>Order reference</Label>
        <Text
          selectable
          style={{ fontSize: 12, lineHeight: 18, color: t.muted }}
        >
          {id}
        </Text>
        <Label meta>
          Item total:{" "}
          {money(
            lines.reduce((n: number, l: any) => n + l.priceCents * l.qty, 0),
          )}{" "}
          · Local demo order
        </Label>
        <CopyCode value={id} title="Copy order reference" />
      </Card>
      {__DEV__ &&
        ["Available", "Ready for ShopSure collection"].includes(status) && (
          <Card>
            <Label strong>Demo dispatch</Label>
            <Label meta>
              Assign the existing local demo courier. This does not confirm a
              pickup or delivery.
            </Label>
            <View style={{ alignItems: "flex-start" }}>
              <Button
                title="Assign demo courier"
                variant="outline"
                disabled={busy}
                onPress={() =>
                  void act((s) =>
                    Courier.readyForCourierDemo(s, s.session, id, context()),
                  )
                }
              />
            </View>
          </Card>
        )}
    </Screen>
  );
}

function PickupCode({ batch }: { batch: any }) {
  const { state } = useDemo();
  try {
    const value = Smart.pickupCredential(state, batch.batchId, state!.session);
    return (
      <>
        <CredentialQR value={value} label="Retailer pickup QR" />
        <Label strong>{batch.credential.manualCode}</Label>
        <CopyCode
          value={batch.credential.manualCode}
          title="Copy pickup code"
        />
        <Label meta>
          Show this only to the assigned ShopSure courier at pickup.
        </Label>
      </>
    );
  } catch (e) {
    return <Label>{(e as Error).message}</Label>;
  }
}

export function StudioPickupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { state, mutate, busy } = useDemo();
  const [error, setError] = useState("");
  const pending = useRef(false);
  if (!state) return null;
  const user = state.session;
  const batch =
    user?.role === "retailer" &&
    state.pickupBatches.find(
      (b: any) => b.batchId === id && b.retailerId === user.sellerId,
    );
  if (!batch || state.stores[user!.sellerId!]?.status !== "Approved")
    return (
      <Screen title="ShopSure pickup">
        <Empty
          title="This pickup is unavailable"
          action="Return to Studio"
          onPress={() => router.replace("/studio")}
        />
      </Screen>
    );
  const done = batch.handoffState === "COLLECTED",
    verified = batch.handoffState === "COURIER_VERIFIED";
  const acknowledge = async () => {
    if (pending.current) return;
    pending.current = true;
    setError("");
    try {
      await mutate((s) =>
        Smart.acknowledgeHandoff(s, s.session, id, context()),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
    }
  };
  const receipt = state.custodyReceipts.find(
    (r: any) => r.receiptId === batch.custodyReceiptId,
  );
  return (
    <Screen
      title={batch.reference}
      density="compact"
      footer={
        verified ? (
          <View style={{ alignItems: "flex-end" }}>
            <Button
              title="Confirm goods handed over"
              variant="studio"
              disabled={busy}
              onPress={() =>
                Alert.alert(
                  "Have you handed over these goods?",
                  "Check the courier and accepted quantities below. Confirm only after physically handing over the goods.",
                  [
                    { text: "Not yet", style: "cancel" },
                    {
                      text: "Confirm handover",
                      onPress: () => void acknowledge(),
                    },
                  ],
                )
              }
            />
          </View>
        ) : undefined
      }
    >
      <Card>
        <Heading>
          {done
            ? "Handover complete"
            : verified
              ? "Check before you confirm"
              : "Ready for ShopSure pickup"}
        </Heading>
        <Label>
          {done
            ? "ShopSure has received the recorded goods. Keep this receipt for your records."
            : verified
              ? "The courier has checked these items. Your confirmation completes the handover."
              : "Keep the goods ready. The assigned courier will scan the pickup code and check each item."}
        </Label>
        <Label meta>Pickup location: {batch.pickupLocation.origin}</Label>
      </Card>
      {error && <Notice message={error} retry={() => void acknowledge()} />}
      {!done && !verified && (
        <Card>
          <Heading>Pickup code</Heading>
          <PickupCode batch={batch} />
        </Card>
      )}
      {batch.verification && (
        <Card>
          <Label strong>Checked by {batch.verification.collectorName}</Label>
          <Label meta>
            {new Date(batch.verification.verifiedAt).toLocaleString("en-GB", {
              timeZone: "Africa/Harare",
            })}
          </Label>
        </Card>
      )}
      <Heading>
        {verified || done ? "Checked items" : "Items for pickup"}
      </Heading>
      {batch.collectionItems.map((item: any) => {
        const accepted = batch.verification?.acceptedItems.find(
          (a: any) => a.itemId === item.itemId,
        );
        const product = state.catalog.find((p) => p.id === item.productId);
        return (
          <Card key={item.itemId}>
            <Label strong>{product?.name || item.name || "Ordered item"}</Label>
            <Label meta>
              {item.size} / {item.color}
            </Label>
            <Label>
              Expected: {item.expectedQuantity}
              {accepted ? ` · Accepted: ${accepted.acceptedQuantity}` : ""}
            </Label>
            {accepted?.exceptionReason && (
              <Notice message={accepted.exceptionReason} />
            )}
          </Card>
        );
      })}
      {done && receipt && (
        <Card>
          <Heading>Handover receipt</Heading>
          <Label strong>
            Receipt {receipt.receiptId.slice(-8).toUpperCase()}
          </Label>
          <Label meta>
            The recorded handover is complete. Onward delivery updates appear in
            the customer’s order.
          </Label>
          <CopyCode value={receipt.receiptId} title="Copy receipt reference" />
        </Card>
      )}
      <Label meta>
        Local demo records. No real payment or delivery is claimed.
      </Label>
    </Screen>
  );
}
