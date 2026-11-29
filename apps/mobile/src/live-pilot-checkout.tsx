import React, { useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { useMoney } from "./ui";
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
    | { method: "pickup" }
    | {
        method: "delivery";
        address: { street: string; area: string; town: string };
      }
  );
type Price = {
  currency: DisplayCurrency;
  recipient: Details;
  pickup_site: CheckoutPreview["pickup_site"] | null;
  items: (CheckoutPreview["items"][number] & { line_minor?: number })[];
  rate_version?: string;
  effective_rate?: string;
  subtotal_minor: number;
  shipping_minor: number;
  total_minor: number;
};
type Quote = Price & {
  quote_id: string;
  expires_at: number;
  quote_signature: string;
};
type Receipt = Price & { id: string };

const messages: Record<string, string> = {
  invalid_input: "Check the recipient, contact and delivery details.",
  pilot_delivery_unavailable:
    "Delivery is unavailable for that town. Choose collection or check the town.",
  pilot_quote_expired: "Your quote expired. Request a new quote and review the updated total.",
  pilot_quote_changed:
    "Your order details or price changed. Request a new quote and review it before confirming.",
  variant_unavailable:
    "An item is no longer available. Return to your Bag to review it.",
  cart_empty: "Your Bag is empty.",
  pilot_zwg_unavailable: "ZiG quotation is unavailable. Choose USD and request a fresh quote.",
  pilot_zwg_amount_out_of_range: "This amount cannot be quoted in ZiG. Choose USD and request a fresh quote.",
};

