import React, { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { liveRequest } from "./live-api";
import { Button, Empty, Label, Notice, Skeleton, useTokens } from "./ui";

import { Image } from "expo-image";
import Svg, { Defs, LinearGradient, Stop, Rect } from "react-native-svg";
import { art } from "./category-art";
import { listingCategories } from "@shopsure/core/studio/domain.js";
import { Text } from "react-native";

function openCategory(category: string) {
  router.push({ pathname: "/(tabs)/categories", params: { category } });
}

export function LiveCategoryDiscovery({
  onSelect = openCategory,
  chips = false,
  small = false,
}: {
  onSelect?: (category: string) => void;
  chips?: boolean;
  small?: boolean;
}) {
  const tokens = useTokens();
  const [names, setNames] = useState<string[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((count) => count + 1);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      setError(false);
      void liveRequest<string[]>(
        "/api/catalogue/categories",
        "GET",
        undefined,
        {
          signal: controller.signal,
        },
      ).then(
        (items) => {
          if (controller.signal.aborted) return;
          if (
            Array.isArray(items) &&
            items.every((name) => typeof name === "string" && name.trim())
          ) {
            setNames([...new Set<string>([...listingCategories, ...items])]);
          } else {
            setError(true);
          }
        },
        () => {
          if (!controller.signal.aborted) setError(true);
        },
      );
      return () => controller.abort();
    }, [attempt]),
  );

  return (
    <View style={{ gap: 8 }}>
      {!names && !error && <Skeleton />}
      {error && <Notice message="Couldn’t load categories." retry={retry} />}
      {names?.length === 0 && !error && (
        <Empty
          title="No categories available yet"
          action="Refresh categories"
          onPress={retry}
        />
      )}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          rowGap: 6,
        }}
      >
        {names?.map((name) => {
          const key = name.toLowerCase();
          const portrait = key === "women" || key === "men";
          const ratio = portrait
            ? 0.9
            : key === "bags" || key === "jewelry"
              ? 14 / 13
              : 1.2;
          return chips || !art[key] ? (
            <Button
              key={name}
              title={name}
              variant="outline"
              onPress={() => onSelect(name)}
            />
          ) : (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={name}
              onPress={() => onSelect(name)}
              style={({ pressed }) => ({
                width: small ? "32%" : "49.1%",
                aspectRatio: small ? 1 : ratio,
                borderRadius: 12,
                overflow: "hidden",
                backgroundColor: tokens.card,
                opacity: pressed ? 0.8 : 1,
                justifyContent: "flex-end",
              })}
            >
              <Image
                source={art[key]}
                contentFit="cover"
                contentPosition={portrait ? "top center" : "center"}
                cachePolicy="memory-disk"
                style={{ position: "absolute", width: "100%", height: "100%" }}
              />
              <Svg
                width="100%"
                height="40%"
                style={{ position: "absolute", bottom: 0 }}
              >
                <Defs>
                  <LinearGradient id="shade" x1="0%" y1="0%" x2="0%" y2="100%">
                    <Stop
                      offset="0"
                      stopColor={tokens.photoShade}
                      stopOpacity={0}
                    />
                    <Stop
                      offset="1"
                      stopColor={tokens.photoShade}
                      stopOpacity={0.68}
                    />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#shade)" />
              </Svg>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  padding: small ? 6 : 10,
                }}
              >
                <Text
                  style={{
                    flex: 1,
                    fontFamily: "Inter-SemiBold",
                    fontSize: small ? 13 : 16,
                    color: tokens.onPhoto,
                  }}
                >
                  {name}
                </Text>
                {!small && (
                  <Ionicons
                    name="arrow-forward"
                    size={19}
                    color={tokens.onPhoto}
                    aria-hidden
                  />
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
