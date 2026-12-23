import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from "react-native-gesture-handler";
import { IconAction } from "./catalog";
import { StudioHeader } from "./studio-overview";
import { Screen } from "./ui";
import { StudioGallery, pickStudioPhotos } from "./studio-gallery";
import { beginSession, clearSession, loadSession } from "./studio-session";
import * as Picker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import Storage from "expo-sqlite/kv-store";
import { Modal, ScrollView, Share } from "react-native";
import { router } from "expo-router";
import {
  type RowLayout,
  reorderDelta,
  type Item,
  type Point,
  type Product,
  piece,
  summary,
  swapPiece,
  pinAt as normalizedPoint,
  staleDraft,
  eligibleToPublish,
} from "./studio-look";

import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  BackHandler,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as Crypto from "expo-crypto";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ApiFailure } from "@shopsure/core/services/api-request.js";

import { apiOrigin, liveAuth } from "./live-api";
import { useLiveShop } from "./live-shop";
import {
  Button,
  Empty,
  Field,
  Heading,
  Label,
  Notice,
  Photo,
  Row,
  Skeleton,
  useTokens,
} from "./ui";
import { WorkspaceStatus } from "./workspace-ui";

const prefix = "/api/trends/editor";
const outfitsPath = prefix + "/outfits";
const maxItems = 6;
type Request = NonNullable<
  ReturnType<typeof useLiveShop>
>["requestWithSession"];
type OutfitState = "draft" | "published" | "archived";
type OutfitAction = "publish" | "unpublish" | "archive";
type Outfit = {
  thumbnails?: string[];
  curator_name?: string;
  public_path?: string;
  id: string;
  title: string;
  revision: string;
  state: OutfitState;
  photo: { url: string; width: number; height: number } | null;
};
type Detail = Outfit & { items: Item[] };

type Page<T> = { items: T[]; next: string | null };
type Problem = { message: string; retry?: () => void; reload?: boolean };

const statusLabels: Record<OutfitState, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};
const failureCopy: Record<string, string> = {
  trends_outfit_changed:
    "This outfit changed in another session. Load the current outfit before saving.",
  trends_outfit_product_unavailable:
    "A selected product or photo is no longer eligible. Check the outfit products and try again.",
  trends_outfit_incomplete:
    "Add an editorial photo and at least two in-stock products before publishing.",
  trends_outfit_not_editable:
    "Only a draft can be edited. Load the current outfit.",
  trends_outfit_state_changed:
    "This outfit changed status. Load the current outfit.",
  body_too_large: "Choose a smaller photo and try again.",
};

function mergePage<T extends { id: string }>(
  previous: Page<T> | undefined,
  next: Page<T>,
): Page<T> {
  const unique = new Map(previous?.items.map((item) => [item.id, item]));
  next.items.forEach((item) => unique.set(item.id, item));
  return { items: Array.from(unique.values()), next: next.next };
}

function itemInputs(items: Item[]) {
  return items.map(({ product_id, photo_key, x, y, tagged }) => ({
    product_id,
    photo_key,
    x: tagged === false ? 0 : x,
    y: tagged === false ? 0 : x === 0 && y === 0 ? 0.0001 : y,
  }));
}

function thumb(key: string | null) {
  return key && apiOrigin
    ? new URL("/media/" + key + "/thumb", apiOrigin).href
    : "";
}

function usePages<T extends { id: string }>(request: Request, path: string) {
  const [page, setPage] = useState<Page<T>>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const active = useRef<AbortController | null>(null);
  const requestRef = useRef(request);
  requestRef.current = request;
  async function load(after?: string) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setProblem(undefined);
    try {
      const query = after
        ? (path.includes("?") ? "&" : "?") +
          "after=" +
          encodeURIComponent(after)
        : "";
      const data = await requestRef.current<Page<T>>(
        path + query,
        "GET",
        undefined,
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      if (!data || !Array.isArray(data.items))
        throw new Error("Invalid outfit response");
      setPage((current) => (after ? mergePage(current, data) : data));
    } catch {
      if (!controller.signal.aborted)
        setProblem({
          message: "Could not load this list.",
          retry: () => void load(after),
        });
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    setPage(undefined);
    void load();
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [path]);
  return { page, busy, problem, load };
}

function ProblemNotice({
  problem,
  reload,
}: {
  problem?: Problem;
  reload?: () => void;
}) {
  if (!problem) return null;
  return (
    <Notice
      message={problem.message}
      retry={problem.reload ? reload : problem.retry}
      retryLabel={problem.reload ? "Load current outfit" : undefined}
    />
  );
}

function Hotspot({
  item,
  index,
  active,
  width,
  height,
  onSelect,
  onMove,
}: {
  item: Item;
  index: number;
  active: boolean;
  width: number;
  height: number;
  onSelect: () => void;
  onMove?: (point: Point) => void;
}) {
  const t = useTokens();
  const offset = useRef(new Animated.ValueXY()).current;
  const gesture = PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) =>
      !!onMove && Math.hypot(dx, dy) > 4,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: onSelect,
    onPanResponderMove: (_, { dx, dy }) => {
      const next = normalizedPoint(
        item.x * width + dx,
        item.y * height + dy,
        width,
        height,
      );
      offset.setValue({
        x: (next.x - item.x) * width,
        y: (next.y - item.y) * height,
      });
    },
    onPanResponderRelease: (_, { dx, dy }) => {
      onMove?.(
        normalizedPoint(
          item.x * width + dx,
          item.y * height + dy,
          width,
          height,
        ),
      );
      offset.setValue({ x: 0, y: 0 });
    },
    onPanResponderTerminate: () => offset.setValue({ x: 0, y: 0 }),
  });
  return (
    <Animated.View
      {...gesture.panHandlers}
      style={{
        position: "absolute",
        left: item.x * width - 15,
        top: item.y * height - 15,
        transform: offset.getTranslateTransform(),
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Hotspot for " + item.product.name}
        accessibilityState={{ selected: active }}
        onPress={onSelect}
        hitSlop={9}
        accessibilityActions={
          onMove
            ? [
                { name: "left", label: "Move left" },
                { name: "right", label: "Move right" },
                { name: "up", label: "Move up" },
                { name: "down", label: "Move down" },
              ]
            : undefined
        }
        onAccessibilityAction={(event) => {
          const direction = event.nativeEvent.actionName;
          const dx =
            direction === "left" ? -10 : direction === "right" ? 10 : 0;
          const dy = direction === "up" ? -10 : direction === "down" ? 10 : 0;
          onMove?.(
            normalizedPoint(
              item.x * width + dx,
              item.y * height + dy,
              width,
              height,
            ),
          );
        }}
        style={{
          width: 30,
          height: 30,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 15,
          borderColor: t.card,
          borderWidth: 2,
          backgroundColor: active ? t.primary : t.foreground,
        }}
      >
        <Text
          style={{
            color: active ? t.onPrimary : t.background,
            fontFamily: "Inter-SemiBold",
          }}
        >
          {index + 1}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

function EditorialPhoto({
  photo,
  cookie,
  items,
  selected,
  onSelect,
  onMove,
}: {
  photo: NonNullable<Outfit["photo"]>;
  cookie: string;
  items: Item[];
  selected: string | undefined;
  onSelect: (id: string) => void;
  onMove?: (id: string, point: Point) => void;
}) {
  const t = useTokens();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">(
    "loading",
  );
  const url = apiOrigin ? new URL(photo.url, apiOrigin) : null;
  const localUrl =
    url &&
    url.origin === apiOriginOrigin &&
    url.pathname.startsWith(outfitsPath + "/")
      ? url.href
      : undefined;
  return (
    <>
      <View
        onLayout={({ nativeEvent: { layout } }) =>
          setSize({ width: layout.width, height: layout.height })
        }
        style={{
          width: "100%",
          aspectRatio: photo.width / photo.height,
          backgroundColor: t.accent,
          borderRadius: 12,
        }}
      >
        {!!localUrl && !!cookie && (
          <Image
            key={attempt}
            source={{ uri: localUrl, headers: { Cookie: cookie } }}
            cachePolicy="none"
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            accessibilityLabel="Outfit editorial photo"
            onLoad={() => setStatus("loaded")}
            onError={() => setStatus("failed")}
          />
        )}
        {status === "loading" && !!localUrl && !!cookie && (
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Loading outfit photo"
          />
        )}
        {status === "loaded" && size.width > 0 && size.height > 0 && (
          <>
            {!!onMove && !!selected && (
              <Pressable
                accessible={false}
                style={StyleSheet.absoluteFill}
                onPress={({ nativeEvent }) =>
                  onMove(
                    selected,
                    normalizedPoint(
                      nativeEvent.locationX,
                      nativeEvent.locationY,
                      size.width,
                      size.height,
                    ),
                  )
                }
              />
            )}
            {items.map(
              (item, index) =>
                item.tagged !== false && (
                  <Hotspot
                    key={item.product_id}
                    item={item}
                    index={index}
                    active={selected === item.product_id}
                    width={size.width}
                    height={size.height}
                    onSelect={() => onSelect(item.product_id)}
                    onMove={
                      onMove && ((point) => onMove(item.product_id, point))
                    }
                  />
                ),
            )}
          </>
        )}
      </View>
      {(status === "failed" || !cookie || !localUrl) && (
        <Notice
          message="Could not load the private outfit photo."
          retry={() => {
            setStatus("loading");
            setAttempt(attempt + 1);
          }}
        />
      )}
    </>
  );
}
const apiOriginOrigin = apiOrigin ? new URL(apiOrigin).origin : undefined;

function Thumbnail({ item, preview }: { item: Item; preview?: boolean }) {
  const image = thumb(item.photo_key ?? item.product.image_key);
  return image ? (
    <Photo
      key={image}
      name={image}
      label={item.product.name}
      fit={preview ? "cover" : "contain"}
      aspectRatio={1}
    />
  ) : (
    <Label meta>No product photo</Label>
  );
}

function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const t = useTokens();
  return (
    <Modal transparent onRequestClose={close}>
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: t.overlay,
        }}
      >
        <Pressable
          accessibilityLabel="Close sheet"
          onPress={close}
          style={{ flex: 1 }}
        />
        <View
          style={{
            maxHeight: "88%",
            backgroundColor: t.card,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: 16,
            paddingBottom: 36,
            gap: 12,
          }}
        >
          <Row>
            <View style={{ flex: 1 }}>
              <Heading>{title}</Heading>
            </View>
            <IconAction label="Close" name="close" onPress={close} />
          </Row>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 8 }}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
