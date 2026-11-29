import React, { useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import {
  updateCustomerAccount,
  recordCustomerSupport,
} from "@shopsure/core/demo/native.js";
import { useDemo, context } from "./state";
import { canShop, CustomerAccess, customerAction } from "./customer-access";
import { Screen, Card, Heading, Label, Field, Button, Notice } from "./ui";

export function CustomerAccount() {
  const { state, mutate, busy } = useDemo();
  const account = state?.accounts.find((a) => a.id === state.session?.id);
  const [name, setName] = useState(account?.name || ""),
    [contact, setContact] = useState(account?.contact || ""),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  if (!canShop(state)) return <CustomerAccess intent={{ next: "account" }} />;
  const save = async () => {
    try {
      setError("");
      setSaved(false);
      await mutate((s) => updateCustomerAccount(s, { name, contact }));
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Screen title="Account details">
      <Card>
        <Heading>{state?.session?.name}</Heading>
        {account ? (
          <>
            <Field
              label="Your name"
              value={name}
              onChangeText={setName}
              maxLength={80}
              autoComplete="name"
            />
            <Field
              label="Email or phone"
              value={contact}
              onChangeText={setContact}
              autoCapitalize="none"
              autoComplete="email"
            />
            {!!error && <Notice message={error} retry={() => void save()} />}
            <Button
              title={busy ? "Saving…" : "Save details"}
              disabled={busy}
              onPress={() => void save()}
            />
            {saved && <Label>Account details saved on this phone.</Label>}
          </>
        ) : (
          <Label>
            This provisioned demo identity is read-only. Local customer accounts
            can edit their own details.
          </Label>
        )}
        <Label meta>
          Contact changes do not verify email or phone ownership. Production
          verification requires the identity service.
        </Label>
      </Card>
    </Screen>
  );
}
export function CustomerHelp() {
  const { state, mutate, busy } = useDemo(),
    { orderId } = useLocalSearchParams<{ orderId?: string }>();
  const [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [reference, setReference] = useState("");
  const lock = useRef(false);
  const send = async () => {
    if (lock.current) return;
    lock.current = true;
    try {
      setError("");
      const next = await mutate((s) =>
        recordCustomerSupport(
          s,
          { topic: orderId ? "Order issue" : "General help", message, orderId },
          context(),
        ),
      );
      setReference(next.supportRequests[0].id);
      setMessage("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
    }
  };
  const previous =
    state?.supportRequests?.filter(
      (request: any) => request.customerId === state.session?.id,
    ) || [];
  return (
    <Screen title="Help & support">
      <Card>
        <Heading>How can we help?</Heading>
        <Label>
          Demo orders do not charge money. Collection codes appear after your
          parcel is received at the selected centre. Staff must verify your code
          and separate PIN before release.
        </Label>
        <Label meta>
          No live support service is connected. Requests below are recorded
          locally; they are not sent to a support team.
        </Label>
      </Card>
      {canShop(state) ? (
        <Card>
          {!!orderId && <Label meta>Order: {orderId}</Label>}
          <Field
            label="Describe your issue"
            value={message}
            onChangeText={setMessage}
            multiline
            numberOfLines={4}
            maxLength={500}
          />
          <Label meta>8–500 characters. Use fictional demo information.</Label>
          {!!error && <Notice message={error} retry={() => void send()} />}
          <Button
            title={busy ? "Saving…" : "Record local request"}
            disabled={busy}
            onPress={() => void send()}
          />
          {!!reference && (
            <Label>Recorded locally: {reference}. No message was sent.</Label>
          )}
        </Card>
      ) : (
        <Button
          title="Sign in to record a request"
          onPress={() => customerAction(state, { next: "support", orderId })}
        />
      )}
      {previous.slice(0, 5).map((request: any) => (
        <Card key={request.id}>
          <Label meta>Request {request.id}</Label>
          <Label>{request.message}</Label>
          <Label meta>
            {request.status} · {new Date(request.createdAt).toLocaleString()}
          </Label>
        </Card>
      ))}
    </Screen>
  );
}
