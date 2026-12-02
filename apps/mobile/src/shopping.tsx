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
import { towns } from "@shopsure/core/data/config.js";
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
import { BagLine, CheckoutProgress, PriceRow, ReviewItem } from "./bag-ui";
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
  const {state,mutate,busy}=useDemo();
  const [town,setTown]=useState(()=>state?.preferences[state.session?.id||"guest"]?.town||"Gweru");
  const [method,setMethod]=useState("pickup"),[address,setAddress]=useState(""),[recipient,setRecipient]=useState(state?.session?.name||""),
    [phone,setPhone]=useState(""),[area,setArea]=useState(""),[error,setError]=useState(""),[review,setReview]=useState(false);
  if(!state)return null;
  if(!canShop(state))return <CustomerAccess intent={{next:"checkout"}}/>;
  const lines=basket(state),quote=quoteShipping(fulfillmentGroups(lines,state.catalog),town),subtotal=subtotalCents(lines,state.catalog);
  const invalid=validateCart(lines,state.catalog.filter(p=>p.status==="Published")).length>0;
  const ready=!!lines.length&&!invalid&&!quote.error&&!!recipient.trim()&&!!phone.trim()&&(method==="pickup"||!!area&&!!address.trim());
  async function place(){
    if(!ready||!review||busy)return;
    try{
      const next=await mutate(s=>checkout(s,town,method,{name:recipient,phone,street:address,area},context()));
      router.replace(`/orders?confirmed=${next.orders[0].id}`);
    }catch(e){setError((e as Error).message);}
  }
  return <Screen title="Checkout" density="compact" footer={lines.length?<>
    {review?<PriceRow label="Total" value={usdMoney(subtotal+quote.cents)} total/>:<PriceRow label="Subtotal" value={usdMoney(subtotal)}/>}
    {!!error&&<Notice message={error}/>}
    <Button title={busy?"Confirming…":review?"Confirm order":"Review quote"} shape="pill" pending={busy} disabled={!ready}
      onPress={()=>{if(review)void place();else{setError("");setReview(true);}}}/>
    {review&&<Button title="Edit details" variant="outline" disabled={busy} onPress={()=>{setReview(false);setError("");}}/>}
  </>:undefined}>
    {!lines.length?<Empty title="Your shopping bag is empty"/>:<>
      <CheckoutProgress step={review?2:1}/>
      {invalid&&<Notice message="Review unavailable items in your bag before continuing."/>}
      {review?<Card spacing="compact">
        <Label strong>Delivery details</Label><Label>{recipient}</Label><Label>{phone}</Label>
        <Label>{method==="pickup"?"Collection in "+town:address+", "+(demoAddressAreas[town]?.find(zone=>zone.id===area)?.label||area)+", "+town}</Label>
      </Card>:<>
        <Card spacing="compact"><Label strong>Delivery destination</Label><Row>{towns.map((value:string)=><Button key={value} title={value} selected={value===town} variant={value===town?"primary":"outline"} onPress={()=>{setTown(value);setArea("");}}/>)}</Row></Card>
        <Card spacing="compact"><Label strong>Receive your order</Label><View style={{flexDirection:"row",gap:8}}>
          <View style={{flex:1}}><Button title="Collection" selected={method==="pickup"} variant={method==="pickup"?"primary":"outline"} onPress={()=>setMethod("pickup")}/></View>
          <View style={{flex:1}}><Button title="Home delivery" selected={method==="home"} variant={method==="home"?"primary":"outline"} onPress={()=>setMethod("home")}/></View>
        </View>{method==="pickup"&&<Label>Collection in {town}</Label>}</Card>
        <Card spacing="compact"><Label strong>Contact details</Label><Field label="Recipient name" value={recipient} onChangeText={setRecipient}/><Field label="Contact phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad"/></Card>
        {method==="home"&&<Card spacing="compact"><Label strong>Shipping address</Label><Label meta>Area or suburb</Label><Row>{(demoAddressAreas[town]||[]).map(zone=><Button key={zone.id} title={zone.label} variant={area===zone.id?"primary":"outline"} onPress={()=>setArea(zone.id)}/>)}</Row><Field label="Street address" value={address} onChangeText={setAddress} multiline/></Card>}
      </>}
      <Card spacing="compact"><Label strong>Order summary</Label>
        {lines.map((line:any)=>{const product=state.catalog.find(p=>p.id===line.id);return <ReviewItem key={line.sku} name={product?.name||"Unavailable item"} photo={product?.image} variant={[line.size,line.color,"Qty "+line.qty].filter(Boolean).join(" · ")} amount={product?usdMoney(product.priceCents*line.qty):"Unavailable"}/>;})}
        {quote.error?<Notice message="Shipping is unavailable for this destination."/>:<><PriceRow label="Items" value={usdMoney(subtotal)}/><PriceRow label="Shipping" value={usdMoney(quote.cents)}/>{!review&&<PriceRow label="Total" value={usdMoney(subtotal+quote.cents)} total/>}</>}
      </Card>
      <Label meta>No payment will be taken.</Label>
    </>}
  </Screen>;
}
export { Orders } from "./customer-orders";
