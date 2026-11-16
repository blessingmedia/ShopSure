import React from "react";
import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTokens } from "../../src/ui";
import { useDemo } from "../../src/state";
import { basket } from "@shopsure/core/demo/native.js";
export default function TabLayout() {
  const t = useTokens(),
    { state } = useDemo();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.primary,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.border },
        tabBarLabelStyle: { fontSize: 12 },
        tabBarIcon: ({ color, size, focused }) => (
          <Ionicons
            name={focused ? "ellipse" : "ellipse-outline"}
            size={size}
            color={typeof color === "string" ? color : t.primary}
          />
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Shop",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="storefront-outline"
              size={size}
              color={typeof color === "string" ? color : t.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: "Categories",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="grid-outline"
              size={size}
              color={typeof color === "string" ? color : t.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="trends"
        options={{
          title: "Trends",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="sparkles-outline"
              size={size}
              color={typeof color === "string" ? color : t.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="bag"
        options={{
          title: "Bag",
          tabBarBadge: state
            ? basket(state).reduce((n: number, l: any) => n + l.qty, 0) ||
              undefined
            : undefined,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="bag-handle-outline"
              size={size}
              color={typeof color === "string" ? color : t.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Me",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="person-outline"
              size={size}
              color={typeof color === "string" ? color : t.primary}
            />
          ),
        }}
      />
    </Tabs>
  );
}
