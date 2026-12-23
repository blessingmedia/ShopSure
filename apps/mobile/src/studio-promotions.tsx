import React, { useEffect, useRef, useState } from "react";
import { Alert, Modal, ScrollView, View, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Button,
  Field,
  Heading,
  Label,
  Notice,
  Row,
  Skeleton,
  useMoney,
  useTokens,
  Empty,
} from "./ui";
import { IconAction } from "./catalog";
import { useLiveShop } from "./live-shop";
import { discountLabel } from "./discovery-order";
import Ionicons from "@expo/vector-icons/Ionicons";
type Item = {
  id: string;
  name: string;
  price_minor: number;
  previous_minor?: number;
  discount_percent?: number;
};
const path = "/api/retailer/promotions";
export function StudioPromotions({
  close,
  changed,
}: {
  close: () => void;
  changed: () => void;
}) {
  const shop = useLiveShop()!,
    t = useTokens(),
    { money } = useMoney();
  const [rows, setRows] = useState<Item[]>(),
    [ids, setIds] = useState<string[]>([]),
    [all, setAll] = useState(false),
    [value, setValue] = useState("5"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [query, setQuery] = useState("");
  const lock = useRef(false);
  async function read() {
    setError("");
    setRows(undefined);
    try {
      const data = await shop.requestWithSession<{ products: Item[] }>(path);
      if (!Array.isArray(data.products)) throw Error();
      setRows(data.products);
      setIds((prev) =>
        prev.filter((id) => data.products.some((row) => row.id === id)),
      );
    } catch {
      setError(
        "Could not load your published products. Check the connection and retry.",
      );
    }
  }
  useEffect(() => {
    void read();
  }, []);
  const targets = (rows ?? []).filter((row) => all || ids.includes(row.id));
  const percent = Number(value),
    valid = /^[1-9][0-9]?$/.test(value) && percent <= 90;
  const filtered = rows?.filter((row) =>
    row.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const active = targets.filter(
    (row) => row.previous_minor && row.previous_minor > row.price_minor,
  );
  async function submit(rate: number) {
    if (lock.current || !targets.length) return;
    lock.current = true;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      const result = await shop.requestWithSession<{
        updated: number;
        percent: number;
      }>(
        path,
        "PUT",
        all
          ? { scope: "all", percent: rate }
          : { scope: "selected", product_ids: ids, percent: rate },
      );
      if (!Number.isInteger(result.updated) || result.percent !== rate)
        throw Error();
      setStatus(
        (rate ? rate + "% off applied" : "Promotion ended") +
          " · " +
          result.updated +
          " updated",
      );
      if (!rate) {
        setAll(false);
        setIds([]);
      }
      changed();
      void shop.catalogue.refresh();
      await read();
    } catch {
      setError(
        "Could not confirm the change. Refresh prices before trying again. Check that the discount changes each price by at least a cent.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function confirm(rate: number) {
    Alert.alert(
      rate ? "Apply " + rate + "% off?" : "End promotion?",
      (all
        ? "All currently published products"
        : targets.length + " selected") +
        ". " +
        (rate
          ? "Replaces existing discounts until you end the promotion."
          : "Restores regular prices."),
      [
        { text: "Cancel", style: "cancel" },
        {
          text: rate ? "Apply discount" : "End promotion",
          onPress: () => void submit(rate),
        },
      ],
    );
  }
  return (
    <Modal
      visible
      onRequestClose={() => {
        if (!busy) close();
      }}
    >
      <SafeAreaView
        style={{ flex: 1, backgroundColor: t.background, padding: 16, gap: 12 }}
      >
        <Row>
          <IconAction
            name="arrow-back"
            label="Close promotions"
            disabled={busy}
            onPress={close}
          />
          <Heading>Promotions</Heading>
        </Row>
        {!!status && (
          <View accessibilityLiveRegion="polite">
            <Label strong>{status}</Label>
          </View>
        )}
        {!!error && <Notice message={error} retry={() => void read()} />}
        {!rows && !error && <Skeleton />}
        {rows?.length === 0 && (
          <Empty
            title="Publish a product to offer a discount"
            action="Back to products"
            onPress={close}
          />
        )}
        {!!rows?.length && (
          <>
            <Row>
              {[false, true].map((v) => (
                <Button
                  key={String(v)}
                  title={v ? "All published" : "Selected"}
                  variant={v === all ? "studio" : "secondary"}
                  disabled={busy}
                  onPress={() => {
                    setAll(v);
                    setStatus("");
                  }}
                />
              ))}
            </Row>
            <Row>
              {["5", "10", "15"].map((v) => (
                <Button
                  key={v}
                  title={v + "%"}
                  variant={v === value ? "studio" : "outline"}
                  disabled={busy}
                  onPress={() => {
                    setValue(v);
                    setStatus("");
                  }}
                />
              ))}
              <View style={{ flex: 1 }}>
                <Field
                  label="Custom percentage"
                  hideLabel
                  keyboardType="number-pad"
                  value={value}
                  maxLength={2}
                  editable={!busy}
                  onChangeText={(v) => {
                    setValue(v);
                    setStatus("");
                  }}
                />
              </View>
            </Row>
            <Label meta>
              {valid
                ? "Regular price → promotional price"
                : "Choose between 1% and 90%."}
            </Label>
            <Field
              label="Find product"
              hideLabel
              placeholder="Find product"
              value={query}
              onChangeText={setQuery}
            />
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 12 }}
            >
              {!filtered?.length && (
                <Empty
                  title="No matching products"
                  action="Clear search"
                  onPress={() => setQuery("")}
                />
              )}
              {filtered?.map((row) => {
                const selected = all || ids.includes(row.id),
                  regular = row.previous_minor ?? row.price_minor;
                return (
                  <Pressable
                    key={row.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    disabled={busy || all}
                    style={{
                      minHeight: 54,
                      flexDirection: "row",
                      gap: 8,
                      alignItems: "center",
                    }}
                    onPress={() => {
                      setStatus("");
                      setIds(
                        selected
                          ? ids.filter((id) => id !== row.id)
                          : [...ids, row.id],
                      );
                    }}
                  >
                    <Ionicons
                      name={selected ? "checkbox" : "square-outline"}
                      size={24}
                      color={selected ? t.primary : t.muted}
                    />
                    <View style={{ flex: 1 }}>
                      <Label strong>{row.name}</Label>
                      <Label meta>
                        {discountLabel(row)
                          ? discountLabel(row) +
                            " now · " +
                            money(row.price_minor)
                          : "Regular price"}
                      </Label>
                    </View>
                    <Label>
                      {money(regular)}
                      {selected && valid
                        ? " → " +
                          money(
                            Math.floor((regular * (100 - percent) + 50) / 100),
                          )
                        : ""}
                    </Label>
                  </Pressable>
                );
              })}
            </ScrollView>
            {!!active.length && (
              <Button
                variant="outline"
                title="End promotion"
                disabled={busy || !!error}
                onPress={() => confirm(0)}
              />
            )}
            <Button
              title={
                busy
                  ? "Saving…"
                  : !targets.length
                    ? "Select products"
                    : valid
                      ? "Apply " +
                        value +
                        "% off · " +
                        targets.length +
                        (targets.length === 1 ? " product" : " products")
                      : "Enter a percentage"
              }
              disabled={!valid || !targets.length || busy || !!error}
              onPress={() => confirm(percent)}
            />
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}
