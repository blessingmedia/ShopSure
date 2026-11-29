import React from "react";
import { Text, View } from "react-native";

// A count of units, not distinct variants. No badge when empty.
export function BagBadge({ count }: { count: number }) {
  if (!Number.isFinite(count) || count < 1) return null;
  return <View testID="bag-quantity-badge" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ position: "absolute", top: 0, right: 0, minWidth: 18, height: 18, paddingHorizontal: 4,
      borderRadius: 9, backgroundColor: "#C62828", alignItems: "center", justifyContent: "center" }}>
    <Text style={{ fontFamily: "Inter-SemiBold", fontSize: 11, lineHeight: 14, color: "#FFFFFF" }}>{count > 99 ? "99+" : count}</Text>
  </View>;
}
