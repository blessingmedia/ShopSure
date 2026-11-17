import React, { useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { addLine } from "@shopsure/core/domain/commerce.js";
import { basket, setBasket } from "@shopsure/core/demo/native.js";
import { Product, useDemo } from "./state";
import {
  Button,
  Card,
  Heading,
  Label,
  Notice,
  Photo,
  Row,
  useMoney,
  useTokens,
} from "./ui";

export function QuickAdd({
  product,
  close,
  added,
}: {
  product: Product;
  close: () => void;
  added: () => void;
}) {
  const { mutate, busy } = useDemo(),
    { money } = useMoney(),
    t = useTokens(),
    { height } = useWindowDimensions();
  const [size, setSize] = useState(
    product.sizes[0] === "One Size" ? "One Size" : "",
  );
  const [color, setColor] = useState(
    product.colors.length === 1 ? product.colors[0].name : "",
  );
  const [error, setError] = useState("");
  const lock = useRef(false),
    retry = useRef<() => void>(() => {});
  const save = async () => {
    if (lock.current) return;
    lock.current = true;
    retry.current = () => void save();
    try {
      await mutate((s) => {
        const current = s.catalog.find(
          (p) => p.id === product.id && p.status === "Published",
        );
        if (!current) throw Error("This style is no longer available.");
        return setBasket(s, addLine(basket(s), current, { size, color }, 1));
      });
      added();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
    }
  };
  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={() => {
        if (!lock.current) close();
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
          accessibilityLabel="Close quick add"
          onPress={() => !lock.current && close()}
          style={{ flex: 1 }}
        />
        <SafeAreaView
          edges={["bottom", "left", "right"]}
          style={{ padding: 16, maxHeight: height * 0.85 }}
        >
          <ScrollView keyboardShouldPersistTaps="handled">
            <Card>
              <View
                style={{ flexDirection: "row", gap: 12, alignItems: "center" }}
              >
                <View style={{ width: 64 }}>
                  <Photo
                    name={product.image}
                    height={80}
                    fit="cover"
                    label={product.name}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Heading>{product.name}</Heading>
                  <Label strong>{money(product.priceCents)}</Label>
                </View>
              </View>
              <Label strong>
                Colour{color ? ` · ${color}` : " · choose one"}
              </Label>
              <Row>
                {product.colors.map(({ name }) => (
                  <Button
                    key={name}
                    title={name}
                    accessibilityLabel={`Quick add colour ${name}`}
                    selected={color === name}
                    variant={color === name ? "primary" : "secondary"}
                    disabled={
                      !product.variants.some(
                        (v) => v.color === name && v.stock > 0 && !v.stockHold,
                      )
                    }
                    onPress={() => {
                      setColor(name);
                      setError("");
                    }}
                  />
                ))}
              </Row>
              <Label strong>Size{size ? ` · ${size}` : " · choose one"}</Label>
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
                      accessibilityLabel={`Quick add size ${value}${available ? "" : " · unavailable"}`}
                      selected={size === value}
                      disabled={!available}
                      variant={size === value ? "primary" : "secondary"}
                      onPress={() => {
                        setSize(value);
                        setError("");
                      }}
                    />
                  );
                })}
              </Row>
              {error && (
                <Notice message={error} retry={() => retry.current()} />
              )}
              <Button
                title="Add to Bag"
                icon="bag-handle-outline"
                shape="pill"
                disabled={
                  busy ||
                  !size ||
                  !color ||
                  !product.variants.some(
                    (v) =>
                      v.size === size &&
                      v.color === color &&
                      v.stock > 0 &&
                      !v.stockHold,
                  )
                }
                onPress={() => void save()}
              />
              <Button
                title="Keep browsing"
                variant="secondary"
                shape="pill"
                disabled={busy}
                onPress={close}
              />
            </Card>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
