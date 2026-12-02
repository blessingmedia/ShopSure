import React, { useRef, useState } from "react";
import { router, type Href } from "expo-router";
import { genSaltSync, hashSync } from "bcryptjs";
import { nativeSeed, setBasket, switchProfile, localSignup, signOut } from "@shopsure/core/demo/native.js";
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
  manyOptions?: boolean;
  unavailableBag?: boolean;
  editableAccount?: boolean;
  customerJourney?: boolean;
};
const groups: { title: string; scenarios: Scenario[] }[] = [
  { title: "Customer", scenarios: [
    { title: "Complete customer journey", route: "/?review=welcome", editableAccount: true, customerJourney: true },
    { title: "Welcome", route: "/?review=welcome" },
    { title: "Sign in", route: "/auth" },
    { title: "Shop", route: "/(tabs)" },
    { title: "Categories", route: "/(tabs)/categories" },
    { title: "Trends", route: "/(tabs)/trends" },
    { title: "Search", route: "/search" },
    { title: "Empty catalogue", route: "/search?category=Women", emptyCatalogue: true },
    { title: "Product details", route: "/product/", product: true },
    { title: "Product details — many options", route: "/product/", product: true, manyOptions: true },
    { title: "Empty bag", route: "/(tabs)/bag" },
    { title: "Populated bag", route: "/(tabs)/bag", filled: true },
    { title: "Bag — unavailable item", route: "/(tabs)/bag", filled: true, unavailableBag: true },
    { title: "Checkout", route: "/checkout", profile: "customer-demo", filled: true },
    { title: "Guest profile", route: "/(tabs)/profile" },
    { title: "Customer profile", route: "/(tabs)/profile", editableAccount: true },
    { title: "Read-only customer profile", route: "/(tabs)/profile", profile: "customer-demo" },
    { title: "Orders", route: "/orders", profile: "customer-demo" },
    { title: "Wishlist", route: "/wishlist", profile: "customer-demo" },
    { title: "Account", route: "/account", editableAccount: true },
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
        if(scenario.editableAccount){const password="fixture-only-2026";const salt=genSaltSync(4);state=localSignup(state,{id:"local-screen-lab",name:"Tariro Moyo",email:"tariro@example.test",password},{salt,hash:hashSync(password,salt),algorithm:"bcrypt"});}
        if(scenario.customerJourney) state={...signOut(state),onboarded:false};
        if (scenario.emptyCatalogue) state = { ...state, catalog: [] };
        if (scenario.manyOptions) {
          const product = state.catalog.find(p => p.status === "Published" && p.gallery.length > 0);
          if (!product) throw Error("No gallery fixture.");
          const colors = [{name:"Emerald",hex:"#075b43"},{name:"Ivory",hex:"#f0e9da"},{name:"Black",hex:"#222222"},{name:"Grey",hex:"#999999"},{name:"Sage",hex:"#a5b69e"},{name:"Navy",hex:"#24364b"},{name:"Ochre",hex:"#b87b28"},{name:"Rose",hex:"#bd7187"}];
          const sizes = ["XS","S","M","L","XL","XXL","XXXL","4XL","5XL","6XL"];
          state = {...state,catalog:state.catalog.map(p=>p.id===product.id?{...p,colors,sizes,colorImages:{},gallery:Array.from({length:12},(_,i)=>product.gallery[i%product.gallery.length]),description:"A clean silhouette with a simple shape for layering. Select from the available colours and sizes. Each option is displayed independently, so you can compare the photographs and choose a combination before adding it to your bag. The final detail is visible when expanded.",material:"",care:"",variants:colors.flatMap((c,i)=>sizes.map((size,j)=>({sku:product.id+"-lab-"+i+"-"+j,color:c.name,size,stock:j===4?0:5})))}:p)};
        }
        if (scenario.filled) {
          const product = state.catalog.find(p =>
            p.status === "Published" && p.variants.some(v => v.stock >= 2 && !v.stockHold)
          );
          const variant = product?.variants.find(v => v.stock >= 2 && !v.stockHold);
          if (!product || !variant) throw Error("No stocked fixture product.");
          state = setBasket(state, addLine([], product, variant, 1));
          if(scenario.unavailableBag) state={...state,catalog:state.catalog.map(p=>p.id===product.id?{...p,variants:p.variants.map(v=>v.sku===variant.sku?{...v,stock:0}:v)}:p)};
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
