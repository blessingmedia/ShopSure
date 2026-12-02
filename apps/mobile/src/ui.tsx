import React, { createContext, useContext, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  View,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  FlatList,
  ListRenderItem,
  useColorScheme,
  useWindowDimensions,
  TextInputProps,
} from "react-native";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { BottomTabBarHeightContext } from "expo-router/js-tabs";
import * as Clipboard from "expo-clipboard";
import { useOptionalDemo } from "./state";
import { assets } from "./assets";
import { usdMoney } from "./display-money";
import { useDisplayCurrency } from "./display-currency";
import { useReducedMotion } from "./motion";
const light = {
  scheme: "light" as const,
  background: "#f7f6f2",
  card: "#ffffff",
  foreground: "#1c2622",
  muted: "#5c6b63",
  primary: "#0a704f",
  onPrimary: "#ffffff",
  border: "#d7e0da",
  accent: "#e4efe8",
  info: "#2869ba",
  infoSurface: "#eaf3ff",
  success: "#0a704f",
  successSurface: "#e4efe8",
  danger: "#9c332b",
  warning: "#9a5a09",
  warningSurface: "#fff1d6",
  dangerSurface: "#fbe9e5",
  overlay: "rgba(0, 0, 0, 0.38)",
  photoShade: "#08160f",
  onPhoto: "#ffffff",
  wishlist: "#c62828",
};
const dark = {
  scheme: "dark" as const,
  background: "#161d19",
  card: "#202822",
  foreground: "#eaf0e8",
  muted: "#aab9af",
  primary: "#73d2af",
  onPrimary: "#092e22",
  border: "#39483e",
  accent: "#253d30",
  info: "#8bbaff",
  infoSurface: "#203754",
  success: "#73d2af",
  successSurface: "#253d30",
  danger: "#ffaaa0",
  warning: "#f3c275",
  warningSurface: "#493619",
  dangerSurface: "#492622",
  overlay: "rgba(0, 0, 0, 0.6)",
  photoShade: "#08160f",
  onPhoto: "#ffffff",
  wishlist: "#ff6b6b",
};
// Retailer identity follows the approved Studio palette; Customer tokens stay unchanged.
const studioLight = {
  ...light,
  background: "#f8fafc",
  foreground: "#101623",
  muted: "#59677c",
  primary: "#0869d8",
  info: "#0869d8",
  accent: "#eaf3ff",
  border: "#e5eaf0",
};
const studioDark = {
  ...dark,
  background: "#131b27",
  card: "#1d2838",
  foreground: "#e9eff8",
  muted: "#a9b8ce",
  primary: "#8bbaff",
  info: "#8bbaff",
  onPrimary: "#102642",
  accent: "#203d60",
  border: "#35465b",
};
const StudioContext = createContext(false);
export function StudioTheme({ children }: { children: React.ReactNode }) {
  return (
    <StudioContext.Provider value={true}>{children}</StudioContext.Provider>
  );
}
export function useTokens() {
  const studio = useContext(StudioContext);
  const system = useColorScheme(),
    state = useOptionalDemo()?.state;
  const preference =
    state?.preferences[state.session?.id || "guest"]?.appearance;
  const isDark =
    preference === "dark" || (preference !== "light" && system === "dark");
  return studio ? (isDark ? studioDark : studioLight) : isDark ? dark : light;
}
// Canonical recorded USD amounts. Current shopping views opt into display estimates.
export const money = usdMoney;
export const useMoney = useDisplayCurrency;
export function BrandLogo(
  props: Omit<React.ComponentProps<typeof Image>, "source">,
) {
  const t = useTokens();
  return (
    <Image
      {...props}
      accessibilityLabel="ShopSure"
      source={
        assets[
          t.scheme === "dark"
            ? "shopsure-logo-dark.png"
            : "shopsure_logo_transparent_background.png"
        ]
      }
      contentFit="contain"
    />
  );
}
export function Label({
  children,
  meta = false,
  strong = false,
}: {
  children: React.ReactNode;
  meta?: boolean;
  strong?: boolean;
}) {
  const t = useTokens();
  return (
    <Text
      style={{
        color: meta ? t.muted : t.foreground,
        fontSize: meta ? 12 : 14,
        fontWeight: strong ? "600" : "400",
        fontFamily: strong ? "Inter-SemiBold" : "Inter-Regular",
        lineHeight: meta ? 18 : 21,
      }}
    >
      {children}
    </Text>
  );
}
export function Heading({ children }: { children: React.ReactNode }) {
  const t = useTokens();
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontSize: 22,
        fontWeight: "600",
        fontFamily: "Inter-SemiBold",
        letterSpacing: -0.4,
        color: t.foreground,
      }}
    >
      {children}
    </Text>
  );
}
export function CopyCode({
  value,
  title = "Copy credential",
  hint = "Copied. Paste into the matching manual credential field.",
}: {
  value: string;
  title?: string;
  hint?: string;
}) {
  const t = useTokens();
  const [copied, setCopied] = useState(false),
    [failed, setFailed] = useState(false);
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(value);
      setCopied(true);
      setFailed(false);
    } catch {
      setFailed(true);
      setCopied(false);
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <Button title={title} variant="secondary" onPress={() => void copy()} />
      {copied && <Label meta>{hint}</Label>}
      {failed && (
        <>
          <Notice message="Could not copy. Select the code below and copy it manually." />
          <Text selectable style={{ fontSize: 14, color: t.foreground }}>
            {value}
          </Text>
        </>
      )}
    </View>
  );
}
export function Row({ children }: { children: React.ReactNode }) {
  return <View style={s.row}>{children}</View>;
}
export function Card({
  children,
  spacing = "default",
  fill = false,
}: {
  children: React.ReactNode;
  spacing?: "default" | "compact";
  fill?: boolean;
}) {
  const t = useTokens();
  return (
    <View
      style={[
        s.card,
        spacing === "compact" && { padding: 8, gap: 8 },
        fill && { flex: 1 },
        { backgroundColor: t.card, borderColor: t.border },
      ]}
    >
      {children}
    </View>
  );
}
export function Button({
  title,
  onPress,
  variant = "primary",
  disabled = false,
  accessibilityLabel,
  selected,
  shape = "default",
  icon,
  pending = false,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "studio" | "outline";
  disabled?: boolean;
  accessibilityLabel?: string;
  selected?: boolean;
  shape?: "default" | "pill";
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  pending?: boolean;
}) {
  const t = useTokens();
  const foreground =
    variant === "secondary" || variant === "outline"
      ? t.foreground
      : t.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: disabled || pending, busy: pending, selected }}
      disabled={disabled || pending}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        shape === "pill" && { borderRadius: 24 },
        {
          backgroundColor:
            variant === "outline"
              ? t.card
              : variant === "secondary"
                ? t.accent
                : variant === "studio"
                  ? t.info
                  : t.primary,
          opacity: disabled && !pending ? 0.45 : pressed ? 0.75 : 1,
          borderWidth: variant === "outline" ? 1 : 0,
          borderColor: t.border,
        },
      ]}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        {pending ? (
          <ActivityIndicator size="small" color={foreground} accessible={false} />
        ) : icon && (
          <Ionicons
            name={icon}
            size={20}
            color={foreground}
            accessible={false}
          />
        )}
        <Text
          style={{
            fontSize: 14,
            fontWeight: "600",
            fontFamily: "Inter-SemiBold",
            textAlign: "center",
            flexShrink: 1,
            color: foreground,
          }}
        >
          {title}
        </Text>
      </View>
    </Pressable>
  );
}
export function Field({
  label,
  hideLabel = false,
  trailing,
  ...props
}: TextInputProps & { label: string; hideLabel?: boolean; trailing?: React.ReactNode }) {
  const t = useTokens();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {!hideLabel && <Label strong>{label}</Label>}
      <View style={{position:"relative"}}>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={t.muted}
        {...props}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[
          s.input,
          {
            backgroundColor: t.card,
            color: t.foreground,
            borderColor: focus ? t.primary : t.border,
          },
          trailing ? {paddingRight:52} : undefined,
          props.style,
        ]}
      />
      {trailing && <View style={{position:"absolute",right:2,top:0,bottom:0,justifyContent:"center"}}>{trailing}</View>}
      </View>
    </View>
  );
}
export function Notice({
  message,
  retry,
  retryLabel = "Retry",
  tone = "error",
}: {
  message: string;
  retry?: () => void;
  retryLabel?: string;
  tone?: "error" | "success" | "info" | "warning";
}) {
  const t = useTokens();
  const appearance = {
    error: { backgroundColor: t.dangerSurface, color: t.danger, icon: "alert-circle-outline" },
    success: { backgroundColor: t.successSurface, color: t.success, icon: "checkmark-circle-outline" },
    info: { backgroundColor: t.infoSurface, color: t.info, icon: "information-circle-outline" },
    warning: { backgroundColor: t.warningSurface, color: t.warning, icon: "warning-outline" },
  } as const;
  const { backgroundColor, color, icon } = appearance[tone];
  return (
    <View style={[s.notice, { backgroundColor }]}>
      <View style={s.noticeBody}>
        <Ionicons name={icon} size={20} color={color} accessible={false} />
        <Text
          accessibilityLiveRegion="polite"
          role="status"
          style={{ flex: 1, fontSize: 14, lineHeight: 21, color: t.foreground }}
        >
          {message}
        </Text>
      </View>
      {retry && (
        <View style={{ alignSelf: "flex-start" }}>
          <Button title={retryLabel} variant="outline" onPress={retry} />
        </View>
      )}
    </View>
  );
}
export function Empty({
  title,
  description,
  icon,
  action = "Browse styles",
  onPress = () => router.push("/(tabs)"),
}: {
  title: string;
  description?: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  action?: string;
  onPress?: () => void;
}) {
  const t = useTokens();
  return (
    <Card>
      {icon && (
        <View style={[s.emptyIcon, { backgroundColor: t.accent }]}>
          <Ionicons name={icon} size={24} color={t.primary} accessible={false} />
        </View>
      )}
      <View style={{ gap: 4 }}>
        <Heading>{title}</Heading>
        {description && <Label>{description}</Label>}
      </View>
      <Button title={action} onPress={onPress} />
    </Card>
  );
}
export function Photo({
  name,
  height = 220,
  label = "Product photograph",
  fit = "cover",
  aspectRatio,
  headers,
}: {
  name: string;
  height?: number;
  label?: string;
  fit?: "cover" | "contain";
  aspectRatio?: number;
  headers?: Record<string, string>;
}) {
  const t = useTokens();
  const [failed, setFailed] = useState(false),
    [attempt, setAttempt] = useState(0);
  return (
    <View style={{ gap: 8 }}>
      <Image
        key={attempt}
        source={
          headers ? { uri: name, headers } : assets[name] || { uri: name }
        }
        cachePolicy={headers ? "none" : undefined}
        style={{
          height: aspectRatio ? undefined : height,
          aspectRatio,
          width: "100%",
          backgroundColor: t.accent,
          borderRadius: 12,
        }}
        contentFit={fit}
        accessibilityLabel={label}
        onError={() => setFailed(true)}
      />
      {failed && (
        <Notice
          message="Could not load this photograph."
          retry={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
        />
      )}
    </View>
  );
}
type SkeletonShape = "list" | "grid" | "detail" | "form";

export function Skeleton({
  shape = "list",
  label = "Loading ShopSure",
}: {
  shape?: SkeletonShape;
  label?: string;
}) {
  const t = useTokens();
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0.65);
    const fade = Animated.timing(opacity, {
      toValue: 1,
      duration: 200,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: Platform.OS !== "web",
    });
    fade.start();
    return () => fade.stop();
  }, [opacity, reduced]);
  const block = { backgroundColor: t.accent, borderRadius: 8 };
  return (
    <Animated.View
      accessible
      accessibilityLabel={label}
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      style={{ gap: 12, opacity }}
    >
      {shape === "grid" && (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={[block, { flex: 1, aspectRatio: 0.8 }]} />
          <View style={[block, { flex: 1, aspectRatio: 0.8 }]} />
        </View>
      )}
      {shape === "detail" && <View style={[block, { height: 220 }]} />}
      {(shape === "form" ? (["75%", "54%", "66%"] as const) : (["62%", "76%", "48%"] as const)).map((width, i) => (
        <View key={width} style={s.skeletonRow}>
          {shape === "list" && <View style={[block, { width: 44, height: 44 }]} />}
          <View style={{ flex: 1, gap: 8 }}>
            <View style={[block, { width, height: 14 }]} />
            {shape === "form" ? (
              <View style={[block, { height: 44 }]} />
            ) : (
              <View style={[block, { width: i % 2 ? "40%" : "32%", height: 10 }]} />
            )}
          </View>
        </View>
      ))}
    </Animated.View>
  );
}
export function Screen({
  title,
  children,
  back = true,
  footer,
  list,
  header,
  footerVariant = "default",
  contentKey,
  density = "default",
}: {
  title: string;
  children: React.ReactNode;
  back?: boolean;
  footer?: React.ReactNode;
  header?: React.ReactNode;
  footerVariant?: "default" | "navigation";
  contentKey?: string;
  density?: "default" | "compact";
  list?: {
    data: any[];
    renderItem: ListRenderItem<any>;
    empty: React.ReactNode;
    footer?: React.ReactNode;
  };
}) {
  const t = useTokens();
  const demo = useOptionalDemo();
  const reload = demo?.reload;
  const storageError = demo?.error;
  const [refreshing, setRefreshing] = useState(false);
  const { fontScale } = useWindowDimensions();
  const columns = fontScale >= 1.4 ? 1 : 2;
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const compact = density === "compact";
  const contentStyle = [
    s.content,
    compact && { padding: 16, gap: 16 },
    {
      paddingBottom: (compact ? 24 : s.content.paddingBottom) + (footer ? 0 : tabBarHeight),
    },
  ];
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: t.background }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {header || (
          <View style={[s.header, { borderColor: t.border }]}>
            {back && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace("/(tabs)")
                }
                style={{
                  minHeight: 44,
                  minWidth: 44,
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 24, color: t.primary }}>‹</Text>
              </Pressable>
            )}
            <View style={{ flex: 1 }}>
              <Heading>{title}</Heading>
            </View>
          </View>
        )}
        {!!storageError && (
          <View style={{ padding: 16 }}>
            <Notice message={storageError} retry={() => void reload?.()} />
          </View>
        )}
        {list ? (
          <FlatList
            key={columns}
            data={list.data}
            renderItem={(info) => (
              <View style={{ width: columns === 1 ? "100%" : "48%" }}>{list.renderItem(info)}</View>
            )}
            keyExtractor={(item) => item.id}
            numColumns={columns}
            columnWrapperStyle={columns === 2 ? { gap: 12 } : undefined}
            contentContainerStyle={contentStyle}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={<View style={{ gap: 24 }}>{children}</View>}
            ListEmptyComponent={<View>{list.empty}</View>}
            ListFooterComponent={list.footer ? <View>{list.footer}</View> : undefined}
            onRefresh={reload && Platform.OS !== "web" ? async () => {
              setRefreshing(true);
              await reload();
              setRefreshing(false);
            } : undefined}
            refreshing={Platform.OS !== "web" && reload ? refreshing : undefined}
          />
        ) : (
          <ScrollView
            key={contentKey}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={contentStyle}
            refreshControl={reload && Platform.OS !== "web" ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={async () => {
                  setRefreshing(true);
                  await reload();
                  setRefreshing(false);
                }}
              />
            ) : undefined}
          >
            {children}
          </ScrollView>
        )}
        {footer && (
          <SafeAreaView
            testID="screen-footer"
            edges={tabBarHeight ? [] : ["bottom"]}
            style={[
              s.footer,
              footerVariant === "navigation" && {
                paddingHorizontal: 8,
                paddingVertical: 6,
              },
              { backgroundColor: t.card, borderColor: t.border },
              tabBarHeight > 0 && { marginBottom: tabBarHeight },
            ]}
          >
            {footer}
          </SafeAreaView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export const s = StyleSheet.create({
  emptyIcon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  notice: { borderRadius: 10, padding: 12, gap: 8 },
  noticeBody: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  skeletonRow: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12 },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  button: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 10,
    justifyContent: "center",
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontFamily: "Inter-Regular",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  content: { padding: 20, gap: 24, paddingBottom: 32 },
  footer: { padding: 16, gap: 12, borderTopWidth: 1 },
});