export function StudioCreateSheet({
  cancel,
  product,
  outfit,
}: {
  cancel: () => void;
  product: () => void;
  outfit: (library: boolean) => void;
}) {
  const t = useTokens();
  return (
    <Sheet title="Create" close={cancel}>
      {(["Add product", "Add outfit", "My outfits"] as const).map((name, i) => (
        <Pressable
          key={name}
          accessibilityRole="button"
          accessibilityLabel={name}
          onPress={() => (i === 0 ? product() : outfit(i === 2))}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            minHeight: 52,
            padding: 8,
            backgroundColor: i === 1 ? t.accent : t.card,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: t.border,
          }}
        >
          {i === 2 ? (
            <Ionicons name="layers-outline" size={25} color={t.foreground} />
          ) : (
            <Image
              source={
                i
                  ? require("../assets/studio/create-outfit.webp")
                  : require("../assets/categories/bags-mini-bags.webp")
              }
              contentFit="contain"
              style={{ width: "40%", height: 106, borderRadius: 8 }}
            />
          )}
          <View style={{ flex: 1, gap: 4 }}>
            <Label strong>{name}</Label>
            {i !== 2 && (
              <Label meta>
                {i
                  ? "Style a look from one or more shops."
                  : "List a single item for sale."}
              </Label>
            )}
          </View>
          <Ionicons name="chevron-forward" size={22} color={t.foreground} />
        </Pressable>
      ))}
    </Sheet>
  );
}
const money = (n?: number) =>
  n === undefined
    ? "Price unavailable"
    : "US$" + (n / 100).toFixed(2).replace(/\.00$/, "");
