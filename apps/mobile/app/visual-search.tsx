import { apiOrigin } from "../src/live-api";
import { LiveProtected } from "../src/live-shop";
import React, { useEffect, useRef, useState } from "react";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Asset } from "expo-asset";
import { decode } from "jpeg-js";
import {
  describePixels,
  rankVisualMatches,
} from "@shopsure/core/services/visualFeatures.js";
import { useDemo, Product } from "../src/state";
import {
  Screen,
  Label,
  Heading,
  Button,
  Notice,
  Photo,
  Empty,
  Skeleton,
  Card,
  Row,
} from "../src/ui";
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
function VisualSearch() {
  const { state } = useDemo(),
    media = useCustomerPhoto();
  const [ids, setIds] = useState<string[] | null>(null),
    [category, setCategory] = useState("All"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const cache = useRef(new Map<string, any>()),
    run = useRef(0);
  useEffect(() => {
    run.current++;
    if (media.photo) {
      setIds(null);
      setCategory("All");
    }
    setBusy(false);
  }, [media.photo]);
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );
  if (!state) return null;
  if (!canShop(state))
    return <CustomerAccess intent={{ next: "visual-search" }} />;
  const search = async () => {
    if (!media.photo || busy) return;
    const request = ++run.current;
    setBusy(true);
    setError("");
    setIds(null);
    try {
      const query = await descriptor(media.photo),
        index = [];
      for (const p of state.catalog.filter((p) => p.status === "Published")) {
        if (run.current !== request) return;
        let data = cache.current.get(p.image);
        if (!data) {
          const source = assets[p.image];
          let uri = p.image;
          if (source) {
            const asset = Asset.fromModule(source);
            await asset.downloadAsync();
            uri = asset.localUri || asset.uri;
          }
          data = await descriptor(uri);
          cache.current.set(p.image, data);
        }
        index.push({ id: p.id, image: p.image, descriptor: data });
      }
      if (run.current === request)
        setIds(rankVisualMatches(query, index).map((r: any) => r.id));
    } catch (e) {
      if (run.current === request) setError((e as Error).message);
    } finally {
      if (run.current === request) setBusy(false);
    }
  };
  const ordered = (ids || [])
    .map((id) =>
      state.catalog.find((p) => p.id === id && p.status === "Published"),
    )
    .filter((p): p is Product => !!p);
  return (
    <Screen title="Image Search">
      <Card>
        <Heading>Find your inspiration.</Heading>
        <Label meta>
          Compare colors and textures with our catalog. Local demo matching, not
          AI recognition. Your photo is never uploaded.
        </Label>
        <Row>
          <Button
            title="Camera"
            disabled={busy || media.picking}
            variant="secondary"
            onPress={() => void media.choose("camera")}
          />
          <Button
            title="Choose photo from gallery"
            disabled={busy || media.picking}
            onPress={() => void media.choose("gallery")}
          />
        </Row>
        {media.picking && (
          <Label meta>Choose a photo and crop it in the native picker.</Label>
        )}
        {!!media.error && (
          <Notice
            message={media.error}
            retry={() => void media.choose("gallery")}
          />
        )}
      </Card>
      {!!media.photo && (
        <>
          <Photo
            name={media.photo}
            height={220}
            fit="contain"
            label="Your search photograph"
          />
          <Button
            title="Find similar styles"
            disabled={busy}
            onPress={() => void search()}
          />
          <Button
            title="Clear photo"
            variant="secondary"
            onPress={() => {
              run.current++;
              setBusy(false);
              setIds(null);
              media.clear();
            }}
          />
        </>
      )}
      {busy && (
        <>
          <Label>Comparing colors and textures…</Label>
          <Skeleton shape="grid" label="Finding matching styles" />
          <Button
            title="Cancel search"
            variant="secondary"
            onPress={() => {
              run.current++;
              setBusy(false);
            }}
          />
        </>
      )}
      {!!error && <Notice message={error} retry={() => void search()} />}
      {!busy && ids !== null && (
        <>
          <Label strong>Similar colors & textures</Label>
          {ordered.length > 0 && (
            <Row>
              {["All", ...new Set(ordered.map((p) => p.category))].map((c) => (
                <Button
                  key={c}
                  title={c}
                  variant={category === c ? "primary" : "secondary"}
                  onPress={() => setCategory(c)}
                />
              ))}
            </Row>
          )}
          {ordered.some(
            (p) => category === "All" || p.category === category,
          ) ? (
            <ProductGrid
              products={ordered.filter(
                (p) => category === "All" || p.category === category,
              )}
            />
          ) : (
            <Empty
              title="No close visual matches"
              action="Try another photo"
              onPress={() => void media.choose("gallery")}
            />
          )}
        </>
      )}
      <Label meta>
        Temporary photos are cleared when you leave this screen. Similar colors
        do not guarantee a matching garment.
      </Label>
    </Screen>
  );
}

export default function Page() { return apiOrigin ? <LiveProtected title="Image search" reason="Sign in to search using a photo when available." /> : <VisualSearch />; }
