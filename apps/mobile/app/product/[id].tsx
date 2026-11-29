import { apiOrigin } from "../../src/live-api";
import { LiveProductDetail } from "../../src/live-screens";
import { BrandLogo } from "../../src/ui";
import React, { useState, useRef } from "react";
import {
  Modal,
  ScrollView,
  useWindowDimensions,
  View,
  Pressable,
  Text,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Ionicons from "@expo/vector-icons/Ionicons";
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
  Label,
  Button,
  Row,
  Notice,
  Empty,
  useMoney,
  useTokens,
} from "../../src/ui";
import { ZoomPhoto } from "../../src/zoom";
import { IconAction } from "../../src/catalog";
import { canShop, customerAction } from "../../src/customer-access";
import { eligibleForPreview } from "../../src/try-on-service";
import { DetailGallery, ProductDescription } from "../../src/product-presentation";
export default function Page() {
  return apiOrigin ? <LiveProductDetail /> : <ProductDetail />;
}
function ProductDetail() {
  const { money } = useMoney();
  const saving = useRef(false);
  const retry = useRef<(() => void) | undefined>(undefined);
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
  const [galleryRevision, setGalleryRevision] = useState(0);
  const t = useTokens();
  const {width:viewport}=useWindowDimensions();
  if (!p || !state)
    return (
      <Screen title="Product">
        <Empty title="This listing is unavailable" />
      </Screen>
    );
  const stackOptions=p.colors.length>3 || Math.max(80,p.colors.length*48)+12+p.sizes.reduce((sum,value)=>sum+Math.max(48,value.length*9+26)+4,0)>viewport-32;
  const selected = p.variants.find((v) => v.size === size && v.color === color);
  const colorPhotos = p.colorImages?.[color];
  const photos: string[] = colorPhotos?.length ? colorPhotos : p.gallery;
  const count = basket(state).reduce((sum: number, line: {qty:number}) => sum + line.qty, 0);
  const available = p.variants.some(v => v.stock > 0 && !v.stockHold);
  const description = [p.description, p.material, p.care].filter(value => value && !/\bdemo\b|\billustrative\b/i.test(value)).join("\n\n");
  const saved = (state.wishlists[owner(state)] || []).includes(p.id);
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
    retry.current = () => void add();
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
  const wish = () => {
    if (busy) return;
    setError("");
    retry.current = wish;
    if (!canShop(state))
      customerAction(state, {
        next: "save-wishlist",
        productId: p.id,
        size,
        color,
        edit,
      });
    else
      void mutate((s) => toggleWish(s, p.id)).catch((e) => setError(e.message));
  };
  return (
    <Screen
      title={p.name}
      density="compact"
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
          <BrandLogo contentFit="contain" style={{ width: 112, height: 36 }} />
          <View style={{ flex: 1 }} />
          <IconAction
            name="bag-handle-outline"
            label="Open bag"
            badgeCount={count}
            onPress={() => router.push("/(tabs)/bag")}
          />
        </View>
      }
      footer={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Button
              title={busy ? "Saving…" : edit ? "Update bag" : "Add to Bag"}
              shape="pill"
              icon="bag-handle-outline"
              disabled={busy || Boolean(edit && added)}
              onPress={() => void add()}
            />
          </View>
          <IconAction
            name={saved ? "heart" : "heart-outline"}
            label={saved ? "Remove from wishlist" : "Save to wishlist"}
            selected={saved}
            onPress={wish}
          />
        </View>
      }
    >
      <DetailGallery key={p.id + "-" + galleryRevision} photos={photos} name={p.name} available={selected ? selected.stock > 0 && !selected.stockHold : available} onZoom={setZoom} />
      <View style={{ gap: 8 }}>
        <Text
          accessibilityRole="header"
          style={{
            fontSize: 20,
            lineHeight: 26,
            fontFamily: "Inter-SemiBold",
            color: t.foreground,
          }}
        >
          {p.name}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <Text
            style={{
              fontSize: 22,
              lineHeight: 28,
              fontFamily: "Inter-Bold",
              color: t.foreground,
            }}
          >
            {money(p.priceCents)}
          </Text>
          {!!p.originalCents && (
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
          {!!p.originalCents && p.originalCents > p.priceCents && (
            <View
              style={{
                borderRadius: 12,
                backgroundColor: t.accent,
                paddingHorizontal: 8,
                paddingVertical: 4,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  lineHeight: 16,
                  fontFamily: "Inter-SemiBold",
                  color: t.primary,
                }}
              >
                {Math.round((1 - p.priceCents / p.originalCents) * 100)}% off
              </Text>
            </View>
          )}
        </View>
      </View>
      <View style={{ flexDirection: stackOptions?"column":"row", gap: 12, alignItems: stackOptions?"stretch":"flex-start" }}>
        <View
          style={{
            width: stackOptions?"100%":p.colors.length === 1 ? 80 : Math.max(96,p.colors.length*48), minWidth: 0,
            gap: 8,
          }}
        >
          <View style={{ minHeight: 44, gap: 2 }}>
            <Label strong>Color</Label>
            <Text numberOfLines={1} style={{fontSize:12,color:t.muted}}>{color || "Choose"}</Text>
          </View>
          <View style={{flexDirection:"row",flexWrap:"wrap",gap:4,paddingVertical:2}}>
            {p.colors.map((value) => (
              <Pressable
                key={value.name}
                accessibilityRole="button"
                accessibilityLabel={value.name}
                accessibilityState={{ selected: value.name === color }}
                onPress={() => {
                  setColor(value.name);
                  setGalleryRevision(value => value + 1);
                  if (!p.variants.some(v => v.color === value.name && v.size === size && v.stock > 0 && !v.stockHold)) setSize("");
                  setAdded(false);
                  setError("");
                }}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  borderWidth: 2,
                  borderColor: value.name === color ? t.primary : t.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: value.hex,
                  }}
                />
                {value.name === color && (
                  <View
                    style={{
                      position: "absolute",
                      right: -1,
                      bottom: -1,
                      width: 16,
                      height: 16,
                      borderRadius: 8,
                      backgroundColor: t.primary,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons
                      name="checkmark"
                      size={12}
                      color={t.onPrimary}
                      accessible={false}
                    />
                  </View>
                )}
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
            }}
          >
            <View style={{ minHeight: 44, gap: 2, flex: 1, minWidth: 0 }}>
              <Label strong>Size</Label>
              <Text numberOfLines={1} style={{fontSize:12,color:t.muted}}>{size || "Required"}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Size guide"
              onPress={() => setGuide(true)}
              style={{
                minHeight: 44,
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Ionicons
                name="help-circle-outline"
                size={18}
                color={t.primary}
                accessible={false}
              />
              <Text
                style={{
                  color: t.primary,
                  fontSize: 14,
                  fontFamily: "Inter-SemiBold",
                }}
              >
                Guide
              </Text>
            </Pressable>
          </View>
          <View style={{flexDirection:"row",flexWrap:"wrap",gap:4,paddingVertical:2}}>
            {p.sizes.map((value) => {
              const available = p.variants.some(
                (variant) =>
                  variant.size === value &&
                  (!color || variant.color === color) &&
                  variant.stock > 0 &&
                  !variant.stockHold,
              );
              return (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityLabel={
                    available ? value : `${value} · unavailable`
                  }
                  accessibilityState={{
                    selected: value === size,
                    disabled: !available,
                  }}
                  disabled={!available}
                  onPress={() => {
                    setSize(value);
                    setAdded(false);
                    setError("");
                  }}
                  style={{
                    minWidth: 44,
                    minHeight: 44,
                    paddingHorizontal: 12,
                    borderRadius: 22,
                    borderWidth: 1,
                    borderColor: value === size ? t.primary : t.border,
                    backgroundColor: value === size ? t.accent : t.card,
                    opacity: available ? 1 : 0.45,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      fontFamily: "Inter-SemiBold",
                      color: value === size ? t.primary : t.foreground,
                      textDecorationLine: available ? "none" : "line-through",
                    }}
                  >
                    {value}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
      {!!selected && (
        <Label meta>
          {selected.stockHold || selected.stock < 1
            ? "This option is unavailable"
            : `${selected.stock} available in this variant`}
        </Label>
      )}
      {!!error && <Notice message={error} retry={retry.current} />}
      {added && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View Bag"
          onPress={() => router.push("/(tabs)/bag")}
          style={{
            minHeight: 44,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Ionicons
            name="checkmark-circle"
            size={20}
            color={t.primary}
            accessible={false}
          />
          <Text
            style={{
              fontSize: 14,
              fontFamily: "Inter-SemiBold",
              color: t.primary,
            }}
          >
            Added to your bag · View Bag →
          </Text>
        </Pressable>
      )}
      <ProductDescription key={p.id} text={description || (p.origin ? "Ships from " + p.origin + "." : "")} />
      {eligibleForPreview(p) && (
        <View style={{ alignItems: "flex-start" }}>
          <Button title="Try It On Me" variant="secondary" shape="pill" icon="body-outline"
            onPress={() => customerAction(state, {next:"try-on",productId:p.id,size,color,edit})} />
        </View>
      )}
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
              No product measurements have been supplied.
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
            <View style={{ alignItems: "flex-end" }}>
              <IconAction
                name="close"
                label="Close image"
                onPress={() => setZoom(null)}
              />
            </View>
            {!!zoom && <ZoomPhoto name={zoom} />}
          </SafeAreaView>
        </GestureHandlerRootView>
      </Modal>
    </Screen>
  );
}
