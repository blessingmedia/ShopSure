import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Pressable, Text, View, ScrollView } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { DetailGallery } from "./product-presentation";
import { BrandLogo } from "./ui";
import { IconAction } from "./catalog";
import { EmptyBag } from "./empty-bag";
import { apiOrigin, liveRequest } from "./live-api";
import { LivePilotCheckout } from "./live-pilot-checkout";
import { pilotStatus } from "./live-pilot-fulfilment";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import {
  cataloguePageSize,
  useLiveShop,
  type LiveOrder,
  type LiveProduct,
} from "./live-shop";
import {
  Button,
  Card,
  Empty,
  Field,
  Heading,
  Label,
  Notice,
  Photo,
  Row,
  Screen,
  Skeleton,
  money,
  useMoney,
  useTokens,
} from "./ui";

import { recordedMoney } from "./display-money";
import { CurrencyNote, CurrencySwitch } from "./currency";
import { LiveDeliveryHeader } from "./live-delivery";

function ProductPhoto({ product }: { product: LiveProduct }) {
  const tokens = useTokens();
  return product.image_key && apiOrigin ? (
    <Photo
      name={
        new URL(
          "/media/" + encodeURIComponent(product.image_key) + "/thumb",
          apiOrigin,
        ).href
      }
      aspectRatio={0.83}
      label={product.name}
    />
  ) : (
    <View
      style={{
        aspectRatio: 0.83,
        backgroundColor: tokens.accent,
        borderRadius: 12,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Label meta>Photo unavailable</Label>
    </View>
  );
}

function ProductGallery({ product, available }: { product: LiveProduct; available: boolean }) {
  const keys = product.photo_keys?.length ? product.photo_keys : product.image_key ? [product.image_key] : [];
  const photos = apiOrigin ? keys.map(key => new URL("/media/" + encodeURIComponent(key) + "/thumb", apiOrigin).href) : [];
  return <DetailGallery photos={photos} name={product.name} available={available} />;
}

const CatalogueTile = React.memo(function CatalogueTile({
  product,
}: {
  product: LiveProduct;
}) {
  const shop = useLiveShop()!;
  const { money } = useMoney();
  const price = money(product.price_minor);
  const availability = product.variants.some((variant) => variant.inStock)
    ? "In stock"
    : "Currently unavailable";
  return (
    <View style={{ gap: 6 }}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[product.name, price, availability].join(", ")}
      onPress={() => router.push("/product/" + product.id)}
      style={({ pressed }) => ({ gap: 8, opacity: pressed ? 0.7 : 1 })}
    >
      <ProductPhoto product={product} />
      <Label>{product.name}</Label>
      <Label strong>{price}</Label>
      <Label meta>{availability}</Label>
    </Pressable>
    {shop.guest && <View style={{ position: "absolute", right: 6, top: 6 }}>
      <IconAction name="heart-outline" label={"Save " + product.name} onPress={() => shop.openSignIn("Sign in to save your favourite styles.")} />
    </View>}
    </View>
  );
});

function renderCatalogueTile({ item }: { item: LiveProduct }) {
  return <CatalogueTile product={item} />;
}

export function LiveBrowse({ mode }: { mode: string }) {
  const { refresh: refreshCurrency } = useMoney();
  const shop = useLiveShop()!;
  const params = useLocalSearchParams<{ query?: string }>();
  const [query, setQuery] = useState(params.query || "");
  useEffect(() => { if (params.query !== undefined) setQuery(params.query); }, [params.query]);
  const [shown, setShown] = useState(cataloguePageSize);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const recent = useRef(
    new Map<string, { products: LiveProduct[]; until: number }>(),
  );
  const retryAt = useRef(0);
  const [result, setResult] = useState<{
    query: string;
    products?: LiveProduct[];
    error?: string;
  }>();
  const normalized = query.trim().replace(/\s+/g, " ").toLowerCase();
  const term =
    (normalized.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 2 ? normalized : "";
  useFocusEffect(
    useCallback(() => {
      if (mode !== "search" || !term) {
        setResult(undefined);
        return;
      }
      const cached = recent.current.get(term);
      if (cached && cached.until > new Date().getTime()) {
        setResult({ query: term, products: cached.products });
        return;
      }
      recent.current.delete(term);
      if (retryAt.current > new Date().getTime()) {
        setResult({
          query: term,
          error: "Search is busy. Wait a moment, then retry.",
        });
        return;
      }
      setResult(undefined);
      const controller = new AbortController();
      const timer = setTimeout(() => {
        void liveRequest<LiveProduct[]>(
          "/api/catalogue?limit=" +
            cataloguePageSize +
            "&query=" +
            encodeURIComponent(term),
          "GET",
          undefined,
          { signal: controller.signal },
        ).then(
          (data) => {
            if (controller.signal.aborted) return;
            // Older API releases may return the whole catalogue for a search.
            const products = data.filter((item) =>
              item.name.toLowerCase().includes(term),
            );
            if (recent.current.size >= 12) {
              const oldest = recent.current.keys().next().value;
              if (oldest !== undefined) recent.current.delete(oldest);
            }
            recent.current.set(term, {
              products,
              until: new Date().getTime() + 10_000,
            });
            setResult({ query: term, products });
          },
          (failure) => {
            if (controller.signal.aborted) return;
            if (failure instanceof ApiFailure && failure.retryAt)
              retryAt.current = failure.retryAt;
            setResult({ query: term, error: failure.message });
          },
        );
      }, 250);
      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    }, [mode, term, searchAttempt]),
  );
  const search = result?.query === term ? result : undefined;
  const catalogue = shop.catalogue.value ?? [];
  const matches = term ? (search?.products ?? []) : mode === "trends"
    ? catalogue.filter(p => p.variants.some(v => v.inStock)) : catalogue;
  return (
    <Screen
      title={mode === "search" ? "Search" : mode === "categories" ? "Categories" : mode === "trends" ? "Explore styles" : "Shop"}
      back={mode === "search"}
      header={mode !== "search" ? <LiveDeliveryHeader /> : undefined}
      density="compact"
      list={{
        data: matches.slice(0, shown),
        renderItem: renderCatalogueTile,
        empty: !!(term ? search?.products : shop.catalogue.value) && (
          <Empty
            title={term ? "No matching products" : "No products available"}
            action={term ? "Clear search" : "Refresh catalogue"}
            onPress={() =>
              term ? setQuery("") : void Promise.all([shop.catalogue.refresh(), refreshCurrency()])
            }
          />
        ),
        footer:
          !term && shop.moreError ? (
            <Notice
              message={shop.moreError}
              retry={() => void shop.loadMoreCatalogue()}
            />
          ) : matches.length > shown || (!term && shop.hasMoreCatalogue) ? (
            <Button
              title={
                shop.moreLoading ? "Loading products..." : "Show more products"
              }
              variant="secondary"
              disabled={shop.moreLoading}
              onPress={() => {
                if (matches.length <= shown && !term)
                  void shop.loadMoreCatalogue();
                setShown((count) => count + cataloguePageSize);
              }}
            />
          ) : null,
      }}
    >
      {mode !== "search" && <View style={{ gap: 10 }}>
        {mode === "home" && <Heading>Discover your style</Heading>}
        {mode === "categories" && <Heading>Shop by style</Heading>}
        {mode === "trends" && <><Heading>Styles to explore</Heading><Label meta>Available picks from our catalogue.</Label></>}
        {(mode === "home" || mode === "categories") && <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {["Dress", "Blazer", "Tee", "Bag", "Shoes", "Jewellery"].map(term => (
              <Button key={term} title={term} variant="outline" onPress={() => router.push({ pathname: "/search", params: { query: term } })} />
            ))}
          </ScrollView>
          {mode === "categories" && <Label meta>Explore by product name.</Label>}
        </>}
        <Label strong>{mode === "trends" ? "In-stock picks" : "Shop the catalogue"}</Label>
      </View>}
      {mode === "search" && <Row><CurrencySwitch /><CurrencyNote /></Row>}
      {mode === "search" && (
        <Field
          label="Search products"
          value={query}
          maxLength={80}
          onChangeText={(value) => {
            setQuery(value);
            setShown(cataloguePageSize);
          }}
        />
      )}
      {mode === "search" && !!normalized && !term && (
        <Label meta>Enter at least two letters or numbers to search.</Label>
      )}
      {!term && !!shop.catalogue.error && (
        <Notice
          message={shop.catalogue.error}
          retry={() => void Promise.all([shop.catalogue.refresh(), refreshCurrency()])}
        />
      )}
      {!!term && !!search?.error && (
        <Notice
          message={search.error}
          retry={() => {
            if (retryAt.current <= new Date().getTime())
              setSearchAttempt((count) => count + 1);
          }}
        />
      )}
      {((!term && !shop.catalogue.value && !shop.catalogue.error) ||
        (term && !search)) && <Skeleton />}
    </Screen>
  );
}

export function LiveProductDetail() {
  const { money } = useMoney();
  const { id } = useLocalSearchParams<{ id: string }>();
  const shop = useLiveShop()!;
  const cached = shop.catalogue.value?.find((item) => item.id === id);
  const [result, setResult] = useState<{
    id: string;
    product?: LiveProduct;
    error?: string;
  }>();
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState("");
  const [chosenColour, setChosenColour] = useState("");
  const [submittedProduct, setSubmittedProduct] = useState<string>();
  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {
        let product: LiveProduct | undefined;
        try {
          product = await liveRequest<LiveProduct>(
            "/api/catalogue/" + encodeURIComponent(id),
            "GET",
            undefined,
            { signal: abort.signal },
          );
        } catch (failure) {
          // Older deployed APIs expose published product details through the catalogue list.
          if (
            !(failure instanceof ApiFailure) ||
            failure.status !== 404 ||
            abort.signal.aborted
          )
            throw failure;
          product = (
            await liveRequest<LiveProduct[]>(
              "/api/catalogue",
              "GET",
              undefined,
              { signal: abort.signal },
            )
          ).find((item) => item.id === id);
        }
        if (!abort.signal.aborted) setResult({ id, product });
      } catch (failure) {
        if (!abort.signal.aborted)
          setResult({ id, error: (failure as Error).message });
      }
    }
    void load();
    return () => abort.abort();
  }, [id, attempt]);
  const read = result?.id === id ? result : undefined;
  const product = read && !read.error ? read.product : cached;
  const variant = product?.variants.find((option) => option.id === selected);
  const t = useTokens();
  const colourOf = (v: LiveProduct["variants"][number]) => v.colour ?? v.color ?? "";
  const allColours = [...new Set((product?.variants ?? []).map(colourOf))];
  const colours = allColours.some(Boolean) ? allColours : [];
  const colour = chosenColour && colours.includes(chosenColour === "__unspecified__" ? "" : chosenColour) ? (chosenColour === "__unspecified__" ? "" : chosenColour) : colours.length === 1 ? colours[0] : "";
  const colourChosen = colours.length <= 1 || !!chosenColour;
  const sizes = [...new Set((product?.variants ?? []).map(v => v.size ?? "One size"))];
  const count = shop.bag.value?.reduce((sum,line)=>sum+line.quantity,0) ?? 0;
  const quantity =
    shop.bag.value?.find((line) => line.variant_id === selected)?.quantity ?? 0;
  const showBagConfirmation =
    submittedProduct === id && shop.bagStatus === "Bag updated.";
  return (
    <Screen
      title={product?.name ?? "Product details"}
      density="compact"
      header={<View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:12,gap:8}}>
        <IconAction name="arrow-back" label="Go back" onPress={()=>router.canGoBack()?router.back():router.replace("/(tabs)")} />
        <BrandLogo contentFit="contain" style={{width:112,height:36}} />
        <View style={{flex:1}} />
        <IconAction name="bag-handle-outline" label="Open bag" badgeCount={count} onPress={()=>router.push("/(tabs)/bag")} />
      </View>}
      footer={
        product && (
          <>
            {!shop.guest && <BagNotice showStatus={showBagConfirmation} />}
            <View style={{flexDirection:"row",alignItems:"center",gap:12}}><View style={{flex:1}}>
            <Button
              shape="pill" icon="bag-handle-outline"
              title={shop.busy ? "Updating bag..." : "Add to bag"}
              disabled={
                !read?.product ||
                !variant?.inStock ||
                (!shop.guest && (!shop.bag.value || shop.bag.loading)) ||
                shop.busy ||
                quantity >= 10 ||
                Boolean(shop.bagError || shop.bag.error)
              }
              onPress={() => {
                if (shop.guest) {
                  shop.openSignIn("Sign in to add your chosen style to your bag.");
                  return;
                }
                setSubmittedProduct(product.id);
                void shop.changeBag(selected, quantity + 1);
              }}
            />
            </View>{shop.guest && <IconAction name="heart-outline" label="Save to wishlist" onPress={()=>shop.openSignIn("Sign in to save your favourite styles.")} />}</View>
            {showBagConfirmation && (
              <Button
                title="View bag"
                variant="secondary"
                onPress={() => router.navigate("/(tabs)/bag")}
              />
            )}
          </>
        )
      }
    >
      {!!read?.error && (
        <Notice
          message={read.error}
          retry={() => setAttempt((count) => count + 1)}
        />
      )}
      {!product && !read && <Skeleton />}
      {!product && read && !read.error && (
        <Empty
          title="Product unavailable"
          action="Browse Shop"
          onPress={() => router.replace("/(tabs)")}
        />
      )}
      {product && (
        <>
          <ProductGallery key={product.id} product={product} available={variant ? variant.inStock : product.variants.some(v=>v.inStock)} />
          <Heading>{product.name}</Heading>
          <Text style={{fontSize:22,lineHeight:28,fontFamily:"Inter-Bold",color:t.foreground}}>{money(product.price_minor)}</Text>
          <CurrencyNote />
          <View style={{flexDirection:"row",gap:12,alignItems:"flex-start"}}>
            {colours.length > 0 && <View style={{width:"36%",minWidth:0,gap:6}}>
              <Label strong>Color</Label>
              <Text numberOfLines={1} style={{fontSize:12,color:t.muted}}>{colour || (colourChosen ? "Not specified" : "Choose")}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled contentContainerStyle={{gap:4}}>
                {colours.map(value=><Button key={value} title={value || "Not specified"} selected={colourChosen && colour===value} variant={colourChosen && colour===value?"primary":"outline"}
                  onPress={()=>{setChosenColour(value || "__unspecified__");if(colour!==value || !colourChosen)setSelected("");}} />)}
              </ScrollView>
            </View>}
            <View style={{flex:1,minWidth:0,gap:6}}>
              <Label strong>Size</Label>
              <Label meta>{variant?.size ?? (variant ? "One size" : "Required")}</Label>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled contentContainerStyle={{gap:4}}>
                {sizes.map(size=>{
                  const match=product.variants.find(v=>(v.size??"One size")===size && (!colours.length || (colourChosen && colourOf(v)===colour)) && v.inStock);
                  return <Button key={size} title={size} selected={!!match && selected===match.id}
                    variant={match && selected===match.id?"primary":"outline"} disabled={!match || shop.busy} onPress={()=>{if(match)setSelected(match.id);}} />;
                })}
              </ScrollView>
            </View>
          </View>

        </>
      )}
    </Screen>
  );
}

