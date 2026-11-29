import React, { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Heading, Label, useTokens } from "./ui";

// Only USD is authoritative in the current catalogue and checkout contract.
// No synthetic exchange rate, preference mutation or server-price mutation.
export function CurrencySwitch() {
  const t = useTokens();
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Display currency"
        accessibilityHint="Current currency is US dollars" accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          minHeight: 44, minWidth: 64, flexDirection: "row", alignItems: "center",
          justifyContent: "center", gap: 4, paddingHorizontal: 10, borderRadius: 22,
          backgroundColor: t.card, borderWidth: 1, borderColor: t.border,
          opacity: pressed ? 0.72 : 1,
        })}>
        <Text style={{ color: t.foreground, fontSize: 13, fontFamily: "Inter-SemiBold" }}>USD</Text>
        <Ionicons name="chevron-down" size={14} color={t.muted} accessible={false} />
      </Pressable>
      <Modal visible={open} transparent animationType="none" onRequestClose={close}>
        <View style={{ flex: 1, backgroundColor: t.overlay, justifyContent: "flex-end" }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close currencies"
            onPress={close} style={{ flex: 1 }} />
          <SafeAreaView edges={["bottom", "left", "right"]} style={{ padding: 16, maxHeight: height * 0.8 }}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Card>
                <Heading>Display currency</Heading>
                <Label>All prices and orders are currently in US dollars.</Label>
                <Button title="USD" selected icon="checkmark" onPress={close} />
                <Button title="ZiG" variant="outline" disabled onPress={() => {}} />
                <Label meta>ZiG pricing is not available yet.</Label>
                <Button title="Done" variant="secondary" onPress={close} />
              </Card>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}
