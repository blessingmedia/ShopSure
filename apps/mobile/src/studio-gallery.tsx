import React, { useEffect, useState } from "react";
import { centre, place, toSource, type Placement } from "./studio-placement";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, View, ScrollView } from "react-native";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Image } from "expo-image";
import { File } from "expo-file-system";
import * as Picker from "expo-image-picker";
import {
  manipulateAsync,
  SaveFormat,
  type Action,
} from "expo-image-manipulator";
import { useTokens, Field, Button, Label, Notice, Row, Skeleton } from "./ui";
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
  isolate: (uri: string) => Promise<string>;
  place: (
    bg: string,
    fg: string,
    x: number,
    y: number,
    scale: number,
  ) => Promise<string>;
  compose: (
    uri: string,
    cutout: string,
    background: string,
    shadow: boolean,
    strokes: number[][],
  ) => Promise<[string, string]>;
}>("StudioPhoto");
type Edit = {
  rotation: number;
  zoom: number;
  frame?: number;
  background?: string;
  placement?: Placement;
  shadow?: boolean;
  strokes?: number[][];
};
const original: Edit = { rotation: 0, zoom: 1 };
export function StudioGallery({
  asset,
  ready,
  dragging,
  disabled,
}: {
  dragging: (v: boolean) => void;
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
  const colors = useTokens();
  const [layers, setLayers] = useState<[string, string]>();
  const [drag, setDrag] = useState<Placement>();
  const start = React.useRef([0, 0]);
  const position = drag ?? edit.placement ?? centre;
  const movable =
    !!layers &&
    !!uri &&
    !disabled &&
    !compare &&
    ["Move", "Background", "Remove BG", "Shadow"].includes(tool);
  const cache = React.useRef<
    | {
        key: string;
        source: string;
        cutout?: string;
        paint?: string;
        layers?: [string, string];
      }
    | undefined
  >(undefined);
  const clearCache = () => {
    const old = cache.current;
    if (old)
      for (const path of [old.source, old.cutout, ...(old.layers ?? [])])
        if (path && path !== asset.uri) discardCustomerPhoto(path);
    cache.current = undefined;
  };
  useEffect(
    () => () => {
      clearCache();
      dragging(false);
    },
    [],
  );
  useEffect(() => {
    let current = true,
      output = "";
    ready();
    setError(false);
    setIsolationFailed(false);
    setUri("");
    async function render() {
      const key = JSON.stringify([
        asset.uri,
        edit.frame,
        edit.zoom,
        edit.rotation,
      ]);
      if (cache.current?.key !== key) {
        clearCache();
        setLayers(undefined);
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
        if (!current) {
          discardCustomerPhoto(result.uri);
          return;
        }
        cache.current = { key, source: result.uri };
        setRatio(result.width / result.height);
      }
      const item = cache.current!;
      let derived = item.source;
      if (edit.background) {
        try {
          if (!engine) throw Error();
          if (!item.cutout) {
            const cutout = await engine.isolate(item.source);
            if (!current) {
              discardCustomerPhoto(cutout);
              return;
            }
            item.cutout = cutout;
          }
          const paint = JSON.stringify([
            edit.background,
            edit.shadow,
            edit.strokes,
          ]);
          if (!item.layers || paint !== item.paint) {
            setLayers(undefined);
            const next = await engine.compose(
              item.source,
              item.cutout,
              edit.background,
              !!edit.shadow,
              edit.strokes ?? [],
            );
            if (!current) {
              next.forEach(discardCustomerPhoto);
              return;
            }
            item.layers?.forEach(discardCustomerPhoto);
            item.layers = next;
            item.paint = paint;
          }
          setLayers(item.layers);
          const p = edit.placement ?? centre;
          output = await engine.place(...item.layers, p.x, p.y, p.scale);
          if (!current) {
            discardCustomerPhoto(output);
            return;
          }
          derived = output;
        } catch {
          if (current) {
            setLayers(undefined);
            setIsolationFailed(true);
          }
          return;
        }
      } else setLayers(undefined);
      const file = new File(derived);
      if (file.size > 5242880) throw Error();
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
      if (output) discardCustomerPhoto(output);
    };
  }, [asset, edit, retry]);
  function move(p: Placement) {
    push({ ...edit, placement: p });
  }
  function shift(dx: number, dy: number, ds = 0) {
    move(place(position.x + dx, position.y + dy, position.scale + ds));
  }
  const tools = [
    ["Crop", "crop-outline"],
    ["Remove BG", "cut-outline"],
    ["Background", "images-outline"],
    ["Move", "move-outline"],
    ["Shadow", "contrast-outline"],
    ["Edit edges", "brush-outline"],
  ] as const;
  return (
    <>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{
          width: "100%",
          aspectRatio: ratio,
          overflow: "hidden",
          borderRadius: 12,
        }}
      >
        {layers && !compare && edit.background ? (
          <View pointerEvents="none" style={{ flex: 1 }}>
            <Image
              source={{ uri: layers[0] }}
              cachePolicy="none"
              contentFit="fill"
              style={{ width: "100%", height: "100%" }}
            />
            <Image
              source={{ uri: layers[1] }}
              cachePolicy="none"
              contentFit="fill"
              style={{
                position: "absolute",
                width: "100%",
                height: "100%",
                transform: [
                  { translateX: position.x * width },
                  { translateY: (position.y * width) / ratio },
                  { scale: position.scale },
                ],
              }}
            />
          </View>
        ) : (
          <Image
            source={{ uri: compare || !uri ? asset.uri : uri }}
            cachePolicy="none"
            contentFit="contain"
            accessibilityLabel={compare ? "Original photo" : "Edited photo"}
            style={{ width: "100%", height: "100%" }}
          />
        )}
        {movable && (
          <View
            accessibilityLabel="Drag the product to position it"
            style={{ position: "absolute", inset: 0 }}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(e) => {
              dragging(true);
              start.current = [e.nativeEvent.pageX, e.nativeEvent.pageY];
            }}
            onResponderTerminationRequest={() => false}
            onResponderTerminate={() => {
              dragging(false);
              setDrag(undefined);
            }}
            onResponderMove={(e) => {
              const p = edit.placement ?? centre;
              setDrag(
                place(
                  p.x + (e.nativeEvent.pageX - start.current[0]) / width,
                  p.y +
                    ((e.nativeEvent.pageY - start.current[1]) * ratio) / width,
                  p.scale,
                ),
              );
            }}
            onResponderRelease={() => {
              dragging(false);
              if (drag) move(drag);
              setDrag(undefined);
            }}
          />
        )}
        {tool === "Edit edges" && !compare && !!edit.background && !!uri && (
          <Pressable
            style={{ position: "absolute", inset: 0 }}
            disabled={disabled}
            accessibilityLabel="Adjust mask here"
            onPress={(e) => {
              const [x, y] = toSource(
                e.nativeEvent.locationX / width,
                (e.nativeEvent.locationY * ratio) / width,
                position,
              );
              if (x >= 0 && x <= 1 && y >= 0 && y <= 1)
                push({
                  ...edit,
                  strokes: [
                    ...(edit.strokes ?? []),
                    [x, y, brush / position.scale, restore ? 1 : 0],
                  ],
                });
            }}
          />
        )}
        <View style={{ position: "absolute", bottom: 8, left: 8 }}>
          <Button
            title={compare ? "Show edit" : "Compare"}
            variant="outline"
            onPress={() => setCompare(!compare)}
          />
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6 }}
      >
        {tools.map(([name, icon]) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityState={{ selected: tool === name }}
            disabled={disabled}
            onPress={() => {
              setTool(name);
              setCompare(false);
              if ((name === "Remove BG" || name === "Move") && !edit.background)
                backdrop("#FFFFFF");
            }}
            style={{
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              minWidth: 62,
              minHeight: 60,
              paddingHorizontal: 5,
              borderRadius: 10,
              backgroundColor: tool === name ? colors.accent : colors.card,
            }}
          >
            <Ionicons
              name={icon}
              size={22}
              color={tool === name ? colors.primary : colors.foreground}
            />
            <Label meta>{name}</Label>
          </Pressable>
        ))}
      </ScrollView>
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
      ) : !uri && !layers ? (
        <Skeleton />
      ) : null}
      {movable && (
        <Label meta>
          Drag the product to position it · {Math.round(position.scale * 100)}%
        </Label>
      )}
      {tool === "Move" && (
        <>
          <Row>
            {(
              [
                ["Left", -0.025, 0],
                ["Right", 0.025, 0],
                ["Up", 0, -0.025],
                ["Down", 0, 0.025],
              ] as const
            ).map(([title, x, y]) => (
              <Button
                key={title}
                title={title}
                variant="secondary"
                disabled={!movable}
                onPress={() => shift(x, y)}
              />
            ))}
          </Row>
        </>
      )}
      {(tool === "Move" || tool === "Background") && !!edit.background && (
        <Row>
          <Button
            title="Smaller"
            variant="outline"
            disabled={!movable || position.scale <= 0.35}
            onPress={() => shift(0, 0, -0.1)}
          />
          <Button
            title="Larger"
            variant="outline"
            disabled={!movable || position.scale >= 2}
            onPress={() => shift(0, 0, 0.1)}
          />
          <Button
            title="Centre"
            variant="outline"
            disabled={!movable}
            onPress={() => move(centre)}
          />
        </Row>
      )}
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
