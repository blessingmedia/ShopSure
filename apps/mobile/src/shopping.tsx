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
import { customerTracking } from "@shopsure/core/domain/smartHandoff.js";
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
  money,
  CopyCode,
  useTokens,
} from "./ui";
import { IconAction } from "./catalog";
export function Bag() {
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
            <Button
              title="Continue to checkout"
              onPress={() =>
                router.push(state.session ? "/checkout" : "/auth?next=checkout")
              }
            />
          </>
        ) : undefined
      }
    >
      {error && <Notice message={error} />}
      {!lines.length ? (
        <Empty title="Your bag is waiting" />
      ) : (
        lines.map((line: any) => {
          const p = state.catalog.find((p) => p.id === line.id);
          return (
            <Card key={line.sku}>
              <View style={{ flexDirection: "row", gap: 16 }}>
                <View style={{ width: 96 }}>
                  <Photo
                    name={p?.image || ""}
                    height={124}
                    fit="contain"
                    label={p?.name || "Unavailable product"}
                  />
                </View>
                <View style={{ flex: 1, gap: 8 }}>
                  <Label strong>{p?.name || "Unavailable product"}</Label>
                  <Label meta>{`${line.color} · ${line.size}`}</Label>
                  <Label strong>{money(p?.priceCents || 0)} each</Label>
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
                      }}
                    >
                      Edit size / color
                    </Text>
                  </Pressable>
                </View>
              </View>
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
                  <Label>Quantity {line.qty}</Label>
                  <Button
                    title="+"
                    accessibilityLabel="Increase quantity"
                    disabled={busy}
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
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <Label meta>Item total</Label>
                <Label strong>{money((p?.priceCents || 0) * line.qty)}</Label>
              </View>
            </Card>
          );
        })
      )}
    </Screen>
  );
}
export function Checkout() {
  const { state, mutate, busy } = useDemo(),
    [town, setTown] = useState("Gweru"),
    [method, setMethod] = useState("pickup"),
    [address, setAddress] = useState(""),
    [recipient, setRecipient] = useState(state?.session?.name || ""),
    [phone, setPhone] = useState(""),
    [area, setArea] = useState(""),
    [error, setError] = useState("");
  if (!state) return null;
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
          <Label>Signed in as {state.session?.name || "Guest"}</Label>
          {!state.session && (
            <Button
              title="Sign in"
              onPress={() => router.push("/auth?next=checkout")}
            />
          )}
          <Heading>Destination</Heading>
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
              <Label>
                Collection requires the customer credential and separate
                collector PIN after centre receiving.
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
          <Card>
            <Heading>Review order</Heading>
            {lines.map((l: any) => (
              <Label key={l.sku}>
                {state.catalog.find((p) => p.id === l.id)?.name} · {l.size} /
                {l.color} × {l.qty}
              </Label>
            ))}
            <Label>Items {money(subtotal)}</Label>
            {quote.error ? (
              <Notice message={quote.error} />
            ) : (
              <>
                <Label>Estimated delivery {money(quote.cents)}</Label>
                {quote.groups.map((g: any) => (
                  <Label meta key={g.key}>
                    {g.origin} → {town}: {g.distanceKm} configured km
                  </Label>
                ))}
              </>
            )}
            <Label strong>
              Estimated total {money(subtotal + quote.cents)}
            </Label>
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
  const { state } = useDemo(),
    { confirmed } = useLocalSearchParams();
  if (!state) return null;
  const orders = state.orders.filter(
    (o: any) => state.session && o.customerId === state.session.id,
  );
  return (
    <Screen title="Orders & tracking">
      {confirmed && (
        <Card>
          <Heading>Demo order placed</Heading>
          <Label>No money was processed. Your items have been reserved.</Label>
        </Card>
      )}
      {!orders.length ? (
        <Empty title="No orders yet" />
      ) : (
        orders.map((o: any) => (
          <Card key={o.id}>
            <Label strong>{o.id}</Label>
            <Label>
              {o.smartHandoff
                ? customerTracking(state, o).status || o.status
                : o.status}
            </Label>
            <Label>
              {money(o.totalCents || 0)} ·
              {o.method === "pickup" ? "Collection" : "Home delivery"} ·
              {o.town || o.destination}
            </Label>
            {o.lines.map((l: any) => (
              <Label meta key={l.sku}>
                {l.name} · {l.size} / {l.color} × {l.qty}
              </Label>
            ))}
            {o.events?.map((e: any, i: number) => (
              <Label meta key={i}>
                {e.status} · {new Date(e.at).toLocaleString()}
              </Label>
            ))}
            {state.parcels
              .filter((p: any) => p.orderId === o.id)
              .map((p: any) => (
                <Card key={p.parcelId}>
                  <Label strong>
                    {p.parcelId} · {p.collectStatus || p.status}
                  </Label>
                  {p.collectStatus === "READY" && (
                    <>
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
                        Show your code to assigned centre staff and provide your
                        PIN. Verification precedes physical release.
                      </Label>
                    </>
                  )}
                  {p.releaseReceiptId && (
                    <Label>Release receipt: {p.releaseReceiptId}</Label>
                  )}
                </Card>
              ))}
          </Card>
        ))
      )}
    </Screen>
  );
}
