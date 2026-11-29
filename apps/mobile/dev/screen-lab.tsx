import React, { useRef, useState } from "react";
import { router, type Href } from "expo-router";
import { nativeSeed, setBasket, switchProfile } from "@shopsure/core/demo/native.js";
import { addLine } from "@shopsure/core/domain/commerce.js";
import { eligibleForPreview } from "../src/try-on-service";
import { useDisplayCurrency } from "../src/display-currency";
import { repository, useDemo, type DemoState } from "../src/state";
import { Button, Card, Heading, Label, Notice, Screen } from "../src/ui";

type Scenario = {
  title: string;
  route: string;
  profile?: string;
  filled?: boolean;
  product?: boolean;
  tryOn?: boolean;
  emptyCatalogue?: boolean;
};
const groups: { title: string; scenarios: Scenario[] }[] = [
  { title: "Customer", scenarios: [
    { title: "Welcome", route: "/?review=welcome" },
    { title: "Sign in", route: "/auth" },
    { title: "Shop", route: "/(tabs)" },
    { title: "Categories", route: "/(tabs)/categories" },
    { title: "Trends", route: "/(tabs)/trends" },
    { title: "Search", route: "/search" },
    { title: "Empty catalogue", route: "/search?category=Women", emptyCatalogue: true },
    { title: "Product details", route: "/product/", product: true },
    { title: "Empty bag", route: "/(tabs)/bag" },
    { title: "Populated bag", route: "/(tabs)/bag", filled: true },
    { title: "Checkout", route: "/checkout", profile: "customer-demo", filled: true },
    { title: "Guest profile", route: "/(tabs)/profile" },
    { title: "Customer profile", route: "/(tabs)/profile", profile: "customer-demo" },
    { title: "Orders", route: "/orders", profile: "customer-demo" },
    { title: "Wishlist", route: "/wishlist", profile: "customer-demo" },
    { title: "Account", route: "/account", profile: "customer-demo" },
    { title: "Preferences", route: "/preferences", profile: "customer-demo" },
    { title: "Notifications", route: "/notifications", profile: "customer-demo" },
    { title: "Support", route: "/support", profile: "customer-demo" },
    { title: "Shop with a Look", route: "/look" },
    { title: "Visual search (guest)", route: "/visual-search" },
    { title: "Visual search", route: "/visual-search", profile: "customer-demo" },
    { title: "Try on (guest)", route: "/try-on" },
    { title: "Try on", route: "/try-on", profile: "customer-demo", tryOn: true },
  ] },
  { title: "Retailer", scenarios: [
    { title: "Studio", route: "/studio", profile: "retailer-demo" },
    { title: "Listing", route: "/listing", profile: "retailer-demo" },
    { title: "Store settings", route: "/store-settings", profile: "retailer-demo" },
    { title: "Collections", route: "/studio-collections", profile: "retailer-demo" },
  ] },
  { title: "Fulfilment", scenarios: [
    { title: "Courier workspace", route: "/courier", profile: "deliverer-demo" },
    { title: "Collect workspace", route: "/collect", profile: "collect-kadoma-demo" },
  ] },
];

export default function ScreenLab() {
  const { mutate, busy } = useDemo();
  const { labControls } = useDisplayCurrency();
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);
  async function open(scenario: Scenario) {
    if (lock.current) return;
    lock.current = true;
    setOpening(true);
    setError("");
    try {
      // Reset the isolated repository; use the existing domain seed and cart rules.
      await repository.reset();
      const next = await mutate(() => {
        let state: DemoState = { ...nativeSeed(), onboarded: scenario.title !== "Welcome" };
        if (scenario.profile) state = switchProfile(state, scenario.profile, true);
        if (scenario.emptyCatalogue) state = { ...state, catalog: [] };
        if (scenario.filled) {
          const product = state.catalog.find(p =>
            p.status === "Published" && p.variants.some(v => v.stock >= 2 && !v.stockHold)
          );
          const variant = product?.variants.find(v => v.stock >= 2 && !v.stockHold);
          if (!product || !variant) throw Error("No stocked fixture product.");
          state = setBasket(state, addLine([], product, variant, 1));
        }
        return state;
      });
      let destination = scenario.route;
      if (scenario.product) {
        const p = next.catalog.find(p => p.status === "Published" && p.variants.some(v => v.stock > 0));
        if (!p) throw Error("No published fixture product.");
        destination += encodeURIComponent(p.id);
      }
      if (scenario.tryOn) {
        const product = next.catalog.find(eligibleForPreview);
        if (!product) throw Error("No clothing fixture for try-on.");
        destination += "?productId=" + encodeURIComponent(product.id);
      }
      router.push(destination as Href);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      lock.current = false;
      setOpening(false);
    }
  }
  return (
    <Screen title="Screen Lab" back={false}>
      <Label meta>Development only · isolated in-memory fixtures · no live API</Label>
      {!!error && <Notice message={error} />}
      {labControls ? <Card><Heading>Currency testing</Heading>{labControls}</Card> : null}
      {groups.map(group => (
        <Card key={group.title}>
          <Heading>{group.title}</Heading>
          {group.scenarios.map(scenario => (
            <Button key={scenario.title} title={scenario.title}
              variant="secondary" disabled={busy || opening}
              onPress={() => void open(scenario)} />
          ))}
        </Card>
      ))}
    </Screen>
  );
}
