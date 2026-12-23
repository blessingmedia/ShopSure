import React, { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useShopLocation } from "./shop-location";
import { readDeliveryTown, writeDeliveryTown } from "./delivery-preference";
import { useLiveShop } from "./live-shop";
import { useAppAppearance } from "./appearance";
import { IconAction } from "./catalog";
import { CurrencySwitch } from "./currency";
import { BrandLogo, Button, Field, Heading, Label, Notice, Screen, Skeleton, useTokens } from "./ui";

export function useDeliveryTown() {
  const shop = useLiveShop();
  const enabled = shop?.deliveryPreferencesEnabled === true;
  const [town, setTown] = useState<string | null>(null);
  const [error, setError] = useState("");
  useFocusEffect(useCallback(() => {
    if (enabled) return;
    let active = true;
    void readDeliveryTown().then(value => {
      if (active) setTown(value?.trim() || null);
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

import {useUnreadNotifications} from "./live-notifications";
import {PersonalisePicks} from "./first-visit";
export function LiveDeliveryHeader() {
  const unread=useUnreadNotifications();
  const t = useTokens();
  return <View style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 8, backgroundColor: t.background }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
      <BrandLogo style={{ width: 124, height: 44 }} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <CurrencySwitch />
        <IconAction badgeCount={unread} name="notifications-outline" label="Notifications" onPress={() => router.push("/notifications")} />
      </View>
    </View>
    <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Search products" onPress={() => router.push("/search")}
        style={{ flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: t.border, borderRadius: 10, backgroundColor: t.card }}>
        <Ionicons name="search-outline" size={19} color={t.muted} /><Label meta>Search products</Label>
      </Pressable>
      <IconAction name="scan-outline" label="Image search" onPress={() => router.push("/visual-search")} />
    </View>
  </View>;
}

function RowCurrency(){return <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Label strong>Display currency</Label><CurrencySwitch/></View>}

export function LiveDeliveryPreferences() {
  const { town, error, choose, busy, blocked, clear, refresh } = useDeliveryTown();
  const [otherTown, setOtherTown] = useState("");
  const appearance = useAppAppearance();
  const {location, failed, retry} = useShopLocation();
  const towns = location?.cities ?? [];
  return <Screen title="Preferences" density="compact">
    <Button title="How to use ShopSure" variant="outline" icon="help-circle-outline" onPress={()=>router.push("/welcome")}/>
    <PersonalisePicks edit/>
    <Heading>Appearance</Heading>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {(["light", "dark"] as const).map((mode) => (
        <Button key={mode} title={mode === "light" ? "Light" : "Dark"} selected={appearance.mode === mode}
          variant={appearance.mode === mode ? "primary" : "outline"} disabled={appearance.pending}
          onPress={() => void appearance.choose(mode)} />
      ))}
    </View>
    {!!appearance.error && <Notice message={appearance.error} />}
    <RowCurrency/>
    <Heading>Preferred collection city</Heading>
    <Label>Choose the city where you want to collect your order. Confirm your collection centre at checkout.</Label>
    {town && !towns.includes(town) && <Label>Saved city ? {town}</Label>}
    {failed ? <Notice message="City choices could not be loaded." retry={retry}/> : (!location || (busy && blocked)) && <Skeleton />}
    {towns.map(value => <Button key={value} title={value} selected={town === value}
      disabled={busy || blocked} variant={town === value ? "primary" : "outline"} onPress={() => void choose(value)} />)}
    {(clear || !towns.length) && <>
      <Field label="Another town" value={otherTown} onChangeText={setOtherTown} maxLength={80} editable={!busy && !blocked} />
      <Button title="Save town" variant="outline" disabled={busy || blocked || !otherTown.trim()}
        onPress={() => void choose(otherTown.trim())} />
    </>}
    {clear && town && <Button title="Clear saved town" variant="secondary" disabled={busy || blocked} onPress={() => void clear()} />}
    {!!error && <Notice message={error} retry={refresh ? () => void refresh() : undefined} />}
    <Button title="Done" disabled={busy} onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")} />
  </Screen>;
}
