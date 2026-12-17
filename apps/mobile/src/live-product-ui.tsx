import React, { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Heading, Label, useTokens } from "./ui";

export function useBagConfirmation(status: string) {
  const tokens = useTokens();
  const previous = useRef(status);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const changed = previous.current !== status;
    previous.current = status;
    setVisible(changed && status === "Bag updated.");
    if (!changed || status !== "Bag updated.") return;
    const timeout = setTimeout(() => setVisible(false), 2500);
    return () => clearTimeout(timeout);
  }, [status]);

  return visible ? (
    <SafeAreaView edges={["top"]} pointerEvents="none"
      style={{ position: "absolute", top: 8, left: 16, right: 16, alignItems: "center" }}>
      <View accessibilityRole="alert" accessibilityLiveRegion="polite"
        style={{ backgroundColor: tokens.primary, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8 }}>
        <Text style={{ color: tokens.onPrimary, fontSize: 14, fontFamily: "Inter-SemiBold" }}>Bag Updated</Text>
      </View>
    </SafeAreaView>
  ) : null;
}

export function ProductDetailSkeleton() {
  const tokens = useTokens();
  const block = { backgroundColor: tokens.accent, borderRadius: 8 };
  return (
    <View accessibilityLabel="Loading product details" accessibilityRole="progressbar" style={{ gap: 16 }}>
      <View style={{ ...block, aspectRatio: 0.83 }} />
      <View style={{ ...block, width: "70%", height: 24 }} />
      <View style={{ ...block, width: 96, height: 24 }} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[0, 1, 2].map(option => <View key={option} style={{ ...block, width: 52, height: 44 }} />)}
      </View>
      <View style={{ ...block, width: "90%", height: 16 }} />
    </View>
  );
}

export function SizeGuideDrawer({ visible, close, sizes }: {
  visible: boolean;
  close: () => void;
  sizes: string[];
}) {
  const tokens = useTokens();
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: tokens.overlay }}>
        <Pressable accessible={false} onPress={close} style={{ flex: 1 }} />
        <SafeAreaView accessibilityViewIsModal edges={["bottom", "left", "right"]}
          style={{ maxHeight: height * 0.8, padding: 16, backgroundColor: tokens.background }}>
          <ScrollView>
            <Card>
              <Heading>Size guide</Heading>
              <Label>Choose from the sizes listed below. Available sizes can vary by colour.</Label>
              {sizes.length > 0 && (
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: "row", backgroundColor: tokens.accent, padding: 8 }}>
                    <View style={{ flex: 1 }}><Label strong>Size</Label></View>
                    <View style={{ flex: 2 }}><Label strong>Garment measurements</Label></View>
                  </View>
                  {sizes.map(size => (
                    <View key={size} style={{ flexDirection: "row", paddingHorizontal: 8 }}>
                      <View style={{ flex: 1 }}><Label strong>{size}</Label></View>
                      <View style={{ flex: 2 }}><Label meta>Not supplied</Label></View>
                    </View>
                  ))}
                </View>
              )}
              <Button title="Done" variant="outline" onPress={close} />
            </Card>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
