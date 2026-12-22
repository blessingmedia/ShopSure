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
import { chooseImageUpload } from "./customer-photo";
import { apiOrigin, liveAuth } from "./live-api";
import { useLiveShop } from "./live-shop";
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
type Point = { x: number; y: number };
type Product = {
  id: string;
  name: string;
  image_key: string | null;
  photo_keys: string[];
  available: boolean;
};
type Item = Point & {
  product_id: string;
  photo_key: string | null;
  product: Product;
};
type Outfit = {
  id: string;
  title: string;
  revision: string;
  state: OutfitState;
  photo: { url: string; width: number; height: number } | null;
};
type Detail = Outfit & { items: Item[] };
type Draft = Pick<Detail, "title" | "items">;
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
  return items.map(({ product_id, photo_key, x, y }) => ({
    product_id,
    photo_key,
    x,
    y,
  }));
}

function normalizedPoint(
  x: number,
  y: number,
  width: number,
  height: number,
): Point {
  return {
    x: Math.max(0, Math.min(1, x / width)),
    y: Math.max(0, Math.min(1, y / height)),
  };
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

function DraftList({
  request,
  busy,
  onCreate,
  onOpen,
}: {
  request: Request;
  busy: boolean;
  onCreate: (title: string) => void;
  onOpen: (id: string) => void;
}) {
  const {
    page,
    busy: loading,
    problem,
    load,
  } = usePages<Outfit>(request, outfitsPath);
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  return (
    <>
      {adding ? (
        <Card spacing="compact">
          <Heading>New outfit</Heading>
          <Field
            label="Outfit title"
            value={title}
            maxLength={100}
            onChangeText={setTitle}
            editable={!busy}
          />
          <Row>
            <Button
              title="Create draft"
              disabled={busy || !title.trim()}
              onPress={() => onCreate(title.trim())}
            />
            <Button
              title="Cancel"
              variant="outline"
              disabled={busy}
              onPress={() => setAdding(false)}
            />
          </Row>
        </Card>
      ) : (
        <Row>
          <Button
            title="New outfit"
            icon="add-outline"
            onPress={() => setAdding(true)}
            disabled={busy}
          />
          <Button
            title="Refresh outfits"
            variant="outline"
            onPress={() => void load()}
            disabled={loading || busy}
          />
        </Row>
      )}
      <ProblemNotice problem={problem} />
      {!page && loading && <Skeleton />}
      {page?.items.length === 0 && !adding && (
        <Empty
          title="No outfits yet"
          action="Create an outfit"
          onPress={() => setAdding(true)}
        />
      )}
      {page?.items.map((outfit) => (
        <Card key={outfit.id} spacing="compact">
          <Heading>{outfit.title}</Heading>
          <WorkspaceStatus
            label={statusLabels[outfit.state]}
            tone={outfit.state === "published" ? "active" : "neutral"}
          />
          <Button
            title="Open outfit"
            variant="outline"
            accessibilityLabel={"Open outfit " + outfit.title}
            disabled={busy}
            onPress={() => onOpen(outfit.id)}
          />
        </Card>
      ))}
      {!!page?.next && (
        <Button
          title="Load more outfits"
          variant="outline"
          disabled={loading || busy}
          onPress={() => void load(page.next ?? undefined)}
        />
      )}
    </>
  );
}

function ProductPicker({
  request,
  items,
  onAdd,
  onClose,
}: {
  request: Request;
  items: Item[];
  onAdd: (item: Product) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const { page, busy, problem, load } = usePages<Product>(
    request,
    prefix + "/products?q=" + encodeURIComponent(query),
  );
  return (
    <Card spacing="compact">
      <Heading>Published products</Heading>
      <Field
        label="Product name"
        value={text}
        maxLength={100}
        onChangeText={setText}
        onSubmitEditing={() => setQuery(text.trim())}
        returnKeyType="search"
      />
      <Row>
        <Button
          title="Search"
          icon="search-outline"
          onPress={() => setQuery(text.trim())}
        />
        <Button title="Close search" variant="outline" onPress={onClose} />
      </Row>
      <ProblemNotice problem={problem} />
      {!page && busy && <Skeleton />}
      {page?.items.length === 0 && (
        <Label>
          {query
            ? "No products match this search."
            : "Publish a product in Studio to add it here."}
        </Label>
      )}
      {page?.items.length === 0 && !!query && (
        <Button
          title="Clear search"
          variant="outline"
          onPress={() => {
            setText("");
            setQuery("");
          }}
        />
      )}
      {page?.items.map((product) => {
        const added = items.some(({ product_id }) => product_id === product.id);
        return (
          <Row key={product.id}>
            {!!thumb(product.image_key)&&<View style={{width:58}}><Photo key={product.id} name={thumb(product.image_key)!} aspectRatio={1} fit="contain" label={product.name}/></View>}
            <View style={{ flex: 1 }}>
              <Label strong>{product.name}</Label>
              {!product.available && <Label meta>Out of stock</Label>}
            </View>
            <Button
              title={added ? "Added" : "Add"}
              variant="outline"
              disabled={added || items.length >= maxItems}
              accessibilityLabel={"Add " + product.name}
              onPress={() => onAdd(product)}
            />
          </Row>
        );
      })}
      {!!page?.next && (
        <Button
          title="Load more products"
          variant="outline"
          disabled={busy}
          onPress={() => void load(page.next ?? undefined)}
        />
      )}
    </Card>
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
            {items.map((item, index) => (
              <Hotspot
                key={item.product_id}
                item={item}
                index={index}
                active={selected === item.product_id}
                width={size.width}
                height={size.height}
                onSelect={() => onSelect(item.product_id)}
                onMove={onMove && ((point) => onMove(item.product_id, point))}
              />
            ))}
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

function OutfitItem({
  item,
  index,
  total,
  selected,
  editable,
  onSelect,
  onMove,
  onRemove,
  onPhoto,
}: {
  item: Item;
  index: number;
  total: number;
  selected: boolean;
  editable: boolean;
  onSelect: () => void;
  onMove: (step: number) => void;
  onRemove: () => void;
  onPhoto: (key: string | null) => void;
}) {
  const [photosOpen, setPhotosOpen] = useState(false);
  return (
    <Card spacing="compact">
      <Row>
        <View style={{ width: 56 }}>
          <Thumbnail item={item} />
        </View>
        <View style={{ flex: 1 }}>
          <Label strong>
            {index + 1}. {item.product.name}
          </Label>
          {!item.product.available && (
            <Label meta>Unavailable to customers</Label>
          )}
        </View>
      </Row>
      {editable && (
        <>
          <Button
            title={selected ? "Hotspot selected" : "Select hotspot"}
            selected={selected}
            variant="secondary"
            accessibilityLabel={"Select hotspot for " + item.product.name}
            onPress={onSelect}
          />
          <Button
            title={photosOpen ? "Hide thumbnail choices" : "Choose thumbnail"}
            variant="outline"
            onPress={() => setPhotosOpen(!photosOpen)}
          />
          {photosOpen && (
            <>
              <Button
                title="Use primary product photo"
                variant="outline"
                selected={!item.photo_key}
                onPress={() => onPhoto(null)}
              />
              {(item.product.photo_keys ?? []).map((key, photoIndex) => (
                <Row key={key}>
                  <View style={{ width: 56 }}>
                    <Thumbnail item={{ ...item, photo_key: key }} />
                  </View>
                  <Button
                    title={"Photo " + (photoIndex + 1)}
                    variant="outline"
                    selected={item.photo_key === key}
                    accessibilityLabel={
                      "Choose photo " +
                      (photoIndex + 1) +
                      " for " +
                      item.product.name
                    }
                    onPress={() => onPhoto(key)}
                  />
                </Row>
              ))}
            </>
          )}
          <Row>
            <Button
              title="Move up"
              variant="outline"
              disabled={index === 0}
              accessibilityLabel={"Move " + item.product.name + " up"}
              onPress={() => onMove(-1)}
            />
            <Button
              title="Move down"
              variant="outline"
              disabled={index === total - 1}
              accessibilityLabel={"Move " + item.product.name + " down"}
              onPress={() => onMove(1)}
            />
          </Row>
          <Button
            title="Remove product"
            variant="outline"
            accessibilityLabel={"Remove " + item.product.name}
            onPress={onRemove}
          />
        </>
      )}
    </Card>
  );
}

export function LiveStudioOutfits({
  request,
  onBack,
}: {
  request: Request;
  onBack: () => void;
}) {
  const [outfit, setOutfit] = useState<Detail>();
  const [draft, setDraft] = useState<Draft>();
  const [cookie, setCookie] = useState("");
  const [problem, setProblem] = useState<Problem>();
  const [busy, setBusy] = useState("");
  const [selected, setSelected] = useState<string>();
  const [picking, setPicking] = useState(false);
  const [preview, setPreview] = useState(false);
  const [notice, setNotice] = useState("");
  const createId = useRef<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const editable =
    outfit?.state === "draft" && !preview && !busy && !problem?.reload;
  const dirty =
    !!outfit &&
    !!draft &&
    (outfit.title !== draft.title ||
      JSON.stringify(itemInputs(outfit.items)) !==
        JSON.stringify(itemInputs(draft.items)));

  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );

  function resetDetail(value: Detail) {
    setOutfit(value);
    setDraft({ title: value.title, items: value.items });
    setSelected(undefined);
    setPicking(false);
  }

  async function run(
    label: string,
    work: (signal: AbortSignal) => Promise<void>,
    retry?: () => void,
  ) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(label);
    setProblem(undefined);
    setNotice("");
    try {
      await work(controller.signal);
    } catch (failure) {
      if (controller.signal.aborted) return;
      const code = failure instanceof ApiFailure ? failure.code : undefined;
      const reload =
        !!outfit &&
        failure instanceof ApiFailure &&
        (failure.outcomeUnknown ||
          [
            "trends_outfit_changed",
            "trends_outfit_not_editable",
            "trends_outfit_state_changed",
          ].includes(code ?? ""));
      setProblem({
        message:
          (code && failureCopy[code]) ||
          (reload
            ? "The outcome could not be confirmed. Load the current outfit before continuing."
            : failure instanceof ApiFailure
              ? "This action could not be completed."
              : failure instanceof Error
                ? failure.message
                : "The outfit could not be updated."),
        reload,
        retry: reload ? undefined : retry,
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
        const [data, session] = await Promise.all([
          request<Detail>(outfitsPath + "/" + id, "GET", undefined, { signal }),
          liveAuth?.getCookie(),
        ]);
        if (signal.aborted) return;
        resetDetail(data);
        setCookie(session ?? "");
        setPreview(false);
      },
      () => open(id),
    );
  }

  function create(title: string) {
    const id = (createId.current ??= Crypto.randomUUID());
    void run(
      "Creating draft",
      async (signal) => {
        const data = await request<Detail>(
          outfitsPath,
          "POST",
          { id, title },
          { signal },
        );
        if (signal.aborted) return;
        createId.current = null;
        resetDetail(data);
        setNotice("Draft created.");
      },
      () => create(title),
    );
  }

  function replacePhoto() {
    if (!outfit) return;
    void run(
      "Updating outfit photo",
      async (signal) => {
        const photo = await chooseImageUpload();
        if (!photo || signal.aborted) return;
        const [updated, session] = await Promise.all([
          request<Detail>(
            outfitsPath + "/" + outfit.id + "/photo/" + outfit.revision,
            "PUT",
            undefined,
            { upload: photo, signal },
          ),
          liveAuth?.getCookie(),
        ]);
        if (signal.aborted) return;
        setOutfit(updated);
        setCookie(session ?? "");
        setNotice("Outfit photo saved.");
      },
      replacePhoto,
    );
  }

  function save() {
    if (!draft || !outfit || !draft.title.trim()) return;
    void run(
      "Saving draft",
      async (signal) => {
        const data = await request<Detail>(
          outfitsPath + "/" + outfit.id,
          "PUT",
          {
            revision: outfit.revision,
            title: draft.title.trim(),
            items: itemInputs(draft.items),
          },
          { signal },
        );
        if (signal.aborted) return;
        resetDetail(data);
        setNotice("Draft saved.");
      },
      save,
    );
  }

  function action(name: OutfitAction) {
    if (!outfit) return;
    const copy = {
      publish: {
        title: "Publish outfit?",
        text: "Customers can see this outfit in Trends.",
        verb: "Publish",
        result: "Outfit published.",
      },
      unpublish: {
        title: "Unpublish outfit?",
        text: "Customers will stop seeing this outfit. You can keep editing its draft.",
        verb: "Unpublish",
        result: "Outfit unpublished.",
      },
      archive: {
        title: "Archive outfit?",
        text: "This removes it from Trends and prevents future editing.",
        verb: "Archive",
        result: "Outfit archived.",
      },
    }[name];
    Alert.alert(copy.title, copy.text, [
      { text: "Cancel", style: "cancel" },
      {
        text: copy.verb,
        style: name === "publish" ? "default" : "destructive",
        onPress: () => {
          void run(
            copy.verb + " outfit",
            async (signal) => {
              const data = await request<Detail>(
                outfitsPath + "/" + outfit.id + "/" + name,
                "POST",
                { revision: outfit.revision },
                { signal },
              );
              if (signal.aborted) return;
              resetDetail(data);
              setNotice(copy.result);
            },
            () => action(name),
          );
        },
      },
    ]);
  }

  function discard(title: string, next: () => void) {
    if (!dirty) {
      next();
      return;
    }
    Alert.alert(
      title,
      "Your unsaved title and product changes will be lost. The saved photo and draft will stay.",
      [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard changes", style: "destructive", onPress: next },
      ],
    );
  }

  function goBack() {
    if (active.current) return true;
    if (preview) setPreview(false);
    else if (picking) setPicking(false);
    else if (outfit)
      discard("Leave this outfit?", () => {
        setOutfit(undefined);
        setDraft(undefined);
        setProblem(undefined);
        setNotice("");
      });
    else onBack();
    return true;
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      goBack,
    );
    return () => subscription.remove();
  });

  function editItems(update: (items: Item[]) => Item[]) {
    setDraft((value) => value && { ...value, items: update(value.items) });
    setProblem(undefined);
    setNotice("");
  }

  function add(product: Product) {
    editItems((items) =>
      items.length < maxItems &&
      !items.some(({ product_id }) => product_id === product.id)
        ? [
            ...items,
            {
              product_id: product.id,
              product,
              photo_key: null,
              x: 0.45 + 0.05 * items.length,
              y: 0.5,
            },
          ]
        : items,
    );
    setSelected(product.id);
  }

  const currentItem = draft?.items.find(
    ({ product_id }) => product_id === selected,
  );
  const publishable =
    !!outfit?.photo &&
    !!draft &&
    draft.items.length >= 2 &&
    draft.items.every(({ product }) => product.available);
  return (
    <>
      <Row>
        <Button
          title={
            preview
              ? "Back to editor"
              : outfit
                ? "All outfits"
                : "Back to creation"
          }
          icon="arrow-back-outline"
          variant="outline"
          disabled={!!busy}
          onPress={goBack}
        />
        <View style={{ flex: 1 }}>
          <Heading>{preview ? "Mobile preview" : "Outfits"}</Heading>
        </View>
      </Row>
      <ProblemNotice
        problem={problem}
        reload={
          outfit
            ? () => discard("Load the current outfit?", () => open(outfit.id))
            : undefined
        }
      />
      {!!busy && (
        <View accessibilityRole="progressbar" accessibilityLabel={busy}>
          <Label meta>{busy}…</Label>
        </View>
      )}
      {!!notice && (
        <View accessibilityLiveRegion="polite">
          <Label strong>{notice}</Label>
        </View>
      )}
      {!outfit || !draft ? (
        <DraftList
          request={request}
          busy={!!busy}
          onCreate={create}
          onOpen={open}
        />
      ) : (
        <>
          <Card spacing="compact">
            {editable ? (
              <Field
                label="Outfit title"
                value={draft.title}
                maxLength={100}
                onChangeText={(title) => {
                  setDraft({ ...draft, title });
                  setNotice("");
                }}
              />
            ) : (
              <Heading>{draft.title}</Heading>
            )}
            {!preview && (
              <WorkspaceStatus
                label={statusLabels[outfit.state]}
                tone={outfit.state === "published" ? "active" : "neutral"}
              />
            )}
            {outfit.photo && (
              <EditorialPhoto
                key={outfit.photo.url}
                photo={outfit.photo}
                cookie={cookie}
                items={draft.items}
                selected={selected}
                onSelect={setSelected}
                onMove={
                  editable
                    ? (id, point) => {
                        editItems((items) =>
                          items.map((item) =>
                            item.product_id === id
                              ? { ...item, ...point }
                              : item,
                          ),
                        );
                      }
                    : undefined
                }
              />
            )}
            {editable && (
              <>
                <Button
                  title={
                    outfit.photo
                      ? "Replace editorial photo"
                      : "Upload editorial photo"
                  }
                  icon="camera-outline"
                  variant="outline"
                  onPress={replacePhoto}
                />
                {outfit.photo && (
                  <Label meta>
                    {currentItem
                      ? "Tap the photo to place " +
                        currentItem.product.name +
                        ", or drag its numbered hotspot."
                      : "Select a product to place its hotspot. Drag a numbered hotspot to reposition it."}
                  </Label>
                )}
              </>
            )}
            {!preview && outfit.photo && (
              <Button
                title="Preview on mobile"
                icon="eye-outline"
                variant="outline"
                disabled={!!busy}
                onPress={() => {
                  setPreview(true);
                  setSelected(undefined);
                }}
              />
            )}
          </Card>
          {preview && draft.items.length > 0 && (
            <Card spacing="compact">
              <Heading>Complete the look</Heading>
              {currentItem && <Label strong>{currentItem.product.name}</Label>}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {draft.items.map((item) => (
                  <Pressable
                    key={item.product_id}
                    accessibilityRole="button"
                    accessibilityLabel={item.product.name}
                    onPress={() => setSelected(item.product_id)}
                    style={{ width: "30%", gap: 4 }}
                  >
                    <Thumbnail item={item} preview />
                    <Label>{item.product.name}</Label>
                  </Pressable>
                ))}
              </View>
            </Card>
          )}
          {!preview && (
            <>
              <Row>
                <View style={{ flex: 1 }}>
                  <Heading>Outfit products</Heading>
                  <Label meta>{draft.items.length+" of "+maxItems+" selected"}</Label>
                </View>
                {editable && (
                  <Button
                    title="Add product"
                    icon="add-outline"
                    onPress={() => setPicking(true)}
                    disabled={draft.items.length >= maxItems || picking}
                  />
                )}
              </Row>
              {draft.items.length === 0 && (
                <Label meta>
                  Add two to six published products to build the look.
                </Label>
              )}
              {editable && picking && (
                <ProductPicker
                  request={request}
                  items={draft.items}
                  onAdd={add}
                  onClose={() => setPicking(false)}
                />
              )}
              {draft.items.map((item, index) => (
                <OutfitItem
                  key={item.product_id}
                  item={item}
                  index={index}
                  total={draft.items.length}
                  editable={editable}
                  selected={selected === item.product_id}
                  onSelect={() => setSelected(item.product_id)}
                  onMove={(step) =>
                    editItems((items) => {
                      const next = [...items];
                      [next[index], next[index + step]] = [
                        next[index + step],
                        next[index],
                      ];
                      return next;
                    })
                  }
                  onRemove={() => {
                    if (selected === item.product_id) setSelected(undefined);
                    editItems((items) =>
                      items.filter(
                        ({ product_id }) => product_id !== item.product_id,
                      ),
                    );
                  }}
                  onPhoto={(key) =>
                    editItems((items) =>
                      items.map((entry) =>
                        entry.product_id === item.product_id
                          ? { ...entry, photo_key: key }
                          : entry,
                      ),
                    )
                  }
                />
              ))}
              {outfit.state !== "archived" && (
                <Card spacing="compact">
                  <Heading>Publication</Heading>
                  {outfit.state === "draft" ? (
                    <>
                      <Button
                        title="Save draft"
                        disabled={
                          !!busy ||
                          !!problem?.reload ||
                          !dirty ||
                          !draft.title.trim()
                        }
                        onPress={save}
                      />
                      <Button
                        title="Publish outfit"
                        variant="outline"
                        disabled={
                          !!busy || !!problem?.reload || dirty || !publishable
                        }
                        onPress={() => action("publish")}
                      />
                      {(!publishable || dirty) && (
                        <Label meta>
                          {dirty
                            ? "Save changes before publishing."
                            : "An editorial photo and at least two in-stock products are required to publish."}
                        </Label>
                      )}
                    </>
                  ) : (
                    <Button
                      title="Unpublish outfit"
                      variant="outline"
                      disabled={!!busy || !!problem?.reload}
                      onPress={() => action("unpublish")}
                    />
                  )}
                  <Button
                    title="Archive outfit"
                    variant="outline"
                    disabled={!!busy || !!problem?.reload || dirty}
                    onPress={() => action("archive")}
                  />
                </Card>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