function BagNotice({ showStatus = true }: { showStatus?: boolean }) {
  const shop = useLiveShop()!;
  return (
    <>
      {!!(shop.bagError || shop.bag.error) && (
        <Notice
          message={shop.bagError || shop.bag.error}
          retry={() => void shop.refreshBag()}
          retryLabel="Refresh bag"
        />
      )}
      {showStatus && !!shop.bagStatus && (
        <View accessibilityLiveRegion="polite">
          <Label>{shop.bagStatus}</Label>
        </View>
      )}
    </>
  );
}

export function LiveBag() {
  const shop = useLiveShop()!;
  if (shop.guest) return (
    <Screen title="My bag" back={false} density="compact">
      <EmptyBag live />
      <CurrencySwitch />
      <Button title="Sign in to view your bag" variant="outline" onPress={() => shop.openSignIn("Sign in to view your bag and complete checkout.")} />
    </Screen>
  );
  return <SignedInBag />;
}
function SignedInBag() {
  const { moneyLines, refresh: refreshCurrency } = useMoney();
  const shop = useLiveShop()!;
  const tokens = useTokens();
  const lines = shop.bag.value;
  const count = lines?.reduce((total, line) => total + line.quantity, 0);
  const hasError = Boolean(shop.bagError || shop.bag.error);
  const blocked = shop.busy || shop.bag.loading || hasError;
  return (
    <Screen
      title={count === undefined ? "My bag" : "My bag (" + count + ")"}
      back={false}
      footer={
        count ? (
          <>
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Label>Subtotal</Label>
              <Label strong>
                {moneyLines(lines!)}
              </Label>
            </View>
            <CurrencyNote />
            {shop.pilotCheckout ? (
              <Button
                title="Pilot checkout"
                disabled={blocked}
                onPress={() => router.push("/checkout")}
              />
            ) : (
              <Label meta>Checkout is currently unavailable.</Label>
            )}
          </>
        ) : undefined
      }
    >
      <Row><CurrencySwitch /><CurrencyNote /></Row>
      <BagNotice />
      {!lines && !shop.bag.error && <Skeleton />}
      {lines && lines.length === 0 && <EmptyBag live />}
      {lines && !hasError && (
        <Button
          title="Refresh bag"
          variant="secondary"
          disabled={shop.bag.loading || shop.busy}
          onPress={() => { void refreshCurrency(); void shop.refreshBag(); }}
        />
      )}
      {lines?.map((line) => (
        <Card key={line.variant_id}>
          <Label strong>{line.name}</Label>
          <Label meta>
            {line.size ?? "One size"}
            {line.colour ? ` · ${line.colour}` : ""}
          </Label>
          <Label strong>{moneyLines([line])}</Label>
          <Row>
            <Button
              title="−"
              accessibilityLabel="Decrease quantity"
              variant="secondary"
              disabled={blocked || line.quantity <= 1}
              onPress={() =>
                void shop.changeBag(line.variant_id, line.quantity - 1)
              }
            />
            <Text
              accessibilityLabel={"Quantity " + line.quantity}
              style={{ color: tokens.foreground }}
            >
              {line.quantity}
            </Text>
            <Button
              title="+"
              accessibilityLabel="Increase quantity"
              variant="secondary"
              disabled={blocked || line.quantity >= 10}
              onPress={() =>
                void shop.changeBag(line.variant_id, line.quantity + 1)
              }
            />
            {!blocked && (
              <IconAction
                name="trash-outline"
                label={"Remove " + line.name}
                onPress={() =>
                  Alert.alert(
                    "Remove item?",
                    "This removes the selected variant from your bag.",
                    [
                      { text: "Keep", style: "cancel" },
                      {
                        text: "Remove",
                        style: "destructive",
                        onPress: () => void shop.changeBag(line.variant_id, 0),
                      },
                    ],
                  )
                }
              />
            )}
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

export function LiveCheckout() {
  const { checkout, pilotCheckout } = useLiveShop()!;
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    void checkout.refresh();
    setOpened(true);
  }, []);
  const pending = !opened || checkout.loading;
  const preview = !pending && !checkout.error ? checkout.value : undefined;
  if (preview === null) return <LiveUnavailable title="Checkout" />;
  if (pilotCheckout && preview) return <LivePilotCheckout preview={preview} />;

  return (
    <Screen title="Checkout">
      {pending && <Skeleton />}
      {!pending && !!checkout.error && (
        <Notice
          message={checkout.error}
          retry={() => void checkout.refresh()}
        />
      )}
      {preview && (
        <>
          <Card>
            <Heading>Items</Heading>
            {preview.items.map((item) => (
              <Label key={item.variant_id}>
                {item.quantity} × {item.name}
                {item.size ? " · Size " + item.size : ""}
                {item.colour ? " · Colour " + item.colour : ""}
              </Label>
            ))}
            <Label strong>Subtotal {money(preview.subtotal_minor)}</Label>
          </Card>
          <Card>
            <Heading>Collection centre</Heading>
            <Label>{preview.pickup_site.name}</Label>
          </Card>
          <Label>No order is placed and no payment is taken.</Label>
        </>
      )}
      <Button
        title="Back to bag"
        variant="secondary"
        onPress={() => router.replace("/(tabs)/bag")}
      />
    </Screen>
  );
}

export function LiveProfile() {
  const shop = useLiveShop()!;
  if (shop.guest) return <Screen title="Your space" back={false} density="compact">
    <Card><Heading>Make it yours.</Heading><Label>Save your favourite styles and follow your orders.</Label>
    <Button title="Sign in" onPress={() => shop.openSignIn()} /></Card>
    {["Wishlist", "Orders", "Notifications"].map(title => <Button key={title} title={title} variant="outline" onPress={() => shop.openSignIn("Sign in to view your " + title.toLowerCase() + ".")} />)}
    <Row><Label>Display currency</Label><CurrencySwitch /></Row>
    <Button title="Delivery location" variant="outline" onPress={() => router.push("/preferences")} />
  </Screen>;
  return <SignedInProfile />;
}
function SignedInProfile() {
  const shop = useLiveShop()!;
  const tokens = useTokens();
  const { profile } = shop;
  const [draft, setDraft] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    if (!profile.value) void profile.refresh();
  }, []);

  async function saveName() {
    if (lock.current || !draft?.trim() || unknown) return;
    lock.current = true;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const { name } = await shop.requestWithSession<{ name: string }>(
        "/api/account/profile",
        "POST",
        { name: draft.trim() },
      );
      profile.setValue((current) => (current ? { ...current, name } : current));
      setDraft(undefined);
      setMessage("Display name saved.");
    } catch (failure) {
      const unconfirmed =
        !(failure instanceof ApiFailure) || failure.outcomeUnknown;
      setUnknown(unconfirmed);
      setError(
        unconfirmed
          ? "The save could not be confirmed. Refresh your account to check the current name."
          : (failure as Error).message,
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  async function checkName() {
    if (await profile.refresh()) {
      setUnknown(false);
      setError("");
    }
  }

  return (
    <Screen title="My account" back={false}>
      {!!profile.error && (
        <Notice message={profile.error} retry={() => void profile.refresh()} />
      )}
      {!profile.value && !profile.error && <Skeleton />}
      {profile.value && (
        <Card>
          <Heading>Signed in as</Heading>
          <Label strong>{profile.value.name}</Label>
          <Label>{profile.value.email}</Label>
          {shop.profileEdit &&
            (draft === undefined ? (
              <Button
                title="Edit display name"
                variant="secondary"
                disabled={Boolean(profile.error)}
                onPress={() => {
                  setDraft(profile.value!.name);
                  setMessage("");
                }}
              />
            ) : (
              <>
                <Field
                  label="Display name"
                  value={draft}
                  onChangeText={setDraft}
                  maxLength={80}
                  editable={!saving && !unknown}
                />
                <Button
                  title={saving ? "Saving..." : "Save display name"}
                  disabled={
                    saving ||
                    unknown ||
                    profile.loading ||
                    !draft.trim() ||
                    draft.trim() === profile.value.name
                  }
                  onPress={() => void saveName()}
                />
                <Button
                  title="Cancel"
                  variant="secondary"
                  disabled={saving || unknown}
                  onPress={() => {
                    setDraft(undefined);
                    setError("");
                  }}
                />
              </>
            ))}
          {!!error && (
            <Notice
              message={error}
              retry={
                unknown && !profile.loading ? () => void checkName() : undefined
              }
              retryLabel="Refresh account"
            />
          )}
          {!!message && (
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: tokens.foreground }}
            >
              {message}
            </Text>
          )}
        </Card>
      )}
      <Row><Label>Display currency</Label><CurrencySwitch /></Row>
      <Button
        title="Orders"
        variant="secondary"
        onPress={() => router.push("/orders")}
      />
      {shop.pilotRetailer && (
        <Button
          title="Retailer application"
          variant="secondary"
          onPress={() => router.push("/pilot-retailer")}
        />
      )}
      <Button title="Sign out" onPress={() => void shop.signOut()} />
    </Screen>
  );
}

export function LiveOrders() {
  const shop = useLiveShop()!;
  useEffect(() => {
    void shop.orders.refresh();
  }, []);
  return (
    <Screen title="Orders">
      {!!shop.orders.error && (
        <Notice
          message={shop.orders.error}
          retry={() => void shop.orders.refresh()}
        />
      )}
      {!shop.orders.value && !shop.orders.error && <Skeleton />}
      {shop.orders.value?.length === 0 && (
        <Empty
          title="No orders yet"
          action="Go to Shop"
          onPress={() => router.navigate("/(tabs)")}
        />
      )}
      {shop.orders.value?.map((order) => (
        <Card key={order.id}>
          <Label strong>{order.id.slice(0, 8)}</Label>
          <Label>{orderStatus(order.status)}</Label>
          <Label>{recordedMoney(order.total_minor, order.currency)}</Label>
          <Button
            title="View details"
            accessibilityLabel={"View order " + order.id.slice(0, 8)}
            variant="secondary"
            onPress={() =>
              router.push({ pathname: "/order/[id]", params: { id: order.id } })
            }
          />
        </Card>
      ))}
    </Screen>
  );
}

function orderStatus(status: string) {
  return pilotStatus[status] ?? status.replaceAll("_", " ");
}

export function LiveOrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <OrderDetail key={id} id={id} />;
}

