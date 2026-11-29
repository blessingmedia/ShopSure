import React, { useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { useMoney } from "./ui";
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
  money,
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
  currency: "USD";
  recipient: Details;
  pickup_site: CheckoutPreview["pickup_site"] | null;
  items: CheckoutPreview["items"];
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
};

export function LivePilotCheckout({ preview }: { preview: CheckoutPreview }) {
  const { currency } = useMoney();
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
        setQuote(await sendPilotCheckout<Quote>("quote", details));
      }
    } catch (failure) {
      const apiFailure = failure instanceof ApiFailure ? failure : undefined;
      const outcomeUnknown =
        !!quote &&
        (!apiFailure ||
          apiFailure.outcomeUnknown ||
          (apiFailure.status ?? 0) >= 500);
      setUnknown(outcomeUnknown);
      if (
        !outcomeUnknown &&
        ["pilot_quote_expired", "pilot_quote_changed"].includes(
          apiFailure?.code ?? "",
        )
      )
        setQuote(undefined);
      setError(
        outcomeUnknown
          ? "Order confirmation could not be checked. Retry to check the same order."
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
        {currency === "ZWG" && <Label meta>ZiG quotation is not available. Review the confirmed USD quote before continuing.</Label>}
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
                {" · " + money(item.quantity * item.unit_minor)}
              </Label>
            ))}
            <Label>Items {money(review.subtotal_minor)}</Label>
            <Label>Shipping {money(review.shipping_minor)}</Label>
            <Label strong>Total {money(review.total_minor)}</Label>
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
            disabled={pending || (!quote && !canQuote)}
            onPress={() => void submit()}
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
