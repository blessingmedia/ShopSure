import {discountLabel} from "./discovery-order";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "./motion";
import { apiOrigin } from "./live-api";
import { useTokens } from "./ui";
import type { LiveProduct } from "./live-shop";

export type TrendProduct = LiveProduct & {
  blurhash?: string;
  image_url?: string;
  width?: number;
  height?: number;
  tags?: string[];
  previous_minor?: number;
};
export type TrendLook = {
  curator_name?:string;
  id: string;
  title: string;
  image_url: string;
  width: number;
  height: number;
  items: { product: TrendProduct; x: number; y: number }[];
};
type IconName = React.ComponentProps<typeof Ionicons>["name"];

export function trendPrice(money: (minor: number) => string, minor: number) {
  const value = money(minor);
  return value.startsWith("US$") && minor % 100 === 0
    ? value.replace(/\.00$/, "")
    : value;
}

export function trendPhoto(product: TrendProduct) {
  const key = product.image_key || product.photo_keys?.[0];
  try {
    const uri =
      product.image_url ||
      (key ? "/media/" + encodeURIComponent(key) + "/thumb" : null);
    return uri && apiOrigin ? new URL(uri, apiOrigin).href : undefined;
  } catch {
    return undefined;
  }
}

export function trendAspect(product: TrendProduct) {
  if (product.width && product.height)
    return Math.min(2.1, Math.max(0.48, product.width / product.height));
  if (product.category === "Bags") return 1.1;
  if (product.category === "Shoes" || product.category === "Accessories")
    return 1.5;
  return 0.74;
}

export const trendStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  title: {
    fontFamily: "Inter-Bold",
    fontWeight: "700",
    fontSize: 25,
    letterSpacing: -1.15,
  },
  heading: {
    fontFamily: "Inter-Bold",
    fontWeight: "700",
    fontSize: 20,
    letterSpacing: -0.6,
  },
  body: { fontFamily: "Inter-Regular", fontSize: 14, lineHeight: 19 },
  strong: {
    fontFamily: "Inter-SemiBold",
    fontWeight: "600",
    fontSize: 14,
    lineHeight: 19,
  },
  price: {
    fontFamily: "Inter-Bold",
    fontWeight: "700",
    fontSize: 14,
    lineHeight: 17,
    fontVariant: ["tabular-nums"],
  },
  iconButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  tileName: { fontFamily: "Inter-Regular", fontSize: 12, lineHeight: 15 },
  control: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
  },
  image: { width: "100%", height: "100%" },
  photoFrame: { borderRadius: 10, overflow: "hidden", width: "100%" },
});

export function TrendIcon({
  icon,
  label,
  action,
  selected,
  size = 24,
  disabled,
  style,
  hitSlop,
}: {
  icon: IconName;
  label: string;
  action: () => void;
  selected?: boolean;
  size?: number;
  disabled?: boolean;
  style?: React.ComponentProps<typeof Pressable>["style"];
  hitSlop?: number;
}) {
  const t = useTokens();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={action}
      hitSlop={hitSlop}
      style={({ pressed }) => [
        trendStyles.iconButton,
        { opacity: disabled ? 0.45 : pressed ? 0.6 : 1 },
        typeof style === "function" ? style({ pressed }) : style,
      ]}
    >
      <Ionicons
        name={icon}
        size={size}
        color={selected ? t.primary : t.foreground}
      />
    </Pressable>
  );
}

export function TrendPhoto({
  blurhash,
  uri,
  label,
  priority = "normal",
  contain = false,
  position = "center",
}: {
  uri?: string;
  blurhash?: string;
  label: string;
  priority?: "normal" | "high";
  contain?: boolean;
  position?: "center" | "top";
}) {
  const t = useTokens();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [uri]);
  return uri && !failed ? (
    <Image
      source={{ uri }}
      accessibilityLabel={label}
      placeholder={blurhash ? { blurhash } : undefined}
      recyclingKey={uri}
      priority={priority}
      cachePolicy={uri.includes("/trends/outfits/")?"none":"memory-disk"}
      contentFit={contain ? "contain" : "cover"}
      contentPosition={position}
      style={trendStyles.image}
      onError={() => setFailed(true)}
    />
  ) : (
    <View
      accessibilityRole="image"
      accessibilityLabel={label + ", photo unavailable"}
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: t.accent,
      }}
    >
      <Ionicons name="image-outline" size={25} color={t.muted} />
    </View>
  );
}

