import React from "react";
import { Image } from "expo-image";
import { Text, View, type ImageStyle, type StyleProp } from "react-native";
import { Button, Card, useTokens } from "./ui";

const assets = {
  boutique: require("../assets/studio/overview-boutique.webp"),
  parcel: require("../assets/studio/overview-parcel.webp"),
  firstListing: require("../assets/studio/first-listing.webp"),
  orders: require("../assets/studio/orders-clock.webp"),
  search: require("../assets/studio/insights-search.webp"),
  stock: require("../assets/studio/stock-parcels.webp"),
  sales: require("../assets/studio/sales-silk.webp"),
} as const;

type Artwork = keyof typeof assets;

export function StudioArtwork({ name, style, fit = "contain" }: {
  name: Artwork;
  style: StyleProp<ImageStyle>;
  fit?: "contain" | "cover";
}) {
  return (
    <Image
      source={assets[name]}
      contentFit={fit}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={style}
    />
  );
}

export function StudioIllustratedEmpty({
  artwork, title, detail, action, onPress, compact = false,
}: {
  artwork: Artwork;
  title: string;
  detail?: string;
  action?: string;
  onPress?: () => void;
  compact?: boolean;
}) {
  const t = useTokens();
  const align = compact ? "left" : "center";
  return (
    <Card spacing={compact ? "compact" : "default"}>
      <View style={{ flexDirection: compact ? "row" : "column", alignItems: "center", gap: 8 }}>
        <StudioArtwork
          name={artwork}
          style={compact ? { width: 92, height: 76 } : { width: "100%", height: 220 }}
        />
        <View style={{ flex: compact ? 1 : undefined, alignSelf: "stretch", justifyContent: "center", gap: 4 }}>
          <Text accessibilityRole="header" style={{
            color: t.foreground, textAlign: align, fontFamily: "Inter-SemiBold",
            fontSize: compact ? 15 : 22, lineHeight: compact ? 21 : 26,
          }}>{title}</Text>
          {!!detail && <Text style={{
            color: t.muted, textAlign: align, fontFamily: "Inter-Regular", fontSize: 14, lineHeight: 20,
          }}>{detail}</Text>}
          {!!action && onPress && <Button title={action} onPress={onPress} />}
        </View>
      </View>
    </Card>
  );
}
