import React, { useEffect, useRef, useState } from "react";
import { Alert, Modal, FlatList, View, Pressable } from "react-native";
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
  const [revision, setRevision] = useState("");
  const [maxSelection, setMaxSelection] = useState(0);
  const readId = useRef(0);
  const lock = useRef(false);
  async function read() {
    const serial = ++readId.current;
    setError("");
    setRows(undefined);
    setRevision("");
    setAll(false);
    setIds([]);
    setQuery("");
    try {
      const data = await shop.requestWithSession<{
        products: Item[];
        revision: string;
        max_selection: number;
      }>(path);
      if (serial !== readId.current) return;
      if (!Array.isArray(data.products)) throw Error();
      if (
        !/^[a-f0-9]{64}$/.test(data.revision) ||
        !Number.isInteger(data.max_selection) ||
        data.max_selection < 1
      ) {
        setError(
          "Promotions need an updated shop service. Refresh to check availability.",
        );
        return;
      }
      setRevision(data.revision);
      setMaxSelection(data.max_selection);
      setRows(data.products);
    } catch {
      if (serial !== readId.current) return;
      setError(
        "Could not load your published products. Check the connection and retry.",
      );
    }
  }
  useEffect(() => {
    void read();
    return () => {
      readId.current++;
    };
  }, []);
  const selectedIds = new Set(ids);
  const targets = (rows ?? []).filter((row) => all || selectedIds.has(row.id));
  const percent = Number(value),
    valid = /^[1-9][0-9]?$/.test(value) && percent <= 90;
  const filtered = rows?.filter((row) =>
    row.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const active = targets.filter(
    (row) => row.previous_minor && row.previous_minor > row.price_minor,
  );
  const tooSmall =
    valid &&
    targets.find((row) => {
      const regular = row.previous_minor ?? row.price_minor;
      const next = Math.floor((regular * (100 - percent) + 50) / 100);
      return next < 1 || next >= regular;
    });
  async function submit(rate: number) {
    if (!revision || lock.current || !targets.length) return;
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
          ? { scope: "all", percent: rate, revision }
          : { scope: "selected", product_ids: ids, percent: rate, revision },
      );
      if (result.updated !== targets.length || result.percent !== rate)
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
    } catch (failure) {
      setRevision("");
      setRows(undefined);
      const code = (failure as { code?: string })?.code;
      setError(
        code === "promotion_products_changed" ||
          code === "promotion_refresh_required"
          ? "Published products or prices changed. Refresh and review your selection."
          : "Change unconfirmed. Refresh prices and check which discounts are active before applying again.",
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
        ? "All " +
          targets.length +
          " published products, including those outside this search"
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
        {!!error && (
          <Notice
            message={error}
            retryLabel="Refresh prices"
            retry={() => void read()}
          />
        )}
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
              {tooSmall
                ? "Choose another discount for " +
                  tooSmall.name +
                  ". The price must change and stay above zero."
                : valid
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
            {!all && ids.length >= maxSelection && (
              <Label meta>
                Selection limit reached. Remove a product or choose All
                published.
              </Label>
            )}
            <FlatList
              data={filtered}
              keyExtractor={(row) => row.id}
              ListEmptyComponent={
                <Empty
                  title="No matching products"
                  action="Clear search"
                  onPress={() => setQuery("")}
                />
              }
              keyboardShouldPersistTaps="handled"
              renderItem={({ item: row }) => {
                const selected = all || selectedIds.has(row.id),
                  regular = row.previous_minor ?? row.price_minor;
                return (
                  <Pressable
                    key={row.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    disabled={
                      busy || all || (!selected && ids.length >= maxSelection)
                    }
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
              }}
            />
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
              disabled={
                !valid || !!tooSmall || !targets.length || busy || !!error
              }
              onPress={() => confirm(percent)}
            />
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}