function Collage({ keys }: { keys: (string | null)[] }) {
  const t = useTokens();
  return (
    <View
      style={{
        flex: 1,
        flexDirection: "row",
        flexWrap: "wrap",
        backgroundColor: t.accent,
        overflow: "hidden",
        borderRadius: 12,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {!keys.length && (
        <Ionicons name="shirt-outline" color={t.muted} size={36} />
      )}
      {keys.slice(0, 4).map((key, i) => (
        <Image
          key={i}
          source={thumb(key)}
          contentFit="cover"
          style={{
            width: keys.length > 1 ? "50%" : "100%",
            height: keys.length > 2 ? "50%" : "100%",
          }}
        />
      ))}
    </View>
  );
}
function Library({
  request,
  open,
  start,
  cookie,
  refresh,
  resume,
  localDrafts,
}: {
  request: Request;
  open: (id: string) => void;
  start: () => void;
  cookie: string;
  refresh: number;
  resume?: () => void;
  localDrafts: React.ReactNode;
}) {
  const [filter, setFilter] = useState("All");
  const { page, busy, problem, load } = usePages<Outfit>(request, outfitsPath);
  const t = useTokens();
  const rows = page?.items.filter(
    (o) =>
      filter === "All" ||
      statusLabels[o.state] === filter ||
      (filter === "Drafts" && o.state === "draft"),
  );
  return (
    <>
      <Row>
        <Button title="New outfit" icon="add" onPress={start} />
        <IconAction
          label="Refresh outfits"
          name="refresh-outline"
          onPress={() => void load()}
          disabled={busy}
        />
      </Row>
      {localDrafts}
      {!!resume && (
        <Button
          title="Resume local outfit"
          variant="secondary"
          onPress={resume}
        />
      )}
      <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
        {["All", "Drafts", "Published", "Archived"].map((f) => (
          <Pressable
            key={f}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === f }}
            style={{
              minHeight: 48,
              paddingHorizontal: 12,
              justifyContent: "center",
              borderWidth: 1,
              borderColor: t.border,
              borderRadius: 10,
              backgroundColor: f === filter ? t.accent : t.card,
            }}
            onPress={() => setFilter(f)}
          >
            <Label strong={f === filter}>{f}</Label>
          </Pressable>
        ))}
      </ScrollView>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        {rows?.map((o) => {
          const url =
            o.photo && apiOrigin ? new URL(o.photo.url, apiOrigin) : null;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Open " + o.title}
              key={o.id}
              onPress={() => open(o.id)}
              style={{ width: "48%", gap: 4 }}
            >
              <View style={{ width: "100%", aspectRatio: 0.9 }}>
                {url &&
                cookie &&
                url.origin === apiOriginOrigin &&
                url.pathname.startsWith(outfitsPath + "/") ? (
                  <Image
                    source={{ uri: url.href, headers: { Cookie: cookie } }}
                    cachePolicy="none"
                    style={{ flex: 1, borderRadius: 12 }}
                  />
                ) : (
                  <Collage keys={o.thumbnails ?? []} />
                )}
                <View
                  style={{
                    position: "absolute",
                    left: 6,
                    top: 6,
                    backgroundColor: t.card,
                    padding: 5,
                    borderRadius: 10,
                  }}
                >
                  <Label meta>{statusLabels[o.state]}</Label>
                </View>
              </View>
              <Row>
                <View style={{ flex: 1 }}>
                  <Label strong>{o.title}</Label>
                  {o.thumbnails && (
                    <Label meta>{o.thumbnails.length} pieces</Label>
                  )}
                </View>
                <Ionicons
                  name="ellipsis-horizontal"
                  color={t.foreground}
                  size={18}
                />
              </Row>
            </Pressable>
          );
        })}
      </View>
      {!!busy && <Skeleton />}
      <ProblemNotice problem={problem} />
      {!busy && !problem && rows?.length === 0 && (
        <Empty
          title={
            page?.items.length ? "No matches on this page" : "No outfits yet"
          }
          action={page?.items.length ? "Clear filter" : "Choose pieces"}
          onPress={() => (page?.items.length ? setFilter("All") : start())}
        />
      )}
      {!!page?.next && (
        <Button
          title="Load more outfits"
          disabled={busy}
          onPress={() => void load(page.next!)}
        />
      )}
    </>
  );
}
function Pieces({
  request,
  items,
  toggle,
  replacing,
  choice,
}: {
  request: Request;
  items: Item[];
  toggle: (p: Product) => void;
  replacing?: Item;
  choice?: Product;
}) {
  const t = useTokens();
  const [text, setText] = useState(""),
    [query, setQuery] = useState(""),
    [own, setOwn] = useState(false),
    [filters, setFilters] = useState(false),
    [category, setCategory] = useState(""),
    [limit, setLimit] = useState(""),
    [available, setAvailable] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(id);
  }, [text]);
  const { page, busy, problem, load } = usePages<Product>(
    request,
    prefix +
      "/products?q=" +
      encodeURIComponent(query) +
      (own ? "&own=true" : ""),
  );
  const matches = page?.items.filter(
    (p) =>
      (!own || p.own) &&
      (!replacing || !items.some((i) => i.product_id === p.id)) &&
      (!available || p.available) &&
      (!limit || p.price_minor <= Number(limit) * 100) &&
      (!category || category === p.category),
  );
  function clear() {
    setText("");
    setOwn(false);
    setCategory("");
    setLimit("");
    setAvailable(false);
  }
  return (
    <>
      {replacing ? (
        <View
          style={{ backgroundColor: t.accent, borderRadius: 12, padding: 8 }}
        >
          <Row>
            <View style={{ width: 70 }}>
              <Thumbnail item={replacing} />
            </View>
            <View style={{ flex: 1 }}>
              <Label strong>
                {replacing.product.name}
                {replacing.product.available ? "" : " · Sold out"}
              </Label>
              <Label meta>Your other pieces stay in place.</Label>
            </View>
          </Row>
        </View>
      ) : (
        <Label meta>Pick 2–6 items from one or more shops.</Label>
      )}
      <Row>
        <View style={{ flex: 1 }}>
          <Field
            label="Search products or shops"
            hideLabel
            placeholder="Search products or shops"
            value={text}
            onChangeText={setText}
            maxLength={100}
          />
        </View>
        <IconAction
          label="Filters"
          name="options-outline"
          onPress={() => setFilters(!filters)}
        />
      </Row>
      <Row>
        <Button
          title="All shops"
          icon={!own ? "checkmark-circle" : "globe-outline"}
          variant={own ? "outline" : "secondary"}
          onPress={() => setOwn(false)}
        />
        <Button
          title="My shop"
          icon="storefront-outline"
          variant={own ? "secondary" : "outline"}
          onPress={() => setOwn(true)}
        />
      </Row>
      {filters && (
        <>
          <Field
            label="Maximum price (USD)"
            keyboardType="decimal-pad"
            value={limit}
            onChangeText={(v) => {
              if (/^\d{0,6}(\.\d{0,2})?$/.test(v)) setLimit(v);
            }}
          />
          <Row>
            {[...new Set(page?.items.map((p) => p.category))].map(
              (c) =>
                c && (
                  <Button
                    key={c}
                    title={c}
                    variant={category === c ? "primary" : "outline"}
                    onPress={() => setCategory(category === c ? "" : c)}
                  />
                ),
            )}
          </Row>
          <Row>
            <Button
              title="In stock"
              variant={available ? "primary" : "outline"}
              onPress={() => setAvailable(!available)}
            />
            <Button title="Clear filters" variant="secondary" onPress={clear} />
          </Row>
        </>
      )}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        {matches?.map((product) => {
          const n = items.findIndex((i) => i.product_id === product.id);
          const selected = choice?.id === product.id || n >= 0;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={product.name}
              accessibilityState={{ selected }}
              disabled={!product.available && !selected}
              key={product.id}
              onPress={() => toggle(product)}
              style={{
                width: replacing ? "100%" : "48%",
                flexDirection: replacing ? "row" : "column",
                alignItems: replacing ? "center" : "stretch",
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? t.primary : t.border,
                borderRadius: 12,
                overflow: "hidden",
                backgroundColor: selected ? t.accent : t.card,
              }}
            >
              <View
                style={{ width: replacing ? "40%" : "100%", aspectRatio: 1 }}
              >
                <Image
                  source={thumb(product.image_key)}
                  contentFit="cover"
                  style={{ flex: 1 }}
                />
                <View
                  style={{
                    position: "absolute",
                    top: 6,
                    left: 6,
                    padding: 4,
                    borderRadius: 16,
                    minWidth: 26,
                    alignItems: "center",
                    backgroundColor: selected ? t.primary : t.card,
                  }}
                >
                  <Text
                    style={{
                      color: selected ? t.onPrimary : t.foreground,
                      fontSize: 14,
                    }}
                  >
                    {selected ? (n >= 0 ? "✓ " + (n + 1) : "✓") : "○"}
                  </Text>
                </View>
              </View>
              <View style={{ padding: 8, flex: replacing ? 1 : undefined }}>
                <Label strong>{product.name}</Label>
                {!!product.seller_name && (
                  <Label meta>{product.seller_name}</Label>
                )}
                <Label strong>{money(product.price_minor)}</Label>
                <Label meta>
                  {product.available ? "In stock" : "Sold out"}
                </Label>
              </View>
            </Pressable>
          );
        })}
      </View>
      {!!busy && <Skeleton />}
      <ProblemNotice problem={problem} />
      {!busy && !problem && matches?.length === 0 && (
        <Empty
          title={
            own && page?.items.some((p) => p.own === undefined)
              ? "Shop filtering unavailable on this server"
              : "No matching pieces"
          }
          action="Clear filters"
          onPress={clear}
        />
      )}
      {!!page?.next && (
        <Button
          title="Load more products"
          disabled={busy}
          onPress={() => void load(page.next!)}
        />
      )}
    </>
  );
}

