import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { useMoney } from "./ui";
import { CheckoutProgress, PriceRow, ReviewItem } from "./bag-ui";
import { apiOrigin } from "./live-api";
import { readDeliveryTown } from "./delivery-preference";
import { recordedMoney, type DisplayCurrency } from "./display-money";
import { type CheckoutPreview, useLiveShop } from "./live-shop";
import {
  Button,
  Card,
  Field,
  Heading,
  Label,
  Notice,
  Row,
  Screen,
  Skeleton,
} from "./ui";

type Contact = { recipient: string; phone: string; email?: string };
type Details = Contact &
  (
    | { method: "pickup"; collection?: { id: string; city: string } }
    | {
        method: "delivery";
        address: { street: string; area: string; town: string };
      }
  );
type Price = {
  currency: DisplayCurrency;
  recipient: Details;
  pickup_site: (CheckoutPreview["pickup_site"] & { city?: string }) | null;
  items: (CheckoutPreview["items"][number] & { line_minor?: number })[];
  rate_version?: string;
  effective_rate?: string;
  subtotal_minor: number;
  shipping_minor: number;
  delivery_distance_m?: number;
  total_minor: number;
};
type Quote = Price & {
  quote_id: string;
  expires_at: number;
  quote_signature: string;
  checkout_group?: string;
};
type Receipt = Price & { id: string };
type CollectionCentre = { id: string; name: string; city: string; shipping_minor: number; distance_m: number | null };
type CollectionOptions = { cities: string[]; centres: CollectionCentre[] };

const formatKilometres = new Intl.NumberFormat("en-ZW", { maximumFractionDigits: 3 });

const messages: Record<string, string> = {
  invalid_input: "Check the recipient, contact and delivery details.",
  pilot_delivery_unavailable:
    "Delivery is unavailable for that town. Choose collection or check the town.",
  collection_only: "Choose delivery to a collection centre for this order.",
  collection_centre_required: "Choose a city and collection centre.",
  collection_centre_unavailable: "This centre is no longer available for your order. Choose another collection centre.",
  pilot_quote_expired: "Your quote expired. Request a new quote and review the updated total.",
  pilot_quote_changed:
    "Your order details or price changed. Request a new quote and review it before confirming.",
  variant_unavailable:
    "An item is no longer available. Return to your Bag to review it.",
  cart_empty: "Your Bag is empty.",
  pilot_zwg_unavailable: "ZiG quotation is unavailable. Choose USD and request a fresh quote.",
  pilot_zwg_amount_out_of_range: "This amount cannot be quoted in ZiG. Choose USD and request a fresh quote.",
};

