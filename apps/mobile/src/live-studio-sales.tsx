import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useLiveShop } from "./live-shop";
import {
  Button,
  Card,
  Empty,
  Heading,
  Label,
  Notice,
  Row,
  Skeleton,
  money,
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

export function LiveStudioSales() {
  const shop = useLiveShop();
  const [period, setPeriod] = useState<Period>("7");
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

  if (!shop?.pilotRetailer) return null;
  return (
    <>
      <Heading>Sales activity</Heading>
      <Label meta>
        Paid orders by order date in Harare. Amounts show gross order value in
        USD.
      </Label>
      {report && !("failed" in report) && report.commission && (
        <Card>
          <Label strong>ShopSure commission</Label>
          <Label>
            Current rate for new paid orders is{" "}
            {report.commission.current_bps / 100}%.
          </Label>
          <Label meta>
            Existing orders keep the rate recorded when they were placed.
          </Label>
        </Card>
      )}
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
      ) : report.days.length === 0 ? (
        <Empty
          title="No paid orders in this period"
          action="Refresh sales"
          onPress={refresh}
        />
      ) : (
        <Card>
          {report.days.map((day) => (
            <Row key={day.day}>
              <View style={{ flex: 1, gap: 4 }}>
                <Label strong>{formatDate.format(new Date(day.day))}</Label>
                <Label meta>
                  {day.orders} {day.orders === 1 ? "paid order" : "paid orders"}
                </Label>
              </View>
              <View style={{ gap: 4, alignItems: "flex-end" }}>
                <Label strong>{money(Number(day.gross_minor))}</Label>
                {day.commission_minor != null && (
                  <Label meta>
                    Commission {money(Number(day.commission_minor))}
                  </Label>
                )}
              </View>
            </Row>
          ))}
        </Card>
      )}
    </>
  );
}