export function LivePilotCheckout({ preview }: { preview: CheckoutPreview }) {
  const { currency, quoteAvailable, refresh } = useMoney();
  const [chosenCurrency, setChosenCurrency] = useState<DisplayCurrency | null>(null);
  const quoteCurrency = chosenCurrency ?? currency;
  const { sendPilotCheckout, refreshBag } = useLiveShop()!;
  const [method, setMethod] = useState<Details["method"]>("pickup");
  const [recipient, setRecipient] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [street, setStreet] = useState("");
  const [area, setArea] = useState("");
  const [town, setTown] = useState("");
  const [quote, setQuote] = useState<Quote>();
  const [receipt, setReceipt] = useState<Receipt>();
  const [pending, setPending] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  async function submit() {
    if (lock.current || receipt) return;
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
        } = quote;
        setReceipt(
          await sendPilotCheckout<Receipt>("confirm", {
            details,
            quote_id,
            expires_at,
            quote_signature,
            idempotency_key: quote_id,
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
          method === "pickup"
            ? { ...contact, method }
            : { ...contact, method, address: { street, area, town } };
        const result = await sendPilotCheckout<Quote>("quote", quoteCurrency === "ZWG" ? { currency: "ZWG", details } : details);
        if (result.currency !== quoteCurrency) throw Error("Unexpected quote currency");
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
        setChosenCurrency("USD");
        setQuote(undefined);
        void refresh(true);
      }
      if (
        !outcomeUnknown &&
        ["pilot_quote_expired", "pilot_quote_changed"].includes(
          apiFailure?.code ?? "",
        )
      )
        { setChosenCurrency(quote?.currency ?? quoteCurrency); setQuote(undefined); void refresh(true); }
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
    (method === "pickup" || (street.trim() && area.trim() && town.trim()));
  const review = receipt ?? quote;
  return (
    <Screen title="Pilot checkout">
      <Card>
        <Heading>
          {receipt
            ? "Pilot order confirmed"
            : quote
              ? "Review your quote"
              : "Recipient and fulfilment"}
        </Heading>
        <Label>No payment will be taken for a pilot order.</Label>
        {!review && <>
          <Label strong>Quotation currency</Label>
          <Row>
            <Button title="USD" selected={quoteCurrency === "USD"} variant={quoteCurrency === "USD" ? "primary" : "outline"} disabled={pending} onPress={() => setChosenCurrency("USD")} />
            <Button title="ZiG" selected={quoteCurrency === "ZWG"} variant={quoteCurrency === "ZWG" ? "primary" : "outline"} disabled={pending || !quoteAvailable} onPress={() => setChosenCurrency("ZWG")} />
          </Row>
          {!quoteAvailable && <Label meta>ZiG quotation is not available. Choose USD to continue.</Label>}
          <Label meta>Payment is disabled in both currencies.</Label>
        </>}
        {review && <Label meta>Quotation currency: {review.currency === "ZWG" ? "ZiG" : "USD"}</Label>}
        {review ? (
          <>
            {receipt && <Label>Order reference {receipt.id}</Label>}
            <Label strong>{review.recipient.recipient}</Label>
            <Label>{review.recipient.phone}</Label>
            {review.recipient.email && <Label>{review.recipient.email}</Label>}
            {review.recipient.method === "delivery" ? (
              <Label>
                {review.recipient.address.street},{" "}
                {review.recipient.address.area}, {review.recipient.address.town}
              </Label>
            ) : (
              <Label>Collection at {review.pickup_site?.name}</Label>
            )}
            {review.items.map((item) => (
              <Label key={item.variant_id}>
                {item.quantity} × {item.name}
                {item.size ? " · Size " + item.size : ""}
                {item.colour ? " · Colour " + item.colour : ""}
                {" · " + recordedMoney(item.unit_minor, review.currency) + " each · " + recordedMoney(item.line_minor ?? item.quantity * item.unit_minor, review.currency)}
              </Label>
            ))}
            <Label>Items {recordedMoney(review.subtotal_minor, review.currency)}</Label>
            <Label>Shipping {recordedMoney(review.shipping_minor, review.currency)}</Label>
            <Label strong>Total {recordedMoney(review.total_minor, review.currency)}</Label>
          </>
        ) : (
          <>
            <Field
              label="Recipient name"
              value={recipient}
              onChangeText={setRecipient}
              editable={!pending}
              maxLength={100}
            />
            <Field
              label="Contact phone"
              value={phone}
              onChangeText={setPhone}
              editable={!pending}
              keyboardType="phone-pad"
              maxLength={21}
            />
            <Field
              label="Email (optional)"
              value={email}
              onChangeText={setEmail}
              editable={!pending}
              autoCapitalize="none"
              keyboardType="email-address"
              maxLength={254}
            />
            <Row>
              <Button
                title="Collection"
                selected={method === "pickup"}
                variant={method === "pickup" ? "primary" : "secondary"}
                disabled={pending}
                onPress={() => setMethod("pickup")}
              />
              <Button
                title="Delivery"
                selected={method === "delivery"}
                variant={method === "delivery" ? "primary" : "secondary"}
                disabled={pending}
                onPress={() => setMethod("delivery")}
              />
            </Row>
            {method === "pickup" ? (
              <Label>Collection at {preview.pickup_site.name}</Label>
            ) : (
              <View style={{ gap: 12 }}>
                <Field
                  label="Street address"
                  value={street}
                  onChangeText={setStreet}
                  editable={!pending}
                  maxLength={160}
                />
                <Field
                  label="Area or suburb"
                  value={area}
                  onChangeText={setArea}
                  editable={!pending}
                  maxLength={80}
                />
                <Field
                  label="Town"
                  value={town}
                  onChangeText={setTown}
                  editable={!pending}
                  maxLength={80}
                />
              </View>
            )}
          </>
        )}
        {pending && <Skeleton />}
        {error ? <Notice message={error} /> : null}
        {receipt ? (
          <Button
            title="View order"
            onPress={() =>
              router.replace({
                pathname: "/order/[id]",
                params: { id: receipt.id },
              })
            }
          />
        ) : (
          <Button
            title={
              unknown
                ? "Retry confirmation"
                : quote
                  ? "Confirm pilot order"
                  : "Review quote"
            }
            disabled={pending || (!quote && (!canQuote || (quoteCurrency === "ZWG" && !quoteAvailable)))}
            onPress={() => void submit()}
          />
        )}
        {unknown && (
          <Button
            title="View orders"
            variant="secondary"
            disabled={pending}
            onPress={() => router.push("/orders")}
          />
        )}
        {quote && !receipt && !unknown && (
          <Button
            title="Edit details"
            variant="secondary"
            disabled={pending}
            onPress={() => {
              setQuote(undefined);
              setError("");
            }}
          />
        )}
      </Card>
    </Screen>
  );
}