type Stage =
  | "library"
  | "choose"
  | "build"
  | "replace"
  | "cover"
  | "edit"
  | "tag"
  | "review"
  | "manage";
type Work = Detail & { correctCover?: boolean };
const fresh = (): Work => ({
  id: Crypto.randomUUID(),
  revision: "",
  state: "draft",
  title: "",
  photo: null,
  items: [],
});
function restore(key: string): Work | undefined {
  const raw = Storage.getItemSync(key);
  if (!raw) return;
  const saved = JSON.parse(raw);
  if (
    saved.state !== "draft" ||
    !Array.isArray(saved.items) ||
    typeof saved.id !== "string"
  )
    throw Error("Invalid saved outfit");
  return saved;
}
function mergeServer(data: Detail, previous: Work): Work {
  return {
    ...data,
    correctCover: previous.correctCover,
    items: data.items.map((i) => {
      const saved = previous.items.find((p) => p.product_id === i.product_id);
      return {
        ...i,
        tagged: i.tagged ?? saved?.tagged,
        product: i.product.available
          ? { ...saved?.product, ...i.product }
          : i.product,
      };
    }),
  };
}
export function LiveStudioOutfits(
  props: React.ComponentProps<typeof OutfitEditor>,
) {
  return <OutfitEditor key={props.scope} {...props} />;
}
function OutfitEditor({
  request,
  onBack,
  library = false,
  scope,
}: {
  request: Request;
  onBack: () => void;
  library?: boolean;
  scope: string;
}) {
  const t = useTokens();
  const base = "studio.look.v2." + scope + ".";
  const index = base + "pending";
  const [savedId, setSavedId] = useState(() => {
    try {
      return Storage.getItemSync(index) ?? "";
    } catch {
      return "";
    }
  });
  const rowLayouts = useRef(new Map<string, RowLayout>());
  const localKey = base + "unsent";
  const [unsent, setUnsent] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(Storage.getItemSync(localKey) ?? "[]");
      const previous = savedId && restore(base + savedId);
      if (previous && !previous.revision && !ids.includes(savedId))
        ids.unshift(savedId);
      return Array.isArray(ids) ? ids.filter((v) => typeof v === "string") : [];
    } catch {
      return [];
    }
  });
  const [stage, stageTo] = useState<Stage>(library ? "library" : "choose");
  const [look, setLook] = useState<Work>(() => {
    try {
      return (!library && savedId && restore(base + savedId)) || fresh();
    } catch {
      return fresh();
    }
  });
  const [problem, setProblem] = useState<Problem>();
  const [busy, setBusy] = useState("");
  const [cookie, setCookie] = useState("");
  const [menu, setMenu] = useState<Item>();
  const [gallery, setGallery] = useState(false);
  const [choice, setChoice] = useState<Product>();
  const [replacing, setReplacing] = useState<Item>();
  const [undo, setUndo] = useState<Work>();
  const [selected, select] = useState<string>();
  const [notice, setNotice] = useState("");
  const [local, setLocal] = useState(!!savedId && !library);
  const [failed, setFailed] = useState(false);
  const [viewport, setViewport] = useState(620);
  const [dragging, setDragging] = useState(false);
  const [asset, setAsset] = useState<Picker.ImagePickerAsset>();
  const [upload, setUpload] = useState<{ mime: string; bytes: ArrayBuffer }>();
  const active = useRef<AbortController | null>(null);
  const photoScope = base + look.id + ".cover";
  const { items, title, photo, state } = look;
  const { shops, total } = summary(items);
  const current = items.find((i) => i.product_id === selected);
  const tagMissing = items.filter((i) => i.tagged === false);
  const unavailable = items.find((i) => !i.product.available);
  const isDraft = state === "draft";
  const url =
    state === "published" &&
    apiOrigin?.startsWith("https://") &&
    look.public_path === "/outfit/" + look.id
      ? new URL(look.public_path, apiOrigin).href
      : undefined;
  useEffect(() => {
    let mounted = true;
    Promise.resolve(liveAuth?.getCookie())
      .then((v) => {
        if (mounted) setCookie(v ?? "");
      })
      .catch(() => {});
    return () => {
      mounted = false;
      active.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (library || !savedId || look.id !== savedId) return;
    if (look.revision) resume(look, true);
  }, []);
  function persist(next: Work) {
    setLook(next);
    try {
      if (next.state === "draft") {
        Storage.setItemSync(base + next.id, JSON.stringify(next));
        Storage.setItemSync(index, next.id);
        setSavedId(next.id);
      } else {
        Storage.removeItemSync(base + next.id);
        if (savedId === next.id) {
          Storage.removeItemSync(index);
          setSavedId("");
        }
      }
      const pending = unsent.filter((id) => id !== next.id);
      if (next.state === "draft" && !next.revision) pending.unshift(next.id);
      if (pending.length !== unsent.length || pending[0] !== unsent[0]) {
        Storage.setItemSync(localKey, JSON.stringify(pending));
        setUnsent(pending);
      }
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  function change(patch: Partial<Work>) {
    if (busy || !isDraft) return;
    setNotice("");
    setProblem(undefined);
    setLocal(true);
    persist({ ...look, ...patch });
  }
  function step(next: Stage) {
    setNotice("");
    stageTo(next);
    setProblem(undefined);
  }
  function resume(data: Work, localDraft: boolean) {
    setLook(data);
    setUndo(undefined);
    setLocal(localDraft);
    setMenu(undefined);
    select(undefined);
    setAsset(undefined);
    setUpload(undefined);
    step(
      data.state !== "draft"
        ? "manage"
        : data.items.length
          ? "build"
          : "choose",
    );
    try {
      const pending =
        data.state === "draft" && loadSession(base + data.id + ".cover");
      if (pending) {
        setAsset(pending.assets[0]);
        stageTo("edit");
      }
    } catch {
      setProblem({
        message: "The local cover is unavailable. Choose it again.",
        retry: () => step("cover"),
      });
    }
  }
  async function run(
    label: string,
    work: (signal: AbortSignal) => Promise<void>,
    retry: () => void,
  ) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(label);
    setProblem(undefined);
    setNotice("");
    try {
      await work(controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return;
      const code = error instanceof ApiFailure ? error.code : undefined;
      const reload =
        error instanceof ApiFailure &&
        (error.outcomeUnknown ||
          [
            "trends_outfit_changed",
            "trends_outfit_state_changed",
            "trends_outfit_not_editable",
          ].includes(code ?? ""));
      setProblem({
        message:
          (code && failureCopy[code]) ||
          (reload
            ? "Check the current outfit before retrying."
            : error instanceof ApiFailure
              ? "Could not connect or complete this action. Retry when online."
              : error instanceof Error
                ? error.message
                : "Try again."),
        retry: reload ? () => open(look.id) : retry,
      });
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy("");
      }
    }
  }
  function open(id: string) {
    void run(
      "Loading outfit",
      async (signal) => {
        const data = await request<Detail>(
          outfitsPath + "/" + id,
          "GET",
          undefined,
          { signal },
        );
        if (signal.aborted) return;
        const cached = restore(base + id);
        if (
          cached &&
          data.state === "draft" &&
          staleDraft(cached.revision, data.revision)
        ) {
          Alert.alert(
            "A newer version exists",
            "Keep a separate local copy of your changes or load the latest server version.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Keep copy",
                onPress: () => {
                  const copy = {
                    ...fresh(),
                    items: cached.items.map((i) => ({ ...i, tagged: false })),
                    title: cached.title,
                  };
                  persist(copy);
                  resume(copy, true);
                },
              },
              {
                text: "Load latest",
                onPress: () => {
                  persist(data);
                  resume(data, false);
                },
              },
            ],
          );
          return;
        }
        resume(
          cached && data.state === "draft"
            ? {
                ...cached,
                items: cached.items.map((i) => ({
                  ...i,
                  product:
                    data.items.find((d) => d.product_id === i.product_id)
                      ?.product ?? i.product,
                })),
              }
            : data,
          !!cached,
        );
      },
      () => open(id),
    );
  }
  function save(to: Stage) {
    if (!title.trim()) {
      setProblem({ message: "Give your outfit a name." });
      return;
    }
    void run(
      "Saving draft",
      async (signal) => {
        let start = look;
        if (!look.revision) {
          const created = await request<Detail>(
            outfitsPath,
            "POST",
            { id: look.id, title: title.trim() },
            { signal },
          );
          if (signal.aborted) return;
          if (
            created.state !== "draft" ||
            created.items.length ||
            created.photo
          )
            throw Error("Already saved. Open this look from My outfits.");
          start = { ...look, revision: created.revision };
          persist(start);
        }
        const data = await request<Detail>(
          outfitsPath + "/" + start.id,
          "PUT",
          {
            revision: start.revision,
            title: title.trim(),
            items: itemInputs(items),
          },
          { signal },
        );
        if (signal.aborted) return;
        const next = mergeServer(data, start);
        persist(next);
        setLocal(false);
        setUndo(undefined);
        step(to);
        if (to === "tag") select(items[0]?.product_id);
        if (total !== summary(next.items).total)
          setNotice("A price changed. Check the updated total.");
        else setNotice("");
      },
      () => save(to),
    );
  }
  function pick(camera: boolean) {
    void run(
      "Opening photos",
      async (signal) => {
        const photos = camera
          ? ((
              await Picker.launchCameraAsync({
                mediaTypes: ["images"],
                quality: 1,
              })
            ).assets ?? [])
          : await pickStudioPhotos(1);
        if (signal.aborted || !photos.length) return;
        const saved = beginSession(photoScope, photos);
        setAsset(saved.assets[0]);
        setUpload(undefined);
        step("edit");
      },
      () => pick(camera),
    );
  }
  function savePhoto() {
    if (!upload || !look.revision) return;
    void run(
      "Uploading cover",
      async (signal) => {
        const data = await request<Detail>(
          outfitsPath + "/" + look.id + "/photo/" + look.revision,
          "PUT",
          undefined,
          { upload, signal },
        );
        if (signal.aborted) return;
        const next = mergeServer(data, look);
        persist({
          ...next,
          correctCover: false,
          items: next.items.map((i) => ({ ...i, tagged: false })),
        });
        setAsset(undefined);
        setUpload(undefined);
        select(items[0]?.product_id);
        step("tag");
        try {
          clearSession(photoScope);
        } catch {
          setNotice("Cover saved. Local cleanup failed.");
        }
      },
      savePhoto,
    );
  }
  function action(name: OutfitAction) {
    const verb = {
      publish: "Publish",
      unpublish: "Unpublish",
      archive: "Archive",
    }[name];
    Alert.alert(
      verb + " outfit?",
      name === "publish"
        ? "Share " + title + " on Trends for " + money(total) + "?"
        : name === "archive"
          ? "Removes this outfit from Trends and permanently prevents further edits."
          : "Remove this look from Trends to edit its draft.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: verb,
          style: name === "publish" ? "default" : "destructive",
          onPress: () => {
            void run(
              verb + " outfit",
              async (signal) => {
                if (name === "publish") {
                  const latest = await request<Detail>(
                    outfitsPath + "/" + look.id,
                    "GET",
                    undefined,
                    { signal },
                  );
                  if (signal.aborted) return;
                  if (
                    latest.state !== "draft" ||
                    latest.revision !== look.revision
                  ) {
                    setProblem({
                      message: "Outfit changed. Load the current version.",
                      retry: () => open(look.id),
                    });
                    return;
                  }
                  if (
                    latest.items.some(
                      (i, n) =>
                        i.product.price_minor !==
                          items[n]?.product.price_minor || !i.product.available,
                    )
                  ) {
                    persist(mergeServer(latest, look));
                    setNotice(
                      "A price or stock level changed. Review before publishing.",
                    );
                    return;
                  }
                }
                const data = await request<Detail>(
                  outfitsPath + "/" + look.id + "/" + name,
                  "POST",
                  { revision: look.revision },
                  { signal },
                );
                if (signal.aborted) return;
                persist(data);
                resume(data, false);
              },
              () => action(name),
            );
          },
        },
      ],
    );
  }
  function back() {
    if (busy || dragging) return;
    if (menu) {
      setMenu(undefined);
      return;
    }
    if (stage === "edit") {
      Alert.alert(
        "Leave cover editing?",
        "Your previous cover stays unchanged.",
        [
          { text: "Keep editing", style: "cancel" },
          {
            text: "Discard cover edits",
            style: "destructive",
            onPress: () => {
              try {
                clearSession(photoScope);
                setAsset(undefined);
                setUpload(undefined);
                step("cover");
              } catch {
                setProblem({ message: "Could not clear local edits." });
              }
            },
          },
        ],
      );
      return;
    }
    if (stage === "library") {
      onBack();
      return;
    }
    if (stage === "review") {
      step("tag");
      return;
    }
    if (stage === "tag") {
      step("cover");
      return;
    }
    if (
      stage === "cover" ||
      stage === "replace" ||
      (stage === "choose" && items.length >= 2)
    ) {
      step("build");
      return;
    }
    if (failed) {
      setProblem({
        message: "Retry local save before leaving.",
        retry: () => persist(look),
      });
      return;
    }
    step("library");
  }
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => handler.remove();
  });
  function reorder(id: string, delta: number) {
    const start = items.findIndex((i) => i.product_id === id),
      end = Math.min(items.length - 1, Math.max(0, start + delta));
    if (start === end) return;
    const next = [...items];
    next.splice(end, 0, ...next.splice(start, 1));
    setUndo(look);
    change({ items: next });
    setMenu(undefined);
  }
  function toggle(product: Product) {
    if (stage === "replace") {
      setChoice(product);
      return;
    }
    const exists = items.some((i) => i.product_id === product.id);
    if (!exists && items.length >= maxItems) {
      setNotice("Six pieces selected. Remove one to add another.");
      return;
    }
    setUndo(look);
    change({
      items: exists
        ? items.filter((i) => i.product_id !== product.id)
        : [...items, piece(product, items.length)],
      correctCover: !!photo || look.correctCover,
    });
  }
  function tag(id: string, p: Point) {
    if (
      items.some(
        (i) =>
          i.product_id !== id &&
          i.tagged !== false &&
          Math.hypot(
            (i.x - p.x) * (photo ? photo.width / photo.height : 1),
            i.y - p.y,
          ) < 0.085,
      )
    ) {
      setNotice(
        "Tags are too close. Move this tag away from the other number.",
      );
      return;
    }
    change({
      items: items.map((i) =>
        i.product_id === id ? { ...i, ...p, tagged: true } : i,
      ),
    });
    select(
      items.find((i) => i.product_id !== id && i.tagged === false)
        ?.product_id ?? id,
    );
  }
  const heading = {
    choose: "Choose pieces",
    build: "Build your outfit",
    cover: "Cover photo",
    edit: "Edit cover",
    tag: "Tag pieces",
    review: "Review outfit",
    replace: "Replace piece",
    manage:
      state === "published"
        ? "Outfit published"
        : state === "archived"
          ? "Archived outfit"
          : "Manage draft",
    library: "My outfits",
  }[stage];
  const count =
    items.length +
    " pieces" +
    (shops ? " from " + shops + (shops === 1 ? " shop" : " shops") : "");
  const disabled = !!busy || dragging;
  const canTag = photo && !look.correctCover;
  const primary =
    stage === "choose" ? (
      <Button
        title={
          "Add " + items.length + (items.length === 1 ? " piece" : " pieces")
        }
        disabled={items.length < 2 || disabled}
        onPress={() => step("build")}
      />
    ) : stage === "replace" ? (
      <Button
        title={choice ? "Use " + choice.name : "Choose a replacement"}
        disabled={!choice || disabled}
        onPress={() => {
          if (!choice || !replacing) return;
          setUndo(look);
          change({
            items: swapPiece(items, replacing.product_id, choice),
            correctCover: !!photo,
          });
          step("build");
          setNotice("Check the replacement and update your cover.");
        }}
      />
    ) : stage === "build" ? (
      <Button
        title={
          items.length < 2
            ? "Choose at least two pieces"
            : unavailable
              ? "Replace unavailable piece"
              : !title.trim()
                ? "Enter an outfit name"
                : canTag
                  ? "Review cover"
                  : "Choose cover photo"
        }
        disabled={
          disabled || (!title.trim() && items.length >= 2 && !unavailable)
        }
        onPress={() => {
          if (items.length < 2) step("choose");
          else if (unavailable) {
            setChoice(undefined);
            setReplacing(unavailable);
            step("replace");
          } else save("cover");
        }}
      />
    ) : stage === "cover" ? (
      <Button
        title={canTag ? "Tag pieces" : "Choose from gallery"}
        disabled={disabled}
        onPress={() => (canTag ? save("tag") : pick(false))}
      />
    ) : stage === "edit" ? (
      <Button
        title={busy || "Save cover and tag pieces"}
        disabled={disabled || !upload}
        onPress={savePhoto}
      />
    ) : stage === "tag" ? (
      <Button
        title={
          tagMissing.length
            ? "Tag " + tagMissing.length + " more"
            : "Review outfit"
        }
        disabled={disabled || !!tagMissing.length}
        onPress={() => save("review")}
      />
    ) : stage === "review" ? (
      <Button
        title={
          eligibleToPublish(items) ? "Publish outfit" : "Fix unavailable pieces"
        }
        disabled={disabled || !photo || !title.trim()}
        onPress={() =>
          eligibleToPublish(items) ? action("publish") : step("build")
        }
      />
    ) : null;

  const [refresh, setRefresh] = useState(0);
  const share = async (copy: boolean) => {
    if (!url) return;
    try {
      if (copy) {
        await Clipboard.setStringAsync(url);
        setNotice("Link copied");
      } else
        await Share.share({
          title,
          message: title + " on ShopSure\n" + url,
          url,
        });
    } catch {
      setProblem({
        message: "Could not share outfit.",
        retry: () => void share(copy),
      });
    }
  };
  return (
    <Screen
      title={heading}
      header={<StudioHeader />}
      density="compact"
      contentKey={stage}
      scrollEnabled={!dragging}
      onViewportHeight={setViewport}
      onReload={
        stage === "library" ? async () => setRefresh((r) => r + 1) : undefined
      }
      footer={
        primary ? (
          <>
            {!!busy && stage !== "edit" && <Label meta>{busy}…</Label>}
            {!!notice && <Label>{notice}</Label>}
            {problem && <ProblemNotice problem={problem} />}
            {(stage === "review" || stage === "build") && (
              <Row>
                <View style={{ flex: 1 }}>
                  <Label strong>{count}</Label>
                </View>
                <Label strong>{money(total)} total</Label>
              </Row>
            )}
            {primary}
          </>
        ) : stage === "manage" && state === "published" && url ? (
          <>
            <Row>
              <Button
                title="Share outfit"
                icon="share-social-outline"
                onPress={() => void share(false)}
              />
              <Button
                title="Copy link"
                icon="copy-outline"
                variant="outline"
                onPress={() => void share(true)}
              />
            </Row>
            <Button
              title="View on Trends"
              variant="secondary"
              onPress={() => router.push(("/outfit/" + look.id) as never)}
            />
          </>
        ) : undefined
      }
    >
      {stage !== "edit" && (
        <Row>
          <IconAction
            name="arrow-back"
            label="Back"
            onPress={back}
            disabled={disabled}
          />
          <View style={{ flex: 1 }}>
            <Heading>{heading}</Heading>
            {stage !== "library" && stage !== "manage" && (
              <Label meta>
                {busy ||
                  (failed
                    ? "Device save failed"
                    : local
                      ? "Saved on device"
                      : look.revision
                        ? "Draft saved"
                        : "Private draft")}
              </Label>
            )}
          </View>
          {stage === "review" && (
            <Button
              title="Edit"
              icon="pencil-outline"
              variant="outline"
              disabled={disabled}
              onPress={() => step("build")}
            />
          )}
          {stage === "build" && (
            <IconAction
              name="cloud-upload-outline"
              label="Save draft"
              disabled={disabled || !title.trim()}
              onPress={() => save("build")}
            />
          )}
        </Row>
      )}
      {failed && (
        <Notice
          message="Could not save to this device."
          retry={() => persist(look)}
        />
      )}
      {!primary && (
        <>
          {!!busy && <Skeleton />}
          <ProblemNotice problem={problem} />
          {!!notice && <Label>{notice}</Label>}
        </>
      )}
      {stage === "library" ? (
        <Library
          key={refresh}
          refresh={refresh}
          request={request}
          open={open}
          cookie={cookie}
          start={() => resume(fresh(), false)}
          localDrafts={unsent
            .filter((id) => id !== savedId)
            .map((id) => {
              try {
                const cached = restore(base + id);
                return (
                  cached && (
                    <Button
                      key={id}
                      title={
                        "Resume " +
                        (cached.title.trim() ||
                          cached.items[0]?.product.name ||
                          "local draft")
                      }
                      variant="outline"
                      onPress={() => resume(cached, true)}
                    />
                  )
                );
              } catch {
                return (
                  <Notice
                    key={id}
                    message="Could not read a local draft."
                    retry={() => setRefresh((v) => v + 1)}
                  />
                );
              }
            })}
          resume={
            savedId
              ? () => {
                  try {
                    const cached = restore(base + savedId);
                    if (cached) resume(cached, true);
                  } catch {
                    setProblem({ message: "Could not open your local draft." });
                  }
                }
              : undefined
          }
        />
      ) : stage === "choose" || stage === "replace" ? (
        <Pieces
          request={request}
          items={items}
          toggle={toggle}
          replacing={stage === "replace" ? replacing : undefined}
          choice={stage === "replace" ? choice : undefined}
        />
      ) : stage === "edit" && asset ? (
        <View style={{ gap: 12 }}>
          <StudioGallery
            viewport={viewport}
            actions={null}
            storageFailed={setFailed}
            step="Outfit cover"
            back={back}
            scope={photoScope}
            dragging={setDragging}
            asset={asset}
            disabled={!!busy}
            ready={setUpload}
          />
        </View>
      ) : (
        <>
          {stage === "tag" && (
            <Label meta>
              Choose a piece, then tap the photo or drag its number.
            </Label>
          )}
          {photo ? (
            <View
              style={{
                alignSelf: "center",
                width: "100%",
                maxWidth:
                  (Math.max(
                    150,
                    viewport *
                      (stage === "tag"
                        ? 0.54
                        : stage === "build"
                          ? 0.28
                          : stage === "manage"
                            ? 0.46
                            : 0.5),
                  ) *
                    photo.width) /
                  photo.height,
              }}
            >
              <EditorialPhoto
                key={photo.url}
                photo={photo}
                cookie={cookie}
                items={
                  stage === "tag" || stage === "review" || stage === "manage"
                    ? items
                    : []
                }
                selected={selected}
                onSelect={select}
                onMove={stage === "tag" && !disabled ? tag : undefined}
              />
            </View>
          ) : (
            <View style={{ height: 145 }}>
              <Collage
                keys={items.map((i) => i.photo_key ?? i.product.image_key)}
              />
            </View>
          )}
          {stage === "cover" && (
            <>
              {look.correctCover && (
                <Notice
                  message="Your pieces changed. Choose a matching cover and retag them."
                  retryLabel="Replace"
                  retry={() => pick(false)}
                />
              )}
              <Row>
                <Button
                  title="Camera"
                  icon="camera-outline"
                  variant="outline"
                  disabled={disabled}
                  onPress={() => pick(true)}
                />
                {canTag && (
                  <Button
                    title="Replace"
                    icon="images-outline"
                    variant="outline"
                    disabled={disabled}
                    onPress={() => pick(false)}
                  />
                )}
              </Row>
              <Label meta>
                Use a photo that shows the selected pieces. You can crop, rotate
                and adjust it before tagging.
              </Label>
            </>
          )}
          {stage === "build" && (
            <>
              <Field
                label="Outfit name"
                value={title}
                onChangeText={(title) => change({ title })}
                maxLength={100}
                editable={!disabled}
                placeholder="Name this look"
              />
              <Row>
                <View style={{ flex: 1 }}>
                  <Label strong>{items.length} of 6 pieces</Label>
                </View>
                {undo && (
                  <IconAction
                    name="arrow-undo-outline"
                    label="Undo last change"
                    disabled={disabled}
                    onPress={() => {
                      persist({
                        ...look,
                        items: undo.items,
                        correctCover: undo.correctCover,
                      });
                      setLocal(true);
                      setUndo(undefined);
                    }}
                  />
                )}
                <Button
                  title="Add more"
                  variant="secondary"
                  icon="add"
                  disabled={disabled || items.length >= 6}
                  onPress={() => step("choose")}
                />
              </Row>
            </>
          )}
          {(stage === "review" || stage === "manage") && (
            <>
              <Heading>{title}</Heading>
              {!!look.curator_name && <Label>By {look.curator_name}</Label>}
              <Label meta>
                {stage === "review"
                  ? "Public on Trends after publication"
                  : statusLabels[state]}{" "}
                · {count}
              </Label>
            </>
          )}
          {(stage === "tag" || stage === "manage") && (
            <>
              <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
                {items.map((i, n) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: i.product_id === selected }}
                    key={i.product_id}
                    onPress={() => select(i.product_id)}
                    style={{
                      width: 108,
                      gap: 4,
                      borderRadius: 12,
                      padding: 4,
                      borderWidth: 2,
                      borderColor:
                        i.product_id === selected ? t.primary : t.border,
                    }}
                  >
                    <View style={{ width: 68, alignSelf: "center" }}>
                      <Thumbnail item={i} />
                    </View>
                    <Label strong>
                      {n + 1}. {i.product.name}
                    </Label>
                    <Label meta>
                      {i.tagged === false
                        ? "Tap to tag"
                        : i.product.seller_name}
                    </Label>
                    <Label strong>{money(i.product.price_minor)}</Label>
                  </Pressable>
                ))}
              </ScrollView>
              {stage === "tag" && current && current.tagged !== false && (
                <Row>
                  {(
                    [
                      ["arrow-back", "Left", -0.01, 0],
                      ["arrow-forward", "Right", 0.01, 0],
                      ["arrow-up", "Up", 0, -0.01],
                      ["arrow-down", "Down", 0, 0.01],
                    ] as const
                  ).map(([name, label, x, y]) => (
                    <IconAction
                      key={name}
                      name={name}
                      label={"Move tag " + label}
                      disabled={disabled}
                      onPress={() =>
                        tag(
                          current.product_id,
                          normalizedPoint(current.x + x, current.y + y, 1, 1),
                        )
                      }
                    />
                  ))}
                  <IconAction
                    name="trash-outline"
                    label="Remove tag"
                    disabled={disabled}
                    onPress={() =>
                      change({
                        items: items.map((i) =>
                          i === current ? { ...i, tagged: false } : i,
                        ),
                      })
                    }
                  />
                </Row>
              )}
            </>
          )}
          {(stage === "build" || stage === "review") && (
            <>
              <View style={{ gap: 6 }}>
                {items.map((item, i) => (
                  <View
                    key={item.product_id}
                    testID={"piece-row-" + item.product_id}
                    onLayout={(e) =>
                      rowLayouts.current.set(
                        item.product_id,
                        e.nativeEvent.layout,
                      )
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      borderWidth: 1,
                      borderColor: t.border,
                      borderRadius: 10,
                      backgroundColor: t.card,
                      padding: 5,
                    }}
                  >
                    {stage === "build" && (
                      <ReorderHandle
                        item={item}
                        busy={!!busy}
                        drag={setDragging}
                        delta={(dy) =>
                          reorderDelta(
                            items.map((i) =>
                              rowLayouts.current.get(i.product_id),
                            ),
                            i,
                            dy,
                          )
                        }
                        move={reorder}
                      />
                    )}
                    <View style={{ width: 48 }}>
                      <Thumbnail item={item} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Label strong>{item.product.name}</Label>
                      {!!item.product.seller_name && (
                        <Label meta>{item.product.seller_name}</Label>
                      )}
                      {(!item.product.available || stage === "review") && (
                        <Label meta>
                          {item.product.available ? "In stock" : "Unavailable"}
                        </Label>
                      )}
                    </View>
                    <Label strong>{money(item.product.price_minor)}</Label>
                    {stage === "build" && (
                      <IconAction
                        name="ellipsis-horizontal"
                        label={"Options for " + item.product.name}
                        disabled={disabled}
                        onPress={() => {
                          setGallery(false);
                          setMenu(item);
                        }}
                      />
                    )}
                  </View>
                ))}
              </View>
              {stage === "build" && (
                <>
                  <Label meta>
                    Drag the handle to reorder. Open the menu to replace or
                    remove a piece.
                  </Label>
                  {!!look.revision && (
                    <Button
                      title="Manage draft"
                      variant="outline"
                      onPress={() => stageTo("manage")}
                    />
                  )}
                </>
              )}
            </>
          )}
          {stage === "manage" && (
            <>
              {state === "published" && (
                <>
                  <Button
                    title="Unpublish outfit"
                    variant="outline"
                    disabled={disabled}
                    onPress={() => action("unpublish")}
                  />
                </>
              )}
              {state === "draft" && (
                <Button
                  title="Continue editing"
                  disabled={disabled}
                  onPress={() => step("build")}
                />
              )}
              {state !== "archived" && (
                <Button
                  title="Archive outfit"
                  disabled={disabled}
                  onPress={() => action("archive")}
                  variant="outline"
                />
              )}
            </>
          )}
        </>
      )}
      {menu && (
        <Sheet title={menu.product.name} close={() => setMenu(undefined)}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ width: "32%" }}>
              <Thumbnail item={menu} />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              {gallery ? (
                <>
                  {[null, ...(menu.product.photo_keys ?? [])].map((key, i) => (
                    <Pressable
                      accessibilityRole="button"
                      key={key ?? "main"}
                      onPress={() => {
                        change({
                          items: items.map((it) =>
                            it === menu ? { ...it, photo_key: key } : it,
                          ),
                        });
                        setMenu(undefined);
                      }}
                    >
                      <Row>
                        <Image
                          source={thumb(key ?? menu.product.image_key)}
                          style={{ width: 52, height: 52 }}
                        />
                        <Label>{i ? "Photo " + i : "Main photo"}</Label>
                      </Row>
                    </Pressable>
                  ))}
                </>
              ) : (
                <>
                  <Button
                    title="Change thumbnail"
                    icon="image-outline"
                    variant="outline"
                    onPress={() => setGallery(true)}
                  />
                  <Button
                    title="Move up"
                    icon="arrow-up"
                    variant="outline"
                    disabled={menu === items[0]}
                    onPress={() => reorder(menu.product_id, -1)}
                  />
                  <Button
                    title="Move down"
                    icon="arrow-down"
                    variant="outline"
                    disabled={menu === items[items.length - 1]}
                    onPress={() => reorder(menu.product_id, 1)}
                  />
                  <Button
                    title="Replace piece"
                    icon="swap-horizontal"
                    variant="outline"
                    onPress={() => {
                      setReplacing(menu);
                      setChoice(undefined);
                      setMenu(undefined);
                      step("replace");
                    }}
                  />
                  <Button
                    title="Remove from outfit"
                    icon="trash-outline"
                    variant="outline"
                    onPress={() => {
                      toggle(menu.product);
                      setMenu(undefined);
                    }}
                  />
                </>
              )}
            </View>
          </View>
        </Sheet>
      )}
    </Screen>
  );
}

