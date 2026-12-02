import React, { useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Modal,
  Keyboard,
  Alert,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { saveListing } from "@shopsure/core/demo/native.js";
import { context, useDemo } from "./state";
import {
  filterListings,
  lowStockVariants,
} from "@shopsure/core/studio/domain.js";
import type { Product } from "./state";
import {
  Card,
  Label,
  Heading,
  Field,
  Button,
  Photo,
  Empty,
  Row,
  money,
  useTokens,
  Notice,
} from "./ui";

export type ListingFilters = { query: string; status: string; sort: string };
const statuses = [
  "All",
  "Published",
  "Drafts",
  "Low stock",
  "Archived",
  "Submitted for Review",
  "Changes Required",
];
const sorts = [
  { value: "newest", label: "Newest first" },
  { value: "name", label: "Name A–Z" },
  { value: "price", label: "Price low to high" },
  { value: "stock", label: "Stock low to high" },
];

export function StudioBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const t = useTokens();
  const danger = [
    "Stock issue",
    "Out of stock",
    "Cancelled",
    "Unavailable",
    "Exception",
    "Rejected",
  ].includes(status);
  const warning = [
    "Low stock",
    "Changes Required",
    "New",
    "Available",
  ].includes(status);
  const neutral = ["Draft", "Archived", "Submitted for Review"].includes(
    status,
  );
  const color = danger
    ? t.danger
    : warning
      ? t.warning
      : neutral
        ? t.muted
        : t.primary;
  const backgroundColor = danger
    ? t.dangerSurface
    : warning
      ? t.warningSurface
      : neutral
        ? t.background
        : t.accent;
  return (
    <View
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor,
        borderRadius: 12,
        paddingHorizontal: 8,
        paddingVertical: 4,
      }}
    >
      <Ionicons
        name={
          danger || warning
            ? "alert-circle-outline"
            : neutral
              ? "document-text-outline"
              : "checkmark-circle-outline"
        }
        size={14}
        color={color}
      />
      <Text
        style={{
          flexShrink: 1,
          color,
          fontFamily: "Inter-Medium",
          fontSize: 12,
          lineHeight: 18,
        }}
      >
        {label ||
          (status === "New"
            ? "Awaiting confirmation"
            : status === "Available"
              ? "Availability confirmed"
              : status)}
      </Text>
    </View>
  );
}

function StudioProduct({
  product: p,
  onMenu,
}: {
  product: Product;
  onMenu: () => void;
}) {
  const t = useTokens();
  const stock = p.variants.reduce((sum, v) => sum + v.stock, 0);
  const status = p.variants.some((v) => v.stockHold)
    ? "Stock issue"
    : p.status === "Published" && stock === 0
      ? "Out of stock"
      : p.status === "Published" && lowStockVariants(p).length
        ? "Low stock"
        : p.status;
  const edit = () =>
    router.push({ pathname: "/listing", params: { id: p.id } });
  return (
    <Card spacing="compact" fill>
      <View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${p.name}`}
          onPress={edit}
        >
          <Photo
            name={p.image}
            label={p.name}
            aspectRatio={4 / 3}
            fit="cover"
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Options for ${p.name}`}
          onPress={onMenu}
          style={{
            position: "absolute",
            top: 6,
            right: 6,
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: t.card,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: t.border,
          }}
        >
          <Ionicons name="ellipsis-vertical" size={20} color={t.foreground} />
        </Pressable>
      </View>
      <Text
        numberOfLines={2}
        style={{
          fontFamily: "Inter-Medium",
          color: t.foreground,
          fontSize: 14,
          lineHeight: 21,
          minHeight: 42,
        }}
      >
        {p.name}
      </Text>
      <Text
        style={{
          color: t.primary,
          fontSize: 14,
          lineHeight: 21,
          fontFamily: "Inter-Bold",
        }}
      >
        {money(p.priceCents)}
      </Text>
      <Label meta>Available: {stock}</Label>
      <StudioBadge status={status} />
      <Label meta>
        {p.variants.reduce((n, v) => n + (v.onHand ?? v.stock), 0)} on hand /{" "}
        {p.variants.reduce((n, v) => n + (v.reserved || 0), 0)} reserved
      </Label>
      <View style={{ flex: 1 }} />
      <View style={{ alignItems: "flex-start" }}>
        <Button
          title="Edit stock"
          accessibilityLabel={`Edit stock for ${p.name}`}
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: "/listing",
              params: { id: p.id, stock: "1" },
            })
          }
        />
      </View>
    </Card>
  );
}

