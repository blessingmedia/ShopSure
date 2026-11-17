import React, { useState, useRef } from "react";
import {
  Modal,
  ScrollView,
  View,
  Pressable,
  Text,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { addLine } from "@shopsure/core/domain/commerce.js";
import {
  basket,
  setBasket,
  toggleWish,
  owner,
} from "@shopsure/core/demo/native.js";
import { useDemo } from "../../src/state";
import {
  Screen,
  Heading,
  Label,
  Button,
  Field,
  Row,
  Photo,
  Notice,
  Empty,
  money,
  useTokens,
} from "../../src/ui";
import { assets } from "../../src/assets";
import { ZoomPhoto } from "../../src/zoom";
import { IconAction } from "../../src/catalog";
import { canShop, customerAction } from "../../src/customer-access";
import { eligibleForPreview } from "../../src/try-on-service";
export default function ProductDetail() {
  const gallery = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const saving = useRef(false);
  const [unit, setUnit] = useState<"cm" | "in">("cm");
  const {
      id,
      edit,
      size: restoredSize,
      color: restoredColor,
    } = useLocalSearchParams<{
      id: string;
      edit?: string;
      size?: string;
      color?: string;
    }>(),
    { state, mutate, busy } = useDemo();
  const p = state?.catalog.find((p) => p.id === id && p.status === "Published");
  const existing =
    state && edit ? basket(state).find((l: any) => l.sku === edit) : null;
  const [size, setSize] = useState(
      existing?.size ||
        restoredSize ||
        (p?.sizes[0] === "One Size" ? "One Size" : ""),
    ),
    [color, setColor] = useState(
      existing?.color ||
        restoredColor ||
        (p?.colors.length === 1 ? p.colors[0].name : ""),
    ),
    [error, setError] = useState(""),
    [guide, setGuide] = useState(false),
    [zoom, setZoom] = useState<string | null>(null),
    [added, setAdded] = useState(false);
  const [page, setPage] = useState(0);
  const galleryWidth = useWindowDimensions().width - 40;
  const t = useTokens();
  if (!p || !state)
    return (
      <Screen title="Product">
        <Empty title="This listing is unavailable" />
      </Screen>
    );
  const selected = p.variants.find((v) => v.size === size && v.color === color);
  const retailerName =
    state.stores[p.sellerId]?.name || p.seller || "ShopSure retailer";
  const photos: string[] = p.colorImages?.[color] || p.gallery;
  const measurement = (value: string) =>
    unit === "in" && /\b(cm|mm)\b/.test(value)
      ? value
          .replace(/\d+(?:\.\d+)?/g, (number) =>
            (Number(number) / (/\bmm\b/.test(value) ? 25.4 : 2.54)).toFixed(1),
          )
          .replace(/\b(cm|mm)\b/g, "in")
      : value;
  const add = async () => {
    if (saving.current || (edit && added)) return;
    saving.current = true;
    try {
      setError("");
      await mutate((s) => {
        const current = s.catalog.find(
          (item) => item.id === p.id && item.status === "Published",
        );
        if (!current) throw Error("This listing is no longer available.");
        const original = edit
          ? basket(s).find((line: any) => line.sku === edit)
          : null;
        if (edit && !original)
          throw Error("This bag item changed. Reopen it from your bag.");
        return setBasket(
          s,
          addLine(
            edit
              ? basket(s).filter((line: any) => line.sku !== edit)
              : basket(s),
            current,
            { size, color },
            original?.qty || 1,
          ),
        );
      });
      setAdded(true);
      if (edit) router.dismissTo("/(tabs)/bag");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      saving.current = false;
    }
  };
  return (
    <Screen
      title={p.name}
      header={
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 12,
            gap: 8,
          }}
        >
          <IconAction
            name="arrow-back"
            label="Go back"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(tabs)")
            }
          />
          <Image
            source={assets["shopsure_logo_transparent_background.png"]}
            contentFit="contain"
            style={{ width: 132, height: 52 }}
          />
          <View style={{ flex: 1 }} />
          <IconAction
            name="bag-handle-outline"
            label="Open bag"
            onPress={() => router.push("/(tabs)/bag")}
          />
        </View>
      }
      footer={
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <View style={{ gap: 2 }}>
              <Label meta>{edit ? "Update selection" : "Price"}</Label>
              <Label strong>{money(p.priceCents)}</Label>
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title={busy ? "Saving…" : edit ? "Update bag" : "Add to Bag"}
                disabled={busy || Boolean(edit && added)}
                onPress={() => void add()}
              />
            </View>
          </View>
          {added && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View Bag"
              onPress={() => router.push("/(tabs)/bag")}
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <Label>Saved to your bag.</Label>
              <Label strong>View Bag →</Label>
            </Pressable>
          )}
        </>
      }
    >
      <View style={{ gap: 8 }}>
        <ScrollView
          ref={gallery}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) =>
            setPage(Math.round(e.nativeEvent.contentOffset.x / galleryWidth))
          }
        >
          {photos.map((name: string, i: number) => (
            <Pressable
              key={`${name}-${i}`}
              accessibilityRole="button"
              accessibilityLabel="Zoom product photograph"
              onPress={() => setZoom(name)}
              style={{ width: galleryWidth }}
            >
              <Photo
                name={name}
                height={Math.min(galleryWidth * 0.8, 300)}
                fit="contain"
                label={`${p.name}, photograph ${i + 1}`}
              />
            </Pressable>
          ))}
        </ScrollView>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Label meta>
            {page + 1} / {photos.length} · Swipe to explore
          </Label>
          <Label meta>Tap to zoom</Label>
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Heading>{p.name}</Heading>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Visit ${retailerName}`}
          onPress={() =>
            router.push({
              pathname: "/store",
              params: { sellerId: p.sellerId },
            })
          }
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Label meta>{retailerName} →</Label>
        </Pressable>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Label strong>{money(p.priceCents)}</Label>
          {p.originalCents && (
            <Text
              style={{
                fontSize: 14,
                color: t.muted,
                textDecorationLine: "line-through",
              }}
            >
              {money(p.originalCents)}
            </Text>
          )}
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Label strong>Select size · required</Label>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Size guide"
            onPress={() => setGuide(true)}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                fontFamily: "Inter-SemiBold",
                color: t.primary,
              }}
            >
              Size guide
            </Text>
          </Pressable>
        </View>
        <Row>
          {p.sizes.map((v: string) => (
            <Button
              key={v}
              title={v}
              selected={v === size}
              accessibilityLabel={
                p.variants.some(
                  (variant) =>
                    variant.size === v &&
                    (!color || variant.color === color) &&
                    variant.stock > 0 &&
                    !variant.stockHold,
                )
                  ? v
                  : `${v} · unavailable`
              }
              disabled={
                !p.variants.some(
                  (variant) =>
                    variant.size === v &&
                    (!color || variant.color === color) &&
                    variant.stock > 0 &&
                    !variant.stockHold,
                )
              }
              variant={v === size ? "primary" : "secondary"}
              onPress={() => {
                setSize(v);
                setAdded(false);
              }}
            />
          ))}
        </Row>
      </View>
      <View style={{ gap: 12 }}>
        <Label strong>Select color · required</Label>
        <Row>
          {p.colors.map((v) => (
            <Button
              key={v.name}
              title={v.name}
              selected={v.name === color}
              variant={v.name === color ? "primary" : "secondary"}
              onPress={() => {
                setColor(v.name);
                setPage(0);
                gallery.current?.scrollTo({ x: 0, animated: false });
                setAdded(false);
              }}
            />
          ))}
        </Row>
      </View>
      {selected && (
        <Label>
          {selected.stockHold
            ? "Unavailable"
            : `${selected.stock} available in this variant`}
        </Label>
      )}
      {error && <Notice message={error} retry={() => void add()} />}
      <Button
        title={
          (state.wishlists[owner(state)] || []).includes(p.id)
            ? "Remove from wishlist"
            : "Save to wishlist"
        }
        variant="secondary"
        onPress={() => {
          if (!canShop(state))
            customerAction(state, {
              next: "save-wishlist",
              productId: p.id,
              size,
              color,
              edit,
            });
          else
            void mutate((s) => toggleWish(s, p.id)).catch((e) =>
              setError(e.message),
            );
        }}
      />
      {eligibleForPreview(p) && (
        <View style={{ gap: 8 }}>
          <Button
            title="Try It On Me"
            variant="secondary"
            onPress={() =>
              customerAction(state, {
                next: "try-on",
                productId: p.id,
                size,
                color,
                edit,
              })
            }
          />
          <Label meta>Local demo style-board preview · no AI fitting.</Label>
        </View>
      )}
      <View style={{ gap: 12 }}>
        <Label strong>Product details</Label>
        <Label>{p.description}</Label>
        {p.material && <Label meta>{p.material}</Label>}
        {p.care && <Label meta>{p.care}</Label>}
        <Label meta>
          Ships from {p.origin}. Delivery is quoted at checkout using configured
          pilot road distances. Demo purchase only.
        </Label>
      </View>
      <Modal
        visible={guide}
        animationType="none"
        onRequestClose={() => setGuide(false)}
      >
        <Screen title="Size guide" back={false}>
          <Row>
            <Button
              title="cm"
              variant={unit === "cm" ? "primary" : "secondary"}
              onPress={() => setUnit("cm")}
            />
            <Button
              title="in"
              variant={unit === "in" ? "primary" : "secondary"}
              onPress={() => setUnit("in")}
            />
          </Row>
          <Label>
            {p.fit ||
              "Illustrative sizing only. Check garment measurements before choosing."}
          </Label>
          {p.sizeChart?.map((r: any) => (
            <Label key={r.size}>
              {r.size} · UK {r.uk} · EU {r.eu} · {measurement(r.measurement)}
            </Label>
          ))}
          {p.measurements && <Label>{measurement(p.measurements)}</Label>}
          {!p.sizeChart?.length && !p.measurements && (
            <Label>
              No product measurements have been supplied. Ask the retailer
              before choosing.
            </Label>
          )}
          <Button title="Done" onPress={() => setGuide(false)} />
        </Screen>
      </Modal>
      <Modal visible={!!zoom} onRequestClose={() => setZoom(null)}>
        <GestureHandlerRootView
          unstable_forceActive
          style={{ flex: 1, backgroundColor: t.background }}
        >
          <SafeAreaView
            edges={["top", "bottom", "left", "right"]}
            style={{ flex: 1, padding: 16, gap: 12 }}
          >
            <Button title="Close image" onPress={() => setZoom(null)} />
            {zoom && <ZoomPhoto name={zoom} />}
          </SafeAreaView>
        </GestureHandlerRootView>
      </Modal>
    </Screen>
  );
}
