import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  BackHandler,
  Linking,
  Platform,
  View,
} from "react-native";
import {
  ApiFailure,
  requestJson,
} from "@shopsure/core/services/api-request.js";
import { expoClient } from "@better-auth/expo/client";
import { createAuthClient } from "better-auth/client";
import { randomUUID } from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import {
  BrandLogo,
  Button,
  Card,
  Field,
  Heading,
  Label,
  Notice,
  Screen,
  Skeleton,
} from "./ui";

type Product = {
  id: string;
  name: string;
  price_minor: number;
  variants: { id: string; size: string | null; inStock: boolean }[];
};
type CartLine = {
  variant_id: string;
  name: string;
  size: string | null;
  quantity: number;
  unit_minor: number;
};
type Order = {
  id: string;
  status: string;
  total_minor: number;
  payment_url: string | null;
};
type Data = { products: Product[]; cart: CartLine[]; orders: Order[] };
const baseURL = process.env.EXPO_PUBLIC_API_URL;
const unconfirmedBagChange =
  "ShopSure could not confirm the bag change. Refresh to check your bag before trying again.";
const auth = baseURL
  ? createAuthClient({
      baseURL,
      plugins: [
        expoClient({
          scheme: "shopsure",
          cookiePrefix: "shopsure",
          storagePrefix: "shopsure-live",
          storage: SecureStore,
        }),
      ],
    })
  : null;
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

async function request<T>(
  path: string,
  method = "GET",
  data?: object,
): Promise<T> {
  if (!auth || !baseURL)
    throw new Error("ShopSure is temporarily unavailable.");
  const cookie = await auth.getCookie();
  return requestJson<T>(new URL(path, baseURL).href, {
    method,
    credentials: "omit",
    headers: {
      ...(cookie && { Cookie: cookie }),
      ...(data && {
        "Content-Type": "application/json",
        "X-ShopSure-Request": "1",
      }),
    },
    body: data && JSON.stringify(data),
  });
}

