import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, router } from "expo-router";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Asset } from "expo-asset";
import { decode } from "jpeg-js";
import { describePixels, rankVisualMatches } from "@shopsure/core/services/visualFeatures.js";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { apiOrigin, liveRequest } from "../src/live-api";
import { LiveProtected } from "../src/live-shop";
import type { LiveProduct } from "../src/live-shop";
import { CatalogueTile } from "../src/live-screens";
import { useDemo, Product } from "../src/state";
import { Screen, Label, Heading, Button, Notice, Photo, Empty, Card, Row, useTokens } from "../src/ui";
import { CatalogueGridSkeleton } from "../src/discovery-ui";
import { ProductGrid } from "../src/catalog";
import { assets } from "../src/assets";
import { canShop, CustomerAccess } from "../src/customer-access";
import { discardCustomerPhoto, useCustomerPhoto } from "../src/customer-photo";

async function descriptor(uri: string) {
  const manipulation = ImageManipulator.manipulate(uri);
  manipulation.resize({ width: 32, height: 32 });
  const rendered = await manipulation.renderAsync();
  const result = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.95,
    base64: true,
  });
  try {
    if (!result.base64) throw Error("Could not read the selected photo.");
    const decoded = decode(
      Uint8Array.from(atob(result.base64), (c) => c.charCodeAt(0)),
      { useTArray: true, formatAsRGBA: true },
    );
    return describePixels(decoded.data, decoded.width, decoded.height);
  } finally {
    discardCustomerPhoto(result.uri);
  }
}

type SearchProduct = { id: string; category?: string | null };
type Candidate<T> = { product: T; image: string; asset: Asset };
type Descriptor = Awaited<ReturnType<typeof descriptor>>;
class InvalidSearchPhoto extends Error {}

function PhotoFinder<T extends SearchProduct>({
  find, connected = false, render,
}: {
  find: (photo: string, signal: AbortSignal) => Promise<T[]>;
  connected?: boolean;
  render: (products: T[]) => React.ReactNode;
}) {
  const tokens = useTokens();
  const media = useCustomerPhoto();
  const [matches, setMatches] = useState<T[]>();
  const [category, setCategory] = useState("All");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    setMatches(undefined);
    setCategory("All");
    setError("");
    setBusy(false);
    return () => pending.current?.abort();
  }, [media.photo]);

  async function search() {
    if (!media.photo || (pending.current && !pending.current.signal.aborted)) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setMatches(undefined);
    setCategory("All");
    try {
      const products = await find(media.photo, controller.signal);
      if (!controller.signal.aborted) setMatches(products);
    } catch (failure) {
      if (!controller.signal.aborted) {
        const code = failure instanceof ApiFailure ? failure.code : undefined;
        setError(failure instanceof InvalidSearchPhoto || code === "invalid_search_photo"
          ? "Choose or crop a clear photo of a single item and try again."
          : code === "visual_search_busy"
            ? "Image search is busy. Give it a moment and try again."
            : code === "premium_required"
              ? "Shop by Image requires an active ShopSure Premium plan."
              : "Image search is temporarily unavailable. Try again or search by name.");
      }
    } finally {
      if (pending.current === controller && !controller.signal.aborted) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
  }

  const groups = matches ? [...new Set(matches.map((product) => product.category).filter((name): name is string => !!name))] : [];
  const results = matches?.filter((product) => category === "All" || product.category === category);
  return (
    <Screen title="Image Search" density="compact">
      {!media.photo && <Card>
        <View style={{
          minHeight: 148, alignItems: "center", justifyContent: "center", gap: 12,
          borderRadius: 12, backgroundColor: tokens.accent,
        }}>
          <Ionicons name="scan-outline" size={52} color={tokens.primary} aria-hidden />
          <Label strong>Search with a photo</Label>
        </View>
        <Heading>Find a similar style</Heading>
        <Label>Crop around one item in good light. {connected
          ? "ShopSure processes your cropped photo to find matches and does not save it."
          : "Your photo stays on this device."}</Label>
        <Button title="Choose photo from gallery" icon="images-outline" shape="pill" disabled={busy || media.picking}
          onPress={() => void media.choose("gallery")} />
        <Button title="Camera" icon="camera-outline" variant="secondary" disabled={busy || media.picking}
          onPress={() => void media.choose("camera")} />
        {media.picking && <Label meta>Choose your photo and crop it in the picker.</Label>}
      </Card>}
      {!!media.error && <Notice message={media.error} retry={() => void media.choose("gallery")} />}
      {!!media.photo && <Card>
        <Label strong>Your photo</Label>
        {connected && <Label meta>ShopSure uses this cropped photo for this search without saving it.</Label>}
        <Photo name={media.photo} height={220} fit="contain" label="Your search photograph" />
        <Button title="Find similar styles" shape="pill" icon="search-outline" disabled={busy || media.picking} onPress={() => void search()} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button title="Change photo" icon="images-outline" variant="outline" disabled={busy || media.picking}
            onPress={() => void media.choose("gallery")} />
          <Button title="Clear photo" variant="secondary" onPress={() => { cancel(); media.clear(); }} />
        </View>
      </Card>}
      {busy && <>
        <Label>{connected ? "Finding similar styles…" : "Comparing colours and textures…"}</Label>
        <CatalogueGridSkeleton />
        <Button title="Cancel search" variant="secondary" onPress={cancel} />
      </>}
      {!!error && <Notice message={error} retry={() => void search()} />}
      {!busy && results && <>
        <Heading>{connected ? "Similar items from ShopSure" : "Similar colours & textures"}</Heading>
        {!!groups.length && <Row>{["All", ...groups].map((name) => (
          <Button key={name} title={name} selected={name === category} variant={name === category ? "primary" : "outline"} onPress={() => setCategory(name)} />
        ))}</Row>}
        {results.length ? render(results) : (
          <Empty title="No close visual matches" action="Try another photo" onPress={() => void media.choose("gallery")} />
        )}
      </>}
      {(!media.photo || !!error) && <Button title="Search by name" variant="secondary" onPress={() => router.push("/search")} />}
    </Screen>
  );
}