export function StudioProducts({
  products,
  filters,
  onFilters,
}: {
  products: Product[];
  filters: ListingFilters;
  onFilters: (filters: ListingFilters) => void;
}) {
  const t = useTokens();
  const { height } = useWindowDimensions();
  const [sortOpen, setSortOpen] = useState(false);
  const [menu, setMenu] = useState<Product | null>(null),
    [error, setError] = useState("");
  const { mutate, busy } = useDemo();
  const pending = useRef(false);
  const retry = useRef<(() => void) | undefined>(undefined);
  const changeStatus = async (productId: string, target: string) => {
    if (pending.current) return;
    pending.current = true;
    retry.current = () => void changeStatus(productId, target);
    setError("");
    try {
      await mutate((s) => {
        const current = s.catalog.find(
          (p) => p.id === productId && p.sellerId === s.session?.sellerId,
        );
        if (!current) throw Error("This listing is no longer available.");
        return saveListing(s, current, target, context());
      });
      setMenu(null);
    } catch (e) {
      setError((e as Error).message);
      setMenu(null);
    } finally {
      pending.current = false;
    }
  };
  const results: Product[] = filterListings(products, filters);
  return (
    <>
      <View style={{ gap: 8 }}>
        <Heading>Products</Heading>
        <Label meta>Manage listings, stock and drafts.</Label>
      </View>
      {error && <Notice message={error} retry={retry.current} />}
      <Field
        label="Search Studio products"
        hideLabel
        placeholder="Search products…"
        value={filters.query}
        onChangeText={(query) => onFilters({ ...filters, query })}
        returnKeyType="search"
        onSubmitEditing={() => Keyboard.dismiss()}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 8 }}
      >
        {statuses.map((status) => (
          <Button
            key={status}
            title={status}
            accessibilityLabel={`Filter ${status}`}
            selected={filters.status === status}
            variant={filters.status === status ? "studio" : "outline"}
            onPress={() => {
              Keyboard.dismiss();
              onFilters({ ...filters, status });
            }}
          />
        ))}
      </ScrollView>
      <Button
        title="Add product"
        variant="studio"
        onPress={() => router.push("/listing")}
      />
      <Row>
        <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
          <Label meta>
            {results.length} {results.length === 1 ? "product" : "products"}
          </Label>
        </View>
        <Button
          title={
            sorts.find((s) => s.value === filters.sort)?.label ||
            "Sort listings"
          }
          accessibilityLabel="Sort listings"
          variant="outline"
          onPress={() => {
            Keyboard.dismiss();
            setSortOpen(true);
          }}
        />
      </Row>
      {!results.length ? (
        <Empty
          title={products.length ? "No listings match" : "No listings yet"}
          icon="pricetag-outline"
          description={products.length ? "Clear your filters to see all listings." : "Add a product to start building your storefront."}
          action={
            products.length ? "Clear listing filters" : "Create a listing"
          }
          onPress={() =>
            products.length
              ? onFilters({ query: "", status: "All", sort: "newest" })
              : router.push("/listing")
          }
        />
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {results.map((p) => (
            <View key={p.id} style={{ width: "48%" }}>
              <StudioProduct product={p} onMenu={() => setMenu(p)} />
            </View>
          ))}
        </View>
      )}
      <Modal
        visible={sortOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: t.overlay }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close listing sort choices"
            style={{ flex: 1 }}
            onPress={() => setSortOpen(false)}
          />
          <SafeAreaView
            edges={["bottom", "left", "right"]}
            style={{ padding: 16, maxHeight: height * 0.85 }}
          >
            <ScrollView>
              <Card>
                <Heading>Sort listings</Heading>
                {sorts.map((sort) => (
                  <Button
                    key={sort.value}
                    title={sort.label}
                    selected={filters.sort === sort.value}
                    variant={filters.sort === sort.value ? "studio" : "outline"}
                    onPress={() => {
                      onFilters({ ...filters, sort: sort.value });
                      setSortOpen(false);
                    }}
                  />
                ))}
                <Button
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setSortOpen(false)}
                />
              </Card>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
      <Modal
        visible={!!menu}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!busy) setMenu(null);
        }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: t.overlay }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close product options"
            style={{ flex: 1 }}
            disabled={busy}
            onPress={() => setMenu(null)}
          />
          <View style={{ padding: 16, flexShrink: 1 }}>
            <ScrollView>
              <Card>
                <Heading>{menu?.name}</Heading>
                {menu?.status === "Published" && (
                  <Button
                    title="View product"
                    variant="outline"
                    onPress={() => {
                      const id = menu.id;
                      setMenu(null);
                      router.push({
                        pathname: "/product/[id]",
                        params: { id },
                      });
                    }}
                  />
                )}
                <Button
                  title="Edit product details"
                  variant="outline"
                  disabled={busy}
                  onPress={() => {
                    if (!menu) return;
                    const id = menu.id;
                    setMenu(null);
                    router.push({ pathname: "/listing", params: { id } });
                  }}
                />
                <Button
                  title="Edit stock"
                  variant="outline"
                  disabled={busy}
                  onPress={() => {
                    if (!menu) return;
                    const id = menu.id;
                    setMenu(null);
                    router.push({
                      pathname: "/listing",
                      params: { id, stock: "1" },
                    });
                  }}
                />
                {menu?.status === "Archived" ? (
                  <Button
                    title="Restore to drafts"
                    variant="studio"
                    disabled={busy}
                    onPress={() => void changeStatus(menu.id, "Draft")}
                  />
                ) : (
                  <Button
                    title="Archive listing"
                    variant="outline"
                    disabled={busy}
                    onPress={() => {
                      if (!menu) return;
                      const id = menu.id;
                      setMenu(null);
                      Alert.alert(
                        "Archive this listing?",
                        "It will be hidden from shoppers. Existing orders and their reserved stock stay intact.",
                        [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Archive",
                            onPress: () => void changeStatus(id, "Archived"),
                          },
                        ],
                      );
                    }}
                  />
                )}
                <Button
                  title="Cancel"
                  variant="secondary"
                  disabled={busy}
                  onPress={() => setMenu(null)}
                />
              </Card>
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}
