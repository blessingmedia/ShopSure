import React, { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { liveRequest } from "./live-api";
import { Button, Empty, Label, Notice, Photo, Skeleton, useTokens } from "./ui";

const artwork: Record<string, { photo: string; icon: React.ComponentProps<typeof Ionicons>["name"] }> = {
  Women: { photo: "clean-dress.webp", icon: "woman-outline" },
  Men: { photo: "supplied-royal-blazer.webp", icon: "man-outline" },
  Jewelry: { photo: "accessory-necklace.webp", icon: "diamond-outline" },
  Bags: { photo: "clean-bag.webp", icon: "bag-handle-outline" },
  Shoes: { photo: "clean-other.webp", icon: "footsteps-outline" },
  Accessories: { photo: "accessory-sunglasses.webp", icon: "glasses-outline" },
};

function openCategory(category: string) {
  router.push({ pathname: "/search", params: { category } });
}

export function LiveCategoryDiscovery({ chips = false, small = false }: {
  chips?: boolean;
  small?: boolean;
}) {
  const tokens = useTokens();
  const [names, setNames] = useState<string[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((count) => count + 1);

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setError(false);
    void liveRequest<string[]>("/api/catalogue/categories", "GET", undefined, {
      signal: controller.signal,
    }).then((items) => {
      if (controller.signal.aborted) return;
      if (Array.isArray(items) && items.every((name) => typeof name === "string" && name.trim())) {
        setNames(items);
      } else {
        setError(true);
      }
    }, () => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt]));

  return (
    <View style={{ gap: 8 }}>
      {!names && !error && <Skeleton />}
      {error && <Notice message="Couldn’t load categories." retry={retry} />}
      {names?.length === 0 && !error && (
        <Empty title="No categories available yet" action="Refresh categories" onPress={retry} />
      )}
      {!!names?.length && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {names.map((name) => {
            const item = artwork[name];
            return chips ? (
              <Button key={name} title={name} variant="outline" onPress={() => openCategory(name)} />
            ) : (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={name}
                onPress={() => openCategory(name)}
                style={({ pressed }) => ({
                  width: small ? "31%" : "48%",
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  backgroundColor: tokens.card,
                  overflow: "hidden",
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                {item && <Photo name={item.photo} aspectRatio={1} fit="cover" label={name + " collection"} />}
                <View style={{ flexDirection: "row", alignItems: "center", minHeight: 44, gap: 6, paddingHorizontal: 8 }}>
                  {!small && <Ionicons name={item?.icon ?? "grid-outline"} size={18} color={tokens.primary} aria-hidden />}
                  <View style={{ flex: 1 }}><Label strong>{name}</Label></View>
                  {!small && <Ionicons name="arrow-forward" size={17} color={tokens.primary} aria-hidden />}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
