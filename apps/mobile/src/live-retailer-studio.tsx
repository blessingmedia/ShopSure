import {galleryCapacity} from "./studio-photo-picker";
import {carryCover,beginSession,loadSession,clearSession,saveSession,sessionId,type Session} from "./studio-session";
import * as StudioPicker from "expo-image-picker";
import {ListingWizard,Progress} from "./studio-wizard";
import Storage from "expo-sqlite/kv-store";
import {Image} from "expo-image";
import {Modal} from "react-native";
import {art} from "./category-art";
import {Stock,group,readyGroup,type Group} from "./studio-variant-groups";
import {minorUnits} from "./studio-colour";
import React, { useEffect, useRef, useState } from "react";
import { Alert, BackHandler, Keyboard, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { listingCategories, lowStockVariants, minimumListingPhotos } from "@shopsure/core/studio/domain.js";
import {ArrangePhotos,StudioGallery,pickStudioPhotos} from "./studio-gallery";
import type {ImagePickerAsset} from "expo-image-picker";
import { chooseImageUpload } from "./customer-photo";
import { IconAction } from "./catalog";
import { apiOrigin, liveAuth, liveRequest } from "./live-api";
import { CurrencyNote, CurrencySwitch } from "./currency";
import { useLiveShop, type LiveProduct, type LiveSizeMeasurement } from "./live-shop";
import { LiveStudioOrders } from "./live-studio-orders";
import {StudioPromotions} from "./studio-promotions";
import { StudioCreateSheet,LiveStudioOutfits } from "./live-studio-outfits";
import { LiveStudioStoreSettings } from "./live-studio-store-settings";
import { LiveStudioCover } from "./live-studio-cover";
import { LiveStudioSales, StudioTodaySales } from "./live-studio-sales";
import { StudioArtwork, StudioIllustratedEmpty } from "./studio-artwork";
import { DetailGallery, ProductDescription } from "./product-presentation";
import { StudioHeader, StudioNavigation, studioTabs } from "./studio-overview";
import { WorkspaceMetrics, WorkspaceStatus } from "./workspace-ui";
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

type Variant = {
  id: string;
  size: string | null;
  colour?: string | null;
  stock: number;
};
type Product = {
  id: string;
  name: string;
  base_minor: number;
  category?: string | null;
  subcategory?:string|null;
  classification_id?:string|null;
  proposal?:{parent:string;child:string;status:string;reason?:string}|null;
  description?: string | null;
  details_revision?: string | null;
  price_minor?: number;
  active: boolean;
  review_state?: "draft" | "pending_review" | "changes_requested" | "published" | "rejected" | "withdrawn";
  review_required?: boolean;
  review_reason?: string | null;
  variants: Variant[];
  photo_keys: string[];
  size_guide?: LiveSizeMeasurement[] | null;
};
type StudioCounts = { total: number; active: number; drafts: number; in_review: number; low_stock_variants: number };
type StudioCataloguePage = { items: Product[]; counts: StudioCounts; matches: number; next: string | null; review_required?: boolean };

function pageResponse(value: StudioCataloguePage | Product[]): value is StudioCataloguePage {
  return !!value && !Array.isArray(value) && Array.isArray(value.items) && typeof value.counts?.total === "number";
}

const cataloguePath = "/api/retailer/products";
const photoBackgroundOptions = [
  ["", "Original"], ["white", "White"], ["stone", "Soft stone"], ["blue", "Pale blue"],
] as const;
const reviewLabels = {
  draft: "Draft",
  pending_review: "Pending review",
  changes_requested: "Changes requested",
  published: "Published",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};
const productStatus = (product: Product) => product.review_state
  ? reviewLabels[product.review_state]
  : product.active ? "Published" : "Draft";
const catalogueFilters = [
  "All",
  "Published",
  "Draft",
  "Low stock",
  "Pending review",
  "Changes requested",
  "Rejected",
  "Withdrawn",
] as const;
const productStock = ({ variants }: Product) => variants.reduce((total, variant) => total + variant.stock, 0);
const stockCount = (value: string) =>
  /^\d{1,6}$/.test(value) && Number(value) <= 100000;
const messages: Record<string, string> = {
  retailer_approval_required:
    "An approved retailer account is required to open Studio.",
  product_needs_two_photos:
    "This server requires at least two different photos before publishing.",
  product_needs_three_photos:
    "Add at least three different photos before publishing.",
  classification_required:"Choose an approved category and subcategory in Edit product details.",
  classification_exists:"This classification already exists. Select it from the list.",
  classification_busy:"A category is being reviewed. Try saving again.",
  invalid_classification:"This subcategory is unavailable. Choose another.",
  product_needs_details: "Add a category and description before publishing.",
  product_needs_valid_variants_and_price: "Check the base price, variants and stock before submitting.",
  product_needs_shoe_sizes: "Add a size to each footwear variant before submitting.",
  size_guide_unknown_size: "A size-guide row doesn’t match a listed size. Refresh the listing and check the guide.",
  product_is_pending_review: "Withdraw the submission before editing this product.",
  pilot_product_blocked: "This listing was withdrawn by ShopSure. Contact Operations for help.",
  variant_options_locked: "Published variant options are retained for order history. Add a new option and update stock instead.",
  variant_options_invalid: "Use a unique size and colour combination for each of your 128 available options.",
  product_details_changed: "The product details changed. Refresh before editing.",
  studio_product_limit: "This Studio has reached its product limit.",
  studio_photo_storage_limit: "Studio photo storage is full. Remove unused draft photos and try again.",
  duplicate_photo: "That photo is already in this gallery.",
  photo_background_requires_plain_backdrop: "Try a photo with a plain backdrop or keep the original background.",
  gallery_changed: "The gallery changed. Refresh your products.",
  variant_stock_changed: "Stock changed. Refresh your products.",
};

type StudioTab = (typeof studioTabs)[number]["title"];

export function LiveRetailerStudio({ initialTab = "Products" }: {
  initialTab?: StudioTab;
} = {}) {
  const shop = useLiveShop();
  const t = useTokens();
  const [tab, setTab] = useState<string>(initialTab);
  const [preview, setPreview] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<string>();
  const [products, setProducts] = useState<Product[]>();
  const [query, setQuery] = useState("");
  const [inventory, setInventory] = useState<StudioCataloguePage | null>();
  const [page, setPage] = useState<StudioCataloguePage>();
  const [pageKey, setPageKey] = useState("");
  const [pageError, setPageError] = useState("");
  const [paging, setPaging] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<Product>();
  const pageGeneration = useRef(0);
  const pageLock = useRef(false);
  const request = useRef(shop?.requestWithSession);
  request.current = shop?.requestWithSession;
  const [filter, setFilter] = useState<(typeof catalogueFilters)[number]>("All");
  const [selected, setSelected] = useState("");
  const [sort, setSort] = useState<{ by: "price" | "stock"; direction: 1 | -1 }>();
  const [catalogueCookie, setCatalogueCookie] = useState("");
  useEffect(() => {
    let current = true;
    void Promise.resolve(liveAuth?.getCookie()).then((cookie) => {
      if (current && cookie) setCatalogueCookie(cookie);
    }).catch(() => {});
    return () => { current = false; };
  }, [shop?.profile.value?.email]);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [galleryRequest, setGalleryRequest] = useState(false);
  const [storageFailed,setStorageFailed]=useState(false);
  const [uncertain,setUncertain]=useState(false);
  const [dragging,setDragging]=useState(false);
  const [queue,setQueue]=useState<ImagePickerAsset[]>([]);
  const [viewport,setViewport]=useState(0);
  const [prepared,setPrepared]=useState<{mime:string;bytes:ArrayBuffer}>();
  const [photoDraft, setPhotoDraft] = useState<{
    productId: string; key?: string; upload?: { mime: string; bytes: ArrayBuffer };
  }>();
  const [arranging,setArranging]=useState(false);
  const [reviewing,setReviewing]=useState(false);
  const [customer,setCustomer]=useState(false);
  useEffect(()=>{setCustomer(false)},[selected,reviewing]);
  const [photoBackground, setPhotoBackground] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const lock = useRef(false);
  const product = selectedProduct?.id === selected
    ? selectedProduct
    : products?.find(({ id }) => id === selected);
  const productPage = tab === "Products";
  const account=shop?.profile.value?.id||shop?.profile.value?.email;
  const sessionScope=account&&product&&shop?.taxonomy?sessionId(apiOrigin??"",account,product.id):"";
  const session=useRef<Session|undefined>(undefined);
  const [sessionError,setSessionError]=useState("");
  function closeEditor(){
    session.current=undefined;setStorageFailed(false);
    setPhotoDraft(undefined);setQueue([]);setPrepared(undefined);setError("");setPhotoBackground("");setPhotoPreview("");setUncertain(false);setArranging(false);
  }
  function restoreSession(state:Session,id:string){
    session.current=state;
    setReviewing(false);setPhotoDraft({productId:id,key:state.key});setQueue(state.assets);setArranging(state.arranging);setUncertain(!!state.pending);
  }
  function updateSession(patch:Partial<Session>){
    if(!session.current||!sessionScope)return;
    const state={...session.current,...patch};
    saveSession(sessionScope,state);
    session.current=state;
  }
  function changeQueue(assets:ImagePickerAsset[]){
    try{updateSession({assets});setQueue(assets)}catch{setError("Could not record this change. Check device storage.")}
  }
  function discardSession(){
    try{clearSession(sessionScope);closeEditor();setSessionError("")}catch{setError("Could not remove the local draft. Check device storage.")}
  }
  useEffect(()=>{
    if(!sessionScope||!product)return;
    setSessionError("");
    try{
      const state=loadSession(sessionScope);
      if(state&&!product.active&&product.review_state!=="pending_review")restoreSession(state,product.id);
    }catch{setSessionError("This saved photo session cannot be opened. Your existing listing is unchanged.")}
    return ()=>{closeEditor();setSessionError("")};
  },[sessionScope]);
  function leaveEditor(){
    Alert.alert("Leave photo editing?",storageFailed?"Edits have not been saved. Keep editing to retry, or discard them.":session.current?"Keep your photos on this device and resume by reopening this product.":"Unsaved photo edits will be lost.",[
      {text:"Keep editing",style:"cancel"},
      ...(session.current&&!storageFailed?[{text:"Save and leave",onPress:()=>{closeEditor();setSelected("")}}]:[]),
      {text:"Discard edits",style:"destructive",onPress:discardSession}
    ]);
  }
  useEffect(()=>{
    if(!photoDraft&&!product)return;
    const sub=BackHandler.addEventListener("hardwareBackPress",()=>{
      if(busy)return true;
      if(photoDraft){
        leaveEditor();
      }else if(customer)setCustomer(false);
      else if(reviewing)setReviewing(false);
      else setSelected("");
      return true;
    });
    return ()=>sub.remove();
  },[photoDraft,product,busy,reviewing,sessionScope,storageFailed,customer]);
  async function adjustPhoto(publish: boolean) {
    if (!photoDraft) return;
    const { productId, key } = photoDraft;
    const upload=queue.length?prepared:photoDraft.upload;
    if(!upload)return;
    const query = new URLSearchParams();
    if (photoBackground) query.set("background", photoBackground);
    if (!publish) query.set("preview", "1");
    const url = `${cataloguePath}/${productId}/photo${key ? `/${key}` : ""}${query.size ? `?${query}` : ""}`;
    await run(async () => {
      if(publish&&queue.length)updateSession({pending:true});
      const response = await shop!.requestWithSession<{ preview?: string;photo_keys?:string[] }>(url, "PUT", undefined, { upload,...(queue.length&&{timeoutMs:90000}) })
        .catch((failure) => {
          if(!publish)throw Error("Preview failed. Your listing is unchanged. Retry or choose Original.");
          if (failure instanceof ApiFailure && failure.outcomeUnknown) { if(queue.length)setUncertain(true);else setPhotoDraft(undefined); }else updateSession({pending:false});
          throw failure;
        });
      if (!publish && response.preview) setPhotoPreview(response.preview);
      if (publish) {
        setPrepared(undefined);setPhotoPreview("");setPhotoBackground("");
        if(queue.length>1){updateSession({assets:queue.slice(1),pending:false});setQueue(queue.slice(1))}
        else {if(session.current)clearSession(sessionScope);setReviewing(queue.length===1&&(response?.photo_keys?.length??((product?.photo_keys.length??0)+(key?0:1)))>=minimumListingPhotos);closeEditor()}
        if(queue.length&&product&&response?.photo_keys){
          const refreshed={...product,photo_keys:response.photo_keys};
          setSelectedProduct(refreshed);
          updatePageItem(refreshed);
          setProducts(prev=>prev?.map(item=>item.id===productId?refreshed:item));
          setRefreshVersion(v=>v+1);
        }else await read(productId);
      }
    }, true);
  }
  const manualReview = inventory?.review_required ?? products?.some((item) => item.review_required) ?? false;
  const listingList = productPage && !!(inventory?.counts.total ?? products?.length) && !preview && !creating && !product;
  function toggleSort(by: "price" | "stock") {
    setSort((current) => ({ by, direction: current?.by === by && current.direction === 1 ? -1 : 1 }));
  }
  function addProduct() {
    setTab("Products");
    setCheckingEditor(true);
    setProductChosen(false);
    setOutfitsOpen(false);
    setCreating(true);
  }
  const search = query.trim().toLowerCase();
  const results = products?.filter((item) => {
    if (!item.name.toLowerCase().includes(search)) return false;
    const status = productStatus(item);
    if (filter === "Low stock")
      return status === "Published" && lowStockVariants(item).length > 0;
    return filter === "All" || status === filter;
  });
  if (sort) {
    const value = sort.by === "stock" ? productStock : (item: Product) => item.price_minor ?? item.base_minor;
    results?.sort((a, b) => sort.direction * (value(a) - value(b)) || a.name.localeCompare(b.name));
  }

  const filterKey = filter === "Published" ? "published" : filter.toLowerCase().replaceAll(" ", "_");
  const pageQuery = new URLSearchParams({
    q: query.trim(),
    filter: filterKey,
    sort: sort?.by ?? "name",
    direction: sort?.direction === -1 ? "desc" : "asc",
  }).toString();

  function updatePageItem(item:Product){
    setPage(current=>current&&({...current,items:current.items.map(row=>row.id===item.id?item:row)}));
  }
  async function read(id = selected) {
    if (inventory !== null) {
      try {
        const result = await shop!.requestWithSession<StudioCataloguePage | Product[]>(cataloguePath + "/page");
        if (pageResponse(result)) {
          setInventory(result);
          setProducts(result.items);
          if (id) {
            const current = await shop!.requestWithSession<Product>(cataloguePath + "/" + encodeURIComponent(id));
            setSelectedProduct(current);
            updatePageItem(current);
          }
          setRefreshVersion((version) => version + 1);
          return;
        }
      } catch (failure) {
        if (!(failure instanceof ApiFailure) || failure.status !== 404) throw failure;
      }
    }
    setInventory(null);
    const current = await shop!.requestWithSession<Product[]>(cataloguePath);
    setProducts(current);
    if (id) setSelectedProduct(current.find((item) => item.id === id));
  }

  function manage(item: Product) {
    setReviewing(false);
    setSelectedProduct(item);
    setSelected(item.id);
  }

  useEffect(() => {
    if (!inventory || !listingList) return;
    const generation = ++pageGeneration.current;
    const controller = new AbortController();
    pageLock.current = false;
    setPaging(true);
    setPageError("");
    const delay = setTimeout(() => {
      void request.current?.<StudioCataloguePage>(
        `${cataloguePath}/page?${pageQuery}`, "GET", undefined, { signal: controller.signal },
      ).then((result) => {
        if (!controller.signal.aborted && generation === pageGeneration.current) {
          setPage(result);
          setPageKey(pageQuery);
        }
      }).catch(() => {
        if (!controller.signal.aborted && generation === pageGeneration.current)
          setPageError("Catalogue results could not be refreshed.");
      }).finally(() => {
        if (!controller.signal.aborted && generation === pageGeneration.current) setPaging(false);
      });
    }, 200);
    return () => { clearTimeout(delay); controller.abort(); };
  }, [Boolean(inventory), listingList, pageQuery, refreshVersion]);

  async function moreProducts() {
    if (!page?.next || pageKey !== pageQuery || pageLock.current || paging || pageError) return;
    const generation = pageGeneration.current;
    const next = page.next;
    pageLock.current = true;
    setPaging(true);
    try {
      const result = await request.current?.<StudioCataloguePage>(
        `${cataloguePath}/page?${pageQuery}&after=${encodeURIComponent(next)}`,
      );
      if (result && generation === pageGeneration.current) {
        setPage((current) => current && ({
          ...result,
          items: Array.from(new Map([...current.items, ...result.items].map((item) => [item.id, item])).values()),
        }));
      }
    } catch {
      if (generation === pageGeneration.current) setPageError("More products could not be loaded.");
    } finally {
      if (generation === pageGeneration.current) {
        pageLock.current = false;
        setPaging(false);
      }
    }
  }

  async function run(action: () => Promise<void>, gallery = false) {
    if (lock.current) return;
    lock.current = true;
    setGalleryRequest(gallery);
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      if (failure instanceof ApiFailure) {
        if (failure.outcomeUnknown) setCreating(false);
        setError(
          failure.outcomeUnknown
            ? "The change could not be confirmed. Refresh your products before trying again."
            : (messages[failure.code ?? ""] ?? failure.message),
        );
      } else {
        setError((failure as Error).message);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const enabled = shop?.pilotRetailer;
  useEffect(()=>{
    if(enabled && (creating||selected) && shop?.taxonomy && !shop.profile.value) void shop.profile.refresh();
  },[enabled,creating,selected,shop?.taxonomy]);
  useEffect(() => {
    if (enabled) void run(read);
  }, [enabled]);

  const [productChosen, setProductChosen] = useState(false);
  const [checkingEditor, setCheckingEditor] = useState(false);
  const [outfitsEnabled, setOutfitsEnabled] = useState(false);
  const [library,setLibrary]=useState(false);
  const [promotions,setPromotions]=useState(false);
  const [outfitsOpen, setOutfitsOpen] = useState(false);
  const checkAccess = useRef(shop?.requestWithSession);
  checkAccess.current = shop?.requestWithSession;
  useEffect(() => {
    if (!enabled || !checkAccess.current) return;
    const controller = new AbortController();
    void checkAccess.current<{ trends_outfit_editor?: boolean }>(
      "/api/retailer/studio/access", "GET", undefined, { signal: controller.signal },
    ).then((access) => {
      if (!controller.signal.aborted) setOutfitsEnabled(access.trends_outfit_editor === true);
    }).catch(() => {
      // Keep the last confirmed capability during temporary network failures.
    }).finally(() => { if (!controller.signal.aborted) setCheckingEditor(false); });
    return () => controller.abort();
  }, [enabled, creating]);
  if (enabled && creating && outfitsOpen && outfitsEnabled)
    return account?<LiveStudioOutfits library={library} scope={JSON.stringify([apiOrigin,account])} request={shop!.requestWithSession} onBack={()=>setOutfitsOpen(false)}/>:<Screen title="Outfits"><Notice message="Open your retailer account to continue." retry={()=>void shop!.profile.refresh()}/><Button title="Back" onPress={()=>setOutfitsOpen(false)}/></Screen>;
  if (!enabled)
    return (
      <Screen title="Studio">
        <Empty
          title="Studio is unavailable"
          action="Go to Shop"
          onPress={() => router.replace("/(tabs)")}
        />
      </Screen>
    );
  if(shop?.taxonomy && creating && !checkingEditor && (!outfitsEnabled || productChosen)){
    const account=shop.profile.value?.id || shop.profile.value?.email;
    if(!account)return <Screen title="Add product" header={<StudioHeader/>}><Notice message="Loading retailer account…" retry={()=>setCreating(false)} retryLabel="Back to products"/></Screen>;
    const scope="studio.v2."+apiOrigin+"."+account;
    return <ListingWizard ProductFields={ProductFields} key={scope} scope={scope} busy={busy} error={error} cancel={()=>{setError("");setCreating(false)}} save={input=>void run(async()=>{
      const created=await shop.requestWithSession<Product>(cataloguePath,"POST",input);
      setReviewing(false);
      try{
        carryCover(scope+".cover",sessionId(apiOrigin??"",account,created.id));
        clearSession(scope+".cover.removed");
      }catch{setError("Draft created. Choose your cover again in Photos.")}
      setSelected(created.id);
      setCreating(false);
      try{Storage.removeItemSync(scope)}catch{setError("Listing saved. Device cleanup failed. Open the existing listing instead of creating it again.")}
      await read(created.id);
    })}/>;
  }
  const write = (path: string, body: object, onSaved?: () => void) =>
    run(async () => {
      await shop!.requestWithSession(path, "PUT", body);
      await read();
      onSaved?.();
    });
  const reviewItem = reviewing && shop.taxonomy && product && !product.active &&
    product.review_state!=="pending_review" && !customer && !creating && !photoDraft && !sessionError ? product : undefined;
  const photosMissing=product?Math.max(0,minimumListingPhotos-product.photo_keys.length-queue.length):0;
  const submitTitle=reviewItem?.review_required?"Submit for review":"Publish product";
  const reviewAction = reviewItem && <View style={{padding:10}}><Button
    title={submitTitle}
    disabled={busy||!!error||reviewItem.photo_keys.length<minimumListingPhotos||!reviewItem.category||!reviewItem.description||!reviewItem.classification_id||!productStock(reviewItem)}
    onPress={()=>Alert.alert(submitTitle+"?",reviewItem.name,[
      {text:"Keep draft",style:"cancel"},
      {text:submitTitle,onPress:()=>void write(cataloguePath+"/"+reviewItem.id+"/publication",{active:true},()=>setReviewing(false))}
    ])}
  /></View>;
  return (
    <Screen
      title="Retailer Studio"
      onViewportHeight={queue.length ? setViewport : undefined}
      scrollEnabled={!dragging}
      header={<StudioHeader />}
      density="compact"
      contentKey={arranging&&queue.length?"arrange":queue[0]?.uri ?? (product?product.id+String(reviewing):tab)}
      list={listingList ? {
        data: inventory ? (pageKey === pageQuery ? page?.items ?? [] : []) : (results ?? []),
        columns: 1,
        empty: null,
        onEndReached: inventory ? () => { void moreProducts(); } : undefined,
        footer: pageError ? <Notice message={pageError} retry={() => setRefreshVersion((version) => version + 1)} />
          : paging ? <Skeleton /> : undefined,
        renderItem: ({ item }) => <StudioProductRow item={item} cookie={catalogueCookie}
          busy={busy} onManage={() => manage(item)} onPreview={setPreview} />,
      } : undefined}
      footerVariant="navigation"
      footer={reviewAction || (queue.length&&arranging?<View style={{padding:12}}><Button title={photosMissing?"Add "+photosMissing+" more "+(photosMissing===1?"photo":"photos")+" to continue":"Review photos"} disabled={busy||!!photosMissing} onPress={()=>{try{updateSession({arranging:false});setArranging(false)}catch{setError("Could not save photo order. Check device storage.")}}}/></View>:queue.length?<View style={{padding:12}}><Button title={busy?"Saving…":queue.length>1?"Save and review next image":photosMissing?"Save and add more photos":"Save and review product"} disabled={busy||uncertain||dragging||!prepared} onPress={()=>void adjustPhoto(true)}/></View>:!creating && !product && !preview && <StudioNavigation tab={tab} onSelect={setTab} />)}
    >
      {tab === "Overview" && (
        <>
          <StudioOverviewIdentity outfits={outfitsEnabled} addProduct={addProduct} disabled={busy || !!error} />
          {products?.length === 0 && (
            <View style={{ backgroundColor: t.accent, borderRadius: 12, flexDirection: "row", alignItems: "center", padding: 12, gap: 8 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Heading>Your shop is ready</Heading>
                <Label>Add your first product to start selling.</Label>
              </View>
              <StudioArtwork name="boutique" style={{ width: "54%", height: 144 }} />
            </View>
          )}
          {!!products?.length && <StudioTodaySales onOpen={() => setTab("Insights")} />}
          <Heading>Catalogue</Heading>
          {products && <StudioCatalogueSnapshot products={products} counts={inventory?.counts} manualReview={manualReview} onSelect={(next) => {
            setFilter(next);
            setQuery("");
            setTab("Products");
          }} />}
          {shop.studioFulfilment && <LiveStudioOrders mode="summary" onViewOrders={(id) => { setSelectedOrder(id); setTab("Orders"); }} />}
        </>
      )}
      {tab === "Store" && <StudioShop onSelect={setTab} products={products} storeSettingsEnabled={shop.studioStoreSettings} />}
      {tab === "Insights" && <>
        <LiveStudioSales afterChart={products && <>
          <Heading>Catalogue</Heading>
          <StudioCatalogueSnapshot products={products} counts={inventory?.counts} manualReview={manualReview} onSelect={(next) => {
            setFilter(next);
            setQuery("");
            setTab("Products");
          }} />
        </>} />
        {products && (
          <StudioStockAlerts products={products} onBrowse={() => {
            setQuery("");
            setFilter("Low stock");
            setTab("Products");
          }} onOpen={(id) => {
            setSelected(id);
            setTab("Products");
          }} />
        )}
      </>}
      {tab === "Orders" && <LiveStudioOrders mode="embedded" selectedOrder={selectedOrder} onViewProducts={() => setTab("Products")} />}
      {productPage && !preview && !creating && !product && <>
        <Row>
          <View style={{ flex: 1, gap: 4 }}>
            <Heading>Products</Heading>
            {products && <Label meta>{inventory && pageKey !== pageQuery
              ? `${inventory.counts.total.toLocaleString()} listings`
              : `${(inventory ? page?.matches ?? 0 : results?.length ?? 0).toLocaleString()} of ${(inventory?.counts.total ?? products.length).toLocaleString()} listings`}</Label>}
          </View>
          <Button title={outfitsEnabled?"Create":"Add product"} icon="add-outline" disabled={busy || !!error} onPress={addProduct} />
        </Row>
        {shop.taxonomy&&<Button title="Promotions" icon="pricetags-outline" variant="secondary" onPress={()=>setPromotions(true)}/>}
        {promotions&&<StudioPromotions close={()=>setPromotions(false)} changed={()=>setRefreshVersion(v=>v+1)}/>}
        <Row><Label>Display currency</Label><CurrencySwitch /></Row>
        <CurrencyNote />
      </>}
      {(productPage || tab === "Overview" || tab === "Insights") && !!error && !(galleryRequest && product && !creating) && (
        <Notice
          message={error}
          retry={() => void run(read)}
          retryLabel="Refresh products"
        />
      )}
      {(productPage || tab === "Overview" || tab === "Insights") && !products && !error && <Skeleton />}
      {productPage && preview && (
        <PublishedPrice key={preview} productId={preview} onBack={() => setPreview("")} />
      )}
      {productPage && products && !creating && !product && !preview && (
        <>
          {!products.length ? (
            <StudioIllustratedEmpty
              artwork="firstListing"
              title="Your first listing starts here"
              detail="Add photos, a price and stock to create a draft."
              action="Create product draft"
              onPress={addProduct}
            />
          ) : (
            <>
              <Field
                label="Search products"
                hideLabel
                placeholder="Search by product name"
                value={query}
                onChangeText={setQuery}
                returnKeyType="search"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
              <ScrollView
                horizontal
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 8 }}
              >
                {(manualReview ? catalogueFilters : catalogueFilters.filter((status) =>
                  status !== "Pending review" && status !== "Changes requested" && status !== "Rejected"
                )).map((status) => (
                  <Button
                    key={status}
                    title={inventory && status === "All" ? `All (${inventory.counts.total.toLocaleString()})`
                      : inventory && status === "Published" ? `Active (${inventory.counts.active.toLocaleString()})`
                      : inventory && status === "Draft" ? `Drafts (${inventory.counts.drafts.toLocaleString()})`
                      : inventory && status === "Pending review" ? `In review (${inventory.counts.in_review.toLocaleString()})`
                      : status}
                    accessibilityLabel={`Filter ${status}`}
                    selected={filter === status}
                    variant={filter === status ? "secondary" : "outline"}
                    shape="pill"
                    onPress={() => {
                      Keyboard.dismiss();
                      setFilter(status);
                    }}
                  />
                ))}
              </ScrollView>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                <Button title="Price" accessibilityLabel={sort?.by === "price" ? `Price, ${sort.direction === 1 ? "lowest first" : "highest first"}` : "Sort by price"}
                  selected={sort?.by === "price"} variant="outline" onPress={() => toggleSort("price")} />
                <Button title="Stock" accessibilityLabel={sort?.by === "stock" ? `Stock, ${sort.direction === 1 ? "lowest first" : "highest first"}` : "Sort by stock"}
                  selected={sort?.by === "stock"} variant="outline" onPress={() => toggleSort("stock")} />
              </View>
              {!(inventory ? (pageKey === pageQuery ? page?.items.length : 1) : results?.length) && !paging && !pageError && (
                <Empty
                  title="No products match"
                  action="Clear filters"
                  onPress={() => {
                    setQuery("");
                    setFilter("All");
                  }}
                />
              )}
            </>
          )}
        </>
      )}
      {creating && checkingEditor && <Skeleton />}
      {creating && !checkingEditor && outfitsEnabled && !productChosen && <StudioCreateSheet cancel={()=>setCreating(false)} product={()=>setProductChosen(true)} outfit={library=>{setLibrary(library);setOutfitsOpen(true)}}/>}
      {creating && !checkingEditor && (!outfitsEnabled || productChosen) && (
        <NewProduct
          studioDetails={shop.studioDetails}
          busy={busy || !!error}
          save={(input) =>
            void run(async () => {
              const created = await shop!.requestWithSession<Product>(
                cataloguePath,
                "POST",
                input,
              );
              setReviewing(false);
      setSelected(created.id);
              setCreating(false);
              await read(created.id);
            })
          }
          cancel={() => setCreating(false)}
        />
      )}
      {product && !creating && (
        photoDraft?.productId === product.id ? (
          <View style={{gap:12}}>
            {!queue.length?<Heading>Photo background</Heading>:arranging&&<Row><IconAction name="arrow-back" label="Leave photos" onPress={leaveEditor}/><View><Heading>Product photos</Heading><Label meta>{photosMissing?String(queue.length+product.photo_keys.length)+" of "+minimumListingPhotos+" required · Front, back & side":"Step 3 of 4 · Ready to edit"}</Label></View></Row>}
            {!!queue.length&&arranging&&<ArrangePhotos disabled={busy} add={queue.length+product.photo_keys.length<galleryCapacity?(camera)=>void run(async()=>{
                const limit=galleryCapacity-product.photo_keys.length-queue.length;
                const photos=camera?(await StudioPicker.launchCameraAsync({mediaTypes:["images"],quality:1})).assets??[]:await pickStudioPhotos(limit);
                if(!photos.length||!session.current||!sessionScope)return;
                if(new Set(photos.map(a=>a.assetId??a.uri)).size!==photos.length)throw Error("Choose different photos for each view.");
                restoreSession(beginSession(sessionScope,photos,undefined,session.current),product.id);
              },true):undefined} viewport={viewport} assets={queue} change={changeQueue} cover={!product.photo_keys.length}/>}
            {!!queue.length&&!arranging&&<>
              <StudioGallery actions={<>{queue.length>1&&<IconAction name="play-skip-forward-outline" label="Skip this photo" disabled={busy} onPress={()=>{try{const assets=queue.slice(1);updateSession({pending:false,assets});setUncertain(false);setPrepared(undefined);setQueue(assets);setError("")}catch{setError("Check device storage and retry.")}}}/>}
              {queue.length>1&&!uncertain&&!storageFailed&&<IconAction name="return-down-forward-outline" label="Move to end" disabled={busy} onPress={()=>{setPrepared(undefined);setPhotoPreview("");changeQueue([...queue.slice(1),queue[0]])}}/>}</>} viewport={viewport} storageFailed={setStorageFailed} back={leaveEditor} step={photoDraft.key?"Replace photo":busy?"Saving…":(product.photo_keys.length+1)+" of "+(product.photo_keys.length+queue.length)} scope={sessionScope} dragging={setDragging} key={queue[0].uri} asset={queue[0]} disabled={busy} ready={value=>{setPrepared(value);setPhotoPreview("")}}/>

              {uncertain&&apiOrigin&&catalogueCookie&&<ScrollView horizontal contentContainerStyle={{gap:8}}>{product.photo_keys.map((key,i)=><Image key={key} accessibilityLabel={"Saved photo "+(i+1)} source={{uri:new URL(cataloguePath+"/"+product.id+"/photo/"+key,apiOrigin!).href,headers:{Cookie:catalogueCookie}}} cachePolicy="none" contentFit="contain" style={{width:74,height:74}}/>)}</ScrollView>}
              {uncertain&&<Notice message="Upload interrupted. Compare the saved gallery before retrying. If already saved, skip this photo." retryLabel="Refresh gallery" retry={()=>void run(async()=>{await read(product.id)},true)}/>}
              {uncertain&&<Button title="Missing from gallery · Enable retry" variant="outline" disabled={busy} onPress={()=>{try{updateSession({pending:false});setUncertain(false);setError("")}catch{setError("Check device storage and retry.")}}}/>}
              {queue.length===1&&uncertain&&<Button title="Already saved · Review" disabled={busy} onPress={()=>void run(async()=>{await read(product.id);discardSession();setReviewing(true)},true)}/>}
              {busy&&<Label>Processing this photo...</Label>}
            </>}
            {!!queue.length&&!!error&&<Notice message={error}/>}
            {!queue.length&&<>
            <Label>Choose a photo background and preview it before saving. Use a transparent PNG or a plain backdrop for automatic replacement.</Label>
            {error && <Notice message={error} />}
            <Row>
              {photoBackgroundOptions.map(([value, title]) => <Button key={title}
                title={title} variant={value === photoBackground ? "studio" : "secondary"} disabled={busy}
                onPress={() => { setPhotoBackground(value); setPhotoPreview(""); setError(""); }} />)}
            </Row>
            {photoPreview && <Photo name={photoPreview} label="Product photo preview" fit="contain" />}
            {(!queue.length||!!photoBackground)&&<Button title="Preview photo" disabled={busy||!!queue.length&&!prepared} onPress={() => void adjustPhoto(false)} />}
            {(!queue.length||!!photoBackground)&&<Button title={queue.length>1?"Save and review next":"Save photo"} disabled={busy || !!queue.length&&!prepared || (!!photoBackground && !photoPreview)} onPress={() => void adjustPhoto(true)} />}
            </>}
            {!queue.length&&<Button title="Cancel" variant="secondary" disabled={busy} onPress={closeEditor} />}
          </View>
        ) : (
        sessionError?<Notice message={sessionError} retryLabel="Clear unavailable session" retry={discardSession}/>:<ManageProduct
          key={product.id}
          product={product}
          studioDetails={shop.studioDetails}
          busy={busy || !!error}
          back={() => setSelected("")}
          galleryError={galleryRequest ? error : ""}
          refreshGallery={() => void run(read, true)}
          customer={customer} setCustomer={setCustomer} review={reviewing} setReview={setReviewing}
          uploadPhoto={(key,camera) =>
            void run(async () => {
              if(shop?.taxonomy){
                const assets=camera?(await StudioPicker.launchCameraAsync({mediaTypes:["images"],quality:1})).assets??[]:await pickStudioPhotos(key?1:galleryCapacity-product.photo_keys.length);
                if(new Set(assets.map(a=>a.assetId??a.uri)).size!==assets.length)throw Error("Choose different photos for each view.");
                if(!assets.length)return;
                if(!sessionScope)throw Error("Open your account and try again to save photos securely.");
                setPrepared(undefined);setPhotoPreview("");setPhotoBackground("");
                const session=beginSession(sessionScope,assets,key);
                if(!key && product.photo_keys.length+assets.length<minimumListingPhotos){session.arranging=true;saveSession(sessionScope,session)}
                restoreSession(session,product.id);
                return;
              }
              const upload = await chooseImageUpload();
              if (!upload) return;
              setPhotoBackground("");
              setPhotoPreview("");
              setPhotoDraft({ productId: product.id, key, upload });
            }, true)
          }
          write={(section, body, onSaved) =>
            void write(cataloguePath + "/" + product.id + "/" + section, body, onSaved)
          }
        />
        )
      )}
    </Screen>
  );
}

function StudioProductRow({ item, cookie, busy, onManage, onPreview }: {
  item: Product;
  cookie: string;
  busy: boolean;
  onManage: (id: string) => void;
  onPreview: (id: string) => void;
}) {
  const t = useTokens();
  const display = useMoney();
  const { width, fontScale } = useWindowDimensions();
  const stack = width < 365 || fontScale > 1.25;
  const status = productStatus(item);
  const cover = item.photo_keys[0];
  const stock = productStock(item);
  const available = status === "Published" && item.active;
  const low = available && stock > 0 && lowStockVariants(item).length > 0;
  const tone = available
    ? stock === 0 ? "danger" : low ? "attention" : "active"
    : status === "Rejected" || status === "Withdrawn" ? "danger"
      : status === "Pending review" || status === "Changes requested" ? "attention" : "neutral";
  const badge = <WorkspaceStatus label={available && stock === 0 ? "Sold out" : low ? "Low stock" : status} tone={tone} />;
  return (
    <Card spacing="compact">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Manage ${item.name}`}
          disabled={busy} onPress={() => onManage(item.id)}
          style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 }}>
          <View style={{ width: 46 }}>
            {apiOrigin && cookie && cover ? (
              <Photo key={cover} name={new URL(`${cataloguePath}/${item.id}/photo/${cover}`, apiOrigin).href}
                label={item.name} headers={{ Cookie: cookie }} aspectRatio={1} />
            ) : (
              <View style={{ height: 46, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: t.accent }}>
                <Ionicons name="image-outline" size={20} color={t.muted} aria-hidden />
              </View>
            )}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Label strong>{item.name}</Label>
            {stack && badge}
            {stack && <Label meta>{display.money(item.price_minor ?? item.base_minor)} · {stock} in stock</Label>}
          </View>
          {!stack && <View style={{ gap: 4, alignItems: "flex-end" }}>
            <Label strong>{display.money(item.price_minor ?? item.base_minor)}</Label>
            <Label meta>{stock} in stock</Label>
          </View>}
        </Pressable>
        {!stack && badge}
        {available && <IconAction name="eye-outline" label={`Preview ${item.name} as a customer`}
          disabled={busy} onPress={() => onPreview(item.id)} />}
      </View>
    </Card>
  );
}

function StudioStockAlerts({ products, onBrowse, onOpen }: {
  products: Product[];
  onBrowse: () => void;
  onOpen: (id: string) => void;
}) {
  const alerts = products
    .filter((item) => item.active && productStatus(item) === "Published")
    .map((item) => ({ id: item.id, name: item.name, count: lowStockVariants(item).length }))
    .filter(({ count }) => count > 0);

  return (
    <>
      <Row>
        <Heading>Stock to check</Heading>
        {!!alerts.length && <Button title="View all" accessibilityLabel="View all low-stock products" variant="outline" onPress={onBrowse} />}
      </Row>
      {alerts.length ? alerts.slice(0, 3).map(({ id, name, count }) => (
        <Card key={id}>
          <Label strong>{name}</Label>
          <Label meta>{count} {count === 1 ? "variant" : "variants"} low on stock</Label>
          <Button title="Review stock" accessibilityLabel={`Review stock for ${name}`} variant="outline" onPress={() => onOpen(id)} />
        </Card>
      )) : (
        <StudioIllustratedEmpty artwork="stock" title="No published variants are low on stock"
          detail={products.some((item) => item.active) ? "No stock alerts at the current thresholds." : "Stock alerts begin when you publish a product."} compact />
      )}
    </>
  );
}

function StudioCatalogueSnapshot({ products, counts, onSelect, manualReview }: {
  products: Product[];
  counts?: StudioCounts;
  onSelect: (filter: (typeof catalogueFilters)[number]) => void;
  manualReview: boolean;
}) {
  const published = products.filter((item) => item.active && productStatus(item) === "Published");
  const low = published.reduce((count, item) => count + lowStockVariants(item).length, 0);
  const pending = products.filter((item) => item.review_state === "pending_review").length;
  return <WorkspaceMetrics metrics={[
    { label: "Active products", value: counts?.active ?? published.length, icon: "cube-outline", action: () => onSelect("Published") },
    { label: "Low-stock variants", value: counts?.low_stock_variants ?? low, icon: "alert-circle-outline", action: () => onSelect("Low stock") },
    manualReview
      ? { label: "In review", value: counts?.in_review ?? pending, icon: "clipboard-outline", action: () => onSelect("Pending review") }
      : { label: "Drafts", value: counts?.drafts ?? products.filter((item) => productStatus(item) === "Draft").length, icon: "document-outline", action: () => onSelect("Draft") },
  ]} />;
}

function StudioShop({ onSelect, products, storeSettingsEnabled }: {
  onSelect: (tab: StudioTab) => void;
  products?: Product[];
  storeSettingsEnabled: boolean;
}) {
  const t = useTokens();
  const shop = useLiveShop()!;
  const identity = useStudioStoreProfile();
  const [editing, setEditing] = useState(false);
  const destinations = [
    { title: "Products", description: "Add and manage products.", icon: "cube-outline", open: () => onSelect("Products") },
    { title: "Order queue", description: "Review orders and handoffs.", icon: "clipboard-outline", open: () => onSelect("Orders") },
    { title: "Insights", description: "See sales and catalogue performance.", icon: "stats-chart-outline", open: () => onSelect("Insights") },
    { title: "Customer Area", description: "Shop and manage your customer account.", icon: "bag-handle-outline", open: () => router.dismissTo("/(tabs)/profile") },
  ] as const;
  return (
    <>
      <Row>
        <View style={{ flex: 1 }}><Heading>Store</Heading></View>
        {storeSettingsEnabled && <IconAction
          name={editing ? "close-outline" : "pencil-outline"}
          label={editing ? "Close store details" : "Edit store details"}
          onPress={() => setEditing((value) => !value)}
        />}
      </Row>
      {storeSettingsEnabled && <LiveStudioCover />}
      <StudioStoreIdentity {...identity} />
      <Card spacing="compact">
        {storeSettingsEnabled && <StudioShortcut title="Store details"
          description="Edit your private business information."
          icon="storefront-outline" onPress={() => setEditing((value) => !value)} />}
        <View style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Ionicons name="cash-outline" size={20} color={t.primary} aria-hidden />
          <View style={{ flex: 1 }}>
            <Label strong>Display currency</Label>
            <CurrencyNote />
          </View>
          <CurrencySwitch />
        </View>
        {destinations.map(({ title, description, icon, open }) => (
          <StudioShortcut key={title} title={title} description={description} icon={icon} onPress={open} />
        ))}
      </Card>
      {editing && storeSettingsEnabled && <LiveStudioStoreSettings products={products} openProducts={() => onSelect("Products")} />}
      {identity.profile?.status === "approved" && identity.profile.shop_closure_available && (
        <StudioCloseShop profile={identity.profile} />
      )}
    </>
  );
}

function StudioShortcut({ title, description, icon, onPress }: {
  title: string;
  description: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
}) {
  const t = useTokens();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={description}
    onPress={onPress} style={({ pressed }) => ({
      minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8,
      borderTopWidth: 1, borderColor: t.border, opacity: pressed ? 0.7 : 1,
    })}>
    <Ionicons name={icon} size={20} color={t.primary} aria-hidden />
    <View style={{ flex: 1, gap: 2 }}>
      <Label strong>{title}</Label>
      <Label meta>{description}</Label>
    </View>
    <Ionicons name="chevron-forward" size={17} color={t.muted} aria-hidden />
  </Pressable>;
}

type StudioStoreProfile = {
  id: string;
  revision: string;
  shop_name: string;
  status: string;
  shop_closure_available?: boolean;
};

function StudioCloseShop({ profile }: { profile: StudioStoreProfile }) {
  const shop = useLiveShop();
  const lock = useRef(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function close() {
    if (!shop || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await shop.requestWithSession(`/api/retailer/application/${profile.id}/close`, "POST", {
        revision: profile.revision,
      });
      router.dismissTo("/(tabs)/profile");
    } catch (failure) {
      setError(
        failure instanceof ApiFailure && failure.code === "shop_has_open_orders"
          ? "Finish or hand off open orders before closing this shop."
          : "ShopSure could not confirm closure. Try again to check the result.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  return (
    <Card>
      <Label strong>Close shop</Label>
      {confirm && (
        <>
          <Label>{`Close ${profile.shop_name}? Your listings will be unpublished and Studio access will end. You can apply again from Me.`}</Label>
          {error && <Notice message={error} />}
          <Button title={busy ? "Closing shop..." : "Confirm shop closure"} disabled={busy} onPress={() => void close()} />
          <Button title="Keep shop open" variant="outline" disabled={busy} onPress={() => { setConfirm(false); setError(""); }} />
        </>
      )}
      {!confirm && <Button title="Close this shop" variant="outline" onPress={() => setConfirm(true)} />}
    </Card>
  );
}

function useStudioStoreProfile() {
  const [attempt, setAttempt] = useState(0);
  const [profile, setProfile] = useState<StudioStoreProfile | null>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    setFailed(false);
    setProfile(undefined);
    void liveRequest<typeof profile>("/api/retailer/application")
      .then((record) => {
        if (current) setProfile(record?.shop_name && record.status ? record : null);
      })
      .catch((error) => {
        if (!current) return;
        if (error instanceof ApiFailure && error.status === 403) setProfile(null);
        else setFailed(true);
      });
    return () => { current = false; };
  }, [attempt]);
  return { profile, failed, retry: () => setAttempt((value) => value + 1) };
}

function StudioOverviewIdentity({ outfits, addProduct, disabled }: { outfits:boolean; addProduct: () => void; disabled: boolean }) {
  const identity = useStudioStoreProfile();
  return <StudioStoreIdentity {...identity} action={
    <Button title={outfits?"Create product or outfit":"Add product"} icon="add-outline" onPress={addProduct} disabled={disabled} />
  } />;
}

function StudioStoreIdentity({ profile, failed, retry, action }: ReturnType<typeof useStudioStoreProfile> & {
  action?: React.ReactNode;
}) {
  const t = useTokens();
  const { width, fontScale } = useWindowDimensions();
  const stackAction = !!action && (width < 420 || fontScale > 1.15);
  if (failed) return <Notice message="Could not load the retailer profile." retry={retry} />;
  if (profile === undefined) return <Skeleton />;
  if (profile === null) return <Empty title="No retailer application profile" action="Open Me" onPress={() => router.dismissTo("/(tabs)/profile")} />;
  return (
    <Card>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ backgroundColor: t.accent, borderRadius: 8, padding: 10 }}>
        <Ionicons name="storefront-outline" color={t.primary} size={24} aria-hidden />
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Label strong>{profile.shop_name}</Label>
        <WorkspaceStatus
          label={profile.status === "approved" ? "Approved retailer" : profile.status.replace(/_/g, " ")}
          tone={profile.status === "approved" ? "active" : "neutral"}
        />
      </View>
      {!stackAction && action}
    </View>
    {stackAction && action}
    </Card>
  );
}

export type ProductForm = { child?:string; name: string; price: string; category: string; description: string; classification_id?:string; proposal?:{parent:string;child:string} };

function guideSizes(variants: readonly { size?: string | null }[]) {
  return [...new Map(variants.flatMap(({ size }) => size?.trim() ? [[size.trim().toLowerCase(), size.trim()] as const] : [])).values()];
}

function sizeGuideRows(sizes: readonly string[], values: Record<string, string>): LiveSizeMeasurement[] {
  return sizes.flatMap(size => {
    const measurements = values[size.toLowerCase()]?.trim();
    return measurements ? [{ size, measurements }] : [];
  });
}

function SizeGuideFields({ sizes, values, onChange, busy }: {
  sizes: readonly string[];
  values: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
  busy: boolean;
}) {
  if (!sizes.length) return null;
  return <>
    <Label strong>Size guide</Label>
    <Label meta>Optional. Enter garment measurements and include units, for example Waist 72 cm, Length 95 cm.</Label>
    {sizes.map(size => <Field key={size} label={`Measurements for ${size}`}
      value={values[size.toLowerCase()] ?? ""}
      onChangeText={measurements => onChange({ ...values, [size.toLowerCase()]: measurements })}
      editable={!busy} maxLength={120} />)}
  </>;
}

function validBasePrice(value: string) {
  return /^\d{1,5}(\.\d{0,2})?$/.test(value) && Number(value) >= 0.01 && Number(value) <= 10000;
}

type Term = {id:string;parent:string;child:string};
function ClassificationFields({form,change,busy}:{form:ProductForm;change:(next:ProductForm)=>void;busy:boolean}){
 const shop=useLiveShop()!;
 const tokens=useTokens();
 const [terms,setTerms]=useState<Term[]>(),[query,setQuery]=useState(""),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const request=useRef(shop.requestWithSession);
 request.current=shop.requestWithSession;
 useEffect(()=>{
 const ctrl=new AbortController();
 setError(false);
 void request.current<Term[]>("/api/classifications","GET",undefined,{signal:ctrl.signal}).then(rows=>{
 if(!ctrl.signal.aborted)setTerms(rows)
 },()=>{if(!ctrl.signal.aborted)setError(true)});
 return ()=>ctrl.abort()
 },[attempt]);
 const search=query.trim().toLowerCase();
 const order=["Women","Men","Shoes","Jewelry","Bags","Accessories"];
 const parents=[...new Set(terms?.map(t=>t.parent))].sort((a,b)=>(order.indexOf(a)<0?99:order.indexOf(a))-(order.indexOf(b)<0?99:order.indexOf(b)));
 const children=terms?.filter(t=>t.parent===form.category)??[];
 const matches=children.filter(t=>(t.parent+" "+t.child).toLowerCase().includes(search));
 function select(parent:string,id?:string){
 setQuery("");change({...form,category:parent,child:terms?.find(t=>t.id===id)?.child,classification_id:id,proposal:undefined});
 }
 if(error)return <Notice message="Could not load approved categories." retry={()=>setAttempt(n=>n+1)}/>;
 if(!terms)return <Skeleton/>;
 return <>
 <Field label="Search classifications" value={query} onChangeText={setQuery} editable={!busy}/>
 <Row>{parents.filter(parent=>parent===form.category||terms.some(t=>t.parent===parent&&(parent+" "+t.child).toLowerCase().includes(search))).map(parent=>
 <Pressable key={parent} accessibilityRole="button" accessibilityState={{selected:parent===form.category}} disabled={busy} onPress={()=>{if(parent!==form.category)select(parent);else setQuery("")}} style={{width:"30%",alignItems:"center",gap:6}}>
 {art[parent.toLowerCase()]&&<Image source={art[parent.toLowerCase()]} contentFit="cover" style={{width:82,height:82,borderRadius:41,borderWidth:3,borderColor:parent===form.category?tokens.primary:tokens.border}}/>}
 <Label strong>{(parent===form.category? "✓ ":"")+parent}</Label></Pressable>)}</Row>
 {!!form.category&&<>
 <Label strong>Type of {form.category.toLowerCase()}</Label>
 <Row>{matches.map(t=><Button key={t.id} title={t.child} selected={t.id===form.classification_id} variant={t.id===form.classification_id?"primary":"secondary"} disabled={busy} onPress={()=>select(t.parent,t.id)}/>)}</Row>
 {!matches.length&&<Label meta>No matching subcategory</Label>}
 <Button title="Add new subcategory" disabled={busy} variant="outline" onPress={()=>change({...form,classification_id:undefined,proposal:{parent:form.category,child:query.trim()}})}/>
 </>}
 <Button title="Add new category" disabled={busy} variant="outline" onPress={()=>change({...form,category:query.trim(),classification_id:undefined,proposal:{parent:query.trim(),child:""}})}/>
 {form.proposal&&<>
 <Label meta>Saving sends this suggestion for review. The product stays private.</Label>
 <Field label="Suggested category" value={form.proposal.parent} onChangeText={parent=>change({...form,category:parent,proposal:{parent,child:form.proposal!.child}})} maxLength={48}/>
 <Field label="Suggested subcategory" value={form.proposal.child} onChangeText={child=>change({...form,proposal:{parent:form.category,child}})} maxLength={48}/>
 <Button title="Cancel suggestion" variant="secondary" onPress={()=>select("")}/>
 </>}
 </>
}

function ClassificationSheet({form,change,busy}:{form:ProductForm;change:(v:ProductForm)=>void;busy:boolean}){
 const [pending,setPending]=useState<ProductForm>();
 const t=useTokens();
 const title=form.proposal?[form.proposal.parent,form.proposal.child].join(" › "):[form.category,form.child].filter(Boolean).join(" › ");
 return <>
 <Label strong>Category</Label>
 <Button title={title||"Choose category"} icon="grid-outline" variant="outline" onPress={()=>setPending(form)} disabled={busy}/>
 {pending&&<Modal transparent animationType="slide" onRequestClose={()=>setPending(undefined)}>
 <View style={{flex:1,justifyContent:"flex-end",backgroundColor:t.overlay}}>
 <View style={{maxHeight:"90%",backgroundColor:t.background,borderTopLeftRadius:20,borderTopRightRadius:20,padding:18,paddingBottom:36,gap:12}}>
 <Row><View style={{flex:1}}><Heading>Choose category</Heading></View><IconAction name="close" label="Cancel" onPress={()=>setPending(undefined)}/></Row>
 <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:12}}>
 <ClassificationFields form={pending} change={setPending} busy={busy}/>
 </ScrollView>
 <Button title={pending.proposal?"Use suggestion":"Use "+(pending.child||"category")} disabled={!pending.classification_id&&!(pending.proposal&&[pending.proposal.parent,pending.proposal.child].every(v=>v.trim().length>1&&v.trim().toLowerCase()!=="all"))} onPress={()=>{change(pending);setPending(undefined)}}/>
 </View></View></Modal>}
 </>
}

export function ProductFields({ form, change, studioDetails, busy }: {
  form: ProductForm;
  change: (form: ProductForm) => void;
  studioDetails: boolean;
  busy: boolean;
}) {
  const taxonomy=useLiveShop()?.taxonomy;
  return <>
    <Field label="Product name" value={form.name} onChangeText={(name) => change({ ...form, name })}
      editable={!busy} maxLength={120} />
    <Field label="Base price (USD)" value={form.price} onChangeText={(price) => change({ ...form, price })}
      editable={!busy} keyboardType="decimal-pad" placeholder="0.00" maxLength={8} />
    {studioDetails && <>
      {taxonomy?<ClassificationSheet form={form} change={change} busy={busy}/>:<>
      <Label strong>Category</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {listingCategories.map((category: string) => <Button key={category} title={category}
          variant={form.category === category ? "primary" : "secondary"}
          selected={form.category === category} disabled={busy}
          onPress={() => change({ ...form, category })} />)}
      </View>
      </>}
      <Field label="Product description" value={form.description}
        onChangeText={(description) => change({ ...form, description })}
        multiline editable={!busy} maxLength={1000} />
    </>}
  </>;
}

function NewProduct({
  busy,
  save,
  cancel,
  studioDetails,
}: {
  busy: boolean;
  save: (body: object) => void;
  cancel: () => void;
  studioDetails: boolean;
}) {
  const [form, setForm] = useState<ProductForm>({ name: "", price: "", category: "", description: "" });
  const [step, setStep] = useState<"details" | "options">("details");
  const [guideValues, setGuideValues] = useState<Record<string, string>>({});
  const [variants, setVariants] = useState([
    { size: "", colour: "", stock: "" },
  ]);
  const canContinue = Boolean(form.name.trim() && validBasePrice(form.price) && (!form.proposal || (form.proposal.parent.trim().length>1&&form.proposal.child.trim().length>1)));
  function leaveDraft(){
    if(busy)return;
    if(!(form.name||form.price||form.category||form.description||form.proposal)){cancel();return}
    Alert.alert("Discard this product draft?","Your entries have not been saved.",[
      {text:"Keep editing",style:"cancel"},
      {text:"Discard draft",style:"destructive",onPress:cancel},
    ]);
  }
  useEffect(()=>{
    const handler=BackHandler.addEventListener("hardwareBackPress",()=>{
      if(!busy){if(step==="options")setStep("details");else leaveDraft()}
      return true;
    });
    return ()=>handler.remove();
  });
  const sizes = guideSizes(variants);
  const guide = sizeGuideRows(sizes, guideValues);
  const usesSize = variants.some(({ size }) => size.trim());
  const usesColour = variants.some(({ colour }) => colour.trim());
  const firstOptionByCombination = new Map<string, number>();
  const optionIssues = variants.map(({ size, colour, stock }, index) => {
    const issues = [];
    if (usesSize && !size.trim()) issues.push("Choose a size.");
    if (usesColour && !colour.trim()) issues.push("Choose a colour.");
    if (!stockCount(stock)) {
      issues.push("Enter a whole stock quantity from 0 to 100,000.");
    }
    if ((!usesSize || size.trim()) && (!usesColour || colour.trim())) {
      const combination = JSON.stringify([
        size.trim().toLowerCase(),
        colour.trim().toLowerCase(),
      ]);
      const firstOption = firstOptionByCombination.get(combination);
      if (firstOption !== undefined) {
        issues.push(`This combination already appears in option ${firstOption}.`);
      } else {
        firstOptionByCombination.set(combination, index + 1);
      }
    }
    return issues.join(" ");
  });
  const incompleteOptions = optionIssues.flatMap((issue, index) =>
    issue ? [index + 1] : [],
  );
  const canSave = canContinue && incompleteOptions.length === 0;
  function edit(
    index: number,
    field: "size" | "colour" | "stock",
    value: string,
  ) {
    setVariants((items) =>
      items.map((item, position) =>
        position === index ? { ...item, [field]: value } : item,
      ),
    );
  }
  return (
    <Card>
      <Heading>Product draft</Heading>
      {step === "details" ? <>
        <Label meta>Step 1 of 3 · Product details</Label>
        <ProductFields form={form} change={setForm} studioDetails={studioDetails} busy={busy} />
        <Button title="Continue to variants" disabled={busy || !canContinue} onPress={() => setStep("options")} />
        <Button title="Back to products" variant="secondary" onPress={leaveDraft} />
      </> : <>
      <Label meta>Step 2 of 3 · Variants and measurements</Label>
      {variants.map((variant, index) => (
        <View key={index} style={{ gap: 8 }}>
          <VariantChoice
            label={
              variants.length === 1
                ? "Size (optional for one size)"
                : `Size for option ${index + 1} (optional)`
            }
            value={variant.size}
            change={(value) => edit(index, "size", value)}
            options={form.category === "Shoes" ? shoeSizes : clothingSizes}
            busy={busy}
          />
          <VariantChoice
            label={
              variants.length === 1
                ? "Colour (optional)"
                : `Colour for option ${index + 1} (optional)`
            }
            value={variant.colour}
            change={(value) => edit(index, "colour", value)}
            options={listingColours}
            busy={busy}
          />
          <Field
            label={"Stock for option " + (index + 1)}
            value={variant.stock}
            onChangeText={(value) => edit(index, "stock", value)}
            editable={!busy}
            keyboardType="number-pad"
            maxLength={6}
          />
          {!!optionIssues[index] && (
            <Notice message={`Option ${index + 1}. ${optionIssues[index]}`} />
          )}
        </View>
      ))}
      {!!variants[0].colour&&!!variants[0].size&&variants.length===1&&<Row>
      {(form.category==="Shoes"?shoeSizes:clothingSizes).filter(size=>size!==variants[0].size).map(size=><Button key={size} title={"Add "+size+" in "+variants[0].colour} disabled={busy} variant="secondary" onPress={()=>setVariants([...variants,{size,colour:variants[0].colour,stock:""}])}/>)}
      </Row>}
      <Label>Use one row for each size and colour you stock. Enter stock separately for each combination.</Label>
      {variants.length < 16 && (
        <Button
          title="Add variant"
          variant="secondary"
          disabled={busy}
          onPress={() =>
            setVariants([...variants, { size: "", colour: "", stock: "" }])
          }
        />
      )}
      {variants.length > 1 && (
        <Button
          title="Remove last variant"
          variant="secondary"
          disabled={busy}
          onPress={() => setVariants(variants.slice(0, -1))}
        />
      )}
      {studioDetails && <SizeGuideFields sizes={sizes} values={guideValues} onChange={setGuideValues} busy={busy} />}
      {incompleteOptions.length > 0 && (
        <Notice message={`Check ${incompleteOptions.length === 1 ? "option" : "options"} ${incompleteOptions.join(", ")} to save your draft.`} />
      )}
      <Button
        title="Save draft"
        disabled={busy || !canSave}
        onPress={() =>
          save({
            name: form.name,
            base_minor: Math.round(Number(form.price)*100),
            ...(studioDetails && form.category && { category: form.category,classification_id:form.classification_id,proposal:form.proposal }),
            ...(studioDetails && form.description.trim() && { description: form.description }),
            ...(studioDetails && guide.length && { size_guide: guide }),
            variants: variants.map((v) => ({
              size: v.size.trim() || null,
              ...(v.colour.trim() && { colour: v.colour.trim() }),
              stock: Number(v.stock),
            })),
          })
        }
      />
      <Button title="Back to details" variant="secondary" disabled={busy} onPress={() => setStep("details")} />
      </>}
    </Card>
  );
}

function ManageProduct({
  customer,setCustomer,review,setReview,
  product,
  busy,
  write,
  uploadPhoto,
  galleryError,
  refreshGallery,
  back,
  studioDetails,
}: {
  product: Product;
  busy: boolean;
  write: (section: string, body: object, onSaved?: () => void) => void;
  customer:boolean;setCustomer:(v:boolean)=>void;review:boolean;setReview:(v:boolean)=>void;
  uploadPhoto: (key?: string,camera?:boolean) => void;
  galleryError: string;
  refreshGallery: () => void;
  back: () => void;
  studioDetails: boolean;
}) {
  const [selected, setSelected] = useState("");
  const t=useTokens();
  const [stock, setStock] = useState<Record<string, string>>({});
  const [cookie, setCookie] = useState("");
  const [editing, setEditing] = useState(false);
  const [optionEditor, setOptionEditor] = useState<Variant | "new" | null>(null);
  const display = useMoney();
  useEffect(() => {
    let current = true;
    void Promise.resolve(liveAuth?.getCookie())
      .then((value) => {
        if (current && value) setCookie(value);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);
  const keys = product.photo_keys;
  const photo = keys.includes(selected) ? selected : keys[0];
  const position = keys.indexOf(photo);
  const pendingReview = product.review_state === "pending_review";
  const editable = !product.active && !pendingReview;
  const reviewWorkflow = Boolean(product.review_state);
  const taxonomy=useLiveShop()?.taxonomy;
  const missingDetails = studioDetails && (!product.category || !product.description || (taxonomy&&!product.classification_id));

  const v2=taxonomy&&editable;
  useEffect(()=>{if(!v2||!review)setCustomer(false)},[v2,review]);
  const pendingEdits=!!(v2&&(editing||optionEditor||product.variants.some(v=>stock[v.id]!==undefined && (!stockCount(stock[v.id]) || Number(stock[v.id])!==v.stock))));
  const finalStep=v2&&review&&!pendingEdits;
  const changeGallery = (next: string[]) =>
    write("gallery", { keys: next, expected_keys: keys });
  function movePhoto(offset: number) {
    const next = [...keys];
    [next[position], next[position + offset]] = [next[position + offset], next[position]];
    changeGallery(next);
  }
  return (
    <>
      <Card>
        {v2&&<>
          <Row><IconAction label="Back" name="arrow-back" disabled={busy} onPress={()=>customer?setCustomer(false):finalStep?setReview(false):back()}/><View><Heading>{finalStep?customer?"Customer preview":"Review product":"Product photos"}</Heading><Label meta>{finalStep?"Step 4 of 4":"Step 3 of 4"}</Label></View></Row>
          <Progress step={finalStep?3:2}/>


        </>}
        {finalStep&&photo&&apiOrigin&&cookie&&<View style={{flexDirection:"row",gap:8}}>
          <View style={{flex:2}}><Photo fit="contain" aspectRatio={1} name={new URL(cataloguePath+"/"+product.id+"/photo/"+photo,apiOrigin).href} label={"Photo "+(position+1)+" of "+keys.length} headers={{Cookie:cookie}}/></View>
          <View style={{flex:1,gap:6}}>
            {keys.filter(k=>k!==photo).slice(0,2).map(k=><Pressable accessibilityRole="button" key={k} accessibilityLabel={"Show photo "+(keys.indexOf(k)+1)} onPress={()=>setSelected(k)} style={{flex:1}}>
              <Image source={{uri:new URL(cataloguePath+"/"+product.id+"/photo/"+k,apiOrigin!).href,headers:{Cookie:cookie}}} cachePolicy="none" contentFit="contain" style={{width:"100%",height:"100%",borderRadius:10}}/>
            </Pressable>)}
          </View>
        </View>}
        {v2&&!finalStep&&editable&&keys.length<minimumListingPhotos&&<View style={{gap:8,backgroundColor:t.accent,padding:12,borderRadius:12}}>
          <Label strong>{keys.length+" of "+minimumListingPhotos+" photos saved"}</Label>
          <Label>Show the front, back and side. You can select several at once.</Label>
          <Row><Button title="Gallery" icon="images-outline" disabled={busy||pendingEdits} onPress={()=>uploadPhoto()}/><Button title="Camera" variant="outline" icon="camera-outline" disabled={busy||pendingEdits} onPress={()=>uploadPhoto(undefined,true)}/></Row>
          {!!galleryError&&<Notice message={galleryError} retry={refreshGallery}/>}
        </View>}
        <View style={{flexDirection:"row",gap:8,alignItems:"center"}}>
          <View style={{flex:1}}><Heading>{product.name}</Heading></View>
          {finalStep&&product.price_minor!==undefined&&<Label strong>{money(product.price_minor)}</Label>}
        </View>
        {!finalStep&&!customer&&<WorkspaceStatus label={productStatus(product)} tone={
          product.active ? "active" : pendingReview ? "attention" : "neutral"
        } />}
        {product.review_reason && <Label>{product.review_reason}</Label>}
        {pendingReview && <Label meta>ShopSure will review the photos, details and variants before publication.</Label>}
        {!customer&&(!finalStep||product.price_minor!==product.base_minor)&&<Label>Retailer base price: {money(product.base_minor)}</Label>}
        {!finalStep && studioDetails && product.price_minor !== undefined ? <>
          <Label strong>Customer-facing price</Label>
          <Label>{money(product.price_minor)}</Label>
          {display.currency === "ZWG" && <Label>{display.money(product.price_minor)}</Label>}
        </> : product.active && <PublishedPrice productId={product.id} />}
        {studioDetails && !!product.category && <Label meta>{[product.category,product.subcategory].filter(Boolean).join(" / ")}</Label>}
        {studioDetails && !!product.description && !editing && (finalStep&&!customer?
          <Row><View style={{flex:1}}><Label strong>Details</Label><Label>{product.description}</Label></View>
            <IconAction name="pencil-outline" label="Edit product details" disabled={busy} onPress={()=>{setReview(false);setEditing(true)}}/>
          </Row>:<Label>{product.description}</Label>)}
        {studioDetails && editable && !editing && !customer && (!finalStep||!product.description) && (
          <Button title="Edit product details" variant="secondary" disabled={busy} onPress={() => {setReview(false);setEditing(true)}} />
        )}
        {studioDetails && editable && editing && !customer && (
          <EditProductDetails key={product.details_revision ?? "legacy"} product={product} busy={busy}
            cancel={() => setEditing(false)} save={(body) => write("details", body, () => setEditing(false))} />
        )}
        {!v2 && editable && studioDetails && keys.length < minimumListingPhotos && <Heading>Photos and publication</Heading>}
        {!finalStep && photo && apiOrigin && cookie && (
          <Photo
            key={photo}
            fit="contain" aspectRatio={1}
            name={
              new URL(
                cataloguePath + "/" + product.id + "/photo/" + photo,
                apiOrigin,
              ).href
            }
            label={"Photo " + (keys.indexOf(photo) + 1) + " of " + keys.length}
            headers={{ Cookie: cookie }}
          />
        )}
        {v2&&(!finalStep||keys.length>3)&&apiOrigin&&cookie&&<ScrollView horizontal contentContainerStyle={{gap:8}}>
        {keys.map((key,index)=><Pressable key={key} accessibilityLabel={"Show photo "+(index+1)} onPress={()=>setSelected(key)} style={{width:78}}>
         <Image source={{uri:new URL(cataloguePath+"/"+product.id+"/photo/"+key,apiOrigin!).href,headers:{Cookie:cookie}}} cachePolicy="none" contentFit="contain" style={{width:76,height:76,borderRadius:10,borderWidth:key===photo?2:0,borderColor:"#115CEB"}}/>
         <Label meta>{index===0?"Cover":String(index+1)}</Label>
        </Pressable>)}</ScrollView>}
        {keys.length > 1 && !v2 && (
          <Button
            title="Next photo"
            variant="secondary"
            onPress={() =>
              setSelected(keys[(keys.indexOf(photo) + 1) % keys.length])
            }
          />
        )}
        {editable && !finalStep && (
          <>
            {(!v2||keys.length>=minimumListingPhotos)&&<>
            <Label>
              {keys.length} {keys.length === 1 ? "photo" : "photos"}
              {keys.length < minimumListingPhotos
                ? ` · Add at least ${minimumListingPhotos} views, such as front, back and side.`
                : " · Photo minimum met"}
            </Label>
            {!!galleryError && (
              <Notice message={galleryError} retry={refreshGallery} retryLabel="Refresh products" />
            )}
            <Row>
              <Button
                title={v2?"Gallery":"Add photo"} icon="images-outline"
                variant="secondary"
                disabled={pendingEdits||busy || keys.length >= galleryCapacity}
                onPress={() => uploadPhoto()}
              />
              {v2&&<Button title="Camera" icon="camera-outline" variant="outline" disabled={pendingEdits||busy||keys.length>=galleryCapacity} onPress={()=>uploadPhoto(undefined,true)}/>}
            </Row></>}
            <Row>
              {photo && photo !== keys[0] && (
                <Button
                  title="Make cover"
                  variant="secondary"
                  disabled={pendingEdits||busy}
                  onPress={() =>
                    changeGallery([
                      photo,
                      ...keys.filter((key) => key !== photo),
                    ])
                  }
                />
              )}
              {photo && (
                <Button
                  title="Remove photo"
                  variant="secondary"
                  disabled={pendingEdits||busy}
                  onPress={() =>
                    changeGallery(keys.filter((key) => key !== photo))
                  }
                />
              )}
            </Row>
            {studioDetails && photo && <Row>
              <Button title="Replace photo" variant="secondary" disabled={pendingEdits||busy} onPress={() => uploadPhoto(photo)} />
              <Button title="Move earlier" variant="secondary" disabled={pendingEdits||busy || position <= 0} onPress={() => movePhoto(-1)} />
              <Button title="Move later" variant="secondary" disabled={pendingEdits||busy || position >= keys.length - 1} onPress={() => movePhoto(1)} />
            </Row>}
          </>
        )}
        {!customer&&product.proposal&&<Label meta>{product.proposal.parent+" / "+product.proposal.child+" - "+product.proposal.status+" "+(product.proposal.reason??"")}</Label>}
        {editable&&taxonomy&&!productStock(product)&&<Label meta>Enter available stock before submitting this product.</Label>}
        {missingDetails && editable && <Label meta>Complete the classification and description in Edit product details.</Label>}
        {!customer && editable && product.review_required && (
          <Label meta>Your listing goes live after ShopSure approves it.</Label>
        )}
        {finalStep&&<>
          <Row><View style={{flex:1}}><Label strong>{customer?"Available options":"Stock · "+productStock(product)+" units"}</Label></View>
          {!customer&&<IconAction label="Edit stock" name="pencil-outline" disabled={busy} onPress={()=>setReview(false)}/>}</Row>
          {product.variants.map(v=><Label key={v.id}>{[v.size||"One size",v.colour,customer?(v.stock?"In stock":"Sold out"):v.stock+" units"].filter(Boolean).join(" · ")}</Label>)}
          {product.size_guide?.map(row=><Label key={row.size}>{row.size+" · "+row.measurements}</Label>)}
          {!customer&&keys.length<minimumListingPhotos&&<Notice message="Add three distinct photos before submitting." retryLabel="Edit photos" retry={()=>setReview(false)}/>}
          {!customer&&<Row><View style={{flex:1}}><Label strong>Photos</Label><Label meta>{keys.length} saved</Label></View><IconAction label="Edit photos and stock" name="pencil-outline" disabled={busy} onPress={()=>setReview(false)}/></Row>}
          <Button title={customer?"Back to review":"Preview as customer"} icon={customer?"arrow-back":"eye-outline"} variant="secondary" onPress={()=>setCustomer(!customer)}/>
        </>}
        {pendingEdits&&<Label>Save or undo your changes below before editing photos or reviewing.</Label>}
        {v2&&!finalStep?<Button title={keys.length<minimumListingPhotos?"Add "+(minimumListingPhotos-keys.length)+" more to review":"Review product"} disabled={busy||pendingEdits||keys.length<minimumListingPhotos} onPress={()=>setReview(true)}/>:!v2&&!customer&&<Button
          title={pendingReview ? "Withdraw submission" : product.active
            ? product.review_required ? "Withdraw listing" : "Unpublish"
            : product.review_required ? "Submit for review" : "Publish product"}
          disabled={busy || (editable && (keys.length < minimumListingPhotos || missingDetails || (taxonomy&&!productStock(product)) || editing))}
          onPress={() => write("publication", { active: editable })}
        />}
      </Card>
      {!finalStep&&<Card>
        <Heading>Variant stock</Heading>
        {editable && reviewWorkflow && (optionEditor ? (
          <VariantOptionsEditor
            key={optionEditor === "new" ? "new" : optionEditor.id}
            variant={optionEditor === "new" ? undefined : optionEditor}
            shoe={product.category === "Shoes"}
            busy={busy}
            cancel={() => setOptionEditor(null)}
            save={(options) => write("variants/options", {
              ...options,
              expected_revision: product.details_revision ?? null,
            }, () => setOptionEditor(null))}
          />
        ) : <Button title="Add variant option" variant="secondary" disabled={busy} onPress={() => setOptionEditor("new")} />)}
        {product.variants.map((variant) => {
          const value = stock[variant.id] ?? String(variant.stock);
          const details = [variant.size ?? "One size", variant.colour]
            .filter(Boolean)
            .join(" · ");
          return (
            <View key={variant.id} style={{ gap: 8 }}>
              <Field
                label={"Stock · " + details}
                value={value}
                editable={!busy}
                keyboardType="number-pad"
                maxLength={6}
                onChangeText={(next) =>
                  setStock({ ...stock, [variant.id]: next })
                }
              />
              <Button
                title={"Save stock · " + details}
                variant="secondary"
                disabled={
                  busy || !stockCount(value) || Number(value) === variant.stock
                }
                onPress={() =>
                  write("variants/" + variant.id, {
                    stock: Number(value),
                    expected_stock: variant.stock,
                  })
                }
              />
              {editable && reviewWorkflow && !optionEditor && (
                <Button title={"Edit options · " + details} variant="secondary" disabled={busy} onPress={() => setOptionEditor(variant)} />
              )}
            </View>
          );
        })}
      </Card>}
      <Button title="Back to products" variant="secondary" onPress={back} />
    </>
  );
}

const clothingSizes = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
const shoeSizes = ["EU 35", "EU 36", "EU 37", "EU 38", "EU 39", "EU 40", "EU 41", "EU 42", "EU 43", "EU 44", "EU 45", "EU 46", "EU 47"];
const listingColours = ["Emerald","Ivory","Cream","Tan","Burgundy","Black", "White", "Grey", "Beige", "Brown", "Red", "Pink", "Orange", "Yellow", "Green", "Blue", "Navy", "Purple"];

function VariantChoice({ label, value, change, options, busy }: {
  label: string;
  value: string;
  change: (value: string) => void;
  options: readonly string[];
  busy: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [custom, setCustom] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Label strong>{label}</Label>
      <Button title={value.trim() || "Choose an option"} variant="outline" disabled={busy}
        accessibilityLabel={`${label}: ${value.trim() || "Choose an option"}`}
        onPress={() => setExpanded((previous) => !previous)} />
      {expanded && <>
        <Row>
          {options.map((option) => <Button key={option} title={option}
            variant={value === option ? "studio" : "secondary"} disabled={busy}
            onPress={() => { change(option); setExpanded(false); setCustom(false); }} />)}
          <Button title="None" variant="secondary" disabled={busy}
            onPress={() => { change(""); setExpanded(false); setCustom(false); }} />
          <Button title="Enter manually" variant="outline" disabled={busy} onPress={() => setCustom(true)} />
        </Row>
        {custom && <Field label={`Custom ${label.split(" ")[0].toLowerCase()}`} value={value}
          onChangeText={change} maxLength={40} editable={!busy} />}
      </>}
    </View>
  );
}

function VariantOptionsEditor({ variant, shoe, busy, cancel, save }: {
  variant?: Variant;
  shoe: boolean;
  busy: boolean;
  cancel: () => void;
  save: (options: object) => void;
}) {
  const [size, setSize] = useState(variant?.size ?? "");
  const [colour, setColour] = useState(variant?.colour ?? "");
  const [stock, setStock] = useState("0");
  return (
    <View style={{ gap: 8 }}>
      <VariantChoice label="Size (optional)" value={size} change={setSize} options={shoe ? shoeSizes : clothingSizes} busy={busy} />
      <VariantChoice label="Colour (optional)" value={colour} change={setColour} options={listingColours} busy={busy} />
      {!variant && <Field label="Initial stock" value={stock} onChangeText={setStock} keyboardType="number-pad" maxLength={6} editable={!busy} />}
      <Button title="Save options" disabled={busy || (!variant && !stockCount(stock))} onPress={() => save({
        size: size.trim() || null,
        colour: colour.trim() || null,
        ...(variant ? { id: variant.id } : { initial_stock: Number(stock) }),
      })} />
      <Button title="Cancel" variant="secondary" disabled={busy} onPress={cancel} />
    </View>
  );
}

function EditProductDetails({ product, busy, save, cancel }: {
  product: Product; busy: boolean; save: (body: object) => void; cancel: () => void;
}) {
  const [form, setForm] = useState<ProductForm>({
    name: product.name,
    price: (product.base_minor/100).toFixed(2),
    classification_id:product.classification_id??undefined,child:product.subcategory??undefined,
    proposal:product.proposal?.status==="pending"?{parent:product.proposal.parent,child:product.proposal.child}:undefined,
    category: product.category ?? product.proposal?.parent ?? "",
    description: product.description ?? "",
  });
  const sizes = guideSizes(product.variants);
  const [guideValues, setGuideValues] = useState<Record<string, string>>(() =>
    Object.fromEntries((product.size_guide ?? []).map(row => [row.size.toLowerCase(), row.measurements])),
  );
  const guide = sizeGuideRows(sizes, guideValues);
  return <>
    <ProductFields form={form} change={setForm} studioDetails busy={busy} />
    <SizeGuideFields sizes={sizes} values={guideValues} onChange={setGuideValues} busy={busy} />
    <Button title="Save product details"
      disabled={busy || !form.name.trim() || !form.category || !form.description.trim() || !validBasePrice(form.price)}
      onPress={() => save({ name: form.name, category: form.category, classification_id:form.classification_id,proposal:form.proposal,description: form.description,
        base_minor: Math.round(Number(form.price)*100), expected_revision: product.details_revision ?? null,
        ...(guide.length || product.size_guide?.length
          ? { size_guide: guide }
          : {}) })} />
    <Button title="Cancel editing" variant="secondary" disabled={busy} onPress={cancel} />
  </>;
}


// Only preview the actual public customer price of a published product.
// Never infer a markup from the retailer's private base price.
function PublishedPrice({ productId, onBack }: { productId: string; onBack?: () => void }) {
  const display = useMoney();
  const [result, setResult] = useState<LiveProduct | null>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setResult(undefined);
    void liveRequest<LiveProduct>("/api/catalogue/" + encodeURIComponent(productId), "GET", undefined, { signal: controller.signal })
      .then(product => {
        if (controller.signal.aborted) return;
        if (product.id !== productId || !Number.isSafeInteger(product.price_minor) || product.price_minor < 0)
          setResult(null);
        else setResult(product);
      }).catch(() => { if (!controller.signal.aborted) setResult(null); });
    return () => controller.abort();
  }, [productId, attempt]);
  return <View style={{ gap: 6 }}>
    {onBack && <Button title="Back to products" variant="outline" onPress={onBack} />}
    {onBack ? <Heading>Customer product preview</Heading> : <Label strong>Customer-facing price</Label>}
    {result === undefined && <Skeleton />}
    {result === null && <Notice message={onBack ? "The published listing could not be loaded." : "The published price could not be checked."} retry={() => setAttempt(value => value + 1)} />}
    {result && <>
      {onBack && <PublishedPreview product={result} />}
      <Label>{money(result.price_minor)}</Label>
      {display.currency === "ZWG" && <Label>{display.money(result.price_minor)}</Label>}
      <Button title="Refresh published price" variant="outline"
        onPress={() => { void display.refresh(); setAttempt(value => value + 1); }} />
    </>}
  </View>;
}

function PublishedPreview({ product }: { product: LiveProduct }) {
  const keys = product.photo_keys?.length ? product.photo_keys : product.image_key ? [product.image_key] : [];
  const photos = apiOrigin ? [...new Set(keys)].map((key) =>
    new URL("/media/" + encodeURIComponent(key) + "/thumb", apiOrigin).href,
  ) : [];
  const variants = product.variants ?? [];
  return <>
    <DetailGallery photos={photos} name={product.name} available={variants.some((variant) => variant.inStock)} />
    <Heading>{product.name}</Heading>
    {variants.map((variant) => (
      <Label key={variant.id}>
        {[variant.colour ?? variant.color, variant.size, variant.inStock ? "In stock" : "Out of stock"].filter(Boolean).join(" · ")}
      </Label>
    ))}
    {product.description && <ProductDescription text={product.description} />}
  </>;
}
