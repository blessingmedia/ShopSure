import React, { useState } from "react";
import { Alert } from "react-native";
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
import { towns } from "@shopsure/core/data/config.js";
import { customerTracking } from "@shopsure/core/domain/smartHandoff.js";
import { useDemo, context } from "./state";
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
} from "./ui";
export function Bag() {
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
      title="Your bag"
      back={false}
      footer={
        lines.length ? (
          <>
            <Label strong>
              Subtotal {money(subtotalCents(lines, state.catalog))}
            </Label>
            <Label meta>
              Delivery is calculated at checkout. Listed prices include catalog
              discounts.
            </Label>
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
              <Photo name={p?.image || ""} height={160} />
              <Label strong>{p?.name || "Unavailable product"}</Label>
              <Label>
                {line.color} · {line.size} ·
                {money((p?.priceCents || 0) * line.qty)}
              </Label>
              <Row>
                <Button
                  title="−"
                  disabled={busy || line.qty <= 1}
                  variant="secondary"
                  onPress={() => void change(line.sku, line.qty - 1)}
                />
                <Label>Quantity {line.qty}</Label>
                <Button
                  title="+"
                  disabled={busy}
                  variant="secondary"
                  onPress={() => void change(line.sku, line.qty + 1)}
                />
              </Row>
              <Row>
                <Button
                  title="Edit size / color"
                  variant="secondary"
                  onPress={() =>
                    router.push(`/product/${line.id}?edit=${line.sku}`)
                  }
                />
                <Button
                  title="Remove"
                  variant="secondary"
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
              </Row>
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
    [error, setError] = useState("");
  if (!state) return null;
  const lines = basket(state),
    quote = quoteShipping(fulfillmentGroups(lines, state.catalog), town),
    subtotal = subtotalCents(lines, state.catalog);
  const place = async () => {
    try {
      const next = await mutate((s) =>
        checkout(s, town, method, address, context()),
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
          <Button
            title={
              busy
                ? "Saving demo order…"
                : "Place demo order · " + money(subtotal + quote.cents)
            }
            disabled={busy}
            onPress={() => void place()}
          />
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
                onPress={() => setTown(v)}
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
            <Label>
              Staffed demo collection: Kadoma or Gweru. Collection requires the
              customer credential and separate collector PIN.
            </Label>
          ) : (
            <Field
              label="Full demo address"
              value={address}
              onChangeText={setAddress}
              multiline
            />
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
    (o: any) => o.customerId === state.session?.id,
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
                      <Label>
                        Collection code: {p.collectionCredential.value}
                      </Label>
                      <Label>
                        Separate collector PIN:
                        {p.collectionCredential.holderAnswer}
                      </Label>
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
