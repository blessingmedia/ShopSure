import React from "react";
import { View, Text, Pressable } from "react-native";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import {
  fulfillmentStatus,
  lowStockVariants,
} from "@shopsure/core/studio/domain.js";
import { assets } from "./assets";
import { useTokens, Label, Heading, Card, Button, Photo, Row } from "./ui";
import { IconAction } from "./catalog";

export const studioTabs = [
  { title: "Overview", icon: "home-outline" },
  { title: "Products", icon: "cube-outline" },
  { title: "Orders", icon: "clipboard-outline" },
  { title: "Insights", icon: "stats-chart-outline" },
  { title: "Store", icon: "storefront-outline" },
] as const;

export function StudioHeader() {
  const t = useTokens();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderColor: t.border,
        backgroundColor: t.card,
      }}
    >
      <Image
        source={assets["shopsure_logo_transparent_background.png"]}
        accessibilityLabel="ShopSure"
        contentFit="contain"
        style={{ width: 126, height: 48 }}
      />
      <View style={{ flex: 1 }}>
        <Label strong>Studio</Label>
      </View>
      <IconAction
        name="person-circle-outline"
        label="Retailer profile"
        onPress={() => router.dismissTo("/(tabs)/profile")}
      />
    </View>
  );
}

export function StudioNavigation({
  tab,
  onSelect,
}: {
  tab: string;
  onSelect: (tab: string) => void;
}) {
  const t = useTokens();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Studio navigation"
      style={{ flexDirection: "row", gap: 4 }}
    >
      {studioTabs.map((item) => (
        <Pressable
          key={item.title}
          accessibilityRole="tab"
          accessibilityLabel={item.title}
          accessibilityState={{ selected: tab === item.title }}
          onPress={() => onSelect(item.title)}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 54,
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            borderRadius: 10,
            backgroundColor: tab === item.title ? t.accent : t.card,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons
            name={item.icon}
            color={tab === item.title ? t.primary : t.muted}
            size={22}
          />
          <Text
            style={{
              fontFamily:
                tab === item.title ? "Inter-SemiBold" : "Inter-Regular",
              fontSize: 12,
              color: tab === item.title ? t.primary : t.muted,
            }}
          >
            {item.title}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function StudioOverview({
  store,
  products,
  orders,
  onTab,
}: {
  store: any;
  products: any[];
  orders: any[];
  onTab: (tab: string) => void;
}) {
  const t = useTokens();
  const active = products.filter((p) => p.status === "Published");
  const awaiting = orders.filter(
    (o) => fulfillmentStatus(o, store.id) === "New",
  );
  const ready = orders.filter(
    (o) => fulfillmentStatus(o, store.id) === "Ready for ShopSure collection",
  );
  const metrics = [
    { label: "Active products", count: active.length, icon: "cube-outline" },
    {
      label: "Availability confirmations",
      count: awaiting.length,
      icon: "clipboard-outline",
    },
    {
      label: "Collection requests",
      count: ready.length,
      icon: "bag-check-outline",
    },
    {
      label: "Low-stock variants",
      count: active.reduce((sum, p) => sum + lowStockVariants(p).length, 0),
      icon: "alert-circle-outline",
    },
  ] as const;
  return (
    <>
      <View style={{ gap: 8 }}>
        <Label strong>Your store, at a glance</Label>
        <Heading>{store.name}</Heading>
        <Label meta>Here's what's happening with your store.</Label>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {metrics.map((metric) => (
          <View
            key={metric.label}
            style={{ width: "48%" }}
            accessible
            accessibilityLabel={`${metric.count} ${metric.label}`}
          >
            <Card>
              <Row>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: "Inter-Bold",
                      fontSize: 32,
                      lineHeight: 38,
                      color: t.foreground,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {metric.count}
                  </Text>
                </View>
                <Ionicons
                  name={metric.icon}
                  size={22}
                  color={
                    metric.label === "Low-stock variants"
                      ? t.warning
                      : t.primary
                  }
                />
              </Row>
              <Text
                style={{
                  fontFamily: "Inter-Regular",
                  fontSize: 14,
                  lineHeight: 21,
                  minHeight: 42,
                  color: t.foreground,
                }}
              >
                {metric.label}
              </Text>
            </Card>
          </View>
        ))}
      </View>
      <Button
        title="Add product"
        variant="studio"
        onPress={() => router.push("/listing")}
      />
      {[
        {
          title: "Orders needing your confirmation",
          records: awaiting,
          empty: "You're all caught up. New assigned orders will appear here.",
        },
        {
          title: "Ready for ShopSure collection",
          records: ready,
          empty: "Orders appear here when your goods are ready for pickup.",
        },
      ].map((section) => (
        <Card key={section.title}>
          <Label strong>{section.title}</Label>
          {section.records.slice(0, 2).map((order) => {
            const line = order.lines.find(
              (item: any) => item.sellerId === store.id,
            );
            const product = products.find((p) => p.id === line?.id);
            return (
              <View key={order.id} style={{ gap: 8 }}>
                <Label meta>{order.id}</Label>
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ width: 56 }}>
                    <Photo
                      name={product?.image || ""}
                      height={70}
                      fit="contain"
                    />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Label strong>{line?.name || "Assigned order"}</Label>
                    <Label meta>
                      {line?.color} / {line?.size} · Qty {line?.qty}
                    </Label>
                  </View>
                </View>
              </View>
            );
          })}
          {!section.records.length && <Label meta>{section.empty}</Label>}
          <Button
            title={section.records.length ? "View orders" : "Review orders"}
            variant="secondary"
            onPress={() => onTab("Orders")}
          />
        </Card>
      ))}
      <Label meta>
        Local demo records · no production revenue or live shipment tracking.
      </Label>
    </>
  );
}
