import React, { useState } from "react";
import { Alert, View, Pressable, Text } from "react-native";
import { router } from "expo-router";
import { basket, setBasket, checkout } from "@shopsure/core/demo/native.js";
import {
  fulfillmentGroups,
  quoteShipping,
  subtotalCents,
} from "@shopsure/core/domain/commerce.js";
import { towns, centres } from "@shopsure/core/data/config.js";
import { demoAddressAreas } from "@shopsure/core/domain/delivery.js";
import { useDemo, context } from "./state";
import {
  Screen,
  Card,
  Label,
  Button,
  Field,
  Row,
  Photo,
  Notice,
  Empty,
  useMoney,
  useTokens,
  money as usdMoney,
} from "./ui";
import { IconAction } from "./catalog";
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
      {!!error && <Notice message={error} />}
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
            {!!error && <Notice message={error} />}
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
          {!!error && <Notice message={error} retry={() => void place()} />}
        </>
      )}
    </Screen>
  );
}
export { Orders } from "./customer-orders";
