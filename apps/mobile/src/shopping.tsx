import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { basket, setBasket, checkout } from "@shopsure/core/demo/native.js";
import {
  fulfillmentGroups,
  quoteShipping,
  subtotalCents,
  validateCart,
} from "@shopsure/core/domain/commerce.js";
import { towns, centres } from "@shopsure/core/data/config.js";
import { demoAddressAreas } from "@shopsure/core/domain/delivery.js";
import { usdMoney } from "./display-money";
import { useDemo, context } from "./state";
import {
  Screen,
  Card,
  Label,
  Button,
  Field,
  Row,
  Notice,
  Empty,
  useMoney,
} from "./ui";
import { BagLine, PriceRow } from "./bag-ui";
import { CurrencyNote, CurrencySwitch } from "./currency";
import { canShop, customerAction, CustomerAccess } from "./customer-access";
import { EmptyBag } from "./empty-bag";
export function Bag() {
  const { money, moneyLines } = useMoney();
  const { state, mutate, busy } = useDemo(),
    [error, setError] = useState("");
  if (!state) return null;
  const lines = basket(state);
  const invalid = validateCart(lines,state.catalog).length > 0 || lines.some((line: {id:string})=>state.catalog.find(p=>p.id===line.id)?.status!=="Published");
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
  return <Screen title={`My bag (${lines.reduce((count:number,line:{qty:number})=>count+line.qty,0)})`} back={false} density="compact"
    footer={lines.length ? <>
      <PriceRow label="Subtotal" value={moneyLines(lines.map((line:{id:string;qty:number})=>({unit_minor:state.catalog.find(p=>p.id===line.id)?.priceCents||0,quantity:line.qty})))} total/>
      <Label meta>Shipping calculated at checkout</Label>
      <CurrencyNote/>
      <Button title="Continue to checkout" shape="pill" icon="arrow-forward" disabled={busy||invalid} onPress={()=>customerAction(state,{next:"checkout"})}/>
    </> : undefined}>
    {!!error && <Notice message={error}/>}
    {!lines.length?<EmptyBag/>:<>
      <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}><Label strong>Your items</Label><CurrencySwitch/></View>
      {invalid && <Notice message="Review unavailable items before checking out."/>}
      {lines.map((line:any)=>{
        const p=state.catalog.find(p=>p.id===line.id);
        const v=p?.variants.find(v=>v.sku===line.sku);
        const available=!!p && p.status==="Published" && !!v && !v.stockHold && v.stock>=line.qty;
        const canReduce=!!p && p.status==="Published" && !!v && !v.stockHold && v.stock>=line.qty-1;
        const edit=()=>router.push(`/product/${line.id}?edit=${line.sku}`);
        return <BagLine key={line.sku} name={p?.name||"Unavailable product"} photo={p?.image}
          variant={[line.color,line.size].filter(Boolean).join(" · ")}
          amount={p?moneyLines([{unit_minor:p.priceCents,quantity:line.qty}]):undefined}
          unit={p&&line.qty>1?money(p.priceCents):undefined} quantity={line.qty}
          unavailable={!available?"Unavailable quantity. Edit or remove this item.":undefined}
          disabled={busy} canIncrease={available && !!v && v.stock>line.qty}
          onDecrease={()=>{if(canReduce)void change(line.sku,line.qty-1);else setError("Edit or remove this unavailable item.");}}
          onIncrease={()=>void change(line.sku,line.qty+1)}
          onEdit={p?.status==="Published"?edit:undefined} onOpen={p?.status==="Published"?()=>router.push(`/product/${line.id}`):undefined}
          onRemove={()=>void mutate(s=>setBasket(s,basket(s).filter((l:any)=>l.sku!==line.sku))).catch(e=>setError(e.message))}/>;
      })}
    </>}
  </Screen>;
}
export function Checkout() {
  const money = usdMoney;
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
            <Label meta>Practice checkout · no payment collected. Order currency: USD.</Label>
            <Button
              title={
                busy
                  ? "Saving demo order…"
                  : "Place demo order · " + usdMoney(subtotal + quote.cents)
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
