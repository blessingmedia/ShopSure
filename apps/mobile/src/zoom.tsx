import React, { useRef, useState } from "react";
import { Animated, PanResponder, View } from "react-native";
import { Image } from "expo-image";
import { assets } from "./assets";
import { Button, Label, Row } from "./ui";
export function ZoomPhoto({ name }: { name: string }) {
  const scale = useRef(new Animated.Value(1)).current,
    current = useRef(1),
    start = useRef(0),
    initial = useRef(1);
  const apply = (value: number) => {
    current.current = Math.max(1, Math.min(4, value));
    scale.setValue(current.current);
  };
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (e) => e.nativeEvent.touches.length === 2,
      onMoveShouldSetPanResponder: (e) => e.nativeEvent.touches.length === 2,
      onPanResponderGrant: (e) => {
        const [a, b] = e.nativeEvent.touches;
        if (a && b) {
          start.current = Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
          initial.current = current.current;
        }
      },
      onPanResponderMove: (e) => {
        const [a, b] = e.nativeEvent.touches;
        if (a && b && start.current > 0)
          apply(
            (initial.current *
              Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)) /
              start.current,
          );
      },
    }),
  ).current;
  return (
    <View style={{ flex: 1, gap: 12 }}>
      <View
        style={{ flex: 1, overflow: "hidden", justifyContent: "center" }}
        {...responder.panHandlers}
      >
        <Animated.View style={{ transform: [{ scale }] }}>
          <Image
            source={assets[name] || { uri: name }}
            contentFit="contain"
            style={{ width: "100%", height: 500 }}
            accessibilityLabel="Zoomable product photograph"
          />
        </Animated.View>
      </View>
      <Label meta>Pinch with two fingers to zoom, or use these controls.</Label>
      <Row>
        <Button
          title="Zoom in"
          variant="secondary"
          onPress={() => apply(current.current + 0.5)}
        />
        <Button
          title="Zoom out"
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
