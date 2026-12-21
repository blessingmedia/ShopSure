import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Polygon, Polyline } from "react-native-svg";
import { StudioArtwork, StudioIllustratedEmpty } from "./studio-artwork";
import { useLiveShop } from "./live-shop";
import {
  Button,
  Card,
  Heading,
  Label,
  Notice,
  Row,
  Skeleton,
  money,
  useTokens,
} from "./ui";

const periods = ["7", "30"] as const;
type Period = (typeof periods)[number];
type SalesDay = {
  day: string;
  orders: number;
  gross_minor: string;
  commission_minor?: string | null;
};
type SalesResponse = { days: SalesDay[]; commission?: { current_bps: number } };
type Report = {
  period: Period;
  attempt: number;
} & (SalesResponse | { failed: true });

const formatDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function useStudioSales(period: Period) {
  const shop = useLiveShop();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Report>();
  const report =
    result?.period === period && result.attempt === attempt
      ? result
      : undefined;
  const refresh = () => setAttempt((current) => current + 1);

  useEffect(() => {
    if (!shop?.pilotRetailer) return;
    let current = true;
    void shop
      .requestWithSession<SalesResponse>(
        `/api/retailer/studio/sales?days=${period}`,
      )
      .then(
        (response) => {
          if (current) {
            setResult(
              Array.isArray(response?.days)
                ? { period, attempt, ...response }
                : { period, attempt, failed: true },
            );
          }
        },
        () => {
          if (current) setResult({ period, attempt, failed: true });
        },
      );
    return () => {
      current = false;
    };
  }, [shop, period, attempt]);

  return { report, refresh, enabled: shop?.pilotRetailer };
}

const harareDay = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Africa/Harare",
});
const weekDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

function reportEndDay() {
  const parts = Object.fromEntries(harareDay.formatToParts().map(({ type, value }) => [type, value]));
  return parts.year + "-" + parts.month + "-" + parts.day;
}

export function StudioTodaySales({ onOpen }: { onOpen: () => void }) {
  const { report, refresh, enabled } = useStudioSales("7");
  if (!enabled) return null;
  if (!report) return <Skeleton />;
  if ("failed" in report) return <Notice message="Today's sales could not be loaded." retry={refresh} />;
  const today = report.days.find((day) => day.day === reportEndDay());
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="View sales insights"
      onPress={onOpen} style={{ overflow: "hidden", borderRadius: 12, padding: 16, gap: 5, backgroundColor: "#0a2865" }}>
      <StudioArtwork name="sales" fit="cover" style={StyleSheet.absoluteFill} />
      <Text style={{ color: "white", fontFamily: "Inter-SemiBold", fontSize: 14 }}>Gross sales · Today</Text>
      <Text style={{ color: "white", fontFamily: "Inter-Bold", fontSize: 28 }}>{money(Number(today?.gross_minor ?? 0))}</Text>
      <Text style={{ color: "white", fontFamily: "Inter-Regular", fontSize: 14 }}>{today?.orders ?? 0} paid orders</Text>
    </Pressable>
  );
}