export function LivePilotCheckout({ preview, onSelectGroup }: {
  preview: CheckoutPreview;
  onSelectGroup?: () => void;
}) {
  const { currency, quoteAvailable, refresh } = useMoney();
  const [chosenCurrency, setChosenCurrency] = useState<DisplayCurrency | null>(null);
  const quoteCurrency = chosenCurrency ?? (quoteAvailable ? currency : "USD");
  const { sendPilotCheckout, requestWithSession, refreshBag, catalogue, deliveryPreferencesEnabled, deliveryPreferences } = useLiveShop()!;
  const collectionOnly = preview.collection_only === true;
  function photoFor(variantId:string){const key=preview.items.find(item=>item.variant_id===variantId)?.image_key ?? catalogue.value?.find(p=>p.variants.some(v=>v.id===variantId))?.image_key;return key&&apiOrigin?new URL("/media/"+encodeURIComponent(key)+"/thumb",apiOrigin).href:undefined;}
  const [method, setMethod] = useState<Details["method"]>("pickup");
  const [recipient, setRecipient] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [street, setStreet] = useState("");
  const [area, setArea] = useState("");
  const [town, setTown] = useState("");
  const [centre, setCentre] = useState("");
  const [collectionOptions, setCollectionOptions] = useState<CollectionOptions>();
  const [loadedTown, setLoadedTown] = useState<string>();
  const [optionError, setOptionError] = useState("");
  const [optionAttempt, retryOptions] = useState(0);
  const collectionReader = useRef(requestWithSession);
  collectionReader.current = requestWithSession;
  const [quote, setQuote] = useState<Quote>();
  const [receipt, setReceipt] = useState<Receipt>();
  const [pending, setPending] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [previousTotal,setPreviousTotal]=useState<{minor:number;currency:DisplayCurrency}>();
  const [reconfirm,setReconfirm]=useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const townEdited = useRef(false);
  useEffect(() => {
    if (deliveryPreferencesEnabled) {
      if (!townEdited.current && deliveryPreferences.value) setTown(deliveryPreferences.value.delivery_town ?? "");
      return;
    }
    let active = true;
    void readDeliveryTown().then(value=>{if(active&&!townEdited.current&&value)setTown(value);}).catch(()=>{});
    return ()=>{active=false;};
  }, [deliveryPreferencesEnabled, deliveryPreferences.value]);

  useEffect(() => {
    if (!collectionOnly) return;
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (town) query.set("city", town);
    if (preview.checkout_group) query.set("checkout_group", preview.checkout_group);
    setOptionError("");
    setLoadedTown(undefined);
    void collectionReader.current<CollectionOptions>(
      "/api/checkout/pilot/collection-options?" + query.toString(), "GET", undefined, { signal: controller.signal },
    ).then((result) => {
      if (controller.signal.aborted) return;
      setCollectionOptions(result);
      setLoadedTown(town);
      setCentre((current) => result.centres.some(({ id }) => id === current) ? current : "");
    }).catch(() => {
      if (!controller.signal.aborted) setOptionError("Collection centres could not be loaded.");
    });
    return () => controller.abort();
  }, [collectionOnly, town, optionAttempt, preview.checkout_group]);

  const selectedCentre = loadedTown === town ? collectionOptions?.centres.find(({ id }) => id === centre) : undefined;

  async function submit() {
    if (lock.current || receipt || (!quote && collectionOnly && !selectedCentre)) return;
    lock.current = true;
    setPending(true);
    setError("");
    try {
      if (quote) {
        const {
          recipient: details,
          quote_id,
          expires_at,
          quote_signature,
          checkout_group,
        } = quote;
        setReceipt(
          await sendPilotCheckout<Receipt>("confirm", {
            details,
            quote_id,
            expires_at,
            quote_signature,
            idempotency_key: quote_id,
            ...(checkout_group && { checkout_group }),
          }),
        );
        setUnknown(false);
        void refreshBag();
      } else {
        const contact = {
          recipient,
          phone,
          ...(email.trim() && { email: email.trim() }),
        };
        const details: Details =
          collectionOnly && selectedCentre ? { ...contact, method: "pickup", collection: { id: selectedCentre.id, city: selectedCentre.city } }
            : method === "pickup"
            ? { ...contact, method }
            : { ...contact, method, address: { street, area, town } };
        const result = await sendPilotCheckout<Quote>("quote",
          quoteCurrency === "ZWG" || preview.checkout_group
            ? { details, ...(quoteCurrency === "ZWG" && { currency: "ZWG" }), ...(preview.checkout_group && { checkout_group: preview.checkout_group }) }
            : details,
        );
        if (result.currency !== quoteCurrency) throw Error("Unexpected quote currency");
        if (result.checkout_group !== preview.checkout_group) throw Error("Unexpected checkout group");
        setQuote(result);
      }
    } catch (failure) {
      const apiFailure = failure instanceof ApiFailure ? failure : undefined;
      const outcomeUnknown =
        !!quote &&
        (!apiFailure ||
          apiFailure.outcomeUnknown ||
          (apiFailure.status ?? 0) >= 500);
      setUnknown(outcomeUnknown);
      if (!outcomeUnknown && ["pilot_zwg_unavailable", "pilot_zwg_amount_out_of_range"].includes(apiFailure?.code ?? "")) {
        if(quote){setPreviousTotal({minor:quote.total_minor,currency:quote.currency});setReconfirm(true);}
        setChosenCurrency("USD");
        setQuote(undefined);
        void refresh(true);
      }
      if (
        !outcomeUnknown &&
        ["pilot_quote_expired", "pilot_quote_changed", "collection_centre_unavailable"].includes(
          apiFailure?.code ?? "",
        )
      )
        { if(quote){setPreviousTotal({minor:quote.total_minor,currency:quote.currency});setReconfirm(true);} setChosenCurrency(quote?.currency ?? quoteCurrency); setQuote(undefined); void refresh(true); }
      if (!outcomeUnknown && apiFailure?.code === "collection_centre_unavailable") {
        setCentre("");
        retryOptions((attempt) => attempt + 1);
      }
      setError(
        outcomeUnknown
          ? "Order confirmation could not be checked. Retry to check the same order or view your orders."
          : (messages[apiFailure?.code ?? ""] ??
              "Checkout could not be completed. Please retry."),
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  const canQuote =
    recipient.trim() &&
    phone.trim() &&
    (collectionOnly ? !!selectedCentre && !optionError : method === "pickup" || (street.trim() && area.trim() && town.trim()));
  const review = receipt ?? quote;
  const action = receipt ? "View order" : unknown ? "Retry confirmation" : quote ? "Confirm order" : "Review quote";
  return <Screen title={receipt?"Order confirmed":"Checkout"} density="compact"
    footer={<>
      {review && <PriceRow label="Total" value={recordedMoney(review.total_minor,review.currency)} total/>}
      {!review && <PriceRow label="Items (USD)" value={recordedMoney(preview.subtotal_minor)}/>}
      {quote&&!receipt&&<Label meta>No payment will be taken for this order.</Label>}
      {!!error&&<Notice message={error}/>}
      <Button title={pending?(quote?"Confirming…":"Getting quote…"):action} accessibilityLabel={action} shape="pill"
        disabled={pending||(!review&&(!canQuote||(quoteCurrency==="ZWG"&&!quoteAvailable)))}
        onPress={()=>receipt?router.replace({pathname:"/order/[id]",params:{id:receipt.id}}):void submit()}/>
      {unknown && !receipt && <Button title="View orders" variant="outline" disabled={pending} onPress={() => router.push("/orders")}/>}
      {quote&&!receipt&&!unknown&&<Button title="Edit details" variant="outline" disabled={pending} onPress={()=>{setQuote(undefined);setError("");}}/>}
      {onSelectGroup && !review && <Button title="Choose another group" variant="outline" disabled={pending} onPress={onSelectGroup} />}
      {receipt && preview.checkout_group && <Button title="Back to remaining items" variant="outline" onPress={() => router.replace("/(tabs)/bag")} />}
    </>}>
    <CheckoutProgress step={receipt?3:quote?2:1}/>
    {receipt&&<Card><Label strong>Order reference {receipt.id}</Label><Label>No payment was taken.</Label><Label meta>Follow the progress of your order in My orders.</Label></Card>}
    {review?<>
      {!receipt&&<Heading>Review your order</Heading>}
      {!receipt&&reconfirm&&<Notice message={previousTotal&&previousTotal.currency===review.currency&&previousTotal.minor!==review.total_minor?"Your total has changed from "+recordedMoney(previousTotal.minor,previousTotal.currency)+". Review the new total before confirming.":"Your quote has been refreshed. Please review and confirm again."}/>}
      <Card spacing="compact">
        <Label strong>{review.recipient.method==="delivery"?"Delivery address":"Collection"}</Label>
        <Label strong>{review.recipient.recipient}</Label><Label>{review.recipient.phone}</Label>
        {!!review.recipient.email&&<Label>{review.recipient.email}</Label>}
        <Label>{review.recipient.method==="delivery"?[review.recipient.address.street,review.recipient.address.area,review.recipient.address.town].join(", "):"Collection at "+(review.pickup_site?.name??"Collection centre")}</Label>
      </Card>
      <Card spacing="compact">
        <Label strong>Order summary</Label>
        {review.items.map(item=><ReviewItem key={item.variant_id} name={item.name} photo={photoFor(item.variant_id)}
          variant={[item.colour,item.size,item.quantity+" × "+recordedMoney(item.unit_minor,review.currency)].filter(Boolean).join(" · ")}
          amount={recordedMoney(item.line_minor??item.quantity*item.unit_minor,review.currency)}/>)}
        <PriceRow label="Items" value={recordedMoney(review.subtotal_minor,review.currency)}/>
        {review.delivery_distance_m !== undefined && (
          <PriceRow label="Quoted route distance" value={`${formatKilometres.format(review.delivery_distance_m / 1000)} km`} />
        )}
        <PriceRow label="Shipping" value={recordedMoney(review.shipping_minor,review.currency)}/>
      </Card>
    </>:<>
      {collectionOnly ? <Card spacing="compact">
        <Label strong>Delivery to a collection centre</Label>
        <Label>{town ? `Collection city: ${town}` : "Choose your collection city"}</Label>
        {!!collectionOptions?.cities.length && <Row>
          {collectionOptions.cities.map((city) => <Button key={city} title={city}
            selected={city.toLowerCase() === town.toLowerCase()} disabled={pending}
            variant={city.toLowerCase() === town.toLowerCase() ? "primary" : "outline"}
            onPress={() => { townEdited.current = true; setTown(city); setCentre(""); }} />)}
        </Row>}
        {!!optionError && <Notice message={optionError} retry={() => retryOptions((attempt) => attempt + 1)} />}
        {!optionError && loadedTown === undefined && <Skeleton />}
        {loadedTown === town && !collectionOptions?.cities.length && <Label>No collection cities are available for these items.</Label>}
        {loadedTown === town && !!town && !collectionOptions?.centres.length && <Label>No collection centre serves this city for these items. Choose another city.</Label>}
        {loadedTown === town && collectionOptions?.centres.map((option) => (
          <Button key={option.id} title={`${option.name} · ${recordedMoney(option.shipping_minor)}`}
            accessibilityLabel={`${option.name}, shipping ${recordedMoney(option.shipping_minor)}`}
            icon="location-outline" selected={option.id === centre}
            variant={option.id === centre ? "primary" : "outline"} disabled={pending}
            onPress={() => setCentre(option.id)} />
        ))}
      </Card> : <Card spacing="compact">
        <Label strong>How would you like to receive your order?</Label>
        <View style={{flexDirection:"row",gap:8}}>
          <View style={{flex:1}}><Button title="Collection" icon="location-outline" selected={method==="pickup"} variant={method==="pickup"?"primary":"outline"} disabled={pending} onPress={()=>setMethod("pickup")}/></View>
          <View style={{flex:1}}><Button title="Delivery" icon="car-outline" selected={method==="delivery"} variant={method==="delivery"?"primary":"outline"} disabled={pending} onPress={()=>setMethod("delivery")}/></View>
        </View>
        {method==="pickup"?<Label>Collection at {preview.pickup_site.name}</Label>:<Label meta>Shipping is quoted for your delivery address.</Label>}
      </Card>}
      <Card spacing="compact">
        <Label strong>Contact details</Label>
        <Field label="Recipient name" placeholder="Full name" value={recipient} onChangeText={setRecipient} editable={!pending} autoComplete="name" maxLength={100}/>
        <Field label="Contact phone" placeholder="+263…" value={phone} onChangeText={setPhone} editable={!pending} keyboardType="phone-pad" autoComplete="tel" maxLength={21}/>
        <Field label="Email (optional)" placeholder="Email address" value={email} onChangeText={setEmail} editable={!pending} autoCapitalize="none" keyboardType="email-address" autoComplete="email" maxLength={254}/>
      </Card>
      {!collectionOnly&&method==="delivery"&&<Card spacing="compact">
        <Label strong>Shipping address</Label>
        <Field label="Town" value={town} onChangeText={value=>{townEdited.current=true;setTown(value);}} editable={!pending} maxLength={80}/>
        <Field label="Area or suburb" value={area} onChangeText={setArea} editable={!pending} maxLength={80}/>
        <Field label="Street address" placeholder="House number and street" value={street} onChangeText={setStreet} editable={!pending} maxLength={160}/>
      </Card>}
      <Card spacing="compact">
        <Label strong>Order currency</Label>
        <Row>
          <Button title="USD" selected={quoteCurrency==="USD"} variant={quoteCurrency==="USD"?"primary":"outline"} disabled={pending} onPress={()=>setChosenCurrency("USD")}/>
          <Button title="ZiG" selected={quoteCurrency==="ZWG"} variant={quoteCurrency==="ZWG"?"primary":"outline"} disabled={pending||!quoteAvailable} onPress={()=>setChosenCurrency("ZWG")}/>
        </Row>
        {!quoteAvailable&&quoteCurrency==="ZWG"&&<Label meta>ZiG quotation is unavailable. Choose USD to continue.</Label>}
      </Card>
      <Card spacing="compact">
        <Label strong>Order summary</Label>
        {preview.items.map(item=><ReviewItem key={item.variant_id} name={item.name} photo={photoFor(item.variant_id)} variant={[item.size,item.colour,item.quantity+" × "+recordedMoney(item.unit_minor)].filter(Boolean).join(" · ")} amount={recordedMoney(item.quantity*item.unit_minor)}/>)}
        <PriceRow label="Shipping" value="Calculated in quote"/>
      </Card>
    </>}
    {pending&&<Skeleton/>}
  </Screen>;
}
