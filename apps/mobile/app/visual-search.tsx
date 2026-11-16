import React, { useRef, useState } from "react";
import * as Picker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Asset } from "expo-asset";
import { decode } from "jpeg-js";
import {
  describePixels,
  rankVisualMatches,
} from "@shopsure/core/services/visualFeatures.js";
import { useDemo } from "../src/state";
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
} from "../src/ui";
import { ProductGrid } from "../src/catalog";
import { assets } from "../src/assets";
import { canShop, CustomerAccess } from "../src/customer-access";
async function descriptor(uri: string) {
  const manipulation = ImageManipulator.manipulate(uri);
  manipulation.resize({ width: 32, height: 32 });
  const rendered = await manipulation.renderAsync();
  const result = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.95,
    base64: true,
  });
  if (!result.base64) throw Error("Could not read the selected photo.");
  const decoded = decode(
    Uint8Array.from(atob(result.base64), (c) => c.charCodeAt(0)),
    { useTArray: true, formatAsRGBA: true },
  );
  return describePixels(decoded.data, decoded.width, decoded.height);
}
export default function VisualSearch() {
  const { state } = useDemo(),
    [photo, setPhoto] = useState(""),
    [ids, setIds] = useState<string[] | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    cache = useRef(new Map<string, any>());
  if (!state) return null;
  if (!canShop(state))
    return <CustomerAccess intent={{ next: "visual-search" }} />;
  const search = async (uri: string) => {
    setBusy(true);
    setError("");
    try {
      const query = await descriptor(uri),
        index = [];
      for (const p of state.catalog.filter((p) => p.status === "Published")) {
        let data = cache.current.get(p.image);
        if (!data) {
          const source = assets[p.image];
          let imageUri = p.image;
          if (source) {
            const asset = Asset.fromModule(source);
            await asset.downloadAsync();
            imageUri = asset.localUri || asset.uri;
          }
          data = await descriptor(imageUri);
          cache.current.set(p.image, data);
        }
        index.push({ id: p.id, image: p.image, descriptor: data });
      }
      setIds(rankVisualMatches(query, index).map((r: any) => r.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const pick = async () => {
    try {
      const permission = await Picker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted)
        throw Error(
          "Gallery permission denied. Enable photo access in Android settings and retry.",
        );
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
      });
      if (result.canceled) return;
      const uri = result.assets[0].uri;
      setPhoto(uri);
      void search(uri);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Screen title="Image Search">
      <Card>
        <Heading>Find your inspiration.</Heading>
        <Label meta>
          Compare colors and textures with styles in our catalog. Local demo
          matching, not AI recognition. Your photo stays on this device.
        </Label>
        <Button
          title="Choose photo from gallery"
          disabled={busy}
          onPress={() => void pick()}
        />
      </Card>
      {photo && (
        <Photo
          name={photo}
          height={220}
          fit="contain"
          label="Your search photograph"
        />
      )}
      {busy && (
        <>
          <Label>Comparing your photo with the catalog…</Label>
          <Skeleton />
        </>
      )}
      {error && (
        <Notice
          message={error}
          retry={() => (photo ? void search(photo) : void pick())}
        />
      )}
      {!busy && ids !== null && (
        <Label strong>
          {ids.length ? "Similar colors & textures" : "Search results"}
        </Label>
      )}
      {!busy &&
        ids !== null &&
        (ids.length ? (
          <ProductGrid
            products={state.catalog.filter((p) => ids.includes(p.id))}
          />
        ) : (
          <Empty
            title="No close visual matches"
            action="Try another photo"
            onPress={() => void pick()}
          />
        ))}
    </Screen>
  );
}
