import React, { useState } from "react";
import {
  Modal,
  ScrollView,
  View,
  Pressable,
  Text,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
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
export default function ProductDetail() {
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
  const add = async () => {
    try {
      setError("");
      await mutate((s) =>
        setBasket(
          s,
          addLine(
            edit ? basket(s).filter((l: any) => l.sku !== edit) : basket(s),
            p,
            { size, color },
            existing?.qty || 1,
          ),
        ),
      );
      setAdded(true);
    } catch (e) {
      setError((e as Error).message);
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
                disabled={busy}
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
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) =>
            setPage(Math.round(e.nativeEvent.contentOffset.x / galleryWidth))
          }
        >
          {p.gallery.map((name: string, i: number) => (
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
            {page + 1} / {p.gallery.length} · Swipe to explore
          </Label>
          <Label meta>Tap to zoom</Label>
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Heading>{p.name}</Heading>
        <Label meta>{p.seller || "ShopSure retailer"}</Label>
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
            <Text style={{ fontSize: 14, fontWeight: "600", color: t.primary }}>
              Size guide
            </Text>
          </Pressable>
        </View>
        <Row>
          {p.sizes.map((v: string) => (
            <Button
              key={v}
              title={v}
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
              variant={v.name === color ? "primary" : "secondary"}
              onPress={() => {
                setColor(v.name);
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
        animationType="slide"
        onRequestClose={() => setGuide(false)}
      >
        <Screen title="Size guide" back={false}>
          <Label>
            {p.fit ||
              "Illustrative sizing only. Check garment measurements before choosing."}
          </Label>
          {p.sizeChart?.map((r: any) => (
            <Label key={r.size}>
              {r.size} · UK {r.uk} · EU {r.eu} · {r.measurement}
            </Label>
          ))}
          {p.measurements && <Label>{p.measurements}</Label>}
          <Button title="Done" onPress={() => setGuide(false)} />
        </Screen>
      </Modal>
      <Modal visible={!!zoom} onRequestClose={() => setZoom(null)}>
        <View
          style={{ flex: 1, backgroundColor: t.background, paddingTop: 50 }}
        >
          <Button title="Close image" onPress={() => setZoom(null)} />
          {zoom && <ZoomPhoto name={zoom} />}
        </View>
      </Modal>
    </Screen>
  );
}
