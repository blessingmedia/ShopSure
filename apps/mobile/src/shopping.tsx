import React, { useState } from "react";
import { Alert, View, Pressable, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  basket,
  setBasket,
  checkout,
  owner,
} from "@shopsure/core/demo/native.js";
import {
  fulfillmentGroups,
  quoteShipping,
  subtotalCents,
} from "@shopsure/core/domain/commerce.js";
import { towns, centres } from "@shopsure/core/data/config.js";
import { demoAddressAreas } from "@shopsure/core/domain/delivery.js";
import {
  customerTracking,
  cancelSmartOrder,
} from "@shopsure/core/domain/smartHandoff.js";
import { canCancelDemoOrder } from "@shopsure/core/domain/orderState.js";
import { useDemo, context } from "./state";
import { CredentialQR } from "./qr";
import {
  Screen,
  Card,
  Heading,
  Label,
  Button,
  Field,
  Row,
  Photo,
  Notice,
  Empty,
  useMoney,
  CopyCode,
  useTokens,
  money as usdMoney,
} from "./ui";
import { IconAction } from "./catalog";
import Ionicons from "@expo/vector-icons/Ionicons";
import { canShop, customerAction, CustomerAccess } from "./customer-access";
import { CurrencyNote } from "./currency";
import { EmptyBag } from "./empty-bag";
export function Bag() {
  const { money } = useMoney();
  const t = useTokens();
  const { state, mutate, busy } = useDemo(),
    [error, setError] = useState("");
  if (!state) return null;
  const lines = basket(state);
  const change = async (sku: string, qty: number) => {
    try {
      await mutate((s) => {
        const line = basket(s).find((l: any) => l.sku === sku),
          v = s.catalog
            .find((p) => p.id === line.id)
            ?.variants.find((v) => v.sku === sku);
        if (
          !Number.isInteger(qty) ||
          qty < 1 ||
          !v ||
          v.stockHold ||
          qty > v.stock
        )
          throw Error("Quantity exceeds available stock.");
        return setBasket(
          s,
          basket(s).map((l: any) => (l.sku === sku ? { ...l, qty } : l)),
        );
      });
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Screen
      title={`My bag (${lines.reduce((count: number, line: any) => count + line.qty, 0)})`}
      back={false}
      footer={
        lines.length ? (
          <>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Label>Subtotal</Label>
              <Label strong>{money(subtotalCents(lines, state.catalog))}</Label>
            </View>
            <Label meta>Delivery calculated at checkout.</Label>
            <CurrencyNote />
            <Button
              title="Continue to checkout"
              onPress={() => customerAction(state, { next: "checkout" })}
            />
          </>
        ) : undefined
      }
    >
      {error && <Notice message={error} />}
      {!lines.length ? (
        <EmptyBag />
      ) : (
        lines.map((line: any) => {
          const p = state.catalog.find((p) => p.id === line.id);
          return (
            <Card key={line.sku}>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ width: 72 }}>
                  <Photo
                    name={p?.image || ""}
                    height={96}
                    fit="contain"
                    label={p?.name || "Unavailable product"}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Label strong>{p?.name || "Unavailable product"}</Label>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Edit size / color"
                    onPress={() =>
                      router.push(`/product/${line.id}?edit=${line.sku}`)
                    }
                    style={{ minHeight: 44, justifyContent: "center" }}
                  >
                    <Text
                      style={{
                        fontSize: 14,
                        color: t.primary,
                        fontWeight: "600",
                        fontFamily: "Inter-SemiBold",
                      }}
                    >
                      {line.color} · {line.size} · Edit
                    </Text>
                  </Pressable>
                  <Row>
                    <Label strong>
                      {money((p?.priceCents || 0) * line.qty)}
                    </Label>
                    <Label meta>
                      {line.qty > 1
                        ? `${money(p?.priceCents || 0)} each`
                        : "each"}
                    </Label>
                  </Row>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <Row>
                      <Button
                        title="−"
                        accessibilityLabel="Decrease quantity"
                        disabled={busy || line.qty <= 1}
                        variant="secondary"
                        onPress={() => void change(line.sku, line.qty - 1)}
                      />
                      <Text
                        accessibilityLabel={`Quantity ${line.qty}`}
                        style={{
                          fontSize: 14,
                          color: t.foreground,
                          fontFamily: "Inter-Medium",
                        }}
                      >
                        {line.qty}
                      </Text>
                      <Button
                        title="+"
                        accessibilityLabel="Increase quantity"
                        disabled={
                          busy ||
                          !p?.variants.some(
                            (v) =>
                              v.sku === line.sku &&
                              !v.stockHold &&
                              v.stock > line.qty,
                          )
                        }
                        variant="secondary"
                        onPress={() => void change(line.sku, line.qty + 1)}
                      />
                    </Row>
                    <IconAction
                      name="trash-outline"
                      label="Remove"
                      onPress={() =>
                        Alert.alert(
                          "Remove item?",
                          "This removes the selected variant from your bag.",
                          [
                            { text: "Keep", style: "cancel" },
                            {
                              text: "Remove",
                              style: "destructive",
                              onPress: () =>
                                void mutate((s) =>
                                  setBasket(
                                    s,
                                    basket(s).filter(
                                      (l: any) => l.sku !== line.sku,
                                    ),
                                  ),
                                ).catch((e) => setError(e.message)),
                            },
                          ],
                        )
                      }
                    />
                  </View>
                </View>
              </View>
            </Card>
          );
        })
      )}
    </Screen>
  );
}
export function Checkout() {
  const { money, currency } = useMoney();
  const { state, mutate, busy } = useDemo(),
    [town, setTown] = useState("Gweru"),
    [method, setMethod] = useState("pickup"),
    [address, setAddress] = useState(""),
    [recipient, setRecipient] = useState(state?.session?.name || ""),
    [phone, setPhone] = useState(""),
    [area, setArea] = useState(""),
    [error, setError] = useState("");
  if (!state) return null;
  if (!canShop(state)) return <CustomerAccess intent={{ next: "checkout" }} />;
  const lines = basket(state),
    quote = quoteShipping(fulfillmentGroups(lines, state.catalog), town),
    subtotal = subtotalCents(lines, state.catalog);
  const place = async () => {
    try {
      const next = await mutate((s) =>
        checkout(
          s,
          town,
          method,
          { name: recipient, phone, street: address, area },
          context(),
        ),
      );
      router.replace(`/orders?confirmed=${next.orders[0].id}`);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Screen
      title="Checkout"
      footer={
        lines.length ? (
          <>
            {error && <Notice message={error} />}
            <Label meta>Demo checkout · no payment collected.</Label>
            <CurrencyNote />
            {currency !== "USD" && (
              <Label meta>
                USD order total: {usdMoney(subtotal + quote.cents)}
              </Label>
            )}
            <Button
              title={
                busy
                  ? "Saving demo order…"
                  : "Place demo order · " + money(subtotal + quote.cents)
              }
              disabled={busy}
              onPress={() => void place()}
            />
          </>
        ) : undefined
      }
    >
      {!lines.length ? (
        <Empty title="Your shopping bag is empty" />
      ) : (
        <>
          <Label meta>Shopping as {state.session?.name || "Guest"}</Label>
          {!state.session && (
            <Button
              title="Sign in"
              onPress={() => router.push("/auth?next=checkout")}
            />
          )}
          <Card>
            <Label strong>1 · Delivery destination</Label>
            <Row>
              {towns.map((v: string) => (
                <Button
                  key={v}
                  title={v}
                  variant={v === town ? "primary" : "secondary"}
                  onPress={() => {
                    setTown(v);
                    setArea("");
                  }}
                />
              ))}
            </Row>
          </Card>
          <Card>
            <Label strong>2 · Receive your order</Label>
            <Row>
              <Button
                title="Collection"
                variant={method === "pickup" ? "primary" : "secondary"}
                onPress={() => setMethod("pickup")}
              />
              <Button
                title="Home delivery"
                variant={method === "home" ? "primary" : "secondary"}
                onPress={() => setMethod("home")}
              />
            </Row>
            {method === "pickup" ? (
              <>
                <Label>{centres.find((c) => c.town === town)?.name}</Label>
                <Label meta>
                  {centres.find((c) => c.town === town)?.address}
                </Label>
                <Label meta>
                  Bring your collection code and separate PIN when your order is
                  ready.
                </Label>
              </>
            ) : (
              <>
                <Field
                  label="Recipient name"
                  value={recipient}
                  onChangeText={setRecipient}
                />
                <Field
                  label="Demo phone number"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
                <Label strong>Supported demo service area</Label>
                {demoAddressAreas[town].map((zone) => (
                  <Button
                    key={zone.id}
                    title={zone.label}
                    variant={area === zone.id ? "primary" : "secondary"}
                    onPress={() => setArea(zone.id)}
                  />
                ))}
                <Field
                  label="Full demo address"
                  value={address}
                  onChangeText={setAddress}
                  multiline
                />
              </>
            )}
          </Card>
          <Card>
            <Label strong>3 · Review your order</Label>
            {lines.map((l: any) => (
              <Label key={l.sku}>
                {state.catalog.find((p) => p.id === l.id)?.name} · {l.size} /
                {l.color} × {l.qty}
              </Label>
            ))}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Label>Items</Label>
              <Label>{money(subtotal)}</Label>
            </View>
            {quote.error ? (
              <Notice message={quote.error} />
            ) : (
              <>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <Label>Demo shipping quote</Label>
                  <Label>{money(quote.cents)}</Label>
                </View>
                {quote.groups.map((g: any) => (
                  <Label meta key={g.key}>
                    {g.origin} → {town}: {g.distanceKm} configured km
                  </Label>
                ))}
              </>
            )}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Label strong>Total</Label>
              <Label strong>{money(subtotal + quote.cents)}</Label>
            </View>
          </Card>
          <Label meta>
            Pilot estimate: approximately US$0.029/km per fulfillment group. No
            real payment is collected. Home delivery coverage remains
            illustrative.
          </Label>
          {error && <Notice message={error} retry={() => void place()} />}
        </>
      )}
    </Screen>
  );
}
export function Orders() {
  const { money } = useMoney();
  const t = useTokens();
  const { state, mutate, busy } = useDemo(),
    { confirmed, id } = useLocalSearchParams<{
      confirmed?: string;
      id?: string;
    }>();
  const [error, setError] = useState("");
  if (!state) return null;
  if (!canShop(state)) return <CustomerAccess intent={{ next: "orders" }} />;
  const orders = state.orders.filter(
    (o: any) =>
      state.session &&
      o.customerId === state.session.id &&
      (!id || o.id === id) &&
      (!confirmed || o.id === confirmed),
  );
  return (
    <Screen title={id || confirmed ? "Order details" : "My Orders"}>
      {error && <Notice message={error} />}
      {confirmed && orders.length > 0 && (
        <Card>
          <Heading>Demo order placed</Heading>
          <Label>No money was processed. Your items have been reserved.</Label>
        </Card>
      )}
      {!orders.length ? (
        <Empty
          title={
            id || confirmed ? "This order is unavailable" : "No orders yet"
          }
        />
      ) : (
        orders.map((o: any) =>
          id || confirmed ? (
            <Card key={o.id}>
              <Label meta>{o.id}</Label>
              <CopyCode value={o.id} title="Copy order reference" />
              <Label strong>
                {o.smartHandoff
                  ? customerTracking(state, o).status || o.status
                  : o.status}
              </Label>
              <Label>{`${money(o.totalCents || 0)} · ${o.method === "pickup" ? "Collection" : "Home delivery"} · ${o.town || o.destination}`}</Label>
              {o.lines.map((l: any) => (
                <Label meta key={l.sku}>
                  {l.name} · {l.size} / {l.color} × {l.qty}
                </Label>
              ))}
              {o.smartHandoff &&
                customerTracking(state, o).groups.map((group: any) => (
                  <View key={group.groupId} style={{ gap: 4 }}>
                    <Label strong>{group.label}</Label>
                    <Label>{group.status}</Label>
                  </View>
                ))}
              <View style={{ gap: 16 }}>
                {o.events?.map((e: any, i: number) => (
                  <View
                    key={`${e.at}-${i}`}
                    style={{
                      flexDirection: "row",
                      gap: 12,
                      alignItems: "flex-start",
                    }}
                  >
                    <Ionicons
                      name={
                        i === o.events.length - 1
                          ? "radio-button-on"
                          : "checkmark-circle-outline"
                      }
                      size={21}
                      color={i === o.events.length - 1 ? t.primary : t.muted}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Label strong={i === o.events.length - 1}>
                        {e.status}
                      </Label>
                      <Label meta>{new Date(e.at).toLocaleString()}</Label>
                    </View>
                  </View>
                ))}
              </View>
              {state.parcels
                .filter((p: any) => p.orderId === o.id)
                .map((p: any) => (
                  <View key={p.parcelId} style={{ gap: 12 }}>
                    <Label meta>Parcel {p.parcelId}</Label>
                    {p.collectStatus === "READY" && (
                      <>
                        <Label strong>Ready for collection</Label>
                        <CredentialQR
                          value={p.collectionCredential.value}
                          label="Customer collection QR"
                        />
                        <Label>
                          Collection code: {p.collectionCredential.value}
                        </Label>
                        <CopyCode value={p.collectionCredential.value} />
                        <Label>
                          Separate collector PIN:
                          {p.collectionCredential.holderAnswer}
                        </Label>
                        <CopyCode
                          title="Copy collector PIN"
                          value={p.collectionCredential.holderAnswer}
                        />
                        <Label meta>
                          Show your code to assigned centre staff and provide
                          your PIN. Verification precedes physical release.
                        </Label>
                      </>
                    )}
                    {p.releaseReceiptId && (
                      <View style={{ gap: 8 }}>
                        <Label strong>Collection receipt</Label>
                        <Label>{p.releaseReceiptId}</Label>
                        <Label meta>
                          {p.releasedAt
                            ? new Date(p.releasedAt).toLocaleString()
                            : "Release recorded by the collection centre."}
                        </Label>
                      </View>
                    )}
                  </View>
                ))}
              <Button
                title="Report an issue"
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: "/support",
                    params: { orderId: o.id },
                  })
                }
              />
              {o.smartHandoff && canCancelDemoOrder(o) && (
                <Button
                  title="Cancel demo order"
                  variant="secondary"
                  disabled={busy}
                  onPress={() =>
                    Alert.alert(
                      "Cancel this demo order?",
                      "Reserved stock will be released. No real payment or refund is processed.",
                      [
                        { text: "Keep order", style: "cancel" },
                        {
                          text: "Cancel order",
                          style: "destructive",
                          onPress: () =>
                            void mutate((s) =>
                              cancelSmartOrder(s, s.session, o.id, context()),
                            ).catch((e) => setError(e.message)),
                        },
                      ],
                    )
                  }
                />
              )}
            </Card>
          ) : (
            <Card key={o.id}>
              <Label meta>{o.id}</Label>
              <Label strong>{o.status}</Label>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ width: 72 }}>
                  <Photo
                    name={
                      state.catalog.find((p) => p.id === o.lines[0]?.id)
                        ?.image || ""
                    }
                    height={86}
                    fit="contain"
                  />
                </View>
                <View style={{ flex: 1, gap: 8 }}>
                  <Label>{o.lines[0]?.name || "Your order"}</Label>
                  <Label strong>{money(o.totalCents || 0)}</Label>
                  <Label meta>
                    {o.method === "pickup" ? "Collection" : "Home delivery"} ·{" "}
                    {o.town || o.destination}
                  </Label>
                </View>
              </View>
              <Button
                title="Track order"
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: "/order/[id]", params: { id: o.id } })
                }
              />
            </Card>
          ),
        )
      )}
    </Screen>
  );
}
