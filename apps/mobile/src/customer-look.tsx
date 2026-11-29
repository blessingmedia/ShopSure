import React, { useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { lookIds } from "@shopsure/core/data/catalog.js";
import { addLine, resolveVariant } from "@shopsure/core/domain/commerce.js";
import { basket, setBasket } from "@shopsure/core/demo/native.js";
import { Product, useDemo } from "./state";
import {
  Button,
  Card,
  Empty,
  Heading,
  Label,
  Notice,
  Photo,
  Row,
  Screen,
  useMoney,
  useTokens,
} from "./ui";

type Choice = { size: string; color: string };
const hotspots = [
  { x: 68, y: 33 },
  { x: 49, y: 28 },
  { x: 28, y: 61 },
];
function valid(product: Product | undefined, choice?: Choice) {
  if (!product || product.status !== "Published" || !choice) return false;
  try {
    resolveVariant(product, choice);
    return true;
  } catch {
    return false;
  }
}

function OutfitOptions({
  product,
  initial,
  save,
  close,
}: {
  product: Product;
  initial?: Choice;
  save: (choice: Choice) => void;
  close: () => void;
}) {
  const [size, setSize] = useState(
    initial?.size || (product.sizes[0] === "One Size" ? "One Size" : ""),
  );
  const [color, setColor] = useState(
    initial?.color ||
      (product.colors.length === 1 ? product.colors[0].name : ""),
  );
  const t = useTokens(),
    { height } = useWindowDimensions();
  const { money } = useMoney();
  return (
    <Modal transparent visible onRequestClose={close} animationType="none">
      <View
        style={{
          flex: 1,
          backgroundColor: t.overlay,
          justifyContent: "flex-end",
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close outfit options"
          onPress={close}
          style={{ flex: 1 }}
        />
        <SafeAreaView
          edges={["bottom", "left", "right"]}
          style={{ padding: 16, maxHeight: height * 0.8 }}
        >
          <ScrollView keyboardShouldPersistTaps="handled">
            <Card>
              <Heading>{product.name}</Heading>
              <Label strong>{money(product.priceCents)}</Label>
              <Label>Choose your size</Label>
              <Row>
                {product.sizes.map((value) => {
                  const available = product.variants.some(
                    (v) =>
                      v.size === value &&
                      (!color || v.color === color) &&
                      v.stock > 0 &&
                      !v.stockHold,
                  );
                  return (
                    <Button
                      key={value}
                      title={value}
                      accessibilityLabel={`Size ${value}${available ? "" : " · unavailable"}`}
                      disabled={!available}
                      selected={size === value}
                      variant={size === value ? "primary" : "secondary"}
                      onPress={() => setSize(value)}
                    />
                  );
                })}
              </Row>
              <Label>Choose your color</Label>
              <Row>
                {product.colors.map(({ name }) => (
                  <Button
                    key={name}
                    title={name}
                    selected={color === name}
                    disabled={
                      !product.variants.some(
                        (v) => v.color === name && v.stock > 0 && !v.stockHold,
                      )
                    }
                    variant={color === name ? "primary" : "secondary"}
                    onPress={() => setColor(name)}
                  />
                ))}
              </Row>
              <Button
                title="Save outfit selection"
                disabled={!valid(product, { size, color })}
                onPress={() => save({ size, color })}
              />
              <Button title="Cancel" variant="secondary" onPress={close} />
            </Card>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

export default function CustomerLook() {
  const { money } = useMoney();
  const { state, mutate, busy } = useDemo(),
    t = useTokens();
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [active, setActive] = useState<string | null>(null),
    [error, setError] = useState("");
  const lock = useRef(false);
  if (!state) return null;
  const items = lookIds.map((id: string) =>
    state.catalog.find((p) => p.id === id),
  );
  const complete = items.every((p: Product | undefined) =>
    valid(p, p && choices[p.id]),
  );
  const selected = items.find((p: Product | undefined) => p?.id === active);
  const add = async () => {
    if (lock.current) return;
    lock.current = true;
    setError("");
    try {
      await mutate((s) => {
        // Validate all current listings and stock inside one persisted mutation.
        // A failure leaves the original bag intact; no partial outfit is added.
        const lines = lookIds.reduce((lines: any[], id: string) => {
          const p = s.catalog.find(
            (p) => p.id === id && p.status === "Published",
          );
          if (!p || !choices[id])
            throw Error("Review the outfit: a selection is unavailable.");
          return addLine(lines, p, choices[id]);
        }, basket(s));
        return setBasket(s, lines);
      });
      router.push("/(tabs)/bag");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
    }
  };
  return (
    <Screen
      title="The Emerald Edit"
      footer={
        <View style={{ gap: 12 }}>
          <Row>
            <Label>Complete look · 3 pieces</Label>
            <Label strong>
              {money(
                items.reduce(
                  (sum: number, p: Product | undefined) =>
                    sum + (p?.priceCents || 0),
                  0,
                ),
              )}
            </Label>
          </Row>
          <Button
            title="Add complete look"
            disabled={!complete || busy}
            onPress={() => void add()}
          />
        </View>
      }
    >
      <View>
        <Photo
          name="editorial.webp"
          label="Model wearing the emerald blazer, ivory camisole and black handbag"
          aspectRatio={2 / 3}
          fit="contain"
        />
        {items.map(
          (p: Product | undefined, index: number) =>
            p?.status === "Published" && (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`Configure ${p.name}`}
                onPress={() => setActive(p.id)}
                style={{
                  position: "absolute",
                  left: `${hotspots[index].x}%`,
                  top: `${hotspots[index].y}%`,
                  transform: [{ translateX: -22 }, { translateY: -22 }],
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: t.card,
                  borderWidth: 1,
                  borderColor: t.border,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{
                    color: t.primary,
                    fontFamily: "Inter-Bold",
                    fontSize: 16,
                  }}
                >
                  {index + 1}
                </Text>
              </Pressable>
            ),
        )}
      </View>
      <Label meta>
        Included: blazer, camisole and handbag. Trousers, shoes and jewelry are
        styling only.
      </Label>
      {items.map((p: Product | undefined, index: number) =>
        p?.status === "Published" ? (
          <Card key={p.id}>
            <View style={{ flexDirection: "row", gap: 16 }}>
              <View style={{ width: 72 }}>
                <Photo
                  name={p.image}
                  label={p.name}
                  aspectRatio={0.8}
                  fit="contain"
                />
              </View>
              <View style={{ flex: 1, gap: 8 }}>
                <Label strong>
                  {index + 1}. {p.name}
                </Label>
                <Label>{money(p.priceCents)}</Label>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Choose options for ${p.name}`}
                  style={{ minHeight: 44, justifyContent: "center" }}
                  onPress={() => setActive(p.id)}
                >
                  <Text
                    style={{
                      color: t.primary,
                      fontFamily: "Inter-SemiBold",
                      fontSize: 14,
                    }}
                  >
                    {choices[p.id]
                      ? `${choices[p.id].color} / ${choices[p.id].size} · Change`
                      : "Choose options"}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`View ${p.name}`}
                  style={{ minHeight: 44, justifyContent: "center" }}
                  onPress={() =>
                    router.push({
                      pathname: "/product/[id]",
                      params: { id: p.id, ...choices[p.id] },
                    })
                  }
                >
                  <Text
                    style={{
                      color: t.muted,
                      fontFamily: "Inter-Regular",
                      fontSize: 12,
                    }}
                  >
                    Full product details
                  </Text>
                </Pressable>
              </View>
            </View>
          </Card>
        ) : (
          <Empty
            key={lookIds[index]}
            title="This outfit piece is unavailable"
            action="Explore styles"
            onPress={() => router.push("/search")}
          />
        ),
      )}
      {!complete && (
        <Label meta>
          Choose available options for each piece to add the complete look.
        </Label>
      )}
      {!!error && <Notice message={error} retry={() => void add()} />}
      {!!selected && (
        <OutfitOptions
          key={selected.id}
          product={selected}
          initial={choices[selected.id]}
          close={() => setActive(null)}
          save={(choice) => {
            setChoices((previous) => ({ ...previous, [selected.id]: choice }));
            setActive(null);
            setError("");
          }}
        />
      )}
    </Screen>
  );
}
