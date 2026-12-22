import React, { useEffect, useState } from "react";
import { Image } from "expo-image";
import { File } from "expo-file-system";
import * as Picker from "expo-image-picker";
import {
  manipulateAsync,
  SaveFormat,
  type Action,
} from "expo-image-manipulator";
import { Button, Label, Notice, Row, Skeleton } from "./ui";
import { discardCustomerPhoto } from "./customer-photo";

export async function pickStudioPhotos(limit: number) {
  const picked = await Picker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
    exif: false,
    quality: 1,
  });
  if (picked.canceled) return [];
  if (picked.assets.length > limit)
    throw Error("Select up to " + limit + " photos.");
  return picked.assets;
}
type Edit = { rotation: number; zoom: number };
const original = { rotation: 0, zoom: 1 };
export function StudioGallery({
  asset,
  ready,
  disabled,
}: {
  asset: Picker.ImagePickerAsset;
  ready: (upload?: { mime: string; bytes: ArrayBuffer }) => void;
  disabled: boolean;
}) {
  const [history, setHistory] = useState([original]),
    [at, setAt] = useState(0);
  const [compare, setCompare] = useState(false),
    [uri, setUri] = useState(""),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  const edit = history[at];
  function push(next: Edit) {
    setHistory([...history.slice(0, at + 1), next]);
    setAt(at + 1);
  }
  useEffect(() => {
    let current = true,
      derived = "";
    ready();
    setError(false);
    setUri("");
    async function render() {
      const actions: Action[] = [];
      const w = Math.floor(asset.width / edit.zoom),
        h = Math.floor(asset.height / edit.zoom);
      if (edit.zoom > 1)
        actions.push({
          crop: {
            originX: Math.floor((asset.width - w) / 2),
            originY: Math.floor((asset.height - h) / 2),
            width: w,
            height: h,
          },
        });
      if (Math.max(w, h) > 1800)
        actions.push({ resize: w > h ? { width: 1800 } : { height: 1800 } });
      if (edit.rotation) actions.push({ rotate: edit.rotation });
      const result = await manipulateAsync(asset.uri, actions, {
        compress: 0.94,
        format: SaveFormat.WEBP,
      });
      derived = result.uri;
      if (!current) {
        discardCustomerPhoto(derived);
        return;
      }
      const file = new File(derived);
      if (file.size > 5242880) throw Error("Too large");
      const bytes = await file.arrayBuffer();
      if (current) {
        setUri(derived);
        ready({ mime: "image/webp", bytes });
      }
    }
    void render().catch(() => {
      if (current) setError(true);
    });
    return () => {
      current = false;
      if (derived && derived !== asset.uri) discardCustomerPhoto(derived);
    };
  }, [asset, edit, retry]);
  return (
    <>
      {error ? (
        <Notice
          message="Could not prepare this view. The original is unchanged."
          retry={() => setRetry((n) => n + 1)}
        />
      ) : !uri ? (
        <Skeleton />
      ) : null}
      <Image
        source={{ uri: compare || !uri ? asset.uri : uri }}
        cachePolicy="none"
        contentFit="contain"
        accessibilityLabel={compare ? "Original photo" : "Edited photo"}
        style={{ width: "100%", height: 236 }}
      />
      <Label meta>
        {compare
          ? "Original"
          : Math.round(100 * edit.zoom) + "% - " + edit.rotation + " degrees"}
      </Label>
      <Row>
        <Button
          title="Rotate"
          disabled={disabled}
          variant="secondary"
          onPress={() =>
            push({ ...edit, rotation: (edit.rotation + 90) % 360 })
          }
        />
        <Button
          title="Crop closer"
          disabled={disabled || edit.zoom >= 2}
          variant="secondary"
          onPress={() => push({ ...edit, zoom: edit.zoom + 0.25 })}
        />
        <Button
          title="Undo"
          disabled={disabled || at === 0}
          variant="outline"
          onPress={() => setAt(at - 1)}
        />
        <Button
          title="Redo"
          disabled={disabled || at === history.length - 1}
          variant="outline"
          onPress={() => setAt(at + 1)}
        />
        <Button
          title={compare ? "Show edit" : "Compare original"}
          variant="outline"
          onPress={() => setCompare(!compare)}
        />
        <Button
          title="Reset edits"
          disabled={disabled}
          variant="outline"
          onPress={() => push(original)}
        />
      </Row>
    </>
  );
}
