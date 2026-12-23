import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Image } from "expo-image";
import { File } from "expo-file-system";
import * as Picker from "expo-image-picker";
import {
  manipulateAsync,
  SaveFormat,
  type Action,
} from "expo-image-manipulator";
import { Field, Button, Label, Notice, Row, Skeleton } from "./ui";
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
const engine = requireOptionalNativeModule<{
  compose: (
    uri: string,
    background: string,
    shadow: boolean,
    strokes: number[][],
  ) => Promise<string>;
}>("StudioPhoto");
type Edit = {
  rotation: number;
  zoom: number;
  frame?: number;
  background?: string;
  shadow?: boolean;
  strokes?: number[][];
};
const original: Edit = { rotation: 0, zoom: 1 };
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
  const [tool, setTool] = useState("Crop"),
    [restore, setRestore] = useState(false),
    [brush, setBrush] = useState(0.03);
  const [isolationFailed, setIsolationFailed] = useState(false);
  const [ratio, setRatio] = useState(asset.width / asset.height);
  const [width, setWidth] = useState(1);
  const [custom, setCustom] = useState("#F4E9DB");
  function backdrop(background?: string) {
    push({ ...edit, background });
  }

  function push(next: Edit) {
    setHistory([...history.slice(0, at + 1), next]);
    setAt(at + 1);
  }
  useEffect(() => {
    let current = true,
      derived = "";
    ready();
    setError(false);
    setIsolationFailed(false);
    setUri("");
    async function render() {
      const actions: Action[] = [];
      const frame = edit.frame ?? asset.width / asset.height;
      const w = Math.floor(
        Math.min(asset.width, asset.height * frame) / edit.zoom,
      );
      const h = Math.floor(
        Math.min(asset.height, asset.width / frame) / edit.zoom,
      );
      if (edit.zoom > 1 || edit.frame)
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
      setRatio(result.width / result.height);
      if (edit.background) {
        try {
          if (!engine) throw Error();
          const output = await engine.compose(
            derived,
            edit.background,
            !!edit.shadow,
            edit.strokes ?? [],
          );
          discardCustomerPhoto(derived);
          derived = output;
          if (!current) {
            discardCustomerPhoto(output);
            return;
          }
        } catch {
          if (current) setIsolationFailed(true);
          return;
        }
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
      {isolationFailed ? (
        <>
          <Notice
            message="Background couldn’t be removed. Your original photo is safe."
            retryLabel="Try again"
            retry={() => setRetry((n) => n + 1)}
          />
          <Button title="Keep original" onPress={() => push(original)} />
        </>
      ) : error ? (
        <Notice
          message="Could not prepare this view. The original is unchanged."
          retry={() => setRetry((n) => n + 1)}
        />
      ) : !uri ? (
        <Skeleton />
      ) : null}
      <Pressable
        disabled={disabled || tool !== "Edit edges" || !edit.background || !uri}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={(e) =>
          push({
            ...edit,
            strokes: [
              ...(edit.strokes ?? []),
              [
                e.nativeEvent.locationX / width,
                (e.nativeEvent.locationY / width) * ratio,
                brush,
                restore ? 1 : 0,
              ],
            ],
          })
        }
      >
        <Image
          source={{ uri: compare || !uri ? asset.uri : uri }}
          cachePolicy="none"
          contentFit="contain"
          accessibilityLabel={compare ? "Original photo" : "Edited photo"}
          style={{ width: "100%", aspectRatio: ratio, borderRadius: 12 }}
        />
      </Pressable>
      <Label meta>
        {compare
          ? "Original"
          : Math.round(100 * edit.zoom) + "% - " + edit.rotation + " degrees"}
      </Label>
      <Row>
        {["Crop", "Remove BG", "Background", "Shadow", "Edit edges"].map(
          (name) => (
            <Button
              key={name}
              title={name}
              variant={tool === name ? "studio" : "secondary"}
              disabled={disabled}
              onPress={() => {
                setTool(name);
                if (name === "Remove BG" && !edit.background)
                  backdrop("#FFFFFF");
              }}
            />
          ),
        )}
      </Row>
      {tool === "Background" && (
        <>
          <Row>
            {[
              ["Original", ""],
              ["White", "#FFFFFF"],
              ["Stone", "stone"],
              ["Sky", "sky"],
            ].map(([name, value]) => (
              <Button
                key={name}
                title={name}
                disabled={disabled}
                variant={
                  (edit.background ?? "") === value ? "studio" : "outline"
                }
                onPress={() => backdrop(value || undefined)}
              />
            ))}
          </Row>
          <Field
            label="Custom background"
            value={custom}
            onChangeText={setCustom}
            maxLength={7}
          />
          <Button
            title="Apply colour"
            disabled={disabled || !/^#[a-f0-9]{6}$/i.test(custom)}
            onPress={() => backdrop(custom)}
          />
        </>
      )}
      {tool === "Shadow" && (
        <Button
          title={edit.shadow ? "Remove shadow" : "Add shadow"}
          disabled={disabled}
          onPress={() =>
            push({
              ...edit,
              background: edit.background || "#FFFFFF",
              shadow: !edit.shadow,
            })
          }
        />
      )}
      {tool === "Edit edges" && (
        <>
          <Label>
            {edit.background
              ? "Tap the photo to adjust the mask."
              : "Choose Remove BG first."}
          </Label>
          <Row>
            <Button
              title={restore ? "Restore" : "Erase"}
              onPress={() => setRestore(!restore)}
            />
            <Button
              title={brush === 0.03 ? "Use fine brush" : "Use wide brush"}
              onPress={() => setBrush(brush === 0.03 ? 0.01 : 0.03)}
            />
          </Row>
        </>
      )}
      <Row>
        {tool === "Crop" && (
          <>
            <Button
              title="Square"
              variant="outline"
              disabled={disabled}
              onPress={() => push({ ...edit, frame: 1, strokes: [] })}
            />
            <Button
              title="Portrait"
              variant="outline"
              disabled={disabled}
              onPress={() =>
                push({
                  ...edit,
                  frame: edit.rotation % 180 ? 1.25 : 0.8,
                  strokes: [],
                })
              }
            />
            <Button
              title="Rotate"
              disabled={disabled}
              variant="secondary"
              onPress={() =>
                push({
                  ...edit,
                  strokes: [],
                  rotation: (edit.rotation + 90) % 360,
                })
              }
            />
            <Button
              title="Crop closer"
              disabled={disabled || edit.zoom >= 2}
              variant="secondary"
              onPress={() =>
                push({ ...edit, strokes: [], zoom: edit.zoom + 0.25 })
              }
            />
          </>
        )}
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

export function ArrangePhotos({
  assets,
  change,
  cover,
}: {
  assets: Picker.ImagePickerAsset[];
  change: (items: Picker.ImagePickerAsset[]) => void;
  cover: boolean;
}) {
  const [selected, select] = useState(assets[0].uri);
  const [cell, setCell] = useState(72);
  const [previous, setPrevious] = useState<Picker.ImagePickerAsset[]>();
  const index = Math.max(
    0,
    assets.findIndex((item) => item.uri === selected),
  );
  const current = assets[index];
  function reorder(from: number, to: number) {
    if (to < 0 || to >= assets.length || from === to) return;
    const next = [...assets];
    next.splice(to, 0, ...next.splice(from, 1));
    setPrevious(assets);
    change(next);
  }
  return (
    <>
      <Image
        source={{ uri: current.uri }}
        contentFit="contain"
        style={{ width: "100%", aspectRatio: 1, borderRadius: 12 }}
      />
      <Label strong>
        {cover && index === 0 ? "Cover · " : ""}
        {index + 1} of {assets.length}
      </Label>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {assets.map((asset, i) => (
          <View
            key={asset.uri}
            style={{ flex: 1 }}
            onLayout={(e) => setCell(e.nativeEvent.layout.width + 6)}
            onStartShouldSetResponder={() => true}
            onResponderGrant={() => select(asset.uri)}
            onResponderRelease={(e) => {
              const width = e.nativeEvent.locationX;
              if (width < 0 || width > cell)
                reorder(
                  i,
                  Math.max(
                    0,
                    Math.min(assets.length - 1, i + Math.floor(width / cell)),
                  ),
                );
            }}
            accessibilityRole="button"
            accessible
            accessibilityLabel={"Select image " + (i + 1)}
            onAccessibilityTap={() => select(asset.uri)}
          >
            <Image
              pointerEvents="none"
              source={{ uri: asset.uri }}
              style={{
                height: 72,
                width: "100%",
                borderWidth: i === index ? 2 : 0,
                borderColor: "#115CEB",
                borderRadius: 10,
              }}
            />
          </View>
        ))}
      </View>
      <Row>
        <Button
          title="Move earlier"
          disabled={index === 0}
          variant="secondary"
          onPress={() => reorder(index, index - 1)}
        />
        <Button
          title="Move later"
          disabled={index === assets.length - 1}
          variant="secondary"
          onPress={() => reorder(index, index + 1)}
        />
        {cover && index > 0 && (
          <Button
            title="Make cover"
            variant="outline"
            onPress={() => reorder(index, 0)}
          />
        )}
        {assets.length > 1 && (
          <Button
            title="Remove"
            variant="outline"
            onPress={() => {
              setPrevious(assets);
              change(assets.filter((item) => item.uri !== selected));
            }}
          />
        )}
        {previous && (
          <Button
            title="Undo"
            onPress={() => {
              change(previous);
              setPrevious(undefined);
            }}
          />
        )}
      </Row>
    </>
  );
}
