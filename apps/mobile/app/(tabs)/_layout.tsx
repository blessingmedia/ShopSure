import React from "react";
import { Tabs } from "expo-router";
import { useDemo } from "../../src/state";
import { CustomerNavigation } from "../../src/customer-navigation";
import { basket } from "@shopsure/core/demo/native.js";
export default function TabLayout() {
  const { state } = useDemo();
  return (
    <Tabs
      tabBar={(props) => <CustomerNavigation {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: "Shop" }} />
      <Tabs.Screen name="categories" options={{ title: "Categories" }} />
      <Tabs.Screen name="trends" options={{ title: "Trends" }} />
      <Tabs.Screen
        name="bag"
        options={{
          title: "Bag",
          tabBarBadge: state
            ? basket(state).reduce((n: number, line: any) => n + line.qty, 0) ||
              undefined
            : undefined,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: "Me" }} />
    </Tabs>
  );
}
