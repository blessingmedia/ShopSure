import React from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandLogo, Card, Label, useTokens } from "./ui";

type Icon = React.ComponentProps<typeof Ionicons>["name"];

export function WorkspaceHeader({ title, action }: {
  title: string;
  action: React.ReactNode;
}) {
  const t = useTokens();
  return (
    <View style={{
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderColor: t.border,
      backgroundColor: t.card,
    }}>
      <BrandLogo style={{ width: 101, height: 40 }} />
      <View style={{ width: 1, height: 22, backgroundColor: t.border }} />
      <Text accessibilityRole="header" style={{
        flex: 1,
        color: t.primary,
        fontFamily: "Inter-SemiBold",
        fontSize: 16,
        letterSpacing: -0.3,
      }}>
        {title}
      </Text>
      {action}
    </View>
  );
}

export function WorkspaceStatus({ label, tone = "neutral" }: {
  label: string;
  tone?: "neutral" | "active" | "attention" | "danger";
}) {
  const t = useTokens();
  const colors = {
    neutral: { text: t.foreground, background: t.card },
    active: { text: t.primary, background: t.accent },
    attention: { text: t.warning, background: t.warningSurface },
    danger: { text: t.danger, background: t.dangerSurface },
  }[tone];
  return (
    <View style={{
      alignSelf: "flex-start",
      flexShrink: 1,
      borderRadius: 20,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: tone === "neutral" ? t.border : colors.background,
      backgroundColor: colors.background,
    }}>
      <Text style={{ color: colors.text, fontSize: 12, fontFamily: "Inter-SemiBold" }}>
        {label}
      </Text>
    </View>
  );
}

export function WorkspaceMetrics({ metrics }: {
  metrics: readonly { label: string; value: number; icon: Icon; action?: () => void }[];
}) {
  const t = useTokens();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 340 || fontScale > 1.3;
  return (
    <Card>
      <View style={{ flexDirection: stacked ? "column" : "row", gap: 12 }}>
        {metrics.map(({ label, value, icon, action }, index) => {
          const Cell = action ? Pressable : View;
          return <Cell key={label} {...(action ? { accessibilityRole: "button" as const, onPress: action } : {})} style={{
            flex: stacked ? undefined : 1,
            gap: 4,
            borderLeftWidth: !stacked && index > 0 ? 1 : 0,
            borderTopWidth: stacked && index > 0 ? 1 : 0,
            borderColor: t.border,
            paddingLeft: !stacked && index > 0 ? 12 : 0,
            paddingTop: stacked && index > 0 ? 12 : 0,
          }}>
            <Ionicons name={icon} color={t.muted} size={17} aria-hidden />
            <Text style={{
              color: t.foreground,
              fontSize: 24,
              fontFamily: "Inter-SemiBold",
              fontVariant: ["tabular-nums"],
              letterSpacing: -0.6,
            }}>
              {value}
            </Text>
            <Label meta>{label}</Label>
          </Cell>;
        })}
      </View>
    </Card>
  );
}