function OrderDetail({ id }: { id: string }) {
  const shop = useLiveShop()!;
  const [order, setOrder] = useState<LiveOrder | null>();
  const [orderError, setOrderError] = useState("");
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [pickup, setPickup] = useState<{ id: string; code: string }>();
  const [pickupError, setPickupError] = useState("");
  const [loadingCode, setLoadingCode] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const readingCode = useRef(false);
  const cancelLock = useRef(false);
  const isPilotReady =
    order?.status === "pilot_ready_for_pickup" && shop.pilotFulfilment;
  const canShowCode = order?.status === "ready_for_pickup" || isPilotReady;

  useEffect(() => {
    const controller = new AbortController();
    void shop.readOrder(id, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        setOrder(data);
        setLoadingOrder(false);
      },
      (failure) => {
        if (controller.signal.aborted) return;
        setOrderError((failure as Error).message);
        setLoadingOrder(false);
      },
    );
    return () => controller.abort();
  }, [id, refreshVersion]);

  function refreshOrder() {
    setPickup(undefined);
    setPickupError("");
    setOrderError("");
    setLoadingOrder(true);
    setRefreshVersion((version) => version + 1);
  }

  async function showPickupCode() {
    if (
      readingCode.current ||
      loadingOrder ||
      orderError ||
      !order ||
      !canShowCode
    )
      return;
    readingCode.current = true;
    setLoadingCode(true);
    setPickupError("");
    try {
      const { code } = await shop.readPickupCode(order.id, isPilotReady);
      setPickup({ id: order.id, code });
    } catch (failure) {
      setPickupError((failure as Error).message);
    } finally {
      readingCode.current = false;
      setLoadingCode(false);
    }
  }

  async function cancelOrder() {
    if (cancelLock.current || order?.status !== "pilot_confirmed") return;
    cancelLock.current = true;
    setCanceling(true);
    try {
      const result = await shop.requestWithSession<{
        id: string;
        status: string;
      }>("/api/orders/" + encodeURIComponent(id) + "/pilot-cancel", "POST", {});
      if (result.id !== id || result.status !== "pilot_canceled")
        throw new Error("Unexpected cancellation response");
      setOrder((current) => current && { ...current, status: result.status });
    } catch {
      setOrderError(
        "Cancellation could not be confirmed. Refresh to check the current order status.",
      );
    } finally {
      cancelLock.current = false;
      setCanceling(false);
    }
  }

  return (
    <Screen title={order ? "Order " + order.id.slice(0, 8) : "Order details"}>
      {!!orderError && <Notice message={orderError} retry={refreshOrder} />}
      {loadingOrder && !order && <Skeleton />}
      {!loadingOrder && !orderError && !order && (
        <Empty
          title="Order unavailable"
          action="View orders"
          onPress={() => router.replace("/orders")}
        />
      )}
      {order && (
        <>
          <Card>
            <Heading>{orderStatus(order.status)}</Heading>
            {order.status.startsWith("pilot_") && (
              <>
                <Label>No payment was taken.</Label>
                {order.subtotal_minor !== undefined && (
                  <Label>Items {recordedMoney(order.subtotal_minor, order.currency)}</Label>
                )}
                {order.shipping_minor !== undefined && (
                  <Label>Shipping {recordedMoney(order.shipping_minor, order.currency)}</Label>
                )}
              </>
            )}
            <Label strong>{recordedMoney(order.total_minor, order.currency)}</Label>
            {order.items?.map((item, index) => (
              <Label key={index}>
                {item.quantity} × {item.name}
                {item.size ? " · Size " + item.size : ""}
                {item.colour ? " · Colour " + item.colour : ""} ·{" "}
                {recordedMoney(item.unit_minor, order.currency)}
              </Label>
            ))}
            <Button
              title={loadingOrder ? "Refreshing order..." : "Refresh order"}
              variant="secondary"
              disabled={loadingOrder || loadingCode || canceling}
              onPress={refreshOrder}
            />
            {order.status === "pilot_confirmed" && (
              <Button
                title={canceling ? "Canceling..." : "Cancel pilot order"}
                variant="secondary"
                disabled={canceling || loadingOrder || !!orderError}
                onPress={() =>
                  Alert.alert(
                    "Cancel this pilot order?",
                    "The stock reserved for this order will become available again.",
                    [
                      { text: "Keep order", style: "cancel" },
                      {
                        text: "Cancel order",
                        style: "destructive",
                        onPress: () => void cancelOrder(),
                      },
                    ],
                  )
                }
              />
            )}
          </Card>
          {canShowCode && (
            <Card>
              <Heading>Collection</Heading>
              {pickup?.id === order.id ? (
                <Label strong>{pickup.code}</Label>
              ) : (
                <Button
                  title={
                    loadingCode ? "Checking collection..." : "Show pickup code"
                  }
                  disabled={loadingCode || loadingOrder || Boolean(orderError)}
                  onPress={() => void showPickupCode()}
                />
              )}
              {!!pickupError && (
                <Notice
                  message={pickupError}
                  retry={() => void showPickupCode()}
                />
              )}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

export function LiveUnavailable({ title = "Unavailable" }: { title?: string }) {
  return (
    <Screen title={title}>
      <Empty
        title={title + " is currently unavailable"}
        action="Go to Shop"
        onPress={() => router.replace("/(tabs)")}
      />
    </Screen>
  );
}