function ReorderHandle({
  item,
  busy,
  drag,
  delta,
  move,
}: {
  item: Item;
  busy: boolean;
  drag: (active: boolean) => void;
  delta: (dy: number) => number;
  move: (id: string, delta: number) => void;
}) {
  const t = useTokens();
  const [steps, setSteps] = useState(0);
  const pan = usePanGesture({
    testID: "piece-pan-" + item.product_id,
    enabled: !busy,
    minDistance: 4,
    maxPointers: 1,
    disableReanimated: true,
    onBegin: () => drag(true),
    onUpdate: ({ translationY }) => setSteps(delta(translationY)),
    onDeactivate: ({ translationY, canceled }) => {
      if (!canceled) move(item.product_id, delta(translationY));
    },
    onFinalize: () => {
      setSteps(0);
      drag(false);
    },
  });
  return (
    <GestureHandlerRootView unstable_forceActive style={{ width: 40 }}>
      <GestureDetector gesture={pan}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={"Reorder " + item.product.name}
          accessibilityActions={[
            { name: "increment", label: "Move down" },
            { name: "decrement", label: "Move up" },
          ]}
          onAccessibilityAction={(e) => {
            if (!busy)
              move(
                item.product_id,
                e.nativeEvent.actionName === "increment" ? 1 : -1,
              );
          }}
          style={{
            minHeight: 48,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons
            name={
              steps < 0
                ? "arrow-up"
                : steps > 0
                  ? "arrow-down"
                  : "reorder-three"
            }
            color={steps ? t.primary : t.muted}
            size={25}
          />
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}
