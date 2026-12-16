import React, { useMemo, useRef, useState } from "react";
import { Animated, Modal, Platform, View } from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
} from "react-native-gesture-handler";
import { Image } from "expo-image";
import { assets } from "./assets";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Label, Row, useTokens } from "./ui";
export function ZoomPhoto({ name }: { name: string }) {
  const baseScale = useRef(new Animated.Value(1)).current,
    pinchScale = useRef(new Animated.Value(1)).current,
    current = useRef(1),
    initial = useRef(1);
  const [level, setLevel] = useState(1);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [imageSize, setImageSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const offsetX = useRef(new Animated.Value(0)).current,
    offsetY = useRef(new Animated.Value(0)).current,
    dragX = useRef(new Animated.Value(0)).current,
    dragY = useRef(new Animated.Value(0)).current,
    position = useRef({ x: 0, y: 0 });
  const ratio = imageSize
    ? Math.min(
        viewport.width / imageSize.width,
        viewport.height / imageSize.height,
      )
    : 1;
  const photoWidth = imageSize ? imageSize.width * ratio : viewport.width;
  const photoHeight = imageSize ? imageSize.height * ratio : viewport.height;
  const bounds = (zoom: number) => ({
    x: Math.max(0, (photoWidth * zoom - viewport.width) / 2),
    y: Math.max(0, (photoHeight * zoom - viewport.height) / 2),
  });
  const move = (x: number, y: number, zoom = current.current) => {
    const limit = bounds(zoom);
    position.current = {
      x: Math.max(-limit.x, Math.min(limit.x, x)),
      y: Math.max(-limit.y, Math.min(limit.y, y)),
    };
    offsetX.setValue(position.current.x);
    offsetY.setValue(position.current.y);
    dragX.setValue(0);
    dragY.setValue(0);
  };
  const apply = (value: number) => {
    current.current = Math.max(1, Math.min(4, value));
    baseScale.setValue(current.current);
    pinchScale.setValue(1);
    move(position.current.x, position.current.y);
    // Announce committed zoom after a gesture, never render React on each frame.
    setLevel(current.current);
  };
  const pinchEvent = useMemo(
    () =>
      Animated.event(
        [{ nativeEvent: { handlerData: { scale: pinchScale } } }],
        { useNativeDriver: Platform.OS !== "web" },
      ),
    [pinchScale],
  );
  const pinch = usePinchGesture({
    testID: "product-photo-pinch",
    useAnimated: true,
    disableReanimated: true,
    onActivate: () => {
      initial.current = current.current;
    },
    onUpdate: pinchEvent,
    onDeactivate: (event) => apply(initial.current * event.scale),
  });
  const panEvent = useMemo(
    () =>
      Animated.event(
        [
          {
            nativeEvent: {
              handlerData: { translationX: dragX, translationY: dragY },
            },
          },
        ],
        { useNativeDriver: Platform.OS !== "web" },
      ),
    [dragX, dragY],
  );
  const pan = usePanGesture({
    testID: "product-photo-pan",
    enabled: level > 1,
    maxPointers: 1,
    simultaneousWith: pinch,
    useAnimated: true,
    disableReanimated: true,
    onUpdate: panEvent,
    onDeactivate: (event) =>
      move(
        position.current.x + event.translationX,
        position.current.y + event.translationY,
      ),
  });
  const limit = bounds(level);
  const translateX = useMemo(
    () =>
      Animated.add(offsetX, dragX).interpolate({
        inputRange: [-Math.max(limit.x, 0.001), Math.max(limit.x, 0.001)],
        outputRange: [-limit.x, limit.x],
        extrapolate: "clamp",
      }),
    [offsetX, dragX, limit.x],
  );
  const translateY = useMemo(
    () =>
      Animated.add(offsetY, dragY).interpolate({
        inputRange: [-Math.max(limit.y, 0.001), Math.max(limit.y, 0.001)],
        outputRange: [-limit.y, limit.y],
        extrapolate: "clamp",
      }),
    [offsetY, dragY, limit.y],
  );
  const scale = useMemo(
    () =>
      Animated.multiply(baseScale, pinchScale).interpolate({
        inputRange: [1, 4],
        outputRange: [1, 4],
        extrapolate: "clamp",
      }),
    [baseScale, pinchScale],
  );
  return (
    <View style={{ flex: 1, gap: 12 }}>
      <GestureDetector gesture={pinch}>
        <View style={{ flex: 1 }} collapsable={false}>
          <GestureDetector gesture={pan}>
            <View
              style={{
                flex: 1,
                overflow: "hidden",
                justifyContent: "center",
                alignItems: "center",
              }}
              onLayout={(event) =>
                setViewport({
                  width: event.nativeEvent.layout.width,
                  height: event.nativeEvent.layout.height,
                })
              }
              accessibilityRole="adjustable"
              accessibilityLabel="Product photo zoom"
              accessibilityValue={{
                min: 100,
                max: 400,
                now: Math.round(level * 100),
              }}
              accessibilityActions={[
                { name: "increment" },
                { name: "decrement" },
              ]}
              onAccessibilityAction={(event) => {
                if (event.nativeEvent.actionName === "increment")
                  apply(current.current + 0.5);
                if (event.nativeEvent.actionName === "decrement")
                  apply(current.current - 0.5);
              }}
            >
              <Animated.View
                testID="zoom-photo-transform"
                style={{
                  width: photoWidth,
                  height: photoHeight,
                  transform: [{ translateX }, { translateY }, { scale }],
                }}
              >
                <Image
                  source={assets[name] || { uri: name }}
                  contentFit="contain"
                  onLoad={(event) => {
                    if (event.source.width > 0 && event.source.height > 0)
                      setImageSize({
                        width: event.source.width,
                        height: event.source.height,
                      });
                  }}
                  style={{ width: "100%", height: "100%" }}
                  pointerEvents="none"
                  accessibilityLabel="Zoomable product photograph"
                />
              </Animated.View>
            </View>
          </GestureDetector>
        </View>
      </GestureDetector>
      <View accessibilityLiveRegion="polite">
        <Label meta>Pinch to zoom · {Math.round(level * 100)}%</Label>
        {level > 1 && <Label meta>Drag to explore the photograph.</Label>}
      </View>
      <Row>
        <Button
          title="Zoom in"
          disabled={level >= 4}
          variant="secondary"
          onPress={() => apply(current.current + 0.5)}
        />
        <Button
          title="Zoom out"
          disabled={level <= 1}
          variant="secondary"
          onPress={() => apply(current.current - 0.5)}
        />
        <Button
          title="Reset zoom"
          variant="secondary"
          onPress={() => apply(1)}
        />
      </Row>
    </View>
  );
}

export function ProductPhotoZoom({ photo, onClose }: {
  photo: string;
  onClose: () => void;
}) {
  const tokens = useTokens();
  return (
    <Modal visible onRequestClose={onClose}>
      <GestureHandlerRootView unstable_forceActive style={{ flex: 1, backgroundColor: tokens.background }}>
        <SafeAreaView style={{ flex: 1, padding: 16, gap: 12 }}>
          <View style={{ alignItems: "flex-end" }}>
            <Button title="Close image" variant="secondary" icon="close" onPress={onClose} />
          </View>
          <ZoomPhoto name={photo} />
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}
