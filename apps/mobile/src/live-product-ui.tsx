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

const colourFills = new Map(Object.entries({
  black: "#212121",
  blue: "#325cbd",
  brown: "#82553b",
  burgundy: "#72243c",
  charcoal: "#45474b",
  cream: "#f7e9cf",
  green: "#39784b",
  grey: "#797d84",
  gray: "#797d84",
  ivory: "#ffffe9",
  khaki: "#ae9f75",
  navy: "#203557",
  olive: "#657242",
  orange: "#d56b31",
  pink: "#d481a4",
  purple: "#794ca7",
  red: "#b62e3d",
  sage: "#9cae96",
  sand: "#d6b887",
  tan: "#bc9067",
  white: "#ffffff",
  wine: "#6a203e",
  yellow: "#e5be40",
  blush: "#edb9ba",
  "dusty rose": "#ba8189",
  emerald: "#19754b",
  "gold tone": "#c39a43",
  ochre: "#c98b32",
  onyx: "#29272b",
  "rose gold tone": "#c28c81",
  "royal blue": "#284faa",
  "silver tone": "#a8acb6",
  "sky blue": "#86badf",
  slate: "#626e81",
  tortoiseshell: "#765037",
}));

export function ColourSwatches({ colours, selected, onSelect, unavailable = [] }: {
  colours: string[];
  selected: string | undefined;
  onSelect: (colour: string) => void;
  unavailable?: string[];
}) {
  const tokens = useTokens();
  const [preview, setPreview] = useState<string>();
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);
  const colourName = (value: string) => value || "Unspecified";
  const displayed = preview ?? selected;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Label strong>Colour</Label>
        {displayed !== undefined && (
          <Text numberOfLines={1} accessibilityLiveRegion="polite"
            style={{ flexShrink: 1, color: tokens.muted, fontSize: 12 }}>
            {colourName(displayed)}
          </Text>
        )}
      </View>
      <ScrollView
        horizontal
        testID="product-colour-rail"
        showsHorizontalScrollIndicator={colours.length > 3}
        contentContainerStyle={{ flexDirection: "row", gap: 4 }}
      >
        {colours.map((value) => {
          const active = value === selected;
          const disabled = unavailable.includes(value);
          const fill = colourFills.get(value.trim().toLowerCase());
          return (
            <Pressable key={value} accessibilityRole="button"
              accessibilityLabel={colourName(value)} accessibilityState={{ selected: active, disabled }}
              disabled={disabled}
              onLongPress={() => {
                clearTimeout(timeout.current);
                setPreview(value);
                timeout.current = setTimeout(() => setPreview(undefined), 2000);
              }}
              onPress={() => {
                clearTimeout(timeout.current);
                setPreview(undefined);
                onSelect(value);
              }}
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.4 : 1 }}>
              <View style={{
                width: 36, height: 36, borderRadius: 18, borderWidth: 2,
                borderColor: active ? tokens.foreground : "transparent",
                alignItems: "center", justifyContent: "center",
              }}>
                <View style={{
                  width: 28, height: 28, borderRadius: 14, borderWidth: 1,
                  borderColor: tokens.border, backgroundColor: fill ?? tokens.accent,
                  alignItems: "center", justifyContent: "center",
                }}>
                  {!fill && <Label meta>?</Label>}
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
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

export function SizeGuideDrawer({ visible, close, sizes, measurements = [] }: {
  visible: boolean;
  close: () => void;
  sizes: string[];
  measurements?: readonly { size: string; measurements: string }[];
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
              <Label>{measurements.length
                ? "Compare these garment measurements with a similar item that fits you."
                : "Garment measurements haven’t been provided for this product."}</Label>
              {measurements.length > 0 && (
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: "row", backgroundColor: tokens.accent, padding: 8 }}>
                    <View style={{ flex: 1 }}><Label strong>Size</Label></View>
                    <View style={{ flex: 2 }}><Label strong>Garment measurements</Label></View>
                  </View>
                  {sizes.map(size => (
                    <View key={size} style={{ flexDirection: "row", paddingHorizontal: 8 }}>
                      <View style={{ flex: 1 }}><Label strong>{size}</Label></View>
                      <View style={{ flex: 2 }}><Label meta>{measurements.find(row => row.size.toLowerCase() === size.toLowerCase())?.measurements ?? "Not supplied"}</Label></View>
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
