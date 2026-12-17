import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Asset } from "expo-asset";
import { decode } from "jpeg-js";
import { describePixels, rankVisualMatches } from "@shopsure/core/services/visualFeatures.js";
import { apiOrigin } from "../src/live-api";
import { LiveProtected, readCataloguePage } from "../src/live-shop";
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

function PhotoFinder<T extends SearchProduct>({
  load, render,
}: {
  load: (signal: AbortSignal) => Promise<Candidate<T>[]>;
  render: (products: T[]) => React.ReactNode;
}) {
  const tokens = useTokens();
  const media = useCustomerPhoto();
  const [matches, setMatches] = useState<T[]>();
  const [category, setCategory] = useState("All");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const cache = useRef(new Map<string, Descriptor>());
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
      const query = await descriptor(media.photo);
      const products = await load(controller.signal);
      const index: { id: string; image: string; descriptor: Descriptor }[] = [];
      for (const { product, asset, image } of products) {
        if (controller.signal.aborted) return;
        let result = cache.current.get(image);
        if (!result) {
          try {
            await asset.downloadAsync();
            if (controller.signal.aborted) return;
            result = await descriptor(asset.localUri || asset.uri);
            if (cache.current.size >= 48) cache.current.clear();
            cache.current.set(image, result);
          } catch { continue; }
        }
        index.push({ id: product.id, image, descriptor: result });
      }
      if (controller.signal.aborted) return;
      if (products.length && !index.length) throw new Error("Catalogue photos could not be read. Try again.");
      const ranked = rankVisualMatches(query, index);
      if (index.length < products.length) {
        setError("Some catalogue photos couldn’t load. Try again to compare more styles.");
        if (!ranked.length) return;
      }
      const byId = new Map(products.map(({ product }) => [product.id, product]));
      setMatches(ranked.flatMap(({ id }: { id: string }) => {
        const product = byId.get(id);
        return product ? [product] : [];
      }));
    } catch {
      if (!controller.signal.aborted) setError("Couldn’t compare these photos. Check your connection and try again.");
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
        <Label>For closer matches, crop around one item in good light. Your photo stays on this device.</Label>
        <Button title="Choose photo from gallery" icon="images-outline" shape="pill" disabled={busy || media.picking}
          onPress={() => void media.choose("gallery")} />
        <Button title="Camera" icon="camera-outline" variant="secondary" disabled={busy || media.picking}
          onPress={() => void media.choose("camera")} />
        {media.picking && <Label meta>Choose your photo and crop it in the picker.</Label>}
      </Card>}
      {!!media.error && <Notice message={media.error} retry={() => void media.choose("gallery")} />}
      {!!media.photo && <Card>
        <Label strong>Your photo</Label>
        <Photo name={media.photo} height={220} fit="contain" label="Your search photograph" />
        <Button title="Find similar styles" shape="pill" icon="search-outline" disabled={busy || media.picking} onPress={() => void search()} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button title="Change photo" icon="images-outline" variant="outline" disabled={busy || media.picking}
            onPress={() => void media.choose("gallery")} />
          <Button title="Clear photo" variant="secondary" onPress={() => { cancel(); media.clear(); }} />
        </View>
      </Card>}
      {busy && <>
        <Label>Comparing colours and textures…</Label>
        <CatalogueGridSkeleton />
        <Button title="Cancel search" variant="secondary" onPress={cancel} />
      </>}
      {!!error && <Notice message={error} retry={() => void search()} />}
      {!busy && results && <>
        <Heading>Similar colours &amp; textures</Heading>
        {!!groups.length && <Row>{["All", ...groups].map((name) => (
          <Button key={name} title={name} selected={name === category} variant={name === category ? "primary" : "outline"} onPress={() => setCategory(name)} />
        ))}</Row>}
        {results.length ? render(results) : (
          <Empty title="No close visual matches" action="Try another photo" onPress={() => void media.choose("gallery")} />
        )}
      </>}
      {!media.photo && <Button title="Search by name" variant="secondary" onPress={() => router.push("/search")} />}
    </Screen>
  );
}

function DemoPhotoSearch() {
  const { state } = useDemo();
  if (!state) return null;
  if (!canShop(state)) return <CustomerAccess intent={{ next: "visual-search" }} />;
  return <PhotoFinder<Product>
    load={async () => state.catalog.filter((product) => product.status === "Published").map((product) => ({
      product,
      image: product.image,
      asset: assets[product.image] ? Asset.fromModule(assets[product.image]) : Asset.fromURI(product.image),
    }))}
    render={(products) => <ProductGrid products={products} />}
  />;
}

async function getLivePhotos(signal: AbortSignal): Promise<Candidate<LiveProduct>[]> {
  const products = await readCataloguePage("/api/catalogue?limit=24", signal);
  return products.flatMap((product) => {
    if (!product.image_key || !product.variants.some((option) => option.inStock)) return [];
    const image = new URL("/media/" + encodeURIComponent(product.image_key) + "/thumb", apiOrigin).href;
    return [{ product, image, asset: Asset.fromURI(image) }];
  });
}

export default function Page() {
  if (!apiOrigin) return <DemoPhotoSearch />;
  return <LiveProtected title="Image Search" reason="Sign in to search using a photo.">
    <PhotoFinder<LiveProduct> load={getLivePhotos} render={(products) => (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {products.map((product) => (
          <View key={product.id} style={{ width: "48%" }}><CatalogueTile product={product} /></View>
        ))}
      </View>
    )} />
  </LiveProtected>;
}
