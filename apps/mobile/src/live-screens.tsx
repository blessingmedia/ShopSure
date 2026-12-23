import {useShopPreferences,rankPicks,PersonalisePicks} from "./first-visit";
import {discounted,discountLabel,freshPage} from "./discovery-order";
import {validFeed,type TrendFeed} from "./trend-feed";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Alert, AppState, Pressable, Text, View, ScrollView } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { AccountHero, OrderShortcuts, ProfileRow, orderGroup, orderGroupTitle } from "./profile-ui";
import { CatalogueGridSkeleton, SearchHeader, SearchSuggestions, ShoppingEmpty } from "./discovery-ui";
import { DetailGallery, ProductDescription } from "./product-presentation";
import { BrandLogo } from "./ui";
import { IconAction } from "./catalog";
import { BagLine, PriceRow } from "./bag-ui";
import { EmptyBag } from "./empty-bag";
import { CategoryResults } from "./category-results";
import { LiveCategoryDiscovery } from "./category-discovery";
import { ProductPhotoZoom } from "./zoom";
import { apiOrigin, beginGoogleLink, googleSignInEnabled, liveRequest, readGoogleLink } from "./live-api";
import { LivePilotCheckout } from "./live-pilot-checkout";
import { pilotStatus } from "./live-pilot-fulfilment";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import {
  cataloguePageSize,
  readCataloguePage,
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
import { CurrencySwitch } from "./currency";
import { ColourSwatches, SizeGuideDrawer, ProductDetailSkeleton, useBagConfirmation } from "./live-product-ui";
import { LiveDeliveryHeader, useDeliveryTown } from "./live-delivery";
import { RetailerProfileEntry } from "./live-retailer-application";

function ProductPhoto({ product, square=false }: { product: LiveProduct; square?:boolean }) {
  const tokens = useTokens();
  return product.image_key && apiOrigin ? (
    <Photo key={product.image_key}
      name={
        new URL(
          "/media/" + encodeURIComponent(product.image_key) + "/thumb",
          apiOrigin,
        ).href
      }
      aspectRatio={square?1:0.83} fit={square?"contain":"cover"}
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

function ProductGallery({ product, available, onZoom }: {
  product: LiveProduct;
  available: boolean;
  onZoom: (photo: string) => void;
}) {
  const keys = [...new Set(product.photo_keys?.length ? product.photo_keys : product.image_key ? [product.image_key] : [])];
  const photos = apiOrigin ? keys.map(key => new URL("/media/" + encodeURIComponent(key) + "/thumb", apiOrigin).href) : [];
  return <DetailGallery photos={photos} name={product.name} available={available} onZoom={(photo) => onZoom(photo.replace(/\/thumb$/, "/main"))} />;
}

function PreviousPrice({product}:{product:LiveProduct}){
 const t=useTokens(),{money}=useMoney();
 if(!discounted(product))return null;
 return <Row><Text accessibilityLabel={"Previous price "+money(product.previous_minor!)} style={{fontSize:14,color:t.muted,textDecorationLine:"line-through"}}>{money(product.previous_minor!)}</Text>
 <Label strong>{discountLabel(product)}</Label></Row>
}
function HotDeals({ catalogue,turn }: { catalogue: LiveProduct[];turn:number }) {
  const [offers,setOffers]=useState<LiveProduct[]>([]);
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useFocusEffect(useCallback(()=>{
    const ctrl=new AbortController();
    setFailed(false);
    void liveRequest<TrendFeed>("/api/trends/feed?tab=deals","GET",undefined,{signal:ctrl.signal})
      .then(validFeed).then(data=>{if(!ctrl.signal.aborted)setOffers(data.items.filter(discounted))}).catch(error=>{
        if(ctrl.signal.aborted)return;
        setOffers([]);
        setFailed(!(error instanceof ApiFailure && error.status===404));
      });
    return ()=>ctrl.abort();
  },[turn,attempt]));
  const [index, setIndex] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(false);
  useFocusEffect(useCallback(() => {
    let focused = true;
    let reduceMotion = true;
    let screenReader = true;
    const update = () => {
      if (focused)
        setAutoAdvance(AppState.currentState === "active" && !reduceMotion && !screenReader);
    };
    const motionChanged = (enabled: boolean) => {
      reduceMotion = enabled;
      update();
    };
    const readerChanged = (enabled: boolean) => {
      screenReader = enabled;
      update();
    };
    void AccessibilityInfo.isReduceMotionEnabled().then(motionChanged);
    void AccessibilityInfo.isScreenReaderEnabled().then(readerChanged);
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", motionChanged);
    const reader = AccessibilityInfo.addEventListener("screenReaderChanged", readerChanged);
    const appState = AppState.addEventListener("change", update);
    return () => {
      focused = false;
      motion.remove();
      reader.remove();
      appState.remove();
      setAutoAdvance(false);
    };
  }, []));
  const available=(p:LiveProduct)=>p.image_key&&p.variants.some(v=>v.inStock);
  const deals=offers.filter(available);
  const real=deals.length>0;
  const products = real ? freshPage(deals,turn,deals.length).slice(0,3)
    : freshPage(catalogue.filter(available).sort((a,b)=>a.price_minor-b.price_minor||a.id.localeCompare(b.id)),turn).slice(0,3);
  const title=real?"Hot deals":"Shop picks";
  const count = products.length;
  useEffect(() => {
    if (!autoAdvance || count < 2) return;
    const timer = setTimeout(() => setIndex((index + 1) % count), 6500);
    return () => clearTimeout(timer);
  }, [autoAdvance, index, count]);
  const product = products[index % count];
  const { money } = useMoney();
  const tokens = useTokens();
  if (!product) return null;
  return (
    <View style={{ gap: 8 }}>
      {failed&&<Notice message="Could not refresh deals." retry={()=>setAttempt(v=>v+1)}/>}
      <Pressable accessibilityRole="button"
        accessibilityLabel={`${title}. Shop ${product.name} for ${money(product.price_minor)}`}
        onPress={() => router.push("/product/" + product.id)}
        style={{ flexDirection: "row", backgroundColor: tokens.accent, borderRadius: 12, overflow: "hidden" }}>
        <View style={{ flex: 1, justifyContent: "center", padding: 16, gap: 8 }}>
          <Label strong>{title}</Label>
          <Heading>{money(product.price_minor)}</Heading><PreviousPrice product={product}/>
          <Label meta>{product.name}</Label>
          <Label strong>{real?"Shop this deal":"Shop this pick"} →</Label>
        </View>
        <View style={{ width: "42%", justifyContent: "center" }}>
          <ProductPhoto product={product} />
        </View>
      </Pressable>
    </View>
  );
}

export const CatalogueTile = React.memo(function CatalogueTile({
  compact=false, product,
}: {compact?:boolean; product:LiveProduct}) {
  const tokens=useTokens();
  const name=product.name;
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
      accessibilityLabel={[name, price, availability].join(", ")}
      onPress={() => router.push("/product/" + product.id)}
      style={({ pressed }) => ({ gap: compact?3:8, opacity: pressed ? 0.7 : 1 })}
    >
      <ProductPhoto product={compact?{...product,name}:product} square={compact}/>
      {compact?<Text numberOfLines={2} style={{fontFamily:"Inter-Regular",color:tokens.foreground,fontSize:14,lineHeight:17,minHeight:34}}>{name}</Text>:<Label>{name}</Label>}
      <Label strong>{compact?price.replace(/\.00$/,""):price}</Label>
      <PreviousPrice product={product}/>
      {(!compact||availability!=="In stock")&&<Label meta>{availability}</Label>}
    </Pressable>
    {(shop.guest || shop.wishlistEnabled) && <View style={{ position: "absolute", right: 6, ...(compact?{bottom:70}:{top:6}) }}>
      <WishlistAction product={product} />
    </View>}
    </View>
  );
});

function renderCatalogueTile({ item }: { item: LiveProduct }) {
  return <CatalogueTile product={item} />;
}

function WishlistAction({ product, detail = false }: { product: LiveProduct; detail?: boolean }) {
  const shop = useLiveShop()!;
  if (shop.guest) return <IconAction name="heart-outline" label={detail ? "Save to wishlist" : "Save " + product.name}
    onPress={() => shop.openSignIn("Sign in to save your favourite styles.")} />;
  if (!shop.wishlistEnabled) return null;
  const saved = shop.wishlist.value?.some(({ id }) => id === product.id) ?? false;
  return <IconAction name={saved ? "heart" : "heart-outline"} selected={saved}
    label={saved ? "Remove " + product.name + " from wishlist" : "Save " + product.name + " to wishlist"}
    disabled={shop.wishlistBusy || shop.wishlist.loading || !shop.wishlist.value || Boolean(shop.wishlist.error)}
    onPress={() => void shop.changeWishlist(product.id, !saved)} />;
}

function WishlistNotice() {
  const shop = useLiveShop()!;
  const error = shop.wishlist.error || shop.wishlistError;
  return error ? <Notice message={error} retry={() => void shop.refreshWishlist()} retryLabel="Refresh wishlist" /> : null;
}

export function LiveWishlist() {
  const shop = useLiveShop()!;
  const display = useMoney();
  if (!shop.wishlistEnabled) return <Screen title="Wishlist"><Empty title="Wishlist is currently unavailable" /></Screen>;
  return <Screen title="Wishlist">
    <WishlistNotice />
    {!shop.wishlist.value && !shop.wishlist.error && <Skeleton />}
    {shop.wishlist.value?.length === 0 && <Empty title="Your wishlist is empty" />}
    {shop.wishlist.value?.map((product) => <Card key={product.id} spacing="compact">
      <Heading>{product.name}</Heading>
      {product.price_minor !== null && <Label>{display.money(product.price_minor)}</Label>}
      <Row>
        {product.active && <Button title="View product" variant="secondary" onPress={() => router.push("/product/" + product.id)} />}
        <Button title="Remove" variant="outline" disabled={shop.wishlistBusy || shop.wishlist.loading || Boolean(shop.wishlist.error)}
          onPress={() => void shop.changeWishlist(product.id, false)} />
      </Row>
    </Card>)}
    {!!shop.wishlist.value?.length && !shop.wishlist.error && !shop.wishlistError && <Button title="Refresh wishlist" variant="secondary"
      disabled={shop.wishlistBusy || shop.wishlist.loading} onPress={() => void shop.refreshWishlist()} />}
  </Screen>;
}

export function LiveBrowse({ mode }: { mode: string }) {
  const { refresh: refreshCurrency } = useMoney();
  const tokens = useTokens();
  const shop = useLiveShop()!;
  const params = useLocalSearchParams<{ query?: string; category?: string }>();
  const category = mode === "search" && typeof params.category === "string" ? params.category : "";
  const initialQuery = typeof params.query === "string" ? params.query : "";
  const [query, setQuery] = useState(initialQuery);
  useEffect(() => { setQuery(initialQuery); }, [initialQuery]);
  const [shown, setShown] = useState(cataloguePageSize);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const recent = useRef(
    new Map<string, { products: LiveProduct[]; after?: string; until: number }>(),
  );
  const retryAt = useRef(0);
  const pageRequest = useRef<AbortController | null>(null);
  const [loadingPage, setLoadingPage] = useState(false);
  const [result, setResult] = useState<{
    query: string;
    products?: LiveProduct[];
    error?: string;
    after?: string;
  }>();
  const [searchPaused, setSearchPaused] = useState(false);
  useEffect(() => {
    const remaining = retryAt.current - new Date().getTime();
    if (remaining <= 0) {
      setSearchPaused(false);
      return;
    }
    setSearchPaused(true);
    const timer = setTimeout(() => setSearchPaused(false), remaining);
    return () => clearTimeout(timer);
  }, [result]);
  const normalized = query.trim().replace(/\s+/g, " ").toLowerCase();
  const term =
    (normalized.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 2 ? normalized : "";
  const filtered = mode === "search" && Boolean(term || category);
  const searchKey = JSON.stringify([term, category]);
  function searchPath(after?: string) {
    const query = new URLSearchParams({ limit: String(cataloguePageSize) });
    if (term) query.set("query", term);
    if (category) query.set("category", category);
    if (after) query.set("after", after);
    return `/api/catalogue?${query}`;
  }
  useFocusEffect(
    useCallback(() => {
      pageRequest.current?.abort();
      pageRequest.current = null;
      setLoadingPage(false);
      if (mode !== "search" || !filtered) {
        setResult(undefined);
        return;
      }
      const cached = recent.current.get(searchKey);
      if (cached && cached.until > new Date().getTime()) {
        setResult({ query: searchKey, products: cached.products, after: cached.after });
        return;
      }
      recent.current.delete(searchKey);
      if (retryAt.current > new Date().getTime()) {
        setResult({
          query: searchKey,
          error: "Search is busy. Wait a moment, then retry.",
        });
        return;
      }
      setResult(undefined);
      const controller = new AbortController();
      const timer = setTimeout(() => {
        void readCataloguePage(searchPath(), controller.signal).then(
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
            const after = data.length === cataloguePageSize ? data.at(-1)?.id : undefined;
            recent.current.set(searchKey, {
              products,
              after,
              until: new Date().getTime() + 10_000,
            });
            setResult({ query: searchKey, products, after });
          },
          (failure) => {
            if (controller.signal.aborted) return;
            if (failure instanceof ApiFailure && failure.retryAt)
              retryAt.current = failure.retryAt;
            setResult({ query: searchKey, error: failure.message });
          },
        );
      }, 250);
      return () => {
        clearTimeout(timer);
        controller.abort();
        pageRequest.current?.abort();
      };
    }, [mode, term, category, searchAttempt]),
  );
  const search = result?.query === searchKey ? result : undefined;
  async function moreSearch() {
    if (!search?.after || pageRequest.current || retryAt.current > new Date().getTime()) return;
    const controller = new AbortController();
    pageRequest.current = controller;
    setLoadingPage(true);
    try {
      const data = await readCataloguePage(searchPath(search.after), controller.signal);
      if (controller.signal.aborted) return;
      const products = new Map(search.products?.map((product) => [product.id, product]));
      for (const product of data) if (product.name.toLowerCase().includes(term)) products.set(product.id, product);
      const next = data.at(-1)?.id;
      const after = data.length === cataloguePageSize && next !== search.after ? next : undefined;
      const merged = [...products.values()];
      recent.current.set(searchKey, { products: merged, after, until: new Date().getTime() + 10_000 });
      setResult({ query: searchKey, products: merged, after });
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof ApiFailure && failure.retryAt) retryAt.current = failure.retryAt;
      setResult({ ...search, error: (failure as Error).message });
    } finally {
      if (pageRequest.current === controller) {
        pageRequest.current = null;
        setLoadingPage(false);
      }
    }
  }
  const catalogue = shop.catalogue.value ?? [];
  const picks=useShopPreferences();
  const [turn,setTurn]=useState(0);
  const matches = filtered ? (search?.products ?? []) : mode==="home"?freshPage(rankPicks(catalogue,picks),turn):catalogue;
  async function reloadHome(){
    const [loaded]=await Promise.all([shop.catalogue.refresh(),refreshCurrency()]);
    if(loaded){setTurn(v=>v+1);setShown(cataloguePageSize)}
  }
  const retryCatalogue = () => void Promise.all([shop.catalogue.refresh(), refreshCurrency()]);
  const retrySearch = () => {
    if (retryAt.current > new Date().getTime()) return;
    if (search?.after) void moreSearch();
    else setSearchAttempt((count) => count + 1);
  };
  const [destination,setDestination]=useState("");
  useEffect(()=>{
    if(mode==="categories"&&typeof params.category==="string"&&params.category){
      setDestination(params.category);
      router.setParams({category:""});
    }
  },[mode,params.category]);
  if(mode==="categories"&&destination)return <CategoryResults category={destination} close={()=>setDestination("")} tile={product=><CatalogueTile compact product={product}/>}><WishlistNotice/></CategoryResults>;
  const canLoadCatalogue = matches.length > shown || shop.hasMoreCatalogue;
  const loadNextPage = () => {
    if (filtered) {
      if (!search?.error && !searchPaused) void moreSearch();
      return;
    }
    if (!canLoadCatalogue || shop.moreError || shop.moreLoading || shop.catalogue.error) return;
    if (matches.length > shown) setShown(shown + cataloguePageSize);
    else {
      setShown(Math.max(shown, matches.length + cataloguePageSize));
      void shop.loadMoreCatalogue();
    }
  };
  return (
    <Screen
      title={mode === "search" ? "Search" : mode === "categories" ? "Categories" : "Shop"}
      back={mode === "search"} onReload={mode==="home"?reloadHome:undefined}
      header={mode !== "search" ? <LiveDeliveryHeader /> : <SearchHeader label="Search products" query={query} onChange={value=>{setQuery(value);setShown(cataloguePageSize);}}/>}
      density="compact"
      list={mode === "categories" ? undefined : {
        data: filtered ? matches : matches.slice(0, shown),
        renderItem: renderCatalogueTile,
        onEndReached: loadNextPage,
        empty:
          !!(filtered ? search?.products && !search.error : shop.catalogue.value && !shop.catalogue.error && !canLoadCatalogue) && (
            <ShoppingEmpty
              kind={filtered ? "search" : "catalogue"}
              title={filtered ? "No matching styles" : "No styles to show yet"}
              description={filtered
                ? (category && !term ? "Try another category or browse the full catalogue." : "Try a different product name.")
                : "Check again for the latest available styles."}
              action={filtered ? (category && !term ? "Browse all styles" : "Clear search") : "Refresh catalogue"}
              onPress={filtered ? (term ? () => setQuery("") : () => router.replace("/(tabs)")) : retryCatalogue}
            />
          ),
        footer:
          filtered ? (
            loadingPage ? <CatalogueGridSkeleton /> :
              matches.length > 0 && !search?.after && !search?.error
                ? <Label meta>You've seen all matching styles.</Label> : null
          ) : shop.moreError ? (
            <Notice
              message={shop.moreError}
              retry={() => void shop.loadMoreCatalogue()}
            />
          ) : shop.moreLoading ? <CatalogueGridSkeleton /> :
            matches.length > 0 && !canLoadCatalogue && !shop.catalogue.error
              ? <Label meta>You're all caught up on styles.</Label> : null,
      }}
    >
      {mode !== "search" && <View style={{ gap: 10 }}>
        {mode === "categories" && <Heading>Shop by style</Heading>}
        {mode === "home" && <HotDeals catalogue={catalogue} turn={turn} />}
        {mode === "categories" && <LiveCategoryDiscovery onSelect={setDestination}/>}
        {mode === "home" && <><Heading>Discover your style</Heading><PersonalisePicks/></>}
      </View>}
      {mode === "search" && !!category && <Label strong>{category}</Label>}
      <WishlistNotice />
      {mode==="search"&&!normalized&&!category&&<SearchSuggestions onSelect={value=>{setQuery(value);setShown(cataloguePageSize);}}/>}
      {mode==="search"&&filtered&&search?.products&&<Label strong>{search.products.length} {search.products.length===1?"style":"styles"} {search.after ? "shown" : "found"}</Label>}
      {mode === "search" && !!normalized && !term && (
        <Label meta>Enter at least two letters or numbers to search.</Label>
      )}
      {mode !== "categories" && !filtered && !!shop.catalogue.error && (
        matches.length ? (
          <Notice message="Couldn’t refresh the catalogue. Showing the styles already loaded." retry={retryCatalogue} />
        ) : (
          <ShoppingEmpty kind="connection" title="Couldn’t load products" description="Check your connection and try again." action="Retry" onPress={retryCatalogue} />
        )
      )}
      {filtered && searchPaused && <Notice message="Search is busy. Retry will be available shortly." />}
      {filtered && !searchPaused && !!search?.error && (
        search.products?.length ? (
          <Notice message="Couldn’t load more results. Showing the styles already found." retry={retrySearch} />
        ) : (
          <ShoppingEmpty kind="connection" title="Search is unavailable" description={search.error} action="Retry" onPress={retrySearch} />
        )
      )}
      {mode !== "categories" && ((!filtered && !shop.catalogue.value && !shop.catalogue.error) ||
        (filtered && !search)) && <CatalogueGridSkeleton />}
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
  const [chosenColour, setChosenColour] = useState<string>();
  const [zoom, setZoom] = useState<string>();
  const [confirmedVariant, setConfirmedVariant] = useState<string>();
  const [guide, setGuide] = useState(false);
  const confirmation = useBagConfirmation(shop.bagStatus);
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
  const colour = chosenColour !== undefined && colours.includes(chosenColour)
    ? chosenColour
    : undefined;
  const sizes = [...new Set((product?.variants ?? []).map(v => v.size ?? "One size"))];
  const count = shop.bag.value?.reduce((sum,line)=>sum+line.quantity,0) ?? 0;
  const quantity =
    shop.bag.value?.find((line) => line.variant_id === selected)?.quantity ?? 0;
  const viewBag = Boolean(variant && selected === confirmedVariant && quantity > 0 && !shop.guest);
  return (
    <Screen
      title={product?.name ?? "Product details"}
      density="compact"
      overlay={confirmation}
      header={<View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:12,gap:8}}>
        <IconAction name="arrow-back" label="Go back" onPress={()=>router.canGoBack()?router.back():router.replace("/(tabs)")} />
        <BrandLogo contentFit="contain" style={{width:112,height:36}} />
        <View style={{flex:1}} />
        <IconAction name="bag-handle-outline" label="Open bag" badgeCount={count} onPress={()=>router.push("/(tabs)/bag")} />
      </View>}
      footer={
        product && (
          <>
            {!shop.guest && <BagNotice />}
            <View style={{flexDirection:"row",alignItems:"center",gap:12}}><View style={{flex:1}}>
            <Button
              shape="pill" icon="bag-handle-outline"
              title={viewBag ? "View Bag" : shop.busy ? "Updating bag..." : "Add to bag"}
              variant={viewBag ? "outline" : "primary"}
              disabled={!viewBag && (
                !read?.product ||
                !variant?.inStock ||
                (!shop.guest && (!shop.bag.value || shop.bag.loading)) ||
                shop.busy ||
                quantity >= Math.min(10, variant.stock ?? 10) ||
                Boolean(shop.bagError || shop.bag.error)
              )}
              onPress={() => {
                if (viewBag) {
                  router.navigate("/(tabs)/bag");
                  return;
                }
                if (shop.guest) {
                  shop.openSignIn("Sign in to add your chosen style to your bag.");
                  return;
                }
                void shop.changeBag(selected, quantity + 1).then((confirmed) => {
                  if (confirmed) setConfirmedVariant(selected);
                });
              }}
            />
            </View><WishlistAction product={product} detail /></View>
            <WishlistNotice />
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
      {!product && !read && <ProductDetailSkeleton />}
      {!product && read && !read.error && (
        <Empty
          title="Product unavailable"
          action="Browse Shop"
          onPress={() => router.replace("/(tabs)")}
        />
      )}
      {product && (
        <>
          <ProductGallery key={product.id} product={product} available={variant ? variant.inStock : product.variants.some(v=>v.inStock)} onZoom={setZoom} />
          {zoom && <ProductPhotoZoom photo={zoom} onClose={() => setZoom(undefined)} />}
          <Heading>{product.name}</Heading>
          <Text style={{fontSize:22,lineHeight:28,fontFamily:"Inter-Bold",color:t.foreground}}>{money(product.price_minor)}</Text><PreviousPrice product={product}/>
          <View style={{ gap: 12 }}>
            {colours.length > 0 && (
              <ColourSwatches
                key={product.id}
                colours={colours}
                selected={colour}
                unavailable={colours.filter(value => !product.variants.some(v => colourOf(v) === value && v.inStock))}
                onSelect={(value) => {
                  setChosenColour(value);
                  if (value === colour) return;
                  setSelected("");
                  setConfirmedVariant(undefined);
                }}
              />
            )}
            <View style={{flex:1,minWidth:0,gap:6}}>
              <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:8}}>
                <Label strong>Size</Label>
                {sizes.some(size => size !== "One size") && <Pressable accessibilityRole="button" onPress={() => setGuide(true)}
                  style={{minHeight:44,justifyContent:"center"}}>
                  <Text style={{color:t.primary,fontSize:14,textDecorationLine:"underline"}}>Size guide</Text>
                </Pressable>}
              </View>
              <View style={{flexDirection:"row",flexWrap:"wrap",gap:4}}>
                {sizes.map(size=>{
                  const match=product.variants.find(v=>(v.size??"One size")===size && (!colours.length || colourOf(v)===colour) && v.inStock);
                  return <Button key={size} title={size} selected={!!match && selected===match.id}
                    variant={match && selected===match.id?"primary":"outline"} disabled={!match || shop.busy} onPress={()=>{if(match && match.id !== selected){setSelected(match.id);setConfirmedVariant(undefined);}}} />;
                })}
              </View>
              <View accessibilityLiveRegion="polite">
                <Label meta>{variant
                  ? !variant.inStock ? "Out of stock for this selection"
                    : Number.isSafeInteger(variant.stock) ? `${variant.stock} available in stock for this selection`
                    : "In stock for this selection"
                  : product.variants.some(v => v.inStock)
                    ? "Choose an available size"
                    : "This item is out of stock"}</Label>
              </View>
            </View>
          </View>

          {product.description && <ProductDescription key={"description:" + product.id} text={product.description} />}
          <SizeGuideDrawer visible={guide} close={() => setGuide(false)} sizes={sizes} measurements={product.size_guide ?? []} />
        </>
      )}
    </Screen>
  );
}

