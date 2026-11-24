import React, { createContext, useContext, useState } from "react";
import {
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
  TextInputProps,
} from "react-native";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { useDemo, useOptionalDemo } from "./state";
import { assets } from "./assets";
import {
  displayCurrencies,
  formatCurrency,
} from "@shopsure/core/domain/currency.js";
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
export const money = (cents: number) => `US$${(cents / 100).toFixed(2)}`;
export function useMoney() {
  const { state, mutate } = useDemo();
  const code = state?.displayCurrency;
  const currency: keyof typeof displayCurrencies =
    code === "ZWG" || code === "ZAR" ? code : "USD";
  return {
    currency,
    money: (cents: number) =>
      currency === "USD" ? money(cents) : formatCurrency(cents, currency),
    setCurrency: (code: string) => {
      if (!Object.keys(displayCurrencies).includes(code))
        return Promise.reject(Error("Choose a supported display currency."));
      return mutate((s) => ({ ...s, displayCurrency: code }));
    },
  };
}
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
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "studio" | "outline";
  disabled?: boolean;
  accessibilityLabel?: string;
  selected?: boolean;
  shape?: "default" | "pill";
  icon?: React.ComponentProps<typeof Ionicons>["name"];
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
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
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
          opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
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
        {icon && (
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
  ...props
}: TextInputProps & { label: string; hideLabel?: boolean }) {
  const t = useTokens();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {!hideLabel && <Label strong>{label}</Label>}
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
          props.style,
        ]}
      />
    </View>
  );
}
export function Notice({
  message,
  retry,
  retryLabel = "Retry",
}: {
  message: string;
  retry?: () => void;
  retryLabel?: string;
}) {
  const t = useTokens();
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: 8 }}>
      <Text style={{ fontSize: 14, lineHeight: 21, color: t.danger }}>
        {message}
      </Text>
      {retry && (
        <Button title={retryLabel} variant="secondary" onPress={retry} />
      )}
    </View>
  );
}
export function Empty({
  title,
  action = "Browse styles",
  onPress = () => router.push("/(tabs)"),
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <Card>
      <Heading>{title}</Heading>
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
export function Skeleton() {
  const t = useTokens();
  return (
    <View
      accessibilityLabel="Loading ShopSure"
      accessibilityRole="progressbar"
      style={{ gap: 16, padding: 20 }}
    >
      {[160, 60, 100].map((height, i) => (
        <View
          key={i}
          style={{ height, borderRadius: 12, backgroundColor: t.accent }}
        />
      ))}
    </View>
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
        {storageError && (
          <View style={{ padding: 16 }}>
            <Notice message={storageError} retry={() => void reload?.()} />
          </View>
        )}
        {list ? (
          <FlatList
            data={list.data}
            renderItem={(info) => (
              <View style={{ width: "48%" }}>{list.renderItem(info)}</View>
            )}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={{ gap: 12 }}
            contentContainerStyle={[
              s.content,
              density === "compact" && {
                padding: 16,
                gap: 16,
                paddingBottom: 24,
              },
            ]}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={<View style={{ gap: 24 }}>{children}</View>}
            ListEmptyComponent={<>{list.empty}</>}
            ListFooterComponent={list.footer ? <>{list.footer}</> : undefined}
            onRefresh={
              reload
                ? async () => {
                    setRefreshing(true);
                    await reload();
                    setRefreshing(false);
                  }
                : undefined
            }
            refreshing={refreshing}
          />
        ) : (
          <ScrollView
            key={contentKey}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              s.content,
              density === "compact" && {
                padding: 16,
                gap: 16,
                paddingBottom: 24,
              },
            ]}
            refreshControl={
              reload ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={async () => {
                    setRefreshing(true);
                    await reload();
                    setRefreshing(false);
                  }}
                />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        )}
        {footer && (
          <SafeAreaView
            edges={["bottom"]}
            style={[
              s.footer,
              footerVariant === "navigation" && {
                paddingHorizontal: 8,
                paddingVertical: 6,
              },
              { backgroundColor: t.card, borderColor: t.border },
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