export function LiveMarketplace() {
  const [mode, setMode] = useState<
    "loading" | "offline" | "sign-in" | "shop" | "denied"
  >("loading");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [needsCartRefresh, setNeedsCartRefresh] = useState(false);
  const [bagStatus, setBagStatus] = useState("");
  const announcement = error || bagStatus;
  useEffect(() => {
    if (Platform.OS === "ios" && announcement)
      AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);
  const selected = data?.products.find((product) => product.id === selectedId);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [pickup, setPickup] = useState<{
    orderId: string;
    code: string;
  } | null>(null);
  const checkoutKey = useRef<string | null>(null);
  const pending = useRef(false);

  const refresh = useCallback(async () => {
    setError("");
    try {
      const user = await request<{ role: string }>("/api/me");
      if (user.role !== "customer") {
        setMode("denied");
        return;
      }
      setMode("shop");
      const [products, cart, orders] = await Promise.all([
        request<Product[]>("/api/catalogue"),
        request<CartLine[]>("/api/cart"),
        request<Order[]>("/api/orders"),
      ]);
      setData({ products, cart, orders });
      setNeedsCartRefresh(false);
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.status === 401) {
        setData(null);
        setMode("sign-in");
      } else if (failure instanceof ApiFailure && failure.status === 403) {
        setData(null);
        setMode("denied");
      } else {
        setMode("offline");
        setError(
          failure instanceof ApiFailure
            ? failure.message
            : "ShopSure is temporarily unavailable. Please retry.",
        );
      }
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (!selectedId) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setSelectedId(null);
        return true;
      },
    );
    return () => subscription.remove();
  }, [selectedId]);

  async function act(action: () => Promise<void>, message: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.status === 401) {
        setData(null);
        setMode("sign-in");
      }
      setError(failure instanceof ApiFailure ? failure.message : message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function signIn() {
    return act(async () => {
      const result = await auth!.signIn.email({
        email: email.trim(),
        password,
      });
      if (result.error) throw new Error();
      setPassword("");
      await refresh();
    }, "The email or password was not accepted. Please try again.");
  }

  function signOut() {
    return act(async () => {
      const result = await auth!.signOut();
      if (result.error) throw new Error();
      setData(null);
      setBagStatus("");
      setSelectedId(null);
      setNeedsCartRefresh(false);
      setPickup(null);
      checkoutKey.current = null;
      setMode("sign-in");
    }, "Could not sign out. Please retry.");
  }

  function update(variantId: string, quantity: number) {
    if (needsCartRefresh) return;
    return act(async () => {
      setBagStatus("Updating your bag…");
      try {
        const cart = await request<CartLine[]>("/api/cart", "PUT", {
          variantId,
          quantity,
        });
        if (!Array.isArray(cart)) {
          setNeedsCartRefresh(true);
          setBagStatus("");
          setError(unconfirmedBagChange);
          return;
        }
        setData((current) => current && { ...current, cart });
        setBagStatus("Bag updated.");
      } catch (failure) {
        setBagStatus("");
        if (
          failure instanceof ApiFailure &&
          (failure.outcomeUnknown || failure.status === 409)
        ) {
          setNeedsCartRefresh(true);
          setError(
            failure.outcomeUnknown
              ? unconfirmedBagChange
              : "Stock or your bag has changed. Refresh to check what is available.",
          );
          return;
        }
        throw failure;
      }
    }, "Could not update your bag.");
  }

  async function openPayment(url: string | null) {
    if (!url) throw new Error();
    const target = new URL(url);
    if (target.origin !== "https://www.paynow.co.zw") throw new Error();
    await Linking.openURL(target.href);
  }

  function checkout() {
    return act(async () => {
      checkoutKey.current ??= randomUUID();
      const order = await request<Order>("/api/checkout", "POST", {
        key: checkoutKey.current,
      });
      checkoutKey.current = null;
      await refresh();
      await openPayment(order.payment_url);
    }, "Could not start payment. Refresh your orders before trying again.");
  }

  return (
    <Screen title="ShopSure" back={false} header={<View />}>
      <BrandLogo
        accessibilityLabel="ShopSure"
        style={{ width: 170, height: 55 }}
        contentFit="contain"
      />
      {error ? (
        <Notice
          message={error}
          retry={
            (mode === "offline" || needsCartRefresh) && !busy
              ? () => void act(refresh, "Could not refresh ShopSure.")
              : undefined
          }
        />
      ) : null}
      {(mode === "loading" || (mode === "shop" && !data)) && <Skeleton />}
      {mode === "sign-in" && (
        <Card>
          <Heading>Sign in</Heading>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <Button
            title="Sign in"
            disabled={busy || !email || !password}
            onPress={() => void signIn()}
          />
        </Card>
      )}
      {mode === "denied" && (
        <Card>
          <Label>This account uses the ShopSure web workspace.</Label>
          <Button
            title="Sign out"
            disabled={busy}
            onPress={() => void signOut()}
          />
        </Card>
      )}
      {mode === "shop" && data && (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button
              title="Refresh"
              variant="secondary"
              disabled={busy}
              onPress={() => void act(refresh, "Could not refresh ShopSure.")}
            />
            <Button
              title="Sign out"
              variant="secondary"
              disabled={busy}
              onPress={() => void signOut()}
            />
          </View>
          <Card>
            <Heading>Catalogue</Heading>
            {!data.products.length && (
              <Label>No products are available. Refresh to check again.</Label>
            )}
            {selectedId && (
              <Button
                title="Back to catalogue"
                variant="secondary"
                onPress={() => setSelectedId(null)}
              />
            )}
            {selectedId && !selected && (
              <Label>This product is no longer available.</Label>
            )}
            {selected ? (
              <View style={{ gap: 8 }}>
                <Heading>{selected.name}</Heading>
                <Label>{money.format(selected.price_minor / 100)}</Label>
                {selected.variants.map((variant) => {
                  const quantity =
                    data.cart.find((line) => line.variant_id === variant.id)
                      ?.quantity ?? 0;
                  const option = variant.size
                    ? "Size " + variant.size
                    : "One size";
                  return (
                    <View key={variant.id} style={{ gap: 8 }}>
                      <Label>
                        {option} ·{" "}
                        {variant.inStock ? "In stock" : "Out of stock"}
                      </Label>
                      <Button
                        title={
                          variant.size
                            ? "Add size " + variant.size + " to bag"
                            : "Add to bag"
                        }
                        variant="secondary"
                        disabled={
                          busy ||
                          needsCartRefresh ||
                          !variant.inStock ||
                          quantity >= 10
                        }
                        onPress={() => void update(variant.id, quantity + 1)}
                      />
                    </View>
                  );
                })}
              </View>
            ) : (
              !selectedId &&
              data.products.map((product) => (
                <Button
                  key={product.id}
                  title={
                    product.name +
                    " · " +
                    money.format(product.price_minor / 100)
                  }
                  variant="secondary"
                  onPress={() => setSelectedId(product.id)}
                />
              ))
            )}
          </Card>
          <Card>
            <Heading>Bag</Heading>
            <View accessibilityLiveRegion="polite">
              {bagStatus ? <Label>{bagStatus}</Label> : null}
            </View>
            {!data.cart.length && (
              <Label>Your bag is empty. Select a product above.</Label>
            )}
            {data.cart.map((line) => (
              <View key={line.variant_id} style={{ gap: 8 }}>
                <Label>
                  {line.quantity} × {line.name}
                  {line.size ? ` · ${line.size}` : ""} ·{" "}
                  {money.format((line.quantity * line.unit_minor) / 100)}
                </Label>
                <Button
                  title={
                    "Remove " +
                    line.name +
                    (line.size ? " (" + line.size + ")" : "")
                  }
                  variant="secondary"
                  disabled={busy || needsCartRefresh}
                  onPress={() => void update(line.variant_id, 0)}
                />
              </View>
            ))}
            {data.cart.length > 0 && (
              <Button
                title="Check out with Paynow sandbox"
                disabled={busy || needsCartRefresh}
                onPress={() => void checkout()}
              />
            )}
          </Card>
          <Card>
            <Heading>Orders</Heading>
            {!data.orders.length && (
              <Label>Orders will appear here after checkout.</Label>
            )}
            {data.orders.map((order) => (
              <View key={order.id} style={{ gap: 8 }}>
                <Label>
                  {order.id.slice(0, 8)} · {order.status.replaceAll("_", " ")} ·{" "}
                  {money.format(order.total_minor / 100)}
                </Label>
                {order.status === "awaiting_payment" && order.payment_url && (
                  <>
                    <Button
                      title="Open sandbox payment"
                      variant="secondary"
                      disabled={busy}
                      onPress={() =>
                        void act(
                          () => openPayment(order.payment_url),
                          "Could not open the payment page.",
                        )
                      }
                    />
                    <Button
                      title="Check payment"
                      variant="secondary"
                      disabled={busy}
                      onPress={() =>
                        void act(async () => {
                          await request(
                            `/api/orders/${order.id}/payment`,
                            "POST",
                            {},
                          );
                          await refresh();
                        }, "Could not confirm payment. Please try again.")
                      }
                    />
                  </>
                )}
                {order.status === "ready_for_pickup" && (
                  <Button
                    title="Show pickup code"
                    variant="secondary"
                    disabled={busy}
                    onPress={() =>
                      void act(async () => {
                        const { code } = await request<{ code: string }>(
                          `/api/orders/${order.id}/pickup`,
                        );
                        setPickup({ orderId: order.id, code });
                      }, "Could not load the pickup code. Please refresh.")
                    }
                  />
                )}
                {pickup?.orderId === order.id &&
                  order.status === "ready_for_pickup" && (
                    <Label>{pickup.code}</Label>
                  )}
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