function BagNotice() {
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
    </>
  );
}

export function LiveBag() {
  const shop = useLiveShop()!;
  if (shop.guest) return <Screen title="My bag" back={false} density="compact">
    <EmptyBag live/>
    <Button title="Sign in to view your bag" variant="outline" onPress={()=>shop.openSignIn("Sign in to view your bag and complete checkout.")}/>
  </Screen>;
  return <SignedInBag/>;
}
function SignedInBag() {
  const { money, moneyLines, refresh:refreshCurrency }=useMoney();
  const shop=useLiveShop()!,{town}=useDeliveryTown();
  const confirmation = useBagConfirmation(shop.bagStatus);
  const lines=shop.bag.value;
  const count=lines?.reduce((sum,line)=>sum+line.quantity,0);
  const hasError=!!(shop.bagError||shop.bag.error);
  const blocked=shop.busy||shop.bag.loading||hasError;
  const productFor=(id:string)=>shop.catalogue.value?.find(p=>p.variants.some(v=>v.id===id));
  const unavailable=(line:NonNullable<typeof lines>[number])=>line.withdrawn===true||line.insufficient===true||productFor(line.variant_id)?.variants.find(v=>v.id===line.variant_id)?.inStock===false;
  const hasUnavailable = lines?.some(unavailable) ?? false;
  const allWithdrawn = lines?.every((line) => line.withdrawn) ?? false;
  return <Screen title={count===undefined?"My bag":"My bag ("+count+")"} back={false} density="compact"
    overlay={confirmation}
    footer={count?<>
      <PriceRow label="Subtotal" value={moneyLines(lines!)} total/>
      <Label meta>Shipping calculated at checkout</Label>
      {shop.pilotCheckout?<Button title="Continue to checkout" shape="pill" icon="arrow-forward" disabled={blocked||hasUnavailable} onPress={()=>router.push("/checkout")}/>:<Label meta>Checkout is currently unavailable.</Label>}
    </>:undefined}>
    <BagNotice/>
    {!lines&&!hasError&&<Skeleton/>}
    {lines?.length === 0 && !hasError && <EmptyBag live />}
    {shop.pilotCheckout && lines?.length === 0 && !hasError && <Button title="View orders" variant="outline" onPress={() => router.push("/orders")}/>}
    {!!lines?.length&&<>
      <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
        <View style={{flex:1,minWidth:0}}><Label meta>Delivery preference</Label><Label strong>{town ? `${town}, Zimbabwe` : "No town selected"}</Label></View>
        <Button title="Change" variant="outline" onPress={()=>router.push("/preferences")}/>
        <CurrencySwitch/>
      </View>
      {hasUnavailable && <Notice message={allWithdrawn
        ? "Remove unavailable items before checking out."
        : "Some items may be unavailable. Check availability before checkout."} />}
      {lines.map(line=>{
        const p=productFor(line.variant_id),missing=unavailable(line);
        const photoKey=line.image_key ?? p?.image_key;
        const photo=photoKey&&apiOrigin?new URL("/media/"+encodeURIComponent(photoKey)+"/thumb",apiOrigin).href:undefined;
        return <BagLine key={line.variant_id} name={line.name} photo={photo}
          variant={[line.colour,line.size||"One size"].filter(Boolean).join(" · ")}
          amount={moneyLines([line])} unit={line.quantity>1?money(line.unit_minor):undefined} quantity={line.quantity}
          unavailable={missing?"This item is no longer available.":undefined}
          disabled={blocked} canIncrease={!missing&&line.quantity<10}
          onDecrease={()=>void shop.changeBag(line.variant_id,line.quantity-1)}
          onIncrease={()=>void shop.changeBag(line.variant_id,line.quantity+1)}
          onRemove={()=>void shop.changeBag(line.variant_id,0)}
          onOpen={p&&!line.withdrawn?()=>router.push("/product/"+p.id):undefined}/>;
      })}
    </>}
    {!!lines?.length&&!hasError&&<Button title="Refresh bag" variant="outline" disabled={blocked} onPress={()=>{void refreshCurrency();void shop.refreshBag();}}/>}
  </Screen>;
}

