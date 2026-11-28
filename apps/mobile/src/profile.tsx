import React, { useState } from "react";
import { Alert, Linking, View, Pressable, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  nativeSeed,
  profiles,
  switchProfile,
  signOut,
  workspaceUrl,
  owner,
} from "@shopsure/core/demo/native.js";
import { useDemo } from "./state";
import { towns } from "@shopsure/core/data/config.js";
import { customerAction } from "./customer-access";
import {
  Screen,
  Card,
  Heading,
  Label,
  Button,
  Notice,
  Empty,
  useTokens,
  Row,
} from "./ui";
export function AccountRow({
  title,
  icon,
  onPress,
}: {
  title: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
}) {
  const t = useTokens();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <Ionicons name={icon} size={21} color={t.primary} />
      <Text
        style={{
          flex: 1,
          color: t.foreground,
          fontSize: 14,
          fontWeight: "500",
          fontFamily: "Inter-Medium",
        }}
      >
        {title}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={t.muted} />
    </Pressable>
  );
}
export function Profile() {
  const { state, mutate } = useDemo(),
    [error, setError] = useState("");
  if (!state) return null;
  const user = state.session;
  return (
    <Screen title="Your space" back={false}>
      <Card>
        <Heading>{user?.name || "Make it yours"}</Heading>
        <Label>
          {user
            ? user.role === "customer"
              ? "Demo account · saved on this phone"
              : "Local demo session · " + user.role
            : "Sign in to save your style and follow your orders."}
        </Label>
        {!user && (
          <Button
            title="Sign in / Sign Up"
            onPress={() => router.push("/auth")}
          />
        )}
      </Card>
      <Card>
        <View>
          {user?.role === "customer" && (
            <AccountRow
              title="Account details"
              icon="person-outline"
              onPress={() => customerAction(state, { next: "account" })}
            />
          )}
          <AccountRow
            title="Wishlist"
            icon="heart-outline"
            onPress={() => customerAction(state, { next: "wishlist" })}
          />
          <AccountRow
            title="Orders & collection codes"
            icon="receipt-outline"
            onPress={() => customerAction(state, { next: "orders" })}
          />
          <AccountRow
            title="Notifications"
            icon="notifications-outline"
            onPress={() => router.push("/notifications")}
          />
          <AccountRow
            title="Preferences"
            icon="settings-outline"
            onPress={() => router.push("/preferences")}
          />
          <AccountRow
            title="Help & support"
            icon="help-circle-outline"
            onPress={() => router.push("/support")}
          />
        </View>
      </Card>
      {user && user.role !== "customer" && (
        <Card>
          <Heading>Your workspace</Heading>
          <Button
            title={
              user.role === "retailer"
                ? "Open Retailer Studio"
                : user.role === "deliverer"
                  ? "Open ShopSure Courier"
                  : user.role === "pickup"
                    ? "Open ShopSure Collect"
                    : user.role === "admin"
                      ? "Open Operations"
                      : "Open Control"
            }
            onPress={() =>
              router.push(
                user.role === "retailer"
                  ? "/studio"
                  : user.role === "deliverer"
                    ? "/courier"
                    : user.role === "pickup"
                      ? "/collect"
                      : "/workspace",
              )
            }
          />
        </Card>
      )}
      {__DEV__ && (
        <Button
          title="Developer tools"
          variant="secondary"
          onPress={() => router.push("/developer")}
        />
      )}
      {user && (
        <Button
          title="Sign out"
          variant="secondary"
          onPress={() => void mutate(signOut).catch((e) => setError(e.message))}
        />
      )}
      {!!error && <Notice message={error} />}
      <Label meta>
        Phone demo data stays on this device. Web dashboards have independent
        sessions and records.
      </Label>
    </Screen>
  );
}
export function Developer() {
  const { state, mutate } = useDemo(),
    [error, setError] = useState("");
  if (!__DEV__)
    return (
      <Screen title="Settings">
        <Empty title="Developer tools are unavailable" />
      </Screen>
    );
  const select = (id: string, name: string) =>
    Alert.alert(
      "Switch demo account?",
      `Continue as ${name}? Baskets, wishlists and preferences remain with their owner.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Switch",
          onPress: () =>
            void mutate((s) => switchProfile(s, id, __DEV__))
              .then(() => router.replace("/(tabs)/profile"))
              .catch((e) => setError(e.message)),
        },
      ],
    );
  return (
    <Screen title="Developer tools">
      <Label>
        Development fixtures only. Switching simulates a provisioned session; it
        does not grant production access.
      </Label>
      <Heading>Demo accounts</Heading>
      <Button
        title="Review welcome screen"
        variant="secondary"
        onPress={() =>
          router.push({ pathname: "/", params: { review: "welcome" } })
        }
      />
      {profiles.map((p: any) => (
        <Card key={p.id}>
          <Label strong>{p.name}</Label>
          <Label meta>
            {p.role} · {p.centreId || p.sellerId || p.id}
          </Label>
          <Button
            title={"Use " + p.name}
            variant="secondary"
            onPress={() => select(p.id, p.name)}
          />
        </Card>
      ))}
      <Button
        title="Reset Demo Data"
        variant="secondary"
        onPress={() =>
          Alert.alert(
            "Reset all device demo data?",
            "This deletes local accounts, carts, listings and custody records on this device.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Reset",
                style: "destructive",
                onPress: () =>
                  void mutate(() => nativeSeed() as any)
                    .then(() => router.replace("/"))
                    .catch((e) => setError(e.message)),
              },
            ],
          )
        }
      />
      {!!error && <Notice message={error} />}
    </Screen>
  );
}
export function Workspace() {
  const { state } = useDemo(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const role = state?.session?.role;
  if (!["admin", "superadmin"].includes(role || ""))
    return (
      <Screen title="Workspace">
        <Empty title="Authorized workspace access required" />
      </Screen>
    );
  const launch = async () => {
    setBusy(true);
    setError("");
    try {
      const url = workspaceUrl(process.env.EXPO_PUBLIC_WEB_URL, role, __DEV__);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const response = await fetch(url, {
          method: "GET",
          signal: controller.signal,
        });
        if (!response.ok) throw Error("The web dashboard is unavailable.");
      } finally {
        clearTimeout(timer);
      }
      await WebBrowser.openBrowserAsync(url, { createTask: false });
    } catch (e) {
      setError(
        "Could not open the dashboard. Check the configured web address, server and Wi-Fi connection. " +
          (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      title={role === "admin" ? "ShopSure Operations" : "ShopSure Control"}
    >
      <Card>
        <Heading>
          {role === "admin"
            ? "Manage your operations"
            : "Review platform governance"}
        </Heading>
        <Label>
          {role === "admin"
            ? "Manage orders, retailers and fulfillment."
            : "Review authorized platform configuration and access controls."}
        </Label>
        <Button
          title={
            busy
              ? "Connecting…"
              : role === "admin"
                ? "Open Operations"
                : "Open Control"
          }
          disabled={busy}
          onPress={() => void launch()}
        />
        <Label meta>Best experienced on desktop.</Label>
      </Card>
      <Label>
        Browser authentication is separate. In a development web build, open
        Account → Developer tools to choose an authorized web demo account.
        Native sessions do not sign you into the browser.
      </Label>
      {!!error && <Notice message={error} retry={() => void launch()} />}
    </Screen>
  );
}
export function Notifications() {
  const { state, mutate } = useDemo();
  const [error, setError] = useState("");
  if (!state) return null;
  const items = state.notifications.filter(
    (n: any) => state.session && n.customerId === state.session.id,
  );
  return (
    <Screen title="Notifications">
      {!!error && <Notice message={error} />}
      {!items.length ? (
        <Empty title="You're all caught up" />
      ) : (
        items.map((n: any) => (
          <Card key={n.id}>
            <Label strong>{n.title}</Label>
            <Label>
              {state.parcels
                .filter((p: any) => p.orderId === n.orderId)
                .reduce(
                  (body: string, p: any) =>
                    body.replaceAll(p.parcelId, "Your parcel"),
                  n.body,
                )}
            </Label>
            {n.at && (
              <Label meta>
                {new Date(n.at).toLocaleString()} · Recorded on this phone
              </Label>
            )}
            {n.orderId &&
              state.orders.some(
                (o: any) =>
                  o.id === n.orderId && o.customerId === state.session?.id,
              ) && (
                <Button
                  title="View order"
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: "/order/[id]",
                      params: { id: n.orderId },
                    })
                  }
                />
              )}
            <Button
              title={n.read ? "Read" : "Mark read"}
              variant="secondary"
              disabled={n.read}
              onPress={() =>
                void mutate((s) => ({
                  ...s,
                  notifications: s.notifications.map((x: any) =>
                    x.id === n.id && x.customerId === s.session?.id
                      ? { ...x, read: true }
                      : x,
                  ),
                })).catch((e) => setError(e.message))
              }
            />
          </Card>
        ))
      )}
    </Screen>
  );
}
export function Preferences() {
  const { state, mutate } = useDemo();
  const [error, setError] = useState("");
  if (!state) return null;
  const id = owner(state),
    prefs = state.preferences[id] || {};
  return (
    <Screen title="Preferences">
      <Card>
        <Label strong>Delivery location</Label>
        <Label meta>
          Used for browsing. Your delivery quote is confirmed at checkout.
        </Label>
        <Row>
          {towns.map((town: string) => (
            <Button
              key={town}
              title={(prefs.town === town ? "✓ " : "") + town}
              variant={prefs.town === town ? "primary" : "secondary"}
              onPress={() =>
                void mutate((s) => ({
                  ...s,
                  preferences: { ...s.preferences, [id]: { ...prefs, town } },
                })).catch((e) => setError(e.message))
              }
            />
          ))}
        </Row>
      </Card>
      <Card>
        <Label strong>Order updates</Label>
        <Button
          title={
            prefs.orderUpdates === false
              ? "Enable order updates"
              : "Disable order updates"
          }
          variant="secondary"
          onPress={() =>
            void mutate((s) => ({
              ...s,
              preferences: {
                ...s.preferences,
                [id]: { ...prefs, orderUpdates: prefs.orderUpdates === false },
              },
            })).catch((e) => setError(e.message))
          }
        />
        <Label meta>
          These preferences do not subscribe to a production messaging service.
        </Label>
      </Card>
      <Card>
        <Label strong>Appearance</Label>
        <Row>
          {(["system", "light", "dark"] as const).map((appearance) => (
            <Button
              key={appearance}
              title={
                appearance === "system"
                  ? "System"
                  : appearance === "light"
                    ? "Light"
                    : "Dark"
              }
              variant={
                (prefs.appearance || "system") === appearance
                  ? "primary"
                  : "secondary"
              }
              onPress={() =>
                void mutate((s) => ({
                  ...s,
                  preferences: {
                    ...s.preferences,
                    [id]: { ...s.preferences[id], appearance },
                  },
                })).catch((e) => setError(e.message))
              }
            />
          ))}
        </Row>
        <Label meta>Saved for this local account.</Label>
      </Card>
      {!!error && <Notice message={error} />}
    </Screen>
  );
}
