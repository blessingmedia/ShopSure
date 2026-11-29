import React from "react";
import { router, Href } from "expo-router";
import { toggleWish, owner } from "@shopsure/core/demo/native.js";
import { DemoState } from "./state";
import { AccountHero } from "./profile-ui";
import { Screen, Card, Heading, Label, Button } from "./ui";

export type CustomerIntent = {
  next?: string;
  productId?: string;
  size?: string;
  color?: string;
  edit?: string;
  orderId?: string;
};
export const canShop = (state: DemoState | null) =>
  !!state?.session && ["customer", "retailer"].includes(state.session.role);

// Allowlisted destinations only: route parameters never become arbitrary URLs.
export function customerDestination(intent: CustomerIntent): Href {
  switch (intent.next) {
    case "checkout":
      return "/checkout";
    case "visual-search":
      return "/visual-search";
    case "wishlist":
      return "/wishlist";
    case "orders":
      return "/orders";
    case "notifications":
      return "/notifications";
    case "account":
      return "/account";
    case "support":
      return {
        pathname: "/support",
        params: { orderId: intent.orderId || "" },
      };
    case "try-on":
      return {
        pathname: "/try-on",
        params: {
          productId: intent.productId || "",
          size: intent.size || "",
          color: intent.color || "",
          edit: intent.edit || "",
        },
      };
    case "save-wishlist":
      return {
        pathname: "/product/[id]",
        params: {
          id: intent.productId || "",
          size: intent.size || "",
          color: intent.color || "",
          edit: intent.edit || "",
        },
      };
    default:
      return "/(tabs)/profile";
  }
}
export function customerAction(
  state: DemoState | null,
  intent: CustomerIntent,
) {
  router.push(
    canShop(state)
      ? customerDestination(intent)
      : { pathname: "/auth", params: intent },
  );
}
export function completeCustomerIntent(
  state: DemoState,
  intent: CustomerIntent,
) {
  if (intent.next !== "save-wishlist" || !intent.productId) return state;
  if (
    !state.catalog.some(
      (p) => p.id === intent.productId && p.status === "Published",
    )
  )
    throw Error("This listing is no longer available. Your bag is preserved.");
  return state.wishlists[owner(state)]?.includes(intent.productId)
    ? state
    : toggleWish(state, intent.productId);
}
export function CustomerAccess({ intent }: { intent: CustomerIntent }) {
  return (
    <Screen title="Your ShopSure account" density="compact">
      <AccountHero/>
      <Card spacing="compact">
        <Heading>Keep your shopping going.</Heading>
        <Label>
          Sign in to continue. Your bag and selected style stay with you.
        </Label>
        <Button
          title="Sign in to continue"
          onPress={() => customerAction(null, intent)}
        />
        <Button
          title="Keep browsing"
          variant="secondary"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)")
          }
        />
      </Card>
    </Screen>
  );
}
