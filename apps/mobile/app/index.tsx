import React, { useState } from "react";
import { Redirect, router } from "expo-router";
import { Image } from "expo-image";
import { useDemo } from "../src/state";
import { Screen, Heading, Label, Button, Photo, Notice } from "../src/ui";
import { assets } from "../src/assets";
export default function Onboarding() {
  const { state, mutate } = useDemo();
  const [error, setError] = useState("");
  if (state?.onboarded) return <Redirect href="/(tabs)" />;
  return (
    <Screen title="Welcome to ShopSure" back={false}>
      <Image
        source={assets["shopsure_logo_transparent_background.png"]}
        style={{ width: "100%", height: 90 }}
        contentFit="contain"
      />
      <Photo name="splash-clean.webp" height={300} fit="contain" />
      <Heading>Your style. Closer to home.</Heading>
      <Label>
        Discover fashion from local retailers. Follow your order all the way to
        a verified handoff.
      </Label>
      <Label meta>Harare–Gweru pilot · USD · Local demo</Label>
      <Button
        title="Start shopping"
        onPress={() =>
          void mutate((s) => ({ ...s, onboarded: true }))
            .then(() => router.replace("/(tabs)"))
            .catch((e) => setError(e.message))
        }
      />
      <Button
        title="Sign in"
        variant="secondary"
        onPress={() =>
          void mutate((s) => ({ ...s, onboarded: true }))
            .then(() => router.replace("/auth"))
            .catch((e) => setError(e.message))
        }
      />
      {error && <Notice message={error} />}
    </Screen>
  );
}