function DemoPhotoSearch() {
  const { state } = useDemo();
  if (!state) return null;
  if (!canShop(state)) return <CustomerAccess intent={{ next: "visual-search" }} />;
  return <PhotoFinder<Product>
    find={async (photo, signal) => {
      const query = await descriptor(photo);
      const candidates: Candidate<Product>[] = state.catalog
        .filter((product) => product.status === "Published")
        .map((product) => ({
          product,
          image: product.image,
          asset: assets[product.image] ? Asset.fromModule(assets[product.image]) : Asset.fromURI(product.image),
        }));
      const index: { id: string; image: string; descriptor: Descriptor }[] = [];
      const byId = new Map(candidates.map(({ product }) => [product.id, product]));
      for (const { product, image, asset } of candidates) {
        signal.throwIfAborted();
        try {
          await asset.downloadAsync();
          signal.throwIfAborted();
          index.push({ id: product.id, image, descriptor: await descriptor(asset.localUri || asset.uri) });
        } catch (failure) {
          if (signal.aborted) throw failure;
        }
      }
      if (candidates.length && !index.length) throw new Error("Catalogue photos could not be read.");
      return rankVisualMatches(query, index).flatMap(({ id }: { id: string }) => {
        const product = byId.get(id);
        return product ? [product] : [];
      });
    }}
    render={(products) => <ProductGrid products={products} />}
  />;
}