function StudioSalesChart({ days, period }: { days: SalesDay[]; period: Period }) {
  const t = useTokens();
  const [selection, setSelection] = useState<string>();
  const end = Date.parse(reportEndDay());
  const byDay = new Map(days.map((day) => [day.day, Number(day.gross_minor)]));
  const length = Number(period);
  const values = Array.from({ length }, (_, index) => {
    const date = new Date(end - (length - 1 - index) * 86_400_000);
    const day = date.toISOString().slice(0, 10);
    return { day, label: length === 7 ? weekDay.format(date) : String(date.getUTCDate()), value: byDay.get(day) ?? 0 };
  });
  const highest = Math.max(1, ...values.map(({ value }) => value));
  const valuesForChart = values.map(({ day, label, value }, index) => ({
    day, label, x: 10 + index / (length - 1) * 280, y: 76 - value / highest * 62,
  }));
  const points = valuesForChart.map(({ x, y }) => x + "," + y).join(" ");
  const ticks = length === 7 ? valuesForChart : valuesForChart.filter((_, index) => index === 0 || index === length - 1 || index % 7 === 0);
  const chosen = values.find(({ day }) => day === selection);
  return (
    <View accessibilityLabel={`Daily gross sales over the last ${period} days`}>
      <Svg width="100%" height={92} viewBox="0 0 300 92">
        {[14, 35, 55, 76].map((y) => <Line key={y} x1={10} x2={290} y1={y} y2={y} stroke={t.border} strokeWidth={1} />)}
        <Polygon points={`10,76 ${points} 290,76`} fill={t.accent} />
        <Polyline points={points} fill="none" stroke={t.primary} strokeWidth={2} />
        {valuesForChart.map(({ day, x, y }) => (
          <Circle key={day} cx={x} cy={y} r={length === 7 || day === selection ? 4 : 2}
            fill={day === selection ? t.primary : t.card} stroke={t.primary} onPress={() => setSelection(day)} />
        ))}
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 4 }}>
        {ticks.map(({ day, label }) => (
          <Pressable key={day} accessibilityRole="button" accessibilityLabel={formatDate.format(new Date(day))}
            accessibilityState={{ selected: selection === day }} onPress={() => setSelection(day)}
            style={{ flex: 1, alignItems: "center", justifyContent: "center", minHeight: 48 }}>
            <Label meta>{label}</Label>
          </Pressable>
        ))}
      </View>
      {chosen && <View accessibilityLiveRegion="polite">
        <Label strong>{formatDate.format(new Date(chosen.day))} · {money(chosen.value)}</Label>
      </View>}
    </View>
  );
}

export function LiveStudioSales({ afterChart }: { afterChart?: React.ReactNode }) {
  const [period, setPeriod] = useState<Period>("7");
  const { report, refresh, enabled } = useStudioSales(period);
  if (!enabled) return null;
  const data = report && !("failed" in report) ? report : undefined;
  return (
    <>
      <Row><Heading>Insights</Heading><Label meta>USD · Harare time</Label></Row>
      <Row>
        {periods.map((days) => (
          <Button
            key={days}
            title={`Last ${days} days`}
            shape="pill"
            variant={days === period ? "secondary" : "outline"}
            selected={days === period}
            onPress={() => setPeriod(days)}
          />
        ))}
      </Row>
      {!report ? (
        <Skeleton />
      ) : "failed" in report ? (
        <Notice message="Sales activity could not be loaded." retry={refresh} />
      ) : data ? (
        <>
          <Card>
            <Row>
              <View style={{ gap: 4 }}>
                <Label meta>Gross sales</Label>
                <Heading>{money(data.days.reduce((total, day) => total + Number(day.gross_minor), 0))}</Heading>
              </View>
              <View style={{ gap: 4 }}>
                <Label meta>Paid orders</Label>
                <Heading>{data.days.reduce((total, day) => total + day.orders, 0)}</Heading>
              </View>
            </Row>
            <StudioSalesChart days={data.days} period={period} />
          </Card>
          {afterChart}
          {data.days.length === 0 ? (
            <StudioIllustratedEmpty artwork="search" title="No paid orders in this period"
              detail="Paid orders will appear here." action="Refresh sales" onPress={refresh} compact />
          ) : (
            <Card>
              {data.days.map((day) => (
                <Row key={day.day}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Label strong>{formatDate.format(new Date(day.day))}</Label>
                    <Label meta>{day.orders} {day.orders === 1 ? "paid order" : "paid orders"}</Label>
                  </View>
                  <View style={{ gap: 4, alignItems: "flex-end" }}>
                    <Label strong>{money(Number(day.gross_minor))}</Label>
                    {day.commission_minor != null && <Label meta>Commission {money(Number(day.commission_minor))}</Label>}
                  </View>
                </Row>
              ))}
            </Card>
          )}
          {data.commission && (
            <Card>
              <Label strong>ShopSure commission</Label>
              <Label>Current rate for new paid orders is {data.commission.current_bps / 100}%.</Label>
              <Label meta>Existing orders keep the rate recorded when they were placed.</Label>
            </Card>
          )}
        </>
      ) : null}
    </>
  );
}
