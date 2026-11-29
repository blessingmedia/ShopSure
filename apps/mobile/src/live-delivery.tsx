import React, { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { towns } from "@shopsure/core/data/config.js";
import { readDeliveryTown, writeDeliveryTown } from "./delivery-preference";
import { useLiveShop } from "./live-shop";
import { IconAction } from "./catalog";
import { CurrencyNote, CurrencySwitch } from "./currency";
import { BrandLogo, Button, Heading, Label, Notice, Screen, useTokens } from "./ui";

export function useDeliveryTown() {
  const [town, setTown] = useState("Harare");
  const [error, setError] = useState("");
  useFocusEffect(useCallback(() => {
    let active = true;
    void readDeliveryTown().then(value => {
      if (active && value && towns.includes(value)) setTown(value);
    }).catch(() => { if (active) setError("Delivery preference could not be loaded."); });
    return () => { active = false; };
  }, []));
  async function choose(value: string) {
    try {
      await writeDeliveryTown(value);
      setTown(value);
      setError("");
    } catch { setError("Delivery preference could not be saved. Try again."); }
  }
  return { town, error, choose };
}

export function LiveDeliveryHeader() {
  const t = useTokens();
  const shop = useLiveShop()!;
  const { town } = useDeliveryTown();
  return <View style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 8, backgroundColor: t.background }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
      <BrandLogo style={{ width: 124, height: 44 }} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <CurrencySwitch />
        <IconAction name="notifications-outline" label="Notifications" onPress={() => router.push("/notifications")} />
      </View>
    </View>
    <CurrencyNote />
    <Pressable accessibilityRole="button" accessibilityLabel="Change delivery location"
      onPress={() => router.push("/preferences")}
      style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: t.accent }}>
      <Ionicons name="location-outline" size={18} color={t.primary} />
      <View style={{ flex: 1 }}><Label meta>Delivering to {town}, Zimbabwe</Label></View>
      <Ionicons name="chevron-down" size={16} color={t.muted} />
    </Pressable>
    <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Search products" onPress={() => router.push("/search")}
        style={{ flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: t.border, borderRadius: 10, backgroundColor: t.card }}>
        <Ionicons name="search-outline" size={19} color={t.muted} /><Label meta>Search products</Label>
      </Pressable>
      <IconAction name="scan-outline" label="Image search" onPress={() => shop.guest ? shop.openSignIn("Sign in to search using a photo when available.") : router.push("/visual-search")} />
    </View>
  </View>;
}

function RowCurrency(){return <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Label strong>Display currency</Label><CurrencySwitch/></View>}

export function LiveDeliveryPreferences() {
  const { town, error, choose } = useDeliveryTown();
  return <Screen title="Delivery location" density="compact">
    <RowCurrency/>
    <Heading>Where are you shopping from?</Heading>
    <Label>Choose your town. Confirm your full address at checkout.</Label>
    {towns.map(value => <Button key={value} title={value} selected={town === value}
      variant={town === value ? "primary" : "outline"} onPress={() => void choose(value)} />)}
    {!!error && <Notice message={error} />}
    <Button title="Done" onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")} />
  </Screen>;
}
