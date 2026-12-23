import React, { useCallback, useContext, useState } from "react";
import {
  BackHandler,
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Switch,
} from "react-native";
import { Image } from "expo-image";
import { FlashList } from "@shopify/flash-list";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { BottomTabBarHeightContext } from "expo-router/js-tabs";
import { convertMinor } from "@shopsure/core/domain/exchange-rate.js";
import { art } from "./category-art";
import { IconAction } from "./catalog";
import { TrendSheet } from "./trend-presentation";
import { CatalogueGridSkeleton } from "./discovery-ui";
import {
  useTokens,
  useMoney,
  Heading,
  Label,
  Notice,
  Empty,
  Button,
} from "./ui";
import { readCataloguePage, cataloguePageSize, LiveProduct } from "./live-shop";
import { apiOrigin } from "./live-api";
import { childLabel, matchesSku } from "./category-filters";

const clear = { min: "", max: "", size: "", colour: "", stock: false };
const ordering = ["Featured", "Price low to high", "Price high to low", "Name"];
const row = { flexDirection: "row", alignItems: "center" } as const;
const distinct = (values: (string | null | undefined)[]) =>
  Array.from(new Set(values.filter((s): s is string => !!s)));
export function CategoryResults({
  category,
  close,
  tile,
  children,
}: {
  category: string;
  close: () => void;
  tile: (product: LiveProduct) => React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useTokens(),
    bar = useContext(BottomTabBarHeightContext) ?? 0;
  const { currency, rate } = useMoney();
  const [items, setItems] = useState<LiveProduct[]>(),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  const [search, setSearch] = useState(false),
    [query, setQuery] = useState(""),
    [child, setChild] = useState("");
  const [sheet, setSheet] = useState(""),
    [sort, setSort] = useState(0),
    [filters, setFilters] = useState(clear),
    [draft, setDraft] = useState(clear);
  React.useEffect(() => {
    setFilters((f) => ({ ...f, min: "", max: "" }));
    setSheet("");
  }, [currency]);
  const [limit, setLimit] = useState(cataloguePageSize);
  const back = () => {
    if (search) {
      setSearch(false);
      setQuery("");
    } else close();
  };
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [search, close]),
  );
  useFocusEffect(
    useCallback(() => {
      const ctrl = new AbortController();
      setError(false);
      async function load() {
        const rows = new Map<string, LiveProduct>();
        let after = "";
        do {
          const params = new URLSearchParams({
            limit: String(cataloguePageSize),
            category,
          });
          if (after) params.set("after", after);
          const page = await readCataloguePage(
            "/api/catalogue?" + params,
            ctrl.signal,
          );
          if (ctrl.signal.aborted) return;
          const next = page.at(-1)?.id;
          if (next && rows.has(next)) throw Error("Repeated cursor");
          page.forEach((p) => rows.set(p.id, p));
          setItems((previous) =>
            previous && previous.length > rows.size
              ? previous
              : [...rows.values()],
          );
          after = page.length === cataloguePageSize && next ? next : "";
        } while (after);
        setItems([...rows.values()]);
      }
      void load().catch(() => {
        if (!ctrl.signal.aborted) setError(true);
      });
      return () => ctrl.abort();
    }, [category, retry]),
  );
  const products = items ?? [];
  const choices = distinct(products.map((p) => childLabel(p, category)));
  const active = choices.length > 1 && choices.includes(child) ? child : "";
  const scoped = products.filter(
    (p) =>
      (!active || childLabel(p, category) === active) &&
      p.name
        .replace(/^QA sample \| /, "")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const variants = scoped.flatMap((p) => p.variants);
  const sizes = distinct(variants.map((v) => v.size)),
    colours = distinct(variants.map((v) => v.colour || v.color));
  const price = (p: LiveProduct) =>
    currency === "ZWG" && rate
      ? convertMinor(p.price_minor, rate.zwgPerUsd)
      : p.price_minor;
  function matches(f: typeof clear) {
    return scoped.filter(
      (p) =>
        price(p) >= Math.round(Number(f.min) * 100) &&
        (!f.max || price(p) <= Math.round(Number(f.max) * 100)) &&
        matchesSku(p, f),
    );
  }
  const results = matches(filters).sort(
    (a, b) =>
      (sort === 3
        ? a.name.localeCompare(b.name)
        : sort === 1
          ? a.price_minor - b.price_minor
          : sort === 2
            ? b.price_minor - a.price_minor
            : 0) || a.id.localeCompare(b.id),
  );
  const invalid =
    [draft.min, draft.max].some((s) => s && !/^\d+(\.\d{0,2})?$/.test(s)) ||
    (!!draft.max && Number(draft.max) < Number(draft.min));
  const chip = (name: string, selected: boolean, action: () => void) => (
    <Pressable
      key={name}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={action}
      style={{
        borderWidth: 1,
        borderColor: selected ? t.primary : t.border,
        borderRadius: 10,
        paddingHorizontal: 12,
        minHeight: 44,
        justifyContent: "center",
        backgroundColor: selected ? t.accent : t.card,
      }}
    >
      <Label>{name}</Label>
    </Pressable>
  );
  const reset = () => {
    setChild("");
    setQuery("");
    setFilters(clear);
    setLimit(cataloguePageSize);
  };
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: t.background }}
    >
      <View style={{ ...row, paddingHorizontal: 8 }}>
        <IconAction name="arrow-back" label="Go back" onPress={back} />
        <View style={{ flex: 1 }}>
          {search ? (
            <TextInput
              accessibilityLabel={"Search " + category}
              autoFocus
              placeholder={"Search " + category}
              placeholderTextColor={t.muted}
              value={query}
              onChangeText={setQuery}
              style={{ color: t.foreground, fontSize: 17, minHeight: 46 }}
            />
          ) : (
            <Heading>{category}</Heading>
          )}
        </View>
        <IconAction
          name={search ? "close" : "search-outline"}
          label={search ? "Clear search" : "Search " + category}
          onPress={() => {
            setQuery("");
            setSearch(!search);
          }}
        />
        <IconAction
          name="heart-outline"
          label="Wishlist"
          onPress={() => router.push("/wishlist")}
        />
      </View>
      {choices.length > 1 && (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              gap: 7,
            }}
          >
            {["", ...choices].map((name) => {
              const id = (category + "-" + (name || "all"))
                .toLowerCase()
                .replace(/ /g, "-");
              const key = products.find(
                (p) => childLabel(p, category) === name && p.image_key,
              )?.image_key;
              const selected = active === name;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setChild(name);
                    setFilters(clear);
                    setLimit(cataloguePageSize);
                  }}
                  style={{ alignItems: "center", gap: 4 }}
                >
                  <View
                    style={{
                      padding: 2,
                      borderRadius: 36,
                      borderWidth: 2,
                      borderColor: selected ? t.primary : t.background,
                    }}
                  >
                    <Image
                      source={
                        art[id] ??
                        (key && apiOrigin
                          ? {
                              uri: new URL(
                                "/media/" + encodeURIComponent(key) + "/thumb",
                                apiOrigin,
                              ).href,
                            }
                          : art[category.toLowerCase()])
                      }
                      cachePolicy="memory-disk"
                      style={{ width: 60, height: 60, borderRadius: 30 }}
                    />
                  </View>
                  <Text
                    style={{
                      fontFamily: selected ? "Inter-SemiBold" : "Inter-Regular",
                      fontSize: 13,
                      color: selected ? t.primary : t.foreground,
                    }}
                  >
                    {name || "All"}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}
      {items && (
        <View
          style={{
            ...row,
            paddingHorizontal: 16,
            borderTopWidth: 1,
            borderColor: t.border,
          }}
        >
          <View style={{ flex: 1 }}>
            <Label>
              {results.length +
                " " +
                (results.length === 1 ? "style" : "styles")}
            </Label>
          </View>
          {["Filter", "Sort"].map((label, i) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={() => {
                setDraft(filters);
                setSheet(label);
              }}
              style={{ ...row, minHeight: 46, paddingHorizontal: 9, gap: 6 }}
            >
              <Ionicons
                name={i ? "swap-vertical-outline" : "options-outline"}
                color={t.foreground}
                size={19}
              />
              <Label>{label}</Label>
            </Pressable>
          ))}
        </View>
      )}
      {Object.values(filters).some(Boolean) && (
        <View>
          <ScrollView
            horizontal
            contentContainerStyle={{
              paddingHorizontal: 12,
              gap: 6,
              paddingBottom: 8,
            }}
          >
            {(Object.keys(filters) as (keyof typeof clear)[]).map((k) =>
              filters[k]
                ? chip(
                    (k === "stock" ? "In stock" : k + " " + filters[k]) +
                      " \u00d7",
                    true,
                    () => setFilters({ ...filters, [k]: clear[k] }),
                  )
                : null,
            )}
          </ScrollView>
        </View>
      )}
      {children}
      {error && (
        <Notice
          message="Couldn't refresh these styles."
          retry={() => setRetry((n) => n + 1)}
        />
      )}
      {!items && !error && <CatalogueGridSkeleton />}
      {items && (
        <FlashList
          key={JSON.stringify([active, query, filters, sort])}
          data={results.slice(0, limit)}
          keyExtractor={(p) => p.id}
          numColumns={2}
          contentContainerStyle={{
            paddingHorizontal: 9,
            paddingBottom: bar + 20,
          }}
          renderItem={({ item }) => (
            <View style={{ marginHorizontal: 4, marginBottom: 14 }}>
              {tile(item)}
            </View>
          )}
          onEndReached={() =>
            setLimit((n) => (n < results.length ? n + cataloguePageSize : n))
          }
          ListEmptyComponent={
            <Empty
              title={
                products.length
                  ? "No matching styles"
                  : "No styles available yet"
              }
              action={
                products.length ? "Clear filters" : "Browse all categories"
              }
              onPress={products.length ? reset : close}
            />
          }
        />
      )}
      {!!sheet && (
        <TrendSheet
          title={sheet === "Filter" ? "Filters" : "Sort by"}
          close={() => setSheet("")}
        >
          {sheet === "Sort" ? (
            ordering.map((label, i) =>
              chip(label, i === sort, () => {
                setSort(i);
                setSheet("");
              }),
            )
          ) : (
            <>
              <Label strong>Price range ({currency})</Label>
              <View style={{ ...row, gap: 8 }}>
                {(["min", "max"] as const).map((k) => (
                  <TextInput
                    key={k}
                    accessibilityLabel={k + " price"}
                    value={draft[k]}
                    placeholder={k === "min" ? "Min" : "Max"}
                    keyboardType="decimal-pad"
                    placeholderTextColor={t.muted}
                    style={{
                      flex: 1,
                      color: t.foreground,
                      borderWidth: 1,
                      borderColor: t.border,
                      borderRadius: 10,
                      padding: 12,
                    }}
                    onChangeText={(s) => setDraft({ ...draft, [k]: s })}
                  />
                ))}
              </View>
              {invalid && (
                <Label>
                  Enter a valid price range with up to two decimal places.
                </Label>
              )}
              {(["size", "colour"] as const).map((k) => {
                const values = k === "size" ? sizes : colours;
                return (
                  !!values.length && (
                    <View key={k} style={{ gap: 6 }}>
                      <Label strong>{k === "size" ? "Size" : "Colour"}</Label>
                      <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
                        {values.map((v) =>
                          chip(v, draft[k] === v, () =>
                            setDraft({
                              ...draft,
                              [k]: draft[k] === v ? "" : v,
                            }),
                          ),
                        )}
                      </View>
                    </View>
                  )
                );
              })}
              <View style={{ ...row, justifyContent: "space-between" }}>
                <Label>In stock only</Label>
                <Switch
                  accessibilityLabel="In stock only"
                  value={draft.stock}
                  onValueChange={(stock) => setDraft({ ...draft, stock })}
                />
              </View>
              <Button
                title="Clear all"
                variant="outline"
                onPress={() => setDraft(clear)}
              />
              <Button
                title={"Show " + matches(draft).length + " styles"}
                disabled={invalid}
                onPress={() => {
                  setFilters(draft);
                  setSheet("");
                }}
              />
            </>
          )}
        </TrendSheet>
      )}
    </SafeAreaView>
  );
}
import Ionicons from "@expo/vector-icons/Ionicons";