export function LiveCheckout() {
  const { checkout, pilotCheckout } = useLiveShop()!;
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    void checkout.refresh();
    setOpened(true);
  }, []);
  const pending = !opened || checkout.loading;
  const options = !pending && !checkout.error ? checkout.value : undefined;
  if (options === null) return <LiveUnavailable title="Checkout" />;
  const preview = options && "items" in options ? options : undefined;
  if (pilotCheckout && preview) return <LivePilotCheckout preview={preview} />;
  if (options && "groups" in options) return <Screen title="Checkout">
    <Notice message="Combined checkout is unavailable. Your bag is saved." retry={checkout.refresh} />
    <Button title="Back to bag" onPress={() => router.replace("/(tabs)/bag")} />
  </Screen>;
  return (
    <Screen title="Checkout" density="compact">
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
          <Notice message="Checkout is currently unavailable."/>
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
 const shop=useLiveShop()!;
 if(shop.guest)return <Screen title="Your space" back={false} density="compact">
   <AccountHero onSignIn={()=>shop.openSignIn()}/>
   <OrderShortcuts onOpen={()=>shop.openSignIn("Sign in to track your orders.")}/>
   <Card spacing="compact"><Label strong>Shopping</Label><ProfileRow title="Wishlist" icon="heart-outline" onPress={()=>shop.openSignIn("Sign in to save your favourite styles.")}/><ProfileRow title="Preferences" icon="options-outline" onPress={()=>router.push("/preferences")}/></Card>
   <Card spacing="compact"><Label strong>Account & app</Label><ProfileRow title="Notifications" icon="notifications-outline" onPress={()=>shop.openSignIn("Sign in to keep up with orders.")}/><Row><Label>Display currency</Label><CurrencySwitch/></Row></Card>
 </Screen>;
 return <SignedInProfile/>;
}
export function LiveAccount(){return <SignedInProfile accountOnly/>;}