async function findLiveMatches(photo: string, signal: AbortSignal) {
  const manipulation = ImageManipulator.manipulate(photo);
  manipulation.resize({ width: 384 });
  const rendered = await manipulation.renderAsync();
  const result = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.72, base64: true });
  try {
    signal.throwIfAborted();
    if (!result.base64) throw new InvalidSearchPhoto();
    const bytes = Uint8Array.from(atob(result.base64), (character) => character.charCodeAt(0)).buffer;
    if (bytes.byteLength > 256 * 1024) throw new InvalidSearchPhoto();
    return await liveRequest<LiveProduct[]>("/api/catalogue/image-search", "POST", undefined, {
      signal,
      upload: { mime: "image/jpeg", bytes },
    });
  } finally {
    discardCustomerPhoto(result.uri);
  }
}

type SearchPlan = { tier: "free" | "premium"; image_search: boolean };

function LivePhotoSearch() {
  const [plan, setPlan] = useState<SearchPlan>();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    void liveRequest<SearchPlan>("/api/account/plan", "GET", undefined, { signal: controller.signal })
      .then((value) => { if (!controller.signal.aborted) setPlan(value); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt]);

  if (error) return <Screen title="Shop by Image" density="compact">
    <Notice message="Could not check your ShopSure plan." retry={() => setAttempt(attempt + 1)} />
  </Screen>;
  if (!plan) return <Screen title="Shop by Image" density="compact"><CatalogueGridSkeleton /></Screen>;
  if (plan.tier === "free") return <ImageSearchPremium />;
  if (!plan.image_search) return <Screen title="Shop by Image" density="compact">
    <Notice message="Shop by Image is temporarily unavailable." retry={() => setAttempt(attempt + 1)} />
    <Button title="Search by name" variant="secondary" onPress={() => router.push("/search")} />
  </Screen>;
  return <PhotoFinder<LiveProduct> find={findLiveMatches} connected render={(products) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {products.map((product) => (
        <View key={product.id} style={{ width: "48%" }}><CatalogueTile product={product} /></View>
      ))}
    </View>
  )} />;
}

function ImageSearchPremium() {
  const t = useTokens();
  return (
    <Screen title="Shop by Image" density="compact">
      <View style={{ backgroundColor: t.accent, borderRadius: 16, padding: 16, gap: 16 }}>
        <View style={{ gap: 4 }}>
          <Label strong>ShopSure Premium</Label>
          <Heading>Find the style you have in mind</Heading>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Photo name="supplied-royal-blazer.webp" aspectRatio={0.86} label="Example search photo of a blue blazer" />
          </View>
          <Ionicons name="arrow-forward-outline" size={20} color={t.primary} aria-hidden />
          <View style={{ flex: 1, gap: 8 }}>
            <Photo name="clean-blazer.webp" aspectRatio={1.6} label="Example catalogue blazer" />
            <Photo name="clean-bag.webp" aspectRatio={1.6} label="Example catalogue accessory" />
          </View>
        </View>
        <Label meta>Illustration using ShopSure catalogue photos</Label>
      </View>
      <Card>
        <Heading>Shop by Image</Heading>
        <Label>Use a photo to look for similar products in the ShopSure catalogue.</Label>
        <Row><Ionicons name="camera-outline" size={20} color={t.primary} aria-hidden /><Label>Start with your camera or gallery</Label></Row>
        <Row><Ionicons name="crop-outline" size={20} color={t.primary} aria-hidden /><Label>Crop to the item you want to find</Label></Row>
        <Row><Ionicons name="shield-outline" size={20} color={t.primary} aria-hidden /><Label>Search photos are used for that search</Label></Row>
        <Label meta>Image search requires an active ShopSure Premium plan.</Label>
      </Card>
      <Button title="Browse products" onPress={() => router.dismissTo("/(tabs)")} />
      <Button title="Search by name" variant="secondary" onPress={() => router.push("/search")} />
    </Screen>
  );
}

export default function Page() {
  if (!__DEV__ || process.env.EXPO_PUBLIC_SHOPSURE_SCREEN_LAB !== "1")
    return <Redirect href="/search" />;
  if (!apiOrigin) return <DemoPhotoSearch />;
  return <LiveProtected title="Shop by Image" reason="Sign in to search using a photo.">
    <LivePhotoSearch />
  </LiveProtected>;
}
