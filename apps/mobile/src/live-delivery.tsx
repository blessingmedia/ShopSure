import React, { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { towns } from "@shopsure/core/data/config.js";
import { readDeliveryTown, writeDeliveryTown } from "./delivery-preference";
import { useLiveShop } from "./live-shop";
import { IconAction } from "./catalog";
import { CurrencyNote, CurrencySwitch } from "./currency";
import { BrandLogo, Button, Field, Heading, Label, Notice, Screen, Skeleton, useTokens } from "./ui";

export function useDeliveryTown() {
  const shop = useLiveShop();
  const enabled = shop?.deliveryPreferencesEnabled === true;
  const [town, setTown] = useState("Harare");
  const [error, setError] = useState("");
  useFocusEffect(useCallback(() => {
    if (enabled) return;
    let active = true;
    void readDeliveryTown().then(value => {
      if (active && value && towns.includes(value)) setTown(value);
    }).catch(() => { if (active) setError("Delivery preference could not be loaded."); });
    return () => { active = false; };
  }, [enabled]));
  async function choose(value: string) {
    try {
      await writeDeliveryTown(value);
      setTown(value);
      setError("");
    } catch { setError("Delivery preference could not be saved. Try again."); }
  }
  if (enabled && shop) return {
    town: shop.deliveryPreferences.value?.delivery_town ?? null,
    error: shop.deliveryPreferences.error || shop.deliveryError,
    busy: shop.deliveryPreferences.loading || shop.deliveryBusy,
    blocked: !shop.deliveryPreferences.value || Boolean(shop.deliveryPreferences.error),
    choose: (value: string) => shop.saveDeliveryTown(value),
    clear: () => shop.saveDeliveryTown(null),
    refresh: shop.refreshDelivery,
  };
  return { town, error, choose, busy: false, blocked: false };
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
      <View style={{ flex: 1 }}><Label meta>{town ? (shop.deliveryPreferencesEnabled ? `Preferred town: ${town}` : `Delivering to ${town}, Zimbabwe`) : "Choose a delivery location"}</Label></View>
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
  const { town, error, choose, busy, blocked, clear, refresh } = useDeliveryTown();
  const [otherTown, setOtherTown] = useState("");
  return <Screen title="Delivery location" density="compact">
    <RowCurrency/>
    <Heading>Where are you shopping from?</Heading>
    <Label>Choose your town. Confirm your full address at checkout.</Label>
    {busy && blocked && <Skeleton />}
    {towns.map(value => <Button key={value} title={value} selected={town === value}
      disabled={busy || blocked} variant={town === value ? "primary" : "outline"} onPress={() => void choose(value)} />)}
    {clear && <>
      <Field label="Another town" value={otherTown} onChangeText={setOtherTown} maxLength={80} editable={!busy && !blocked} />
      <Button title="Save town" variant="outline" disabled={busy || blocked || !otherTown.trim()}
        onPress={() => void choose(otherTown.trim())} />
    </>}
    {clear && town && <Button title="Clear saved town" variant="secondary" disabled={busy || blocked} onPress={() => void clear()} />}
    {!!error && <Notice message={error} retry={refresh ? () => void refresh() : undefined} />}
    <Button title="Done" disabled={busy} onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")} />
  </Screen>;
}
