import React from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Line, Polyline } from "react-native-svg";
import { router } from "expo-router";
import {
  calculateInsights,
  lowStockVariants,
} from "@shopsure/core/studio/domain.js";
import { context, Product } from "./state";
import {
  Button,
  Card,
  Empty,
  Heading,
  Label,
  money,
  Photo,
  Row,
  useTokens,
} from "./ui";
import { StudioBadge } from "./studio-products";

export function StudioInsights({
  products,
  orders,
  sellerId,
  days,
  onDays,
  onProducts,
  onOrders,
}: {
  products: Product[];
  orders: any[];
  sellerId: string;
  days: number;
  onDays: (days: number) => void;
  onProducts: () => void;
  onOrders: () => void;
}) {
  const t = useTokens();
  const data = calculateInsights(orders, sellerId, days, context().now);
  const alerts = products.filter(
    (p) => p.status === "Published" && lowStockVariants(p).length,
  );
  const metrics = [
    {
      label: "Completed sales",
      value: money(data.revenueCents),
      icon: "stats-chart-outline",
      caption:
        data.changePercent == null
          ? "No earlier sales to compare"
          : `${data.changePercent >= 0 ? "+" : ""}${data.changePercent}% vs previous ${days} days`,
    },
    {
      label: "Completed orders",
      value: String(data.orders),
      icon: "clipboard-outline",
      caption: "In this date range",
    },
    {
      label: "Units sold",
      value: String(data.units),
      icon: "cube-outline",
      caption: "Your completed items",
    },
    {
      label: "Returning shoppers",
      value: data.returningPercent == null ? "—" : `${data.returningPercent}%`,
      icon: "people-outline",
      caption: "Repeat local demo buyers",
    },
  ] as const;
  const maximum = Math.max(...data.points.map((p: any) => p.value), 1);
  const points = data.points
    .map(
      (p: any, i: number) =>
        `${8 + (i / Math.max(1, data.points.length - 1)) * 284},${132 - (p.value / maximum) * 116}`,
    )
    .join(" ");
  const open = (id: string) =>
    router.push({ pathname: "/listing", params: { id } });
  return (
    <>
      <Heading>Insights</Heading>
      <Label meta>Your recorded demo sales and stock, at a glance.</Label>
      <Row>
        {[7, 30, 90].map((value) => (
          <Button
            key={value}
            title={`${value} days`}
            selected={value === days}
            variant={value === days ? "studio" : "outline"}
            onPress={() => onDays(value)}
          />
        ))}
      </Row>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {metrics.map((metric) => (
          <View
            key={metric.label}
            style={{ width: "48%" }}
            accessible
            accessibilityLabel={`${metric.label}: ${metric.value}. ${metric.caption}`}
          >
            <Card fill>
              <Ionicons name={metric.icon} size={22} color={t.primary} />
              <Text
                style={{
                  fontSize: 24,
                  lineHeight: 30,
                  fontFamily: "Inter-Bold",
                  fontVariant: ["tabular-nums"],
                  color: t.foreground,
                }}
              >
                {metric.value}
              </Text>
              <Label strong>{metric.label}</Label>
              <Label meta>{metric.caption}</Label>
            </Card>
          </View>
        ))}
      </View>
      <Card>
        <Heading>Sales over time</Heading>
        <Label strong>{money(data.revenueCents)}</Label>
        <Label meta>Last {days} days · completed item value</Label>
        {data.orders ? (
          <>
            <View
              accessible
              accessibilityLabel={`Recorded daily sales over ${days} days. Total ${money(data.revenueCents)}.`}
            >
              <Svg width="100%" height={150} viewBox="0 0 300 150">
                <Line x1={8} y1={132} x2={292} y2={132} stroke={t.border} />
                <Line x1={8} y1={74} x2={292} y2={74} stroke={t.border} />
                <Polyline
                  points={points}
                  stroke={t.primary}
                  strokeWidth={2}
                  fill="none"
                />
              </Svg>
            </View>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Label meta>
                {new Date(data.points[0].at).toLocaleDateString("en-GB", {
                  timeZone: "Africa/Harare",
                  day: "numeric",
                  month: "short",
                })}
              </Label>
              <Label meta>
                {new Date(
                  data.points[data.points.length - 1].at,
                ).toLocaleDateString("en-GB", {
                  timeZone: "Africa/Harare",
                  day: "numeric",
                  month: "short",
                })}
              </Label>
            </View>
          </>
        ) : (
          <>
            <Label>No completed sales in this date range.</Label>
            <View style={{ alignItems: "flex-start" }}>
              <Button
                title="Review orders"
                variant="outline"
                onPress={onOrders}
              />
            </View>
          </>
        )}
      </Card>
      <Heading>Best-selling products</Heading>
      {data.top.length ? (
        <Card>
          {data.top.slice(0, 3).map((product: any, index: number) => (
            <Pressable
              key={product.id}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${product.name}`}
              onPress={() => open(product.id)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 80,
              }}
            >
              <Label strong>{index + 1}</Label>
              <View style={{ width: 48 }}>
                <Photo
                  name={
                    products.find((p) => p.id === product.id)?.image ||
                    "clean-blazer.webp"
                  }
                  height={60}
                  fit="contain"
                />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Label strong>{product.name}</Label>
                <Label meta>
                  {product.units} units · {money(product.revenueCents)}
                </Label>
              </View>
              <Ionicons name="chevron-forward" size={18} color={t.muted} />
            </Pressable>
          ))}
        </Card>
      ) : (
        <Empty
          title="Your best sellers will appear here"
          action="Review products"
          onPress={onProducts}
        />
      )}
      <Heading>Stock to check</Heading>
      {alerts.length ? (
        alerts.slice(0, 3).map((p) => (
          <Card key={p.id}>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ width: 56 }}>
                <Photo name={p.image} height={70} fit="contain" />
              </View>
              <View style={{ flex: 1, gap: 8 }}>
                <Label strong>{p.name}</Label>
                <Label meta>
                  {lowStockVariants(p)
                    .map((v: any) => `${v.size} / ${v.color}: ${v.stock}`)
                    .join(" · ")}
                </Label>
                <StudioBadge status="Low stock" />
              </View>
            </View>
            <View style={{ alignItems: "flex-start" }}>
              <Button
                title="Update stock"
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: "/listing",
                    params: { id: p.id, stock: "1" },
                  })
                }
              />
            </View>
          </Card>
        ))
      ) : (
        <Card>
          <Label>
            Published products are above their low-stock thresholds.
          </Label>
          <View style={{ alignItems: "flex-start" }}>
            <Button
              title="Review inventory"
              variant="outline"
              onPress={onProducts}
            />
          </View>
        </Card>
      )}
      <Label meta>
        Local demo analytics: completed item value before delivery fees, refunds
        or payouts. Dates use Harare time. No visitor or conversion tracking is
        claimed.
      </Label>
    </>
  );
}
