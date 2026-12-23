import { IconAction } from "./catalog";
import Storage from "expo-sqlite/kv-store";
import React, { useEffect, useState } from "react";
import {
  centre,
  place,
  contact,
  cropOrigin,
  transformPhoto,
  toSource,
  type Placement,
} from "./studio-placement";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Pressable,
  View,
  ScrollView,
  type GestureResponderEvent,
} from "react-native";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Image } from "expo-image";
import { File } from "expo-file-system";
import * as Picker from "expo-image-picker";
import {
  manipulateAsync,
  SaveFormat,
  type Action,
} from "expo-image-manipulator";
import { useTokens, Heading, Button, Label, Notice, Row, Skeleton } from "./ui";
import { discardCustomerPhoto } from "./customer-photo";

export { pickStudioPhotos } from "./studio-photo-picker";
import { Eyedropper } from "./studio-eyedropper";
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
  crop?: Placement;
  frame?: number;
  background?: string;
  placement?: Placement;
  shadow?: boolean;
  strokes?: number[][];
};
const original: Edit = { rotation: 0, zoom: 1 };
export function StudioGallery({
  viewport,
  actions,
  storageFailed,
  step,
  back,
  scope,
  asset,
  ready,
  dragging,
  disabled,
}: {
  viewport: number;
  actions: React.ReactNode;
  storageFailed: (failed: boolean) => void;
  back: () => void;
  step: string;
  scope: string;
  dragging: (v: boolean) => void;
  asset: Picker.ImagePickerAsset;
  ready: (upload?: { mime: string; bytes: ArrayBuffer }) => void;
  disabled: boolean;
}) {
  const key = scope + "." + asset.uri;
  const [snapshot] = useState(() => {
    try {
      const saved = JSON.parse(Storage.getItemSync(key) ?? "null") as {
        history: Edit[];
        at: number;
      } | null;
      if (saved?.history[saved.at]) return saved;
    } catch {}
    return { history: [original], at: 0 };
  });
  const [history, setHistory] = useState(snapshot.history),
    [at, setAt] = useState(snapshot.at);
  const [saveFailed, setSaveFailed] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const [retrySave, setRetrySave] = useState(0);
  useEffect(() => {
    if (!scope) return;
    try {
      Storage.setItemSync(key, JSON.stringify({ history, at }));
      storageFailed(false);
      setSaveFailed(false);
    } catch {
      storageFailed(true);
      setSaveFailed(true);
    }
  }, [scope, key, history, at, retrySave, storageFailed]);
  const [compare, setCompare] = useState(false),
    [uri, setUri] = useState(""),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  const edit = history[at];
  const [tool, setTool] = useState(edit.background ? "Move" : "Crop"),
    [restore, setRestore] = useState(false),
    [brush, setBrush] = useState(0.03);
  useEffect(() => {
    if (!edit.background && ["Move", "Edit edges", "Remove BG"].includes(tool))
      setTool("Crop");
  }, [edit.background, tool]);
  const [isolationFailed, setIsolationFailed] = useState(false);
  const [ratio, setRatio] = useState(asset.width / asset.height);
  const [width, setWidth] = useState(1);
  const [showCustom, setShowCustom] = useState(false);
  const [bounds, setBounds] = useState(320);
  function backdrop(background?: string) {
    push({ ...edit, background });
  }

  function push(next: Edit) {
    setCompare(false);
    const list = [...history.slice(0, at + 1), next].slice(-32);
    setHistory(list);
    setAt(list.length - 1);
  }
  const colors = useTokens();
  const [layers, setLayers] = useState<[string, string]>();
  const [drag, setDrag] = useState<Placement>();
  const gesture = React.useRef<{
    start: ReturnType<typeof contact>;
    base: Placement;
    last: Placement;
  } | null>(null);
  const crop = edit.crop ?? { ...centre, scale: edit.zoom };
  const cropping = !edit.background;
  const base = cropping ? crop : (edit.placement ?? centre);
  const preview = drag ?? base;
  const canvasWidth = Math.min(bounds, Math.max(120, viewport - 286) * ratio);
  function finish(cancel = false) {
    const last = gesture.current?.last;
    gesture.current = null;
    dragging(false);
    setDrag(undefined);
    if (
      !cancel &&
      last &&
      (last.x !== base.x || last.y !== base.y || last.scale !== base.scale)
    ) {
      if (cropping)
        push({ ...edit, crop: last, zoom: last.scale, strokes: [] });
      else move(last);
    }
  }
  const position = drag ?? edit.placement ?? centre;
  const movable =
    (cropping || !!layers) &&
    !!uri &&
    !disabled &&
    !compare &&
    tool !== "Edit edges";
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
    setOffscreen(false);
    setUri("");
    async function render() {
      const key = JSON.stringify([
        asset.uri,
        edit.frame,
        edit.zoom,
        edit.crop,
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
              ...cropOrigin(
                asset.width,
                asset.height,
                w,
                h,
                crop,
                edit.rotation,
              ),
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
          if (!output) {
            setOffscreen(true);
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
  const backgrounds = [
    ["Original", ""],
    ["Colour", "custom"],
    ["White", "#FFFFFF"],
    ["Stone", "stone"],
    ["Sky", "sky"],
    ["Sand", "sand"],
    ["Blush", "blush"],
    ["Sage", "sage"],
    ["Dusk", "dusk"],
    ["Slate", "slate"],
    ["Cream", "#F8EED9"],
    ["Mint", "#C8EDE1"],
    ["Lilac", "#E4DDF9"],
    ["Ink", "#182237"],
    ["Black", "#000000"],
  ];
  const stroke = React.useRef<number[][]>([]);
  const [cursor, setCursor] = useState<number[]>();
  function paint(e: GestureResponderEvent) {
    const { locationX: u, locationY: v } = e.nativeEvent;
    const [x, y] = toSource(u / width, (v * ratio) / width, position);
    if (x < 0 || y < 0 || x > 1 || y > 1) return;
    const line = stroke.current;
    const [a, b] = line[line.length - 1] ?? [x, y];
    const radius = brush / position.scale;
    const distance = Math.hypot(x - a, (y - b) / ratio);
    if (line.length && distance < radius / 3) return;
    const count = Math.max(1, Math.ceil(distance / radius));
    for (let i = 1; i <= count && line.length < 512; i++)
      line.push([
        a + ((x - a) * i) / count,
        b + ((y - b) * i) / count,
        radius,
        restore ? 1 : 0,
      ]);
    setCursor([u, v]);
  }
  function endStroke(cancel = false) {
    if (!cancel && stroke.current.length)
      push({ ...edit, strokes: [...(edit.strokes ?? []), ...stroke.current] });
    stroke.current = [];
    setCursor(undefined);
    dragging(false);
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
      <Row>
        <IconAction
          name="arrow-back"
          label="Back to photos"
          disabled={disabled}
          onPress={back}
        />
        <View style={{ flex: 1 }}>
          <Heading>Edit photo</Heading>
          <Label meta>{step}</Label>
        </View>
        <IconAction
          name="arrow-undo-outline"
          label="Undo"
          disabled={disabled || !at}
          onPress={() => {
            setCompare(false);
            setAt(at - 1);
          }}
        />
        <IconAction
          name="arrow-redo-outline"
          label="Redo"
          disabled={disabled || at === history.length - 1}
          onPress={() => {
            setCompare(false);
            setAt(at + 1);
          }}
        />
      </Row>
      <View
        onLayout={(e) => setBounds(e.nativeEvent.layout.width)}
        style={{
          alignItems: "center",
          justifyContent: "center",
          height: Math.max(120, viewport - 286),
        }}
      >
        <View
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={{
            width: canvasWidth,
            height: canvasWidth / ratio,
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
          ) : drag && cropping ? (
            <View
              pointerEvents="none"
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                transform: [
                  { translateX: drag.x * width },
                  { translateY: (drag.y * width) / ratio },
                  { scale: drag.scale },
                ],
              }}
            >
              <Image
                source={{ uri: asset.uri }}
                contentFit="cover"
                style={{
                  width: edit.rotation % 180 ? width / ratio : width,
                  height: edit.rotation % 180 ? width : width / ratio,
                  transform: [
                    { rotate: (edit.rotation + "deg") as `${number}deg` },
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
              accessibilityLabel="Drag to move, pinch to resize"
              style={{ position: "absolute", inset: 0 }}
              onStartShouldSetResponder={() => true}
              onResponderGrant={(e) => {
                dragging(true);
                gesture.current = {
                  start: contact(e.nativeEvent.touches),
                  base,
                  last: base,
                };
              }}
              onResponderStart={(e) => {
                const g = gesture.current;
                if (g && e.nativeEvent.touches.length > 1) {
                  g.start = contact(e.nativeEvent.touches);
                  g.base = g.last;
                }
              }}
              onResponderTerminationRequest={() => false}
              onResponderTerminate={() => finish(true)}
              onResponderMove={(e) => {
                const g = gesture.current;
                if (!g || !e.nativeEvent.touches.length) return;
                const end = contact(e.nativeEvent.touches);
                if (g.start.count !== end.count) {
                  g.start = end;
                  g.base = g.last;
                  return;
                }
                g.last = transformPhoto(
                  g.base,
                  g.start,
                  end,
                  width,
                  width / ratio,
                  cropping,
                );
                setDrag(g.last);
              }}
              onResponderRelease={() => finish()}
            />
          )}
          {!!drag && (
            <View
              pointerEvents="none"
              style={{ position: "absolute", inset: 0 }}
            >
              <View
                style={{
                  position: "absolute",
                  left: "50%",
                  top: 0,
                  bottom: 0,
                  width: drag.x === 0 ? 2 : 1,
                  backgroundColor: "#AAFF00",
                  opacity: drag.x === 0 ? 1 : 0.55,
                }}
              />
              <View
                style={{
                  position: "absolute",
                  top: "50%",
                  left: 0,
                  right: 0,
                  height: drag.y === 0 ? 2 : 1,
                  backgroundColor: "#AAFF00",
                  opacity: drag.y === 0 ? 1 : 0.55,
                }}
              />
            </View>
          )}
          {tool === "Edit edges" && !compare && !!edit.background && !!uri && (
            <View
              style={{ position: "absolute", inset: 0 }}
              accessibilityLabel="Adjust mask here"
              onStartShouldSetResponder={() => !disabled}
              onResponderGrant={(e) => {
                dragging(true);
                paint(e);
              }}
              onResponderMove={paint}
              onResponderTerminationRequest={() => false}
              onResponderTerminate={() => endStroke(true)}
              onResponderRelease={() => endStroke()}
            >
              {cursor && (
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: cursor[0] - brush * width,
                    top: cursor[1] - brush * width,
                    width: brush * width * 2,
                    height: brush * width * 2,
                    borderRadius: brush * width,
                    borderWidth: 2,
                    borderColor: "#AAFF00",
                  }}
                />
              )}
            </View>
          )}
          <View style={{ position: "absolute", bottom: 8, left: 8 }}>
            <IconAction
              name={compare ? "eye-off-outline" : "eye-outline"}
              label={compare ? "Show edit" : "Compare"}
              disabled={disabled}
              onPress={() => setCompare(!compare)}
            />
          </View>
          <View
            style={{
              position: "absolute",
              right: 8,
              bottom: 8,
              flexDirection: "row",
              gap: 4,
            }}
          >
            {actions}
          </View>
          {!uri && !layers && !error && !isolationFailed && (
            <View style={{ position: "absolute", top: 8, left: 8, right: 8 }}>
              <Skeleton />
            </View>
          )}
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 2 }}>
        {tools.map(([name, icon], i) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityState={{ selected: tool === name }}
            disabled={disabled}
            onPress={() => {
              setTool(name);
              setCompare(false);
              if (
                ["Remove BG", "Move", "Edit edges"].includes(name) &&
                !edit.background
              )
                backdrop("#FFFFFF");
              if (name === "Remove BG" && edit.background) setTool("Move");
            }}
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              minHeight: 58,
              borderRadius: 10,
              backgroundColor: tool === name ? colors.accent : colors.card,
            }}
          >
            <Ionicons
              name={icon}
              size={23}
              color={tool === name ? colors.primary : colors.foreground}
            />
            <Label meta>
              {["Crop", "Cutout", "BG", "Move", "Shade", "Edges"][i]}
            </Label>
          </Pressable>
        ))}
      </View>
      {offscreen && (
        <Notice
          message="Too little of the product is visible. Centre it or undo the last edit."
          retryLabel="Centre product"
          retry={() => move(centre)}
        />
      )}
      {saveFailed && (
        <Notice
          retryLabel="Retry save"
          retry={() => setRetrySave((n) => n + 1)}
          message="Photo edits could not be saved on this device. Keep this screen open."
        />
      )}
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
      ) : !offscreen && !saveFailed ? (
        <View style={{ gap: 6 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Label meta>
              {compare
                ? "Original photo"
                : tool === "Edit edges"
                  ? "Brush to " + (restore ? "restore" : "erase")
                  : tool === "Background"
                    ? "Background"
                    : cropping && edit.zoom === 1
                      ? "Pinch to zoom"
                      : "Drag or pinch"}
            </Label>
            <Label strong>{Math.round(preview.scale * 100)}%</Label>
            <IconAction
              name="refresh-outline"
              label="Reset edits"
              disabled={disabled}
              onPress={() => push(original)}
            />
          </View>
          {tool === "Background" ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {backgrounds.map(([name, value]) => {
                const custom = value === "custom";
                const selected = custom
                  ? !!edit.background?.startsWith("#") &&
                    !backgrounds.some(([, v]) => v === edit.background)
                  : (edit.background ?? "") === value;
                const fills: Record<string, string> = {
                  sky: "#B8D9F4",
                  sand: "#DFC2A0",
                  blush: "#EEB7BF",
                  sage: "#B3CAB8",
                  dusk: "#9D86C5",
                  slate: "#657287",
                };
                return (
                  <Pressable
                    key={name}
                    accessibilityLabel={name}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    disabled={disabled}
                    onPress={() =>
                      custom
                        ? setShowCustom(true)
                        : backdrop(value || undefined)
                    }
                    style={{ alignItems: "center", gap: 3 }}
                  >
                    <View
                      style={{
                        width: 52,
                        height: 48,
                        borderRadius: 10,
                        overflow: "hidden",
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: selected ? 2 : 1,
                        borderColor: selected ? colors.primary : colors.border,
                        backgroundColor:
                          fills[value] ??
                          (value.startsWith("#")
                            ? value
                            : custom && selected
                              ? edit.background
                              : colors.card),
                      }}
                    >
                      {custom ? (
                        <Ionicons
                          name="color-palette-outline"
                          size={25}
                          color={colors.primary}
                        />
                      ) : (
                        (!value || value === "stone") && (
                          <Image
                            style={{ width: "100%", height: "100%" }}
                            source={
                              value
                                ? require("../assets/studio/stone-thumb.webp")
                                : { uri: asset.uri }
                            }
                          />
                        )
                      )}
                      {selected && (
                        <Ionicons
                          style={{
                            position: "absolute",
                            right: 0,
                            top: 0,
                            backgroundColor: colors.card,
                            borderRadius: 12,
                          }}
                          name="checkmark-circle"
                          size={18}
                          color={colors.primary}
                        />
                      )}
                    </View>
                    <Label meta>{name}</Label>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : tool === "Crop" ? (
            <Row>
              <IconAction
                name="square-outline"
                label="Square"
                disabled={disabled}
                onPress={() => push({ ...edit, frame: 1, strokes: [] })}
              />
              <IconAction
                name="phone-portrait-outline"
                label="Portrait"
                disabled={disabled}
                onPress={() =>
                  push({
                    ...edit,
                    frame: edit.rotation % 180 ? 1.25 : 0.8,
                    strokes: [],
                  })
                }
              />
              <IconAction
                name="sync-outline"
                label="Rotate"
                disabled={disabled}
                onPress={() =>
                  push({
                    ...edit,
                    crop: crop && { ...crop, x: -crop.y, y: crop.x },
                    rotation: (edit.rotation + 90) % 360,
                    strokes: [],
                  })
                }
              />
              {[-1, 1].map((d) => (
                <IconAction
                  key={d}
                  name={d < 0 ? "remove-circle-outline" : "add-circle-outline"}
                  label={d < 0 ? "Crop wider" : "Crop closer"}
                  disabled={
                    disabled || (d < 0 ? edit.zoom <= 1 : edit.zoom >= 2)
                  }
                  onPress={() =>
                    push({
                      ...edit,
                      crop: undefined,
                      zoom: Math.max(1, Math.min(2, edit.zoom + d * 0.25)),
                      strokes: [],
                    })
                  }
                />
              ))}
              <IconAction
                name="expand-outline"
                label="Original frame"
                disabled={disabled}
                onPress={() =>
                  push({
                    ...edit,
                    frame: undefined,
                    crop: undefined,
                    zoom: 1,
                    strokes: [],
                  })
                }
              />
            </Row>
          ) : tool === "Shadow" ? (
            <Button
              icon="contrast-outline"
              title={
                edit.shadow && edit.background ? "Remove shadow" : "Add shadow"
              }
              disabled={disabled}
              onPress={() =>
                push({
                  ...edit,
                  background: edit.background || "#FFFFFF",
                  shadow: !edit.background || !edit.shadow,
                })
              }
            />
          ) : tool === "Edit edges" ? (
            <Row>
              <Button
                icon="brush-outline"
                title="Erase"
                variant={!restore ? "studio" : "secondary"}
                onPress={() => setRestore(false)}
              />
              <Button
                icon="bandage-outline"
                title="Restore"
                variant={restore ? "studio" : "secondary"}
                onPress={() => setRestore(true)}
              />
              <IconAction
                name={brush === 0.03 ? "radio-button-on" : "ellipse-outline"}
                label={brush === 0.03 ? "Fine brush" : "Wide brush"}
                onPress={() => setBrush(brush === 0.03 ? 0.01 : 0.03)}
              />
            </Row>
          ) : (
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              {(
                [
                  ["arrow-back", "Left", -0.025, 0],
                  ["arrow-forward", "Right", 0.025, 0],
                  ["arrow-up", "Up", 0, -0.025],
                  ["arrow-down", "Down", 0, 0.025],
                  ["remove", "Smaller", 0, 0, -0.1],
                  ["add", "Larger", 0, 0, 0.1],
                  ["locate-outline", "Centre", 0, 0],
                ] as const
              ).map(([name, label, x, y, d]) => (
                <IconAction
                  key={label}
                  name={name}
                  label={label}
                  disabled={
                    !movable ||
                    cropping ||
                    (d === -0.1 && position.scale <= 0.35) ||
                    (d === 0.1 && position.scale >= 2)
                  }
                  onPress={() =>
                    label === "Centre"
                      ? move({ ...centre, scale: position.scale })
                      : shift(x, y, d)
                  }
                />
              ))}
            </View>
          )}
        </View>
      ) : null}
      {showCustom && (
        <Eyedropper
          background
          camera={false}
          scope={scope}
          initial={
            edit.background?.startsWith("#") ? edit.background : "#F4E9DB"
          }
          close={() => setShowCustom(false)}
          choose={(hex) => {
            setShowCustom(false);
            backdrop(hex);
          }}
        />
      )}
    </>
  );
}

export function ArrangePhotos({
  add,
  disabled,
  viewport,
  assets,
  change,
  cover,
}: {
  viewport: number;
  disabled: boolean;
  add?: (camera: boolean) => void;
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
  useEffect(() => {
    if (assets.length > (previous?.length ?? 0)) setPrevious(undefined);
  }, [assets.length]);
  function reorder(from: number, to: number) {
    if (disabled || to < 0 || to >= assets.length || from === to) return;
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
        style={{
          width: "100%",
          height: Math.max(120, viewport - 326),
          borderRadius: 12,
        }}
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
      <View
        pointerEvents={disabled ? "none" : "auto"}
        style={{ flexDirection: "row", justifyContent: "space-around" }}
      >
        <IconAction
          name="arrow-back"
          label="Move earlier"
          disabled={disabled || index === 0}
          onPress={() => reorder(index, index - 1)}
        />
        <IconAction
          name="arrow-forward"
          label="Move later"
          disabled={disabled || index === assets.length - 1}
          onPress={() => reorder(index, index + 1)}
        />
        {cover && index > 0 && (
          <IconAction
            name="star-outline"
            label="Make cover"
            disabled={disabled}
            onPress={() => reorder(index, 0)}
          />
        )}
        {assets.length > 1 && (
          <IconAction
            name="trash-outline"
            label="Remove"
            disabled={disabled}
            onPress={() => {
              setPrevious(assets);
              change(assets.filter((item) => item.uri !== current.uri));
            }}
          />
        )}
        {previous && (
          <IconAction
            name="arrow-undo-outline"
            label="Undo"
            disabled={disabled}
            onPress={() => {
              change(previous);
              setPrevious(undefined);
            }}
          />
        )}
      </View>
      {add && (
        <Row>
          <View style={{ flex: 1 }}>
            <Button
              icon="camera-outline"
              title="Camera"
              variant="outline"
              disabled={disabled}
              onPress={() => add(true)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              icon="images-outline"
              title="Gallery"
              variant="outline"
              disabled={disabled}
              onPress={() => add(false)}
            />
          </View>
        </Row>
      )}
    </>
  );
}
