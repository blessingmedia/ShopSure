import React from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Path, Circle } from "react-native-svg";
import { router } from "expo-router";
import { categories } from "@shopsure/core/data/catalog.js";
import { Button, Heading, Label, Photo, useTokens } from "./ui";
import { LiveCategoryDiscovery } from "./category-discovery";

const photos: Record<string, string> = {
  Women: "clean-dress.webp",
  Men: "supplied-royal-blazer.webp",
  Jewelry: "accessory-necklace.webp",
  Bags: "clean-bag.webp",
  Shoes: "clean-other.webp",
  Accessories: "accessory-sunglasses.webp",
};

export function EmptyBag({ live = false }: { live?: boolean }) {
  const t = useTokens();
  return (
    <View style={{ gap: 18 }}>
      <View style={{ alignItems: "center", gap: 10, paddingVertical: 12 }}>
        <View
          aria-hidden
          style={{
            width: 112,
            height: 112,
            borderRadius: 32,
            backgroundColor: t.accent,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg width={98} height={98} viewBox="0 0 120 120">
            <Path
              d="M30 43 L90 43 L99 104 L21 104 Z"
              fill={t.card}
              stroke={t.primary}
              strokeWidth={3}
              strokeLinejoin="round"
            />
            <Path
              d="M43 48 V34 C43 13 77 13 77 34 V48"
              fill="none"
              stroke={t.primary}
              strokeWidth={3}
              strokeLinecap="round"
            />
            <Path
              d="M49 72 Q60 87 71 72"
              fill="none"
              stroke={t.primary}
              strokeWidth={3}
              strokeLinecap="round"
            />
            <Circle cx={96} cy={26} r={3} fill={t.primary} />
            <Path
              d="M95 34 L100 39 M90 36 L88 41"
              stroke={t.primary}
              strokeWidth={2}
              strokeLinecap="round"
            />
          </Svg>
        </View>
        <Text
          accessibilityRole="header"
          style={{
            fontFamily: "Inter-SemiBold",
            fontSize: 20,
            lineHeight: 26,
            textAlign: "center",
            color: t.foreground,
          }}
        >
          Your next favorite is waiting.
        </Text>
        <Text
          style={{
            fontFamily: "Inter-Regular",
            fontSize: 14,
            lineHeight: 21,
            textAlign: "center",
            color: t.muted,
          }}
        >
          {live
            ? "Your bag is empty. Find something you love in Shop."
            : "Your bag is empty for now. Discover something you’ll love."}
        </Text>
        <View style={{ alignSelf: "stretch", gap: 8 }}>
          <Button
            title={live ? "Explore Shop" : "Explore new arrivals"}
            icon="arrow-forward"
            shape="pill"
            onPress={() =>
              live
                ? router.navigate("/(tabs)")
                : router.push({
                    pathname: "/search",
                    params: { newOnly: "true" },
                  })
            }
          />
          {!live && (
            <Button
              title="Browse categories"
              variant="secondary"
              shape="pill"
              onPress={() => router.navigate("/(tabs)/categories")}
            />
          )}
        </View>
      </View>
      {live ? (
        <View style={{ gap: 12 }}>
          <Heading>Discover your style</Heading>
          <LiveCategoryDiscovery small />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Heading>Discover your style</Heading>
            <Ionicons name="arrow-forward" size={20} color={t.primary} />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {categories.map((category: { id: string; label: string }) => (
              <Pressable
                key={category.id}
                accessibilityRole="button"
                accessibilityLabel={`Discover ${category.label}`}
                onPress={() =>
                  router.push({
                    pathname: "/search",
                    params: { category: category.id },
                  })
                }
                style={{ width: "30%", gap: 6 }}
              >
                <Photo
                  name={photos[category.id]}
                  aspectRatio={0.85}
                  fit="cover"
                  label={`${category.label} styles`}
                />
                <Text
                  style={{
                    fontFamily: "Inter-SemiBold",
                    fontSize: 12,
                    color: t.foreground,
                    textAlign: "center",
                  }}
                >
                  {category.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