function GoogleAccountLink() {
  const [linked, setLinked] = useState<boolean | null>(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const mounted = useRef(true);

  const run = useCallback(async (link: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      const confirmed = await (link ? beginGoogleLink() : readGoogleLink());
      if (!mounted.current) return;
      setLinked(confirmed);
      if (link && !confirmed) setError("Google linking was not completed.");
    } catch {
      if (mounted.current) setError("Google account status could not be confirmed.");
    } finally {
      inFlight.current = false;
      if (mounted.current) setPending(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void run(false);
    return () => { mounted.current = false; };
  }, [run]);

  return (
    <Card spacing="compact">
      <Label strong>Google account</Label>
      {linked === true && <Label>Google is linked.</Label>}
      {pending && linked === null && <Skeleton />}
      {!!error && <Notice message={error} retry={pending ? undefined : () => void run(false)} />}
      {linked === false && (
        <Button title={pending ? "Checking Google..." : "Link Google account"}
          variant="secondary" disabled={pending} onPress={() => void run(true)} />
      )}
    </Card>
  );
}
function SignedInProfile({accountOnly=false}:{accountOnly?:boolean}) {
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
    if(!accountOnly)void shop.orders.refresh();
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
    <Screen title={accountOnly?"Account details":"Your space"} back={accountOnly} density="compact">
      {!!profile.error && (
        <Notice message={profile.error} retry={() => void profile.refresh()} />
      )}
      {!profile.value && !profile.error && <Skeleton />}
      {profile.value && (
        <>
          <AccountHero name={profile.value.name} email={profile.value.email} onEdit={!accountOnly?()=>router.push("/account"):undefined}/>
          {accountOnly && googleSignInEnabled && <GoogleAccountLink />}
          {accountOnly&&shop.profileEdit&&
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
        </>
      )}
      {!accountOnly&&<>
      <OrderShortcuts orders={shop.orders.value}/>
      {!!shop.orders.error&&<Notice message={shop.orders.error} retry={()=>void shop.orders.refresh()}/>}
      <Card spacing="compact">
        <Label strong>Shopping</Label>
        {shop.wishlistEnabled && <ProfileRow title="Wishlist" icon="heart-outline" onPress={() => router.push("/wishlist")} />}
        <ProfileRow title="Preferences" icon="options-outline" onPress={() => router.push("/preferences")} />
        <Row><Label>Display currency</Label><CurrencySwitch /></Row>
      </Card>
      <Card spacing="compact">
        <Label strong>Account & app</Label>
        <ProfileRow title="Account details" icon="person-outline" onPress={() => router.push("/account")} />
        <ProfileRow title="Notifications" icon="notifications-outline" onPress={() => router.push("/notifications")} />
      </Card>
      </>}
      {!accountOnly && shop.pilotRetailer && <RetailerProfileEntry />}
      <Button title="Sign out" onPress={() => void shop.signOut()} />
    </Screen>
  );
}

export function LiveOrders() {
  const shop = useLiveShop()!;
  const {group}=useLocalSearchParams<{group?:string}>();
  const orders=shop.orders.value?.filter(o=>!orderGroupTitle(group)||orderGroup(o.status)===group);
  useEffect(() => {
    void shop.orders.refresh();
  }, []);
  return (
    <Screen title="My orders" density="compact">
      {!!shop.orders.error && (
        <Notice
          message={shop.orders.error}
          retry={() => void shop.orders.refresh()}
        />
      )}
      {!shop.orders.value && !shop.orders.error && <Skeleton />}
      {orders && !shop.orders.error && <Button title="Refresh orders" variant="outline" disabled={shop.orders.loading} onPress={() => void shop.orders.refresh()}/>}
      {orderGroupTitle(group)&&<Row><Label strong>{orderGroupTitle(group)}</Label><Button title="All orders" variant="outline" onPress={()=>router.replace("/orders")}/></Row>}
      {orders?.length===0&&!shop.orders.error&&<ShoppingEmpty kind="orders" title={orderGroupTitle(group)?"No orders in this stage":"Your first order awaits"} description="Track your orders and collection details here." action={orderGroupTitle(group)?"View all orders":"Discover styles"} onPress={()=>router.navigate(orderGroupTitle(group)?"/orders":"/(tabs)")} secondary={orderGroupTitle(group)?undefined:{title:"View my bag",onPress:()=>router.push("/(tabs)/bag")}}/>}
      {orders?.map((order) => (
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
  return status==="pilot_confirmed"?"Order confirmed":status==="pilot_canceled"?"Order cancelled":pilotStatus[status] ?? status.replaceAll("_", " ");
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
  const delivery = order?.method === "delivery";
  const isPilotReady =
    shop.pilotFulfilment &&
    order?.status ===
      (delivery ? "pilot_in_transit" : "pilot_ready_for_pickup");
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
              <Heading>{delivery ? "Delivery" : "Collection"}</Heading>
              {pickup?.id === order.id ? (
                <Label strong>{pickup.code}</Label>
              ) : (
                <Button
                  title={
                    loadingCode
                      ? "Checking order..."
                      : delivery
                        ? "Show delivery code"
                        : "Show pickup code"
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
