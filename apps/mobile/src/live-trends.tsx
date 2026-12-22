import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import Storage from "expo-sqlite/kv-store";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { ShoppingEmpty } from "./discovery-ui";
import { liveRequest } from "./live-api";
import { cataloguePageSize, useLiveShop, type LiveProduct } from "./live-shop";
import {
  Button,
  Field,
  Label,
  Notice,
  Skeleton,
  useMoney,
  useTokens,
} from "./ui";
import {
  TrendIcon,
  TrendOutfit,
  TrendPhoto,
  TrendSheet,
  TrendSheetAction,
  TrendTile,
  trendPhoto,
  trendPrice,
  trendStyles,
  type TrendLook,
  type TrendProduct,
} from "./trend-presentation";
import {
  emptyFilters,
  emptyPreferences,
  trendInterests,
  trendQuery,
  trendTabs,
  useTrendFeed,
  type TrendPreferences,
  type TrendTab,
} from "./trend-feed";

type Panel = "actions" | "variants" | "similar" | "filters" | "saved" | "look";
type FeedRow =
  { id: string; products: TrendProduct[] } | { id: string; look: TrendLook };
const emptyProducts: TrendProduct[] = [];
const guestFeedbackKey = "shopsure.trends.guest.v1";

function rankFallback(products: LiveProduct[]) {
  const categories = new Map<string, number>();
  return products
    .map((product) => ({
      product,
      stock: product.variants.filter((variant) => variant.inStock).length,
    }))
    .filter(
      ({ product, stock }) =>
        stock > 0 && !!(product.image_key || product.photo_keys?.[0]),
    )
    .sort(
      (a, b) => b.stock - a.stock || a.product.id.localeCompare(b.product.id),
    )
    .map(({ product }) => {
      const category = product.category ?? "";
      const position = categories.get(category) ?? 0;
      categories.set(category, position + 1);
      return { product, position };
    })
    .sort((a, b) => a.position - b.position)
    .map(({ product }) => product);
}

function feedRows(
  products: TrendProduct[],
  outfits: TrendLook[],
  tab: TrendTab,
  offset = 8,
): FeedRow[] {
  if (tab === "outfits")
    return outfits.map((look) => ({ id: "look-" + look.id, look }));
  const rows: FeedRow[] = [];
  for (let index = 0; index < products.length;) {
    if (index === offset && outfits[0])
      rows.push({ id: "look-" + outfits[0].id, look: outfits[0] });
    const count =
      index < offset && outfits[0] ? Math.min(offset - index, 8) : 8;
    rows.push({
      id: "products-" + products[index].id,
      products: products.slice(index, index + count),
    });
    index += count;
  }
  if (outfits[0] && products.length <= offset)
    rows.push({ id: "look-" + outfits[0].id, look: outfits[0] });
  return rows;
}

function variantLabel(variant: TrendProduct["variants"][number]) {
  return (
    [variant.size, variant.colour ?? variant.color]
      .filter(Boolean)
      .join(" · ") || "Standard"
  );
}

