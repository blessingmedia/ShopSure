import React from "react";
import { Tabs } from "expo-router";
import { useOptionalDemo } from "../../src/state";
import { CustomerNavigation } from "../../src/customer-navigation";
import { useLiveShop } from "../../src/live-shop";
import { basket } from "@shopsure/core/demo/native.js";
export default function TabLayout() {
  const state = useOptionalDemo()?.state;
  const live = useLiveShop();
  const count = live
    ? live.bag.value?.reduce((sum, line) => sum + line.quantity, 0)
    : state
      ? basket(state).reduce((sum: number, line: any) => sum + line.qty, 0)
      : 0;
  return (
    <Tabs
      tabBar={(props) => <CustomerNavigation {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: "Shop" }} />
      <Tabs.Protected guard={!live}>
        <Tabs.Screen name="categories" options={{ title: "Categories" }} />
        <Tabs.Screen name="trends" options={{ title: "Trends" }} />
      </Tabs.Protected>
      <Tabs.Screen
        name="bag"
        options={{
          title: "Bag",
          tabBarBadge: count || undefined,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: "Me" }} />
    </Tabs>
  );
}
