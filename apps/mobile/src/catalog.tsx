import { BrandLogo } from "./ui";
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  ScrollView,
  Pressable,
  Text,
  Modal,
  Keyboard,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import Svg, { Defs, LinearGradient, Stop, Rect } from "react-native-svg";
import { router, useLocalSearchParams } from "expo-router";
import { categories, lookIds } from "@shopsure/core/data/catalog.js";
import { filterCatalog } from "@shopsure/core/domain/discovery.js";
import { basket, owner, toggleWish } from "@shopsure/core/demo/native.js";
import { useDemo, Product } from "./state";
import {
  Screen,
  Card,
  Heading,
  Label,
  Button,
  Field,
  Row,
  Photo,
  Empty,
  Notice,
  useMoney,
  useTokens,
} from "./ui";
import { assets } from "./assets";
import { canShop, customerAction, CustomerAccess } from "./customer-access";
import { CurrencyNote, CurrencySwitch } from "./currency";
import { BagBadge } from "./bag-badge";
import { QuickAdd } from "./quick-add";

type IconName = React.ComponentProps<typeof Ionicons>["name"];
const categoryIcons: Record<string, IconName> = {
  Women: "woman-outline",
  Men: "shirt-outline",
  Jewelry: "diamond-outline",
  Bags: "bag-handle-outline",
  Shoes: "footsteps-outline",
  Accessories: "glasses-outline",
};
const categoryPhotography: Record<string, string> = {
  Women: "clean-dress.webp",
  Men: "supplied-royal-blazer.webp",
  Jewelry: "accessory-necklace.webp",
  Bags: "clean-bag.webp",
  Shoes: "clean-other.webp",
  Accessories: "accessory-sunglasses.webp",
};
export function BrandBrowseHeader() {
  return (
    <View
      style={{
        paddingHorizontal: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <BrandLogo
        contentFit="contain"
        style={{ width: 140, height: 52 }}
        accessibilityLabel="ShopSure"
      />
      <IconAction
        name="search-outline"
        label="Search products"
        onPress={() => router.push("/search")}
      />
    </View>
  );
}
export function IconAction({
  name,
  label,
  onPress,
  selected = false,
  badgeCount = 0,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  selected?: boolean;
  badgeCount?: number;
}) {
  const t = useTokens();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={badgeCount > 0 ? badgeCount + " items in bag" : undefined}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: t.card,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <Ionicons
        name={name}
        size={23}
        color={
          selected ? (name === "heart" ? t.wishlist : t.primary) : t.foreground
        }
      />
      <BagBadge count={badgeCount} />
    </Pressable>
  );
}
export function SectionHeader({
  title,
  onMore,
}: {
  title: string;
  onMore: () => void;
}) {
  const t = useTokens();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{
          flex: 1,
          fontSize: 18,
          fontWeight: "700",
          fontFamily: "Inter-Bold",
          letterSpacing: -0.5,
          color: t.foreground,
        }}
      >
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`See more ${title}`}
        onPress={onMore}
        style={{
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
        }}
      >
        <Text
          style={{
            fontSize: 12,
            fontWeight: "600",
            fontFamily: "Inter-SemiBold",
            color: t.primary,
          }}
        >
          See More
        </Text>
        <Ionicons name="chevron-forward" size={16} color={t.primary} />
      </Pressable>
    </View>
  );
}
export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {products.map((p) => (
        <View key={p.id} style={{ width: "48%" }}>
          <ProductTile product={p} />
        </View>
      ))}
    </View>
  );
}
export function ProductTile({ product: p }: { product: Product }) {
  const { money } = useMoney();
  const t = useTokens(),
    { state, mutate, busy } = useDemo();
  const [error, setError] = useState("");
  const savingWish = useRef(false);
  const [quick, setQuick] = useState(false),
    [added, setAdded] = useState(false);
  const saved = !!state?.wishlists[owner(state)]?.includes(p.id);
  const productBagCount = state ? basket(state).filter((line: {id:string})=>line.id===p.id).reduce((sum:number,line:{qty:number})=>sum+line.qty,0) : 0;
  const available = p.variants.some((v) => v.stock > 0 && !v.stockHold);
  const availableSizeCount = new Set(
    p.variants.filter((v) => v.stock > 0 && !v.stockHold).map((v) => v.size),
  ).size;
  const saveWish = async () => {
    if (!canShop(state)) {
      customerAction(state, { next: "save-wishlist", productId: p.id });
      return;
    }
    if (busy || savingWish.current) return;
    savingWish.current = true;
    setError("");
    try {
      await mutate((s) => toggleWish(s, p.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      savingWish.current = false;
    }
  };
  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${p.name}, ${money(p.priceCents)}`}
          onPress={() => router.push(`/product/${p.id}`)}
        >
          <Photo name={p.image} aspectRatio={0.83} fit="cover" label={p.name} />
        </Pressable>
        <View style={{ position: "absolute", top: 8, right: 8 }}>
          <IconAction
            name={saved ? "heart" : "heart-outline"}
            label={`${saved ? "Unsave" : "Save"} ${p.name}`}
            selected={saved}
            onPress={() => void saveWish()}
          />
        </View>
        {!!(p.originalCents || p.isNew) && (
          <View
            style={{
              position: "absolute",
              top: 10,
              left: 8,
              backgroundColor: t.primary,
              paddingHorizontal: 6,
              paddingVertical: 3,
              borderRadius: 4,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "600",
                fontFamily: "Inter-SemiBold",
                color: t.onPrimary,
              }}
            >
              {p.originalCents ? "SALE" : "NEW"}
            </Text>
          </View>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/product/${p.id}`)}
        accessibilityLabel={`View ${p.name}`}
      >
        <Label>{p.name}</Label>
      </Pressable>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <Label strong>{money(p.priceCents)}</Label>
        {!!p.originalCents && (
          <Text
            style={{
              textDecorationLine: "line-through",
              color: t.muted,
              fontSize: 12,
            }}
          >
            {money(p.originalCents)}
          </Text>
        )}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 4,
        }}
      >
        <View style={{ flex: 1 }}>
          <Label meta>
            {available
              ? p.sizes[0] === "One Size"
                ? "One Size"
                : `${availableSizeCount} sizes available`
              : "Currently unavailable"}
          </Label>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Quick add ${p.name}`}
          accessibilityHint={productBagCount ? productBagCount + " of this product in bag" : undefined}
          accessibilityState={{ disabled: !available }}
          disabled={!available}
          onPress={() => {
            setAdded(false);
            setQuick(true);
          }}
          style={{
            minWidth: 44,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons
            name="cart-outline"
            size={21}
            color={available ? t.primary : t.muted}
          />
          <BagBadge count={productBagCount} />
        </Pressable>
      </View>
      {added && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View bag after adding ${p.name}`}
          onPress={() => router.push("/(tabs)/bag")}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Label strong>Added · View Bag →</Label>
        </Pressable>
      )}
      {quick && (
        <QuickAdd
          product={p}
          close={() => setQuick(false)}
          added={() => {
            setQuick(false);
            setAdded(true);
          }}
        />
      )}
      {!!error && <Notice message={error} retry={() => void saveWish()} />}
    </View>
  );
}
export function Browse({ mode = "home" }: { mode?: string }) {
  const { state } = useDemo(),
    t = useTokens();
  const params = useLocalSearchParams<{
    category?: string;
    newOnly?: string;
    sellerId?: string;
  }>();
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState(params.category || "All");
  const [sort, setSort] = useState("featured"),
    [inStock, setInStock] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const { height } = useWindowDimensions();
  useEffect(() => {
    if (params.category !== undefined) setCategory(params.category);
  }, [params.category]);
  if (!state) return null;
  if (mode === "wishlist" && !canShop(state))
    return <CustomerAccess intent={{ next: "wishlist" }} />;
  const saved = state.wishlists[owner(state)] || [];
  const hasBrowseFilters = !!query.trim() || category !== "All" || inStock;
  const store = params.sellerId ? state.stores[params.sellerId] : undefined;
  const searchIdle =
    mode === "search" &&
    !query.trim() &&
    category === "All" &&
    !inStock &&
    sort === "featured" &&
    params.newOnly !== "true";
  const products = filterCatalog(
    state.catalog.filter(
      (p) =>
        p.status === "Published" &&
        (mode !== "wishlist" || saved.includes(p.id)) &&
        (mode !== "look" || lookIds.includes(p.id)) &&
        (!params.sellerId || p.sellerId === params.sellerId) &&
        (category === "All" || p.category === category) &&
        (params.newOnly !== "true" || p.isNew) &&
        `${p.name} ${p.category}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    ),
    { sort, inStock },
  );
  const sortChoices = [
    { text: "Featured", value: "featured" },
    { text: "New arrivals", value: "newest" },
    { text: "Price: low to high", value: "price-asc" },
    { text: "Price: high to low", value: "price-desc" },
  ];
  const more = (category = "All", newOnly = false) =>
    router.push({
      pathname: "/search",
      params: { category, newOnly: String(newOnly) },
    });
  if (mode === "categories")
    return (
      <Screen title="Categories" back={false} header={<BrandBrowseHeader />}>
        <View style={{ gap: 8 }}>
          <Label meta>FIND YOUR FIT</Label>
          <Heading>Shop by category</Heading>
          <Label meta>
            Discover fashion from Zimbabwe's local sellers, curated for your
            everyday and every occasion.
          </Label>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {categories.map((c) => (
            <View key={c.id} style={{ width: "48%", gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Browse ${c.label}`}
                onPress={() => more(c.id)}
                style={{ borderRadius: 12, overflow: "hidden" }}
              >
                <Photo
                  name={categoryPhotography[c.id]}
                  label={`${c.label} collection`}
                  aspectRatio={0.8}
                  fit="cover"
                />
                <Svg
                  pointerEvents="none"
                  width="100%"
                  height="100%"
                  style={{ position: "absolute" }}
                >
                  <Defs>
                    <LinearGradient
                      id="categoryShade"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <Stop
                        offset="35%"
                        stopColor={t.photoShade}
                        stopOpacity={0}
                      />
                      <Stop
                        offset="100%"
                        stopColor={t.photoShade}
                        stopOpacity={0.8}
                      />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" fill="url(#categoryShade)" />
                </Svg>
                <View
                  style={{
                    position: "absolute",
                    bottom: 16,
                    left: 14,
                    right: 14,
                    gap: 6,
                  }}
                >
                  <Ionicons
                    name={categoryIcons[c.id]}
                    size={20}
                    color={t.onPhoto}
                  />
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "Inter-Bold",
                        fontSize: 16,
                        color: t.onPhoto,
                      }}
                    >
                      {c.label}
                    </Text>
                    <Ionicons
                      name="arrow-forward"
                      size={20}
                      color={t.onPhoto}
                    />
                  </View>
                </View>
              </Pressable>
            </View>
          ))}
        </View>
      </Screen>
    );
  const homeHeader = (
    <View
      style={{
        paddingHorizontal: 16,
        paddingBottom: 12,
        gap: 8,
        backgroundColor: t.background,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <BrandLogo
          contentFit="contain"
          style={{ width: 140, height: 52 }}
          accessibilityLabel="ShopSure"
        />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <CurrencySwitch />
          <IconAction
            name="notifications-outline"
            label="Notifications"
            onPress={() => router.push("/notifications")}
          />
        </View>
      </View>
      <CurrencyNote />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change delivery location"
        onPress={() => router.push("/preferences")}
        style={{
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: t.accent,
          borderRadius: 12,
          paddingHorizontal: 12,
        }}
      >
        <Ionicons name="location-outline" size={18} color={t.primary} />
        <View style={{ flex: 1 }}>
          <Label meta>
            Delivering to {state.preferences[owner(state)]?.town || "Harare"},
            Zimbabwe
          </Label>
        </View>
        <Ionicons name="chevron-down" size={16} color={t.muted} />
      </Pressable>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search products"
          onPress={() => router.push("/search")}
          style={{
            flex: 1,
            minHeight: 48,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            backgroundColor: t.card,
            borderRadius: 12,
            paddingHorizontal: 12,
          }}
        >
          <Ionicons name="search-outline" size={22} color={t.muted} />
          <Label meta>Search products</Label>
        </Pressable>
        <IconAction
          name="scan-outline"
          label="Image search"
          onPress={() => customerAction(state, { next: "visual-search" })}
        />
      </View>
    </View>
  );
  return (
    <Screen
      title={
        mode === "home"
          ? "ShopSure"
          : mode === "store"
            ? store?.name ||
              state.catalog.find((p) => p.sellerId === params.sellerId)
                ?.seller ||
              "Retailer storefront"
            : mode === "look"
              ? "Shop the Look"
              : mode === "wishlist"
                ? "Your wishlist"
                : mode === "categories"
                  ? "Categories"
                  : mode === "trends"
                    ? "Trending styles"
                    : "Search"
      }
      back={!["home", "categories", "trends"].includes(mode)}
      header={
        mode === "home" ? (
          homeHeader
        ) : mode === "trends" ? (
          <BrandBrowseHeader />
        ) : mode === "search" ? (
          <View
            style={{
              paddingHorizontal: 16,
              paddingVertical: 8,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            }}
          >
            <IconAction
              name="arrow-back"
              label="Go back"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/(tabs)")
              }
            />
            <View style={{ flex: 1 }}>
              <Field
                label="Search styles"
                hideLabel
                value={query}
                onChangeText={setQuery}
                placeholder="Search fashion"
                returnKeyType="search"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
            </View>
            {!!query && (
              <IconAction
                name="close"
                label="Clear search"
                onPress={() => setQuery("")}
              />
            )}
          </View>
        ) : undefined
      }
      list={
        mode === "home" || searchIdle
          ? undefined
          : {
              data: products,
              renderItem: ({ item }) => <ProductTile product={item} />,
              empty: (
                <Empty
                  title={
                    mode === "wishlist" && !hasBrowseFilters && !saved.length
                      ? "Save something you love"
                      : "No styles found"
                  }
                  action={hasBrowseFilters ? "Clear filters" : "Explore styles"}
                  onPress={() => {
                    setQuery("");
                    setCategory("All");
                    setInStock(false);
                    setSort("featured");
                    if (hasBrowseFilters) return;
                    if (mode === "wishlist") router.push("/(tabs)");
                    if (params.newOnly === "true" || mode === "store")
                      router.push("/search");
                  }}
                />
              ),
            }
      }
    >
      {mode === "store" && store && (
        <View style={{ gap: 12 }}>
          {!!store.cover && (
            <Photo
              name={store.cover}
              label={`${store.name} storefront cover`}
              aspectRatio={768 / 167}
              fit="contain"
            />
          )}
          {!!store.location && <Label meta>{store.location}</Label>}
          {!!store.description && <Label>{store.description}</Label>}
        </View>
      )}
      {mode === "home" && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Shop the curated emerald look"
          onPress={() => router.push("/look")}
          style={{
            flexDirection: "row",
            height: 170,
            borderRadius: 16,
            overflow: "hidden",
            backgroundColor: t.accent,
          }}
        >
          <View
            style={{ flex: 1.2, justifyContent: "center", gap: 8, padding: 16 }}
          >
            <Text
              style={{
                fontSize: 12,
                letterSpacing: 1.4,
                fontWeight: "700",
                fontFamily: "Inter-Bold",
                color: t.primary,
              }}
            >
              THE LOCAL EDIT
            </Text>
            <Text
              style={{
                fontSize: 24,
                fontWeight: "800",
                fontFamily: "Inter-ExtraBold",
                letterSpacing: -0.8,
                lineHeight: 26,
                color: t.foreground,
              }}
            >
              Fresh looks.{"\n"}Local finds.
            </Text>
            <Label meta>Fashion for every you.</Label>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                fontFamily: "Inter-SemiBold",
                color: t.primary,
              }}
            >
              Shop the Look →
            </Text>
          </View>
          <Image
            source={assets["editorial.webp"]}
            contentFit="cover"
            contentPosition="top"
            style={{ flex: 1, height: "100%" }}
          />
        </Pressable>
      )}
      {mode === "search" && (
        <Heading>
          {params.newOnly === "true"
            ? "New arrivals"
            : category === "All"
              ? "Search styles"
              : `${category} styles`}
        </Heading>
      )}
      {mode === "trends" && <Heading>Trending styles</Heading>}
      {searchIdle && (
        <View style={{ gap: 12 }}>
          <Label>Try a product or category</Label>
          <Row>
            {["blazer", "dress", "hoodie", "handbag", "sunglasses"].map(
              (term) => (
                <Button
                  key={term}
                  title={term}
                  variant="secondary"
                  onPress={() => setQuery(term)}
                />
              ),
            )}
          </Row>
        </View>
      )}
      {!["home", "search", "trends"].includes(mode) && (
        <Field
          label="Search styles"
          value={query}
          onChangeText={setQuery}
          placeholder="Blazers, bags, shoes…"
          returnKeyType="search"
        />
      )}
      {mode !== "home" && !searchIdle && (
        <Row>
          <Label meta>
            {products.length} {products.length === 1 ? "style" : "styles"}
          </Label>
          <Button
            title="Sort styles"
            variant="secondary"
            onPress={() => {
              Keyboard.dismiss();
              setSortOpen(true);
            }}
          />
          <Button
            title={category !== "All" || inStock ? "Filters · On" : "Filters"}
            accessibilityLabel="Filters"
            variant={category !== "All" || inStock ? "primary" : "secondary"}
            onPress={() => {
              Keyboard.dismiss();
              setFilterOpen(true);
            }}
          />
        </Row>
      )}
      {mode === "home" && (
        <>
          <View style={{ gap: 12 }}>
            <SectionHeader
              title={
                category === "All" ? "Trending right now" : `${category} picks`
              }
              onMore={() => more(category)}
            />
            {products.length ? (
              <ProductGrid products={products.slice(0, 6)} />
            ) : (
              <Empty
                title="No styles found"
                action="Explore all styles"
                onPress={() => setCategory("All")}
              />
            )}
          </View>
          {category === "All" &&
            ["Men", "Women"].map((c) => (
              <View key={c} style={{ gap: 12 }}>
                <SectionHeader title={`${c} Picks`} onMore={() => more(c)} />
                <ProductGrid
                  products={state.catalog
                    .filter((p) => p.status === "Published" && p.category === c)
                    .slice(0, 4)}
                />
              </View>
            ))}
          <View style={{ gap: 12 }}>
            <SectionHeader
              title="New arrivals"
              onMore={() => more("All", true)}
            />
            <ProductGrid
              products={state.catalog
                .filter((p) => p.status === "Published" && p.isNew)
                .slice(0, 4)}
            />
          </View>
        </>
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
            accessibilityLabel="Close sort choices"
            style={{ flex: 1 }}
            onPress={() => setSortOpen(false)}
          />
          <SafeAreaView
            edges={["bottom", "left", "right"]}
            style={{ padding: 16, maxHeight: height * 0.85 }}
          >
            <ScrollView>
              <Card>
                <Heading>Sort styles</Heading>
                {sortChoices.map((option) => (
                  <Button
                    key={option.value}
                    title={option.text}
                    selected={sort === option.value}
                    variant={sort === option.value ? "primary" : "secondary"}
                    onPress={() => {
                      setSort(option.value);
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
        visible={filterOpen}
        transparent
        animationType="none"
        onRequestClose={() => setFilterOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: t.overlay }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close filters"
            style={{ flex: 1 }}
            onPress={() => setFilterOpen(false)}
          />
          <SafeAreaView
            edges={["bottom", "left", "right"]}
            style={{ padding: 16, maxHeight: height * 0.85 }}
          >
            <ScrollView>
              <Card>
                <Heading>Filter styles</Heading>
                <Label>Category</Label>
                <Row>
                  {[{ id: "All", label: "All" }, ...categories].map((c) => (
                    <Button
                      key={c.id}
                      title={c.label}
                      accessibilityLabel={`Category ${c.label}`}
                      selected={category === c.id}
                      variant={category === c.id ? "primary" : "secondary"}
                      onPress={() => setCategory(c.id)}
                    />
                  ))}
                </Row>
                <Button
                  title="In stock only"
                  variant={inStock ? "primary" : "secondary"}
                  selected={inStock}
                  onPress={() => setInStock(!inStock)}
                />
                <Button
                  title="Reset filters"
                  variant="secondary"
                  onPress={() => {
                    setCategory("All");
                    setInStock(false);
                  }}
                />
                <Button
                  title="Show styles"
                  onPress={() => setFilterOpen(false)}
                />
              </Card>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </Screen>
  );
}
