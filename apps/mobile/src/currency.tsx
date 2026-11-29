import React, { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Heading, Label, Notice, useMoney, useTokens } from "./ui";
import type { DisplayCurrency } from "./display-money";

export function CurrencyNote() {
  const { currency, preference, stale, available } = useMoney();
  if (currency === "ZWG") return <Label meta>{stale ? "ZiG estimates · Last known rate" : "ZiG display estimates · Checkout currency confirmed separately"}</Label>;
  if (preference === "ZWG" && !available) return <Label meta>ZiG pricing unavailable · Showing USD</Label>;
  return null;
}
export function CurrencySwitch() {
  const t = useTokens(), state = useMoney();
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState("");
  const close = () => { if (!saving) setOpen(false); };
  async function choose(code: DisplayCurrency) {
    if (saving) return;
    setSaving(true); setError("");
    try { await state.select(code); setOpen(false); }
    catch (failure) { setError((failure as Error).message); }
    finally { setSaving(false); }
  }
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Display currency"
      accessibilityHint={state.currency === "ZWG" ? "Current display currency is ZiG" : "Current display currency is US dollars"}
      accessibilityState={{ expanded: open }}
      onPress={() => { setOpen(true); setError(""); void state.refresh(); }}
      style={({ pressed }) => ({
        minHeight: 44, minWidth: 64, flexDirection: "row", alignItems: "center",
        justifyContent: "center", gap: 4, paddingHorizontal: 10, borderRadius: 22,
        backgroundColor: t.card, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.72 : 1,
      })}>
      <Text style={{ color: t.foreground, fontSize: 13, fontFamily: "Inter-SemiBold" }}>{state.currency === "ZWG" ? "ZiG" : "USD"}</Text>
      <Ionicons name="chevron-down" size={14} color={t.muted} accessible={false} />
    </Pressable>
    <Modal visible={open} transparent animationType="none" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: t.overlay, justifyContent: "flex-end" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close currencies" onPress={close} disabled={saving} style={{ flex: 1 }} />
        <SafeAreaView edges={["bottom", "left", "right"]} style={{ padding: 16, maxHeight: height * 0.85 }}>
          <ScrollView keyboardShouldPersistTaps="handled"><Card>
            <Heading>Display currency</Heading>
            <Label>Choose how you see prices. Your order currency is confirmed at checkout.</Label>
            <Button title="USD" selected={state.currency === "USD"} icon={state.currency === "USD" ? "checkmark" : undefined}
              variant={state.currency === "USD" ? "primary" : "outline"} disabled={saving} onPress={() => void choose("USD")} />
            <Button title="ZiG" selected={state.currency === "ZWG"} icon={state.currency === "ZWG" ? "checkmark" : undefined}
              variant={state.currency === "ZWG" ? "primary" : "outline"} disabled={saving || !state.available} onPress={() => void choose("ZWG")} />
            {!state.available && <Label meta>{state.loading ? "Checking ZiG availability…" : "ZiG pricing is not available yet."}</Label>}
            {state.available && <Label meta>{state.stale ? "Last known rate. ZiG prices are estimates." : "ZiG prices are display estimates, not payment quotes."}</Label>}
            {state.available && !state.quoteAvailable && <Label meta>ZiG estimates only. New ZiG quotes are unavailable.</Label>}
            {!!state.error && <Notice message={state.error} />}
            <Button title="Refresh rates" variant="outline" disabled={saving || state.loading} onPress={() => void state.refresh(true)} />
            {!!error && <Notice message={error} />}
            {state.labControls}
            <Button title="Done" variant="secondary" disabled={saving} onPress={close} />
          </Card></ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  </>;
}