export function TrendTile({
  product,
  money,
  open,
  actions,
  toggleSaved,
  saved,
  saveDisabled,
  featured,
  small = false,
}: {
  product: TrendProduct;
  money: (minor: number) => string;
  open: (product: TrendProduct) => void;
  actions: (product: TrendProduct) => void;
  toggleSaved?: (product: TrendProduct) => void;
  saved?: boolean;
  saveDisabled?: boolean;
  featured?: boolean;
  small?: boolean;
}) {
  const t = useTokens();
  return (
    <View style={{ gap: 3 }}>
      <View
        style={[
          trendStyles.photoFrame,
          {
            aspectRatio: small ? 1.06 : trendAspect(product),
            backgroundColor: t.accent,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"View " + product.name}
          accessibilityHint={money(product.price_minor)}
          onPress={() => open(product)}
          onLongPress={() => actions(product)}
          style={{ flex: 1 }}
        >
          <TrendPhoto
            uri={trendPhoto(product)}
            blurhash={product.blurhash}
            label={product.name}
            priority={featured ? "high" : "normal"}
          />
        </Pressable>
        {toggleSaved && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={(saved ? "Unsave " : "Save ") + product.name}
            accessibilityState={{ selected: !!saved, disabled: saveDisabled }}
            disabled={saveDisabled}
            onPress={() => toggleSaved(product)}
            style={({ pressed }) => [
              trendStyles.iconButton,
              {
                position: "absolute",
                top: 2,
                right: 2,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: t.card,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons
                name={saved ? "heart" : "heart-outline"}
                size={19}
                color={saved ? t.primary : t.foreground}
              />
            </View>
          </Pressable>
        )}
      </View>
      <View style={{ paddingHorizontal: 5, minHeight: 34 }}>
        <View style={trendStyles.row}>
          <Text style={[trendStyles.price, { color: t.foreground, flex: 1 }]}>
            {trendPrice(money, product.price_minor)}
          </Text>
          <TrendIcon
            icon="ellipsis-horizontal"
            label={"Actions for " + product.name}
            action={() => actions(product)}
            size={16}
            style={{ minHeight: 19, minWidth: 24 }}
            hitSlop={10}
          />
        </View>
        {!!discountLabel(product)&&<Text style={[trendStyles.strong,{color:t.primary}]}>{discountLabel(product)}</Text>}
        {!!product.previous_minor &&
          product.previous_minor > product.price_minor && (
            <Text
              accessibilityLabel={`Previous price ${money(product.previous_minor)}`}
              style={[
                trendStyles.tileName,
                { color: t.muted, textDecorationLine: "line-through" },
              ]}
            >
              {trendPrice(money, product.previous_minor)}
            </Text>
          )}
        <Text
          numberOfLines={2}
          style={[trendStyles.tileName, { color: t.foreground }]}
        >
          {product.name}
        </Text>
      </View>
    </View>
  );
}

export function TrendOutfit({
  look,
  saved,
  toggle,
  actions,
  open,
  shopLook,
  money,
}: {
  look: TrendLook;
  saved: boolean;
  toggle: () => void;
  actions: (product: TrendProduct) => void;
  open: (product: TrendProduct) => void;
  shopLook: () => void;
  money: (minor: number) => string;
}) {
  const t = useTokens();
  const uri = apiOrigin ? new URL(look.image_url, apiOrigin).href : undefined;
  return (
    <View style={{ gap: 7 }}>
      <View
        style={[
          trendStyles.row,
          { justifyContent: "space-between", paddingHorizontal: 5, gap: 8 },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose pieces for this look"
          onPress={shopLook}
          style={{ minHeight: 44, justifyContent: "center", flexShrink: 1 }}
        >
          <Text
            accessibilityRole="header"
            style={[trendStyles.heading, { color: t.foreground }]}
          >
            {look.title}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: saved }}
          accessibilityLabel={saved ? "Unsave look" : "Save look"}
          onPress={toggle}
          style={[trendStyles.control, { paddingHorizontal: 4 }]}
        >
          <Ionicons
            name={saved ? "heart" : "heart-outline"}
            size={20}
            color={t.primary}
          />
          <Text style={[trendStyles.strong, { color: t.primary }]}>
            {saved ? "Saved" : "Save look"}
          </Text>
        </Pressable>
      </View>
      <View
        style={[
          trendStyles.photoFrame,
          { aspectRatio: look.width / look.height, backgroundColor: t.accent },
        ]}
      >
        <TrendPhoto uri={uri} label={look.title} contain />
        {look.items.map(({ product, x, y }) => (
          <Pressable
            key={product.id}
            accessibilityRole="button"
            accessibilityLabel={"Shop " + product.name}
            onPress={() => actions(product)}
            style={[
              trendStyles.iconButton,
              {
                position: "absolute",
                left: `${x * 100}%`,
                top: `${y * 100}%`,
                transform: [{ translateX: -22 }, { translateY: -22 }],
              },
            ]}
          >
            <View
              style={{
                borderWidth: 1.5,
                borderColor: t.onPhoto,
                width: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: t.overlay,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: t.onPhoto,
                }}
              />
            </View>
          </Pressable>
        ))}
      </View>
      {!!look.curator_name&&<Text style={[trendStyles.body,{color:t.muted}]}>Curated by {look.curator_name}</Text>}
      <Pressable accessibilityRole="button" onPress={shopLook} style={{minHeight:48,alignItems:"center",justifyContent:"center",backgroundColor:t.accent,borderRadius:10}}><Text style={[trendStyles.strong,{color:t.primary}]}>Shop the look · {money(look.items.reduce((n,i)=>n+i.product.price_minor,0))}</Text></Pressable>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {look.items.map(({ product }) => (
          <View key={product.id} style={{ flex: 1, minWidth: 0 }}>
            <TrendTile
              product={product}
              money={money}
              open={open}
              actions={actions}
              small
            />
          </View>
        ))}
      </View>
    </View>
  );
}

export function TrendSheet({
  title,
  close,
  children,
  summary,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  summary?: React.ReactNode;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const y = useRef(new Animated.Value(reduced ? 0 : 48)).current;
  useEffect(() => {
    Animated.timing(y, {
      toValue: 0,
      duration: reduced ? 0 : 225,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [reduced, y]);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          g.dy > 5 && Math.abs(g.dx) < g.dy,
        onPanResponderMove: (_, g) => {
          if (!reduced) y.setValue(Math.max(0, g.dy));
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > 60 || g.vy > 0.8) close();
          else
            Animated.timing(y, {
              toValue: 0,
              duration: reduced ? 0 : 140,
              useNativeDriver: true,
            }).start();
        },
        onPanResponderTerminate: () => y.setValue(0),
      }),
    [close, reduced, y],
  );
  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
      animationType="none"
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss sheet"
          onPress={close}
          style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay }]}
        />
        <Animated.View
          accessibilityViewIsModal
          style={{
            backgroundColor: t.card,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            paddingBottom: Math.max(14, insets.bottom),
            maxHeight: height * 0.9,
            transform: [{ translateY: y }],
          }}
        >
          <View
            {...pan.panHandlers}
            style={{
              height: 27,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              accessible={false}
              style={{
                width: 42,
                height: 4,
                borderRadius: 3,
                backgroundColor: t.muted,
                opacity: 0.62,
              }}
            />
          </View>
          <View
            style={[
              trendStyles.row,
              { paddingHorizontal: 15, alignItems: "flex-start", gap: 8 },
            ]}
          >
            <View style={{ flex: 1 }}>
              {summary || (
                <Text
                  accessibilityRole="header"
                  style={[trendStyles.heading, { color: t.foreground }]}
                >
                  {title}
                </Text>
              )}
            </View>
            <TrendIcon icon="close" label="Close" action={close} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 15,
              paddingTop: 8,
              gap: 7,
            }}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

export function TrendSheetAction({
  label,
  icon,
  action,
}: {
  label: string;
  icon: IconName;
  action: () => void;
}) {
  const t = useTokens();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={action}
      style={({ pressed }) => [
        trendStyles.row,
        {
          minHeight: 42,
          gap: 13,
          paddingHorizontal: 5,
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={23} color={t.foreground} />
      <Text style={[trendStyles.body, { color: t.foreground, fontSize: 15 }]}>
        {label}
      </Text>
    </Pressable>
  );
}
