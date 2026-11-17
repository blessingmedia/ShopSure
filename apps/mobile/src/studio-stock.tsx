import React, { useRef, useState } from "react";
import { Keyboard, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { saveListing } from "@shopsure/core/demo/native.js";
import { useDemo, context } from "./state";
import { Screen, Card, Label, Button, Field, Photo, Notice, Empty } from "./ui";
import { StudioBadge } from "./studio-products";

export function StockEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, mutate, busy } = useDemo();
  const product = state?.catalog.find(
    (p) => p.id === id && p.sellerId === state.session?.sellerId,
  );
  // Keep overrides only for edited SKUs; untouched variants use the latest
  // repository values when the shared inventory command runs.
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  const pending = useRef(false);
  if (!state) return null;
  if (
    state.session?.role !== "retailer" ||
    state.stores[state.session.sellerId!]?.status !== "Approved" ||
    !product
  )
    return (
      <Screen title="Edit stock">
        <Empty
          title="This listing is unavailable"
          action="Return to Studio"
          onPress={() => router.replace("/studio")}
        />
      </Screen>
    );
  const save = async () => {
    if (pending.current || saved) return;
    pending.current = true;
    Keyboard.dismiss();
    setError("");
    try {
      const values: Record<string, number> = {};
      for (const [sku, text] of Object.entries(quantities)) {
        if (!/^\d{1,4}$/.test(text.trim()))
          throw Error("Enter whole on-hand quantities from 0 to 9,999.");
        values[sku] = Number(text);
      }
      await mutate((s) => {
        const current = s.catalog.find(
          (p) => p.id === id && p.sellerId === s.session?.sellerId,
        );
        if (!current) throw Error("This listing is no longer available.");
        return saveListing(
          s,
          {
            ...current,
            variants: current.variants.map((v) =>
              values[v.sku] === undefined
                ? v
                : { ...v, onHand: values[v.sku], stockInputMode: "onHand" },
            ),
          },
          current.status,
          context(),
        );
      });
      setSaved(true);
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
    }
  };
  return (
    <Screen
      title="Edit stock"
      density="compact"
      footer={
        <>
          <Label meta>
            Reserved units stay protected. Changes are saved on this phone.
          </Label>
          <Button
            title="Save stock"
            variant="studio"
            disabled={busy || saved}
            onPress={() => void save()}
          />
        </>
      }
    >
      <Card>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ width: 64 }}>
            <Photo
              name={product.image}
              label={product.name}
              height={80}
              fit="contain"
            />
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Label strong>{product.name}</Label>
            <StudioBadge status={product.status} />
          </View>
        </View>
      </Card>
      <Label>
        Enter the units physically on hand. Available stock is recalculated
        after reservations.
      </Label>
      {error && <Notice message={error} retry={() => void save()} />}
      {product.variants.map((v) => (
        <Card key={v.sku}>
          <Label strong>
            {v.size} / {v.color}
          </Label>
          <Label meta>
            Currently: {v.stock} available · {v.reserved || 0} reserved
          </Label>
          <Field
            label="On hand"
            accessibilityLabel={`On-hand stock · ${v.size} / ${v.color}`}
            value={quantities[v.sku] ?? String(v.onHand ?? v.stock)}
            keyboardType="number-pad"
            maxLength={4}
            onChangeText={(value) => {
              setSaved(false);
              setQuantities((values) => ({ ...values, [v.sku]: value }));
            }}
          />
          {v.stockHold && (
            <Label meta>
              This variant is on hold. Editing its count does not clear the
              hold.
            </Label>
          )}
        </Card>
      ))}
    </Screen>
  );
}
