import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { displayCurrencies } from "@shopsure/core/domain/currency.js";
import {
  Button,
  Card,
  Heading,
  Label,
  Notice,
  useMoney,
  useTokens,
} from "./ui";

export function CurrencyNote() {
  const { currency } = useMoney();
  return currency === "USD" ? null : (
    <Label meta>Demo conversion · Orders recorded in USD.</Label>
  );
}

export function CurrencySwitch() {
  const { currency, setCurrency } = useMoney(),
    t = useTokens(),
    { height } = useWindowDimensions();
  const [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [attempt, setAttempt] = useState("USD");
  const choose = async (code: string) => {
    if (saving) return;
    setSaving(true);
    setAttempt(code);
    try {
      await setCurrency(code);
      setError("");
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <Button
        title={`${displayCurrencies[currency].label} ⌄`}
        accessibilityLabel="Display currency"
        variant="secondary"
        shape="pill"
        onPress={() => setOpen(true)}
      />
      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={() => {
          if (!saving) setOpen(false);
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: t.overlay,
            justifyContent: "flex-end",
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close currencies"
            disabled={saving}
            onPress={() => setOpen(false)}
            style={{ flex: 1 }}
          />
          <SafeAreaView
            edges={["bottom", "left", "right"]}
            style={{ padding: 16, maxHeight: height * 0.8 }}
          >
            <ScrollView>
              <Card>
                <Heading>Display currency</Heading>
                <Label>Choose how you see prices.</Label>
                {Object.entries(displayCurrencies).map(
                  ([code, data]: [string, any]) => (
                    <Button
                      key={code}
                      title={data.label}
                      selected={currency === code}
                      disabled={saving}
                      variant={currency === code ? "primary" : "secondary"}
                      onPress={() => void choose(code)}
                    />
                  ),
                )}
                <Label meta>
                  ZiG and ZAR use the prototype’s illustrative rates: US$1 = ZiG
                  30 or R18. These are demo conversions, not live exchange
                  rates. Orders stay in USD.
                </Label>
                {error && (
                  <Notice message={error} retry={() => void choose(attempt)} />
                )}
                <Button
                  title="Done"
                  variant="secondary"
                  disabled={saving}
                  onPress={() => setOpen(false)}
                />
              </Card>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}
