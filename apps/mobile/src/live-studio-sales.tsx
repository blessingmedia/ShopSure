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
type SalesDay = { day: string; orders: number; gross_minor: string };
type Report = {
  period: Period;
  attempt: number;
} & ({ days: SalesDay[] } | { failed: true });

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
      .requestWithSession<{ days: SalesDay[] }>(
        `/api/retailer/studio/sales?days=${period}`,
      )
      .then(
        (response) => {
          if (current) {
            setResult(
              Array.isArray(response?.days)
                ? { period, attempt, days: response.days }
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
              <Label strong>{money(Number(day.gross_minor))}</Label>
            </Row>
          ))}
        </Card>
      )}
    </>
  );
}