export function LiveTrends() {
  const shop = useLiveShop()!;
  const t = useTokens(),
    currency = useMoney();
  const { fontScale } = useWindowDimensions();
  const [tab, setTab] = useState<TrendTab>("for_you");
  const [interestsByTab, setInterestsByTab] = useState<
    Partial<Record<TrendTab, string>>
  >({});
  const [filters, setFilters] = useState(emptyFilters);
  const [draft, setDraft] = useState(emptyFilters);
  const [preferences, setPreferences] =
    useState<TrendPreferences>(emptyPreferences);
  const [pendingInterests, setPendingInterests] = useState<string[]>([]);
  const [selected, select] = useState<TrendProduct>();
  const [variantId, setVariantId] = useState("");
  const [look, setLook] = useState<TrendLook>();
  const [lookVariants, setLookVariants] = useState<Record<string, string>>({});
  const [panel, setPanel] = useState<Panel>();
  const [related, setRelated] = useState<TrendProduct[]>();
  const [savedOutfits, setSavedOutfits] = useState<TrendLook[]>([]);
  const [savedTab, setSavedTab] = useState<"products" | "looks">("products");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [undo, setUndo] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const [working, setWorking] = useState(false);
  const store = useRef(shop);
  store.current = shop;
  const writing = useRef(false);
  const relatedRequest = useRef<AbortController | null>(null);
  const offsets = useRef<Record<string, number>>({});
  const preferenceVersion = useRef(0);
  const account = shop.guest
    ? "guest"
    : (shop.profile.value?.email ?? "customer");
  const interest = interestsByTab[tab] ?? "";
  function setInterest(value: string) {
    setInterestsByTab((previous) => ({ ...previous, [tab]: value }));
  }
  const query = trendQuery(
    tab,
    interest,
    filters,
    shop.guest ? preferences.interests : undefined,
  );
  const feed = useTrendFeed(query);
  const request = useRef(shop.requestWithSession);
  request.current = shop.requestWithSession;
  const close = () => {
    relatedRequest.current?.abort();
    setPanel(undefined);
    setError("");
  };

  useEffect(() => {
    let active = true;
    const version = ++preferenceVersion.current;
    setPreferences(emptyPreferences);
    setSavedOutfits([]);
    if (shop.guest) {
      void Storage.getItem(guestFeedbackKey)
        .then((value) => {
          if (!value || !active || version !== preferenceVersion.current)
            return;
          const stored = JSON.parse(value) as TrendPreferences;
          if (stored.feedback && Array.isArray(stored.interests))
            setPreferences(stored);
        })
        .catch(() => {});
    } else {
      void request
        .current<TrendPreferences>("/api/trends/preferences")
        .then((value) => {
          if (
            active &&
            version === preferenceVersion.current &&
            value?.feedback &&
            Array.isArray(value.saved_looks) &&
            Array.isArray(value.interests)
          ) {
            setPreferences(value);
            if (Array.isArray(value.outfits)) setSavedOutfits(value.outfits);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [account]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(
      () => {
        setNotice("");
        setUndo(undefined);
      },
      undo ? 9000 : 3600,
    );
    return () => clearTimeout(timer);
  }, [notice, undo]);

  const catalogue = shop.catalogue.value ?? emptyProducts;
  const fallback = useMemo(() => {
    const products = [];
    for (let index = 0; index < catalogue.length; index += cataloguePageSize)
      products.push(
        ...rankFallback(catalogue.slice(index, index + cataloguePageSize)),
      );
    return products;
  }, [catalogue]);
  const products = feed.fallback
    ? fallback.filter((product) => {
        const haystack = [product.name, product.category, product.description]
          .join(" ")
          .toLowerCase();
        if (tab === "outfits" || tab === "deals") return false;
        if (filters.category && product.category !== filters.category)
          return false;
        if (
          filters.colour &&
          !product.variants.some(
            (variant) => (variant.colour ?? variant.color) === filters.colour,
          )
        )
          return false;
        if (
          filters.size &&
          !product.variants.some((variant) => variant.size === filters.size)
        )
          return false;
        if (filters.max && product.price_minor > Number(filters.max) * 100)
          return false;
        if (interest.startsWith("category:"))
          return product.category === interest.slice(9);
        if (interest === "under_20") return product.price_minor <= 2000;
        return !interest || haystack.includes(interest);
      })
    : (feed.data?.items ?? emptyProducts);
  const visible = useMemo(
    () =>
      products.filter((product) => preferences.feedback[product.id] !== "hide"),
    [products, preferences.feedback],
  );
  const outfits = feed.data?.outfits ?? [];
  const savedLooks = [
    ...new Map(
      [...savedOutfits, ...outfits].map((look) => [look.id, look]),
    ).values(),
  ].filter(({ id }) => preferences.saved_looks.includes(id));
  const rows = useMemo(
    () => feedRows(visible, outfits, tab, feed.data?.outfit_after),
    [visible, outfits, tab, feed.data?.outfit_after],
  );
  const interests = feed.data?.interests ?? trendInterests(catalogue);
  const hasFilters =
    Object.values(filters).some(Boolean) || preferences.interests.length > 0;
  const loading = feed.fallback
    ? shop.catalogue.loading ||
      (!shop.catalogue.value && !shop.catalogue.error) ||
      shop.moreLoading
    : feed.loading;
  const loadError = feed.fallback
    ? shop.catalogue.error || shop.moreError
    : feed.error;
  const canContinue = feed.fallback
    ? shop.hasMoreCatalogue && tab === "for_you"
    : !!feed.data?.next;

  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([
        feed.fallback ? shop.catalogue.refresh() : feed.refresh(),
        currency.refresh(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  function loadMore() {
    if (!canContinue || loading || loadError) return;
    if (feed.fallback) void shop.loadMoreCatalogue();
    else void feed.refresh(true);
  }

  function open(product: TrendProduct) {
    close();
    router.push("/product/" + product.id);
  }

  function actions(product: TrendProduct) {
    setError("");
    setVariantId("");
    select(product);
    setPanel("actions");
  }

  function shopLook(outfit: TrendLook) {
    setError("");
    setLook(outfit);
    setLookVariants({});
    setPanel("look");
  }

  async function addLook(outfit: TrendLook) {
    if (shop.guest) {
      close();
      shop.openSignIn("Sign in to add pieces to your bag.");
      return;
    }
    if (writing.current) return;
    const selectedItems = outfit.items.filter(
      ({ product }) => !!lookVariants[product.id],
    );
    writing.current = true;
    setWorking(true);
    setError("");
    let added = 0;
    try {
      for (const { product } of selectedItems) {
        const variant = lookVariants[product.id];
        const current = store.current;
        if (
          !current.bag.value ||
          current.bagError ||
          !product.variants.some(
            ({ id, inStock }) => id === variant && inStock,
          ) ||
          !(await current.changeBag(
            variant,
            (current.bag.value.find(({ variant_id }) => variant_id === variant)
              ?.quantity ?? 0) + 1,
          ))
        ) {
          setError(
            added
              ? "Some pieces were added. Refresh your bag before retrying the remaining pieces."
              : "Couldn’t confirm these pieces. Refresh your bag before trying again.",
          );
          return;
        }
        added++;
        setLookVariants((previous) => ({ ...previous, [product.id]: "" }));
      }
      close();
      setNotice(added === 1 ? "Piece added to bag" : "Pieces added to bag");
    } finally {
      writing.current = false;
      setWorking(false);
    }
  }

  function isSaved(product: TrendProduct) {
    return !!shop.wishlist.value?.some(({ id }) => id === product.id);
  }

  function toggleSave(product: TrendProduct) {
    if (shop.guest) {
      close();
      shop.openSignIn("Sign in to save your favourite styles.");
    } else if (shop.wishlistEnabled) {
      void shop.changeWishlist(product.id, !isSaved(product));
    }
  }

  async function updatePreferences(
    next: TrendPreferences,
    path: string,
    body: object,
  ) {
    if (writing.current) return false;
    writing.current = true;
    setWorking(true);
    setError("");
    ++preferenceVersion.current;
    try {
      if (shop.guest)
        await Storage.setItem(guestFeedbackKey, JSON.stringify(next));
      else await request.current(path, "PUT", body);
      setPreferences(next);
      return true;
    } catch {
      if (panel) setError("Couldn’t save this change. Try again.");
      else setNotice("Couldn’t save this change. Try again.");
      return false;
    } finally {
      writing.current = false;
      setWorking(false);
    }
  }

  async function feedback(id: string, choice: "more" | "hide" | null) {
    const next = { ...preferences, feedback: { ...preferences.feedback } };
    if (choice) next.feedback[id] = choice;
    else delete next.feedback[id];
    if (
      await updatePreferences(
        next,
        "/api/trends/feedback/" + encodeURIComponent(id),
        { feedback: choice },
      )
    ) {
      close();
      setUndo(choice === "hide" ? id : undefined);
      setNotice(
        choice === "hide"
          ? "Style hidden"
          : choice === "more"
            ? "You’ll see more like this"
            : "Style restored",
      );
    }
  }

  async function toggleLook(look: TrendLook) {
    if (shop.guest) {
      close();
      shop.openSignIn("Sign in to save complete looks.");
      return;
    }
    const saved = preferences.saved_looks.includes(look.id);
    const next = {
      ...preferences,
      saved_looks: saved
        ? preferences.saved_looks.filter((id) => id !== look.id)
        : [...preferences.saved_looks, look.id],
    };
    if (
      await updatePreferences(
        next,
        "/api/trends/looks/" + encodeURIComponent(look.id),
        { saved: !saved },
      )
    )
      setNotice(saved ? "Look removed" : "Look saved");
  }

  function showSaved() {
    if (shop.guest) {
      shop.openSignIn("Sign in to see your saved products and looks.");
      return;
    }
    setSavedTab("products");
    setPanel("saved");
    setError("");
    const signal = new AbortController();
    relatedRequest.current = signal;
    void request
      .current<TrendPreferences>("/api/trends/preferences", "GET", undefined, {
        signal: signal.signal,
      })
      .then((data) => {
        if (!signal.signal.aborted && Array.isArray(data.outfits))
          setSavedOutfits(data.outfits);
      })
      .catch(() => {});
  }

  function showFilters() {
    setDraft(filters);
    setPendingInterests(preferences.interests);
    setError("");
    setPanel("filters");
  }

  async function applyFilters() {
    const max = draft.max.trim();
    if (
      max &&
      (!/^\d{1,5}(?:\.\d{1,2})?$/.test(max) ||
        Number(max) <= 0 ||
        Number(max) > 20000)
    ) {
      setError("Enter a maximum price between US$0.01 and US$20,000.");
      return;
    }
    if (
      JSON.stringify(pendingInterests) !== JSON.stringify(preferences.interests)
    ) {
      const next = { ...preferences, interests: pendingInterests };
      if (
        !(await updatePreferences(next, "/api/trends/preferences", {
          interests: pendingInterests,
        }))
      )
        return;
    }
    setFilters({ ...draft, max });
    setInterest("");
    close();
  }

  function showSimilar(product: TrendProduct) {
    setRelated(undefined);
    setError("");
    setPanel("similar");
    relatedRequest.current?.abort();
    const signal = new AbortController();
    relatedRequest.current = signal;
    void liveRequest<{ items: TrendProduct[] }>(
      "/api/trends/similar/" + encodeURIComponent(product.id),
      "GET",
      undefined,
      { signal: signal.signal },
    )
      .then((result) => {
        if (!signal.signal.aborted)
          setRelated(Array.isArray(result.items) ? result.items : []);
      })
      .catch(() => {
        if (!signal.signal.aborted)
          setError("Couldn’t load similar styles. Try again.");
      });
  }

  async function add(product: TrendProduct, id?: string) {
    if (shop.guest) {
      close();
      shop.openSignIn("Sign in to add items to your bag.");
      return;
    }
    if (writing.current) return;
    const available = product.variants.filter((variant) => variant.inStock);
    const variant =
      available.find((option) => option.id === id) ??
      (available.length === 1 ? available[0] : undefined);
    if (!variant) {
      if (available.length) setPanel("variants");
      else setError("This style is currently unavailable.");
      return;
    }
    if (!shop.bag.value || shop.bagError) {
      setError(
        "Refresh your bag to confirm its availability before trying again.",
      );
      return;
    }
    const quantity =
      shop.bag.value.find(({ variant_id }) => variant_id === variant.id)
        ?.quantity ?? 0;
    writing.current = true;
    setWorking(true);
    try {
      if (await shop.changeBag(variant.id, quantity + 1)) {
        close();
        setNotice("Added to bag");
      } else
        setError(
          "Couldn’t confirm the change. Refresh your bag before trying again.",
        );
    } finally {
      writing.current = false;
      setWorking(false);
    }
  }

  async function share(product: TrendProduct) {
    try {
      const url = Linking.createURL("/product/" + product.id);
      await Share.share({
        title: product.name,
        message: product.name + "\n" + url,
        url,
      });
    } catch {
      setError("Couldn’t open the share options. Try again.");
    }
  }

  function chip(
    label: string,
    chosen: boolean,
    press: () => void,
    compact = false,
  ) {
    return (
      <Pressable
        key={label}
        accessibilityRole="button"
        accessibilityState={{ selected: chosen }}
        onPress={press}
        hitSlop={compact ? 7 : undefined}
        style={{
          borderRadius: 18,
          minHeight: compact ? 27 : 34,
          justifyContent: "center",
          paddingHorizontal: compact ? 12 : 14,
          backgroundColor: chosen
            ? t.accent
            : t.scheme === "light"
              ? "#ececec"
              : t.border,
        }}
      >
        <Text
          style={[
            trendStyles.body,
            compact && trendStyles.tileName,
            { color: chosen ? t.primary : t.foreground },
          ]}
        >
          {label}
        </Text>
      </Pressable>
    );
  }
  const showSave = shop.guest || shop.wishlistEnabled;
  const saveDisabled =
    !shop.guest &&
    (shop.wishlistBusy ||
      shop.wishlist.loading ||
      !shop.wishlist.value ||
      !!shop.wishlist.error);
  const header = (
    <View>
      <View
        style={[
          trendStyles.row,
          { paddingLeft: 14, paddingRight: 8, minHeight: 47, gap: 1 },
        ]}
      >
        <Text
          accessibilityRole="header"
          style={[trendStyles.title, { color: t.foreground, flex: 1 }]}
        >
          Trends
        </Text>
        <TrendIcon
          icon="heart-outline"
          label="Saved products and looks"
          action={showSaved}
          size={25}
        />
        <TrendIcon
          icon="options-outline"
          label={hasFilters ? "Discovery filters, active" : "Discovery filters"}
          action={showFilters}
          selected={hasFilters}
          size={25}
        />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ borderBottomColor: t.border, borderBottomWidth: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "space-between",
          paddingHorizontal: 8,
        }}
      >
        {trendTabs.map(([key, label]) => (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }}
            onPress={() => setTab(key)}
            style={{
              minHeight: 36,
              paddingHorizontal: fontScale > 1.2 ? 12 : 9,
              alignItems: "center",
              justifyContent: "center",
              borderBottomWidth: 3,
              borderBottomColor: tab === key ? t.primary : "transparent",
            }}
          >
            <Text
              style={[
                tab === key ? trendStyles.strong : trendStyles.body,
                { color: tab === key ? t.primary : t.foreground },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  const galleryFilters = (
    field: "category" | "colour" | "size",
    label: string,
    options: string[],
  ) =>
    options.length ? (
      <View style={{ gap: 5 }}>
        <Label strong>{label}</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {options.map((value) =>
            chip(value, draft[field] === value, () =>
              setDraft((previous) => ({
                ...previous,
                [field]: previous[field] === value ? "" : value,
              })),
            ),
          )}
        </View>
      </View>
    ) : null;

  const summary = selected ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"View " + selected.name}
      onPress={() => open(selected)}
      style={[trendStyles.row, { gap: 12 }]}
    >
      <View
        style={{
          width: 63,
          height: 64,
          borderRadius: 9,
          overflow: "hidden",
          backgroundColor: t.accent,
        }}
      >
        <TrendPhoto
          uri={trendPhoto(selected)}
          label={selected.name}
          priority="high"
          position="top"
        />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text
          accessibilityRole="header"
          style={[trendStyles.heading, { fontSize: 17, color: t.foreground }]}
        >
          {selected.name}
        </Text>
        <Text style={[trendStyles.price, { color: t.foreground }]}>
          {trendPrice(currency.money, selected.price_minor)}
        </Text>
      </View>
    </Pressable>
  ) : undefined;
  const wishFailure = shop.wishlistError || shop.wishlist.error;

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: t.background }}
    >
      {header}
      <FlatList
        key={query}
        data={rows}
        keyExtractor={(row) => row.id}
        contentOffset={{ x: 0, y: offsets.current[query] || 0 }}
        onScroll={(event) => {
          offsets.current[query] = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={64}
        showsVerticalScrollIndicator={false}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={5}
        contentContainerStyle={{
          width: "100%",
          maxWidth: 760,
          alignSelf: "center",
          paddingHorizontal: 6,
          paddingBottom: 24,
          gap: 9,
        }}
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          tab !== "outfits" && interests.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                gap: 8,
                paddingHorizontal: 4,
                paddingTop: 9,
                paddingBottom: 5,
              }}
            >
              {interests.map(({ id, label }) =>
                chip(
                  label,
                  interest === id,
                  () => setInterest(interest === id ? "" : id),
                  true,
                ),
              )}
            </ScrollView>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          if ("look" in item)
            return (
              <TrendOutfit
                look={item.look}
                saved={preferences.saved_looks.includes(item.look.id)}
                toggle={() => void toggleLook(item.look)}
                money={currency.money}
                open={open}
                actions={actions}
                shopLook={() => shopLook(item.look)}
              />
            );
          return (
            <View style={{ flexDirection: "row", gap: 6 }}>
              {[0, 1].map((column) => (
                <View
                  key={column}
                  testID={`trends-column-${index}-${column}`}
                  style={{ flex: 1, minWidth: 0, gap: 6 }}
                >
                  {item.products
                    .filter((_, position) => position % 2 === column)
                    .map((product, position) => (
                      <TrendTile
                        key={product.id}
                        product={product}
                        money={currency.money}
                        open={open}
                        actions={actions}
                        featured={index === 0 && position < 2}
                        toggleSaved={showSave ? toggleSave : undefined}
                        saved={isSaved(product)}
                        saveDisabled={saveDisabled}
                      />
                    ))}
                </View>
              ))}
            </View>
          );
        }}
        ListEmptyComponent={
          !loading && !loadError ? (
            <ShoppingEmpty
              title={
                tab === "outfits"
                  ? "No looks to explore yet"
                  : tab === "deals"
                    ? "No deals to show yet"
                    : "No matching styles"
              }
              description={
                interest || hasFilters
                  ? "Try a different interest or change your filters."
                  : "Check again for newly available styles."
              }
              action={
                interest || hasFilters ? "Clear filters" : "Refresh Trends"
              }
              onPress={() => {
                if (interest || hasFilters) {
                  setInterest("");
                  setFilters(emptyFilters);
                } else void refresh();
              }}
            />
          ) : undefined
        }
        ListFooterComponent={
          loadError ? (
            <Notice
              message={loadError}
              retry={
                rows.length && canContinue
                  ? () => {
                      if (feed.fallback) void shop.loadMoreCatalogue();
                      else void feed.refresh(true);
                    }
                  : () => void refresh()
              }
            />
          ) : loading ? (
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Loading styles"
              style={{ flexDirection: "row", gap: 7 }}
            >
              {[0.58, 1.1].map((aspect) => (
                <View key={aspect} style={{ flex: 1, gap: 5 }}>
                  <View
                    style={[
                      trendStyles.photoFrame,
                      { aspectRatio: aspect, backgroundColor: t.accent },
                    ]}
                  />
                  <Skeleton />
                </View>
              ))}
            </View>
          ) : undefined
        }
      />
      {!!notice && (
        <View
          accessibilityLiveRegion="polite"
          style={[
            trendStyles.row,
            {
              gap: 9,
              justifyContent: "space-between",
              position: "absolute",
              bottom: 10,
              left: 10,
              right: 10,
              paddingLeft: 12,
              minHeight: 44,
              borderRadius: 10,
              backgroundColor: t.foreground,
            },
          ]}
        >
          <Text style={[trendStyles.strong, { color: t.background, flex: 1 }]}>
            {notice}
          </Text>
          {undo && (
            <Pressable
              accessibilityRole="button"
              onPress={() => void feedback(undo, null)}
              style={{
                minHeight: 44,
                justifyContent: "center",
                paddingHorizontal: 14,
              }}
            >
              <Text style={[trendStyles.strong, { color: t.background }]}>
                Undo
              </Text>
            </Pressable>
          )}
        </View>
      )}
      {panel && (
        <TrendSheet
          key={panel}
          title={
            panel === "filters"
              ? "Discovery filters"
              : panel === "saved"
                ? "Saved"
                : panel === "similar"
                  ? "Similar styles"
                  : panel === "variants"
                    ? "Choose a variant"
                    : panel === "look"
                      ? "Shop the look"
                      : "Product actions"
          }
          close={close}
          summary={panel === "actions" ? summary : undefined}
        >
          {error ? (
            <Notice
              message={error}
              retry={
                panel === "similar" && selected
                  ? () => showSimilar(selected)
                  : panel === "variants" ||
                      panel === "look" ||
                      (panel === "actions" && shop.bagError)
                    ? () => {
                        setError("");
                        void shop.refreshBag();
                      }
                    : undefined
              }
            />
          ) : null}
          {panel === "actions" && selected && (
            <>
              <View style={[trendStyles.row, { gap: 8 }]}>
                {showSave && (
                  <View style={{ flex: 1 }}>
                    <Button
                      icon={isSaved(selected) ? "heart" : "heart-outline"}
                      title={isSaved(selected) ? "Saved" : "Save"}
                      variant="outline"
                      disabled={saveDisabled}
                      onPress={() => toggleSave(selected)}
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Button
                    title="Add to bag"
                    disabled={
                      working ||
                      shop.busy ||
                      !selected.variants.some(({ inStock }) => inStock)
                    }
                    onPress={() => void add(selected)}
                  />
                </View>
              </View>
              {wishFailure ? (
                <Notice
                  message={wishFailure}
                  retry={shop.refreshWishlist}
                  retryLabel="Refresh saved products"
                />
              ) : null}
              <TrendSheetAction
                label="Find similar"
                icon="scan-outline"
                action={() => showSimilar(selected)}
              />
              <TrendSheetAction
                label="Share"
                icon="share-social-outline"
                action={() => void share(selected)}
              />
              <View style={{ height: 1, backgroundColor: t.border }} />
              <TrendSheetAction
                label="Show me more like this"
                icon="thumbs-up-outline"
                action={() => void feedback(selected.id, "more")}
              />
              <TrendSheetAction
                label="Not interested"
                icon="thumbs-down-outline"
                action={() => void feedback(selected.id, "hide")}
              />
            </>
          )}
          {panel === "variants" && selected && (
            <>
              {summary}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                {selected.variants
                  .filter(({ inStock }) => inStock)
                  .map((variant) => (
                    <React.Fragment key={variant.id}>
                      {chip(
                        variantLabel(variant),
                        variantId === variant.id,
                        () => setVariantId(variant.id),
                      )}
                    </React.Fragment>
                  ))}
              </View>
              <Button
                title="Add to bag"
                disabled={!variantId || working || shop.busy}
                onPress={() => void add(selected, variantId)}
              />
            </>
          )}
          {panel === "similar" && (
            <>
              {!related && !error ? (
                <Skeleton />
              ) : related?.length === 0 ? (
                <Label>No similar in-stock styles yet.</Label>
              ) : null}
              {related?.map((product) => (
                <TrendSheetAction
                  key={product.id}
                  label={
                    product.name + " · " + currency.money(product.price_minor)
                  }
                  icon="arrow-forward-outline"
                  action={() => open(product)}
                />
              ))}
            </>
          )}
          {panel === "look" && look && (
            <>
              {look.items.map(({ product }) => (
                <View key={product.id} style={{ gap: 6 }}>
                  <Label strong>
                    {product.name} · {currency.money(product.price_minor)}
                  </Label>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}
                  >
                    {product.variants
                      .filter(({ inStock }) => inStock)
                      .map((variant) => (
                        <React.Fragment key={variant.id}>
                          {chip(
                            variantLabel(variant),
                            lookVariants[product.id] === variant.id,
                            () => {
                              if (!working)
                                setLookVariants((previous) => ({
                                  ...previous,
                                  [product.id]:
                                    previous[product.id] === variant.id
                                      ? ""
                                      : variant.id,
                                }));
                            },
                          )}
                        </React.Fragment>
                      ))}
                  </View>
                  {!product.variants.some(({ inStock }) => inStock) && (
                    <Label meta>Currently unavailable</Label>
                  )}
                </View>
              ))}
              <Label strong>
                {currency.money(
                  look.items.reduce(
                    (total, { product }) =>
                      total +
                      (lookVariants[product.id] ? product.price_minor : 0),
                    0,
                  ),
                )}{" "}
                selected
              </Label>
              <Button
                title="Add selected pieces"
                disabled={working || !Object.values(lookVariants).some(Boolean)}
                onPress={() => void addLook(look)}
              />
            </>
          )}
          {panel === "filters" && (
            <>
              {galleryFilters(
                "category",
                "Category",
                Array.from(
                  new Set(
                    catalogue
                      .map(({ category }) => category)
                      .filter((value): value is string => !!value),
                  ),
                ),
              )}
              {galleryFilters(
                "colour",
                "Colour",
                Array.from(
                  new Set(
                    catalogue.flatMap((product) =>
                      product.variants
                        .map((variant) => variant.colour ?? variant.color)
                        .filter((value): value is string => !!value),
                    ),
                  ),
                ),
              )}
              {galleryFilters(
                "size",
                "Size",
                Array.from(
                  new Set(
                    catalogue.flatMap((product) =>
                      product.variants
                        .map(({ size }) => size)
                        .filter((value): value is string => !!value),
                    ),
                  ),
                ),
              )}
              <Field
                label="Maximum price in US dollars"
                keyboardType="decimal-pad"
                value={draft.max}
                onChangeText={(max) =>
                  setDraft((previous) => ({ ...previous, max }))
                }
              />
              <Label strong>Shopping interests</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                {interests
                  .filter(({ id }) => !id.startsWith("category:"))
                  .map(({ id, label }) =>
                    chip(label, pendingInterests.includes(id), () =>
                      setPendingInterests((previous) =>
                        previous.includes(id)
                          ? previous.filter((item) => item !== id)
                          : [...previous, id],
                      ),
                    ),
                  )}
              </View>
              <Button
                title="Apply filters"
                disabled={working}
                onPress={() => void applyFilters()}
              />
              <Button
                title="Clear all"
                variant="outline"
                disabled={working}
                onPress={() => {
                  setDraft(emptyFilters);
                  setPendingInterests([]);
                }}
              />
              <Button
                title="Reset recommendations"
                variant="outline"
                disabled={working}
                onPress={() => {
                  void updatePreferences(
                    { ...preferences, feedback: {}, interests: [] },
                    "/api/trends/preferences",
                    { interests: [], reset: true },
                  ).then((saved) => {
                    if (!saved) return;
                    setPendingInterests([]);
                    setNotice("Recommendations reset");
                    if (!feed.fallback && !shop.guest) void feed.refresh();
                  });
                }}
              />
            </>
          )}
          {panel === "saved" && (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                {chip("Products", savedTab === "products", () =>
                  setSavedTab("products"),
                )}
                {chip("Looks", savedTab === "looks", () =>
                  setSavedTab("looks"),
                )}
              </View>
              {savedTab === "products" && (
                <>
                  {wishFailure ? (
                    <Notice
                      message={wishFailure}
                      retry={shop.refreshWishlist}
                      retryLabel="Refresh saved products"
                    />
                  ) : null}
                  {shop.wishlist.loading && !shop.wishlist.value ? (
                    <Skeleton />
                  ) : null}
                  {!shop.wishlist.value?.length &&
                  !shop.wishlist.loading &&
                  !wishFailure ? (
                    <Label>No saved products yet.</Label>
                  ) : null}
                  {shop.wishlist.value?.map((product) =>
                    product.active ? (
                      <TrendSheetAction
                        key={product.id}
                        label={product.name}
                        icon="heart"
                        action={() => {
                          close();
                          router.push("/product/" + product.id);
                        }}
                      />
                    ) : (
                      <Label key={product.id}>
                        {product.name} · No longer available
                      </Label>
                    ),
                  )}
                </>
              )}
              {savedTab === "looks" &&
                (savedLooks.length ? (
                  savedLooks.map((look) => (
                    <TrendOutfit
                      key={look.id}
                      look={look}
                      saved
                      toggle={() => void toggleLook(look)}
                      money={currency.money}
                      actions={actions}
                      open={open}
                      shopLook={() => shopLook(look)}
                    />
                  ))
                ) : (
                  <Label>No saved looks yet.</Label>
                ))}
            </>
          )}
        </TrendSheet>
      )}
    </SafeAreaView>
  );
}
