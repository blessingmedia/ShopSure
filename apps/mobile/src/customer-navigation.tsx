import React, { useContext, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  BottomTabBarHeightCallbackContext,
  type BottomTabBarProps,
} from "expo-router/js-tabs";
import { useTokens } from "./ui";
import { useReducedMotion } from "./motion";

const icons = {
  index: ["storefront-outline", "storefront"],
  categories: ["grid-outline", "grid"],
  trends: ["flame-outline", "flame"],
  bag: ["bag-handle-outline", "bag-handle"],
  profile: ["person-outline", "person"],
} as const;

// Expo Router 58 exposes emitter/navigateToTab on its public JS-tabs API.
// Keep the navigator's normal events, scroll/state retention and height context.
export function CustomerNavigation({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const t = useTokens();
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);
  const [width, setWidth] = useState(0);
  const reduced = useReducedMotion();
  const slide = useRef(new Animated.Value(0)).current;
  const lastWidth = useRef(0);
  const cell = width / state.routes.length;
  useEffect(() => {
    if (!width) return;
    const target = state.index * cell;
    if (reduced || lastWidth.current !== width) {
      slide.stopAnimation();
      slide.setValue(target);
    } else {
      Animated.timing(slide, {
        toValue: target,
        duration: 200,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }).start();
    }
    lastWidth.current = width;
    return () => slide.stopAnimation();
  }, [cell, reduced, slide, state.index, width]);
  return (
    <View
      onLayout={(event) => onHeightChange?.(event.nativeEvent.layout.height)}
      style={{
        paddingTop: 6,
        paddingHorizontal: 12,
        paddingBottom: Math.max(insets.bottom, 8),
        backgroundColor: t.background,
      }}
    >
      <View
        style={{
          borderRadius: 24,
          padding: 4,
          borderWidth: 1,
          borderColor: t.border,
          backgroundColor: t.card,
        }}
      >
        <View
          accessibilityRole="tablist"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={{ flexDirection: "row" }}
        >
          {width > 0 && (
            <Animated.View
              pointerEvents="none"
              importantForAccessibility="no-hide-descendants"
              style={{
                position: "absolute",
                left: 4,
                top: 2,
                width: Math.max(0, cell - 8),
                height: 34,
                borderRadius: 17,
                backgroundColor: t.accent,
                transform: [{ translateX: slide }],
              }}
            />
          )}
          {state.routes.map((route, index) => {
            const focused = index === state.index,
              options = descriptors[route.key].options;
            const label =
              typeof options.tabBarLabel === "string"
                ? options.tabBarLabel
                : options.title || route.name;
            const pair = icons[route.name as keyof typeof icons] || [
              "ellipse-outline",
              "ellipse",
            ];
            const badge = options.tabBarBadge;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={`${options.tabBarAccessibilityLabel || label}${badge != null ? `, ${badge} items` : ""}`}
                accessibilityState={{ selected: focused }}
                onPress={() => {
                  const event = emitter.emit({
                    type: "tabPress",
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented)
                    navigateToTab(route.key);
                }}
                onLongPress={() =>
                  emitter.emit({ type: "tabLongPress", target: route.key })
                }
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 56,
                  alignItems: "center",
                  gap: 2,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <View
                  style={{
                    height: 36,
                    width: 44,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name={pair[focused ? 1 : 0]}
                    size={22}
                    color={focused ? t.primary : t.muted}
                    accessible={false}
                  />
                  {badge != null && (
                    <View
                      style={{
                        position: "absolute",
                        top: 0,
                        right: -1,
                        minWidth: 18,
                        minHeight: 18,
                        paddingHorizontal: 3,
                        borderRadius: 9,
                        backgroundColor: t.primary,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text
                        accessibilityLabel={`${badge} items in bag`}
                        style={{
                          fontFamily: "Inter-SemiBold",
                          fontSize: 12,
                          lineHeight: 16,
                          color: t.onPrimary,
                        }}
                      >
                        {typeof badge === "number" && badge > 99
                          ? "99+"
                          : badge}
                      </Text>
                    </View>
                  )}
                </View>
                <Text
                  style={{
                    fontSize: 12,
                    lineHeight: 16,
                    textAlign: "center",
                    color: focused ? t.primary : t.muted,
                    fontFamily: focused ? "Inter-SemiBold" : "Inter-Regular",
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
