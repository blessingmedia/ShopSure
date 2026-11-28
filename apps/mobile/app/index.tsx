import { apiOrigin } from "../src/live-api";
import { BrandLogo } from "../src/ui";
import React, { useRef, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { useDemo } from "../src/state";
import { Screen, Heading, Label, Button, Notice } from "../src/ui";
import { assets } from "../src/assets";
export default function Page() {
  return apiOrigin ? <Redirect href="/(tabs)" /> : <Onboarding />;
}
function Onboarding() {
  const { review } = useLocalSearchParams<{ review?: string }>();
  const { state, mutate } = useDemo();
  const { height } = useWindowDimensions();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const enter = async (destination: "/(tabs)" | "/auth") => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await mutate((s) => ({ ...s, onboarded: true }));
      router.replace(destination);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  if (state?.onboarded && !(__DEV__ && review === "welcome"))
    return <Redirect href="/(tabs)" />;
  return (
    <Screen
      title="Welcome to ShopSure"
      back={false}
      header={<View />}
      footer={
        <>
          {!!error && <Notice message={error} />}
          <Button
            title="Start shopping"
            disabled={busy}
            onPress={() => void enter("/(tabs)")}
          />
          <Button
            title="Sign in"
            variant="secondary"
            disabled={busy}
            onPress={() => void enter("/auth")}
          />
        </>
      }
    >
      <View style={{ alignItems: "center", gap: 8, paddingTop: 16 }}>
        <BrandLogo
          accessibilityLabel="ShopSure"
          style={{ width: 260, maxWidth: "100%", height: 82 }}
          contentFit="contain"
        />
        <Heading>Style closer to home</Heading>
      </View>
      <Image
        source={assets["splash-clean.webp"]}
        accessibilityLabel="Discover local fashion with ShopSure"
        contentFit="contain"
        style={{
          width: "100%",
          height: Math.max(220, Math.min(380, height * 0.42)),
        }}
      />
      <View style={{ alignItems: "center", gap: 8 }}>
        <Label>Discover local fashion. Follow every order.</Label>
        <Label meta>Harare–Gweru pilot · USD · Local demo</Label>
      </View>
    </Screen>
  );
}
