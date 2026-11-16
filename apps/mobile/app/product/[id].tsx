import React, { useState } from "react";
import { Modal, ScrollView, View, Pressable, Alert } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { addLine } from "@shopsure/core/domain/commerce.js";
import {
  basket,
  setBasket,
  toggleWish,
  owner,
} from "@shopsure/core/demo/native.js";
import { useDemo } from "../../src/state";
import {
  Screen,
  Heading,
  Label,
  Button,
  Field,
  Row,
  Photo,
  Notice,
  Empty,
  money,
  useTokens,
} from "../../src/ui";
import { assets } from "../../src/assets";
import { ZoomPhoto } from "../../src/zoom";
export default function ProductDetail() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>(),
    { state, mutate, busy } = useDemo();
  const p = state?.catalog.find((p) => p.id === id && p.status === "Published");
  const existing =
    state && edit ? basket(state).find((l: any) => l.sku === edit) : null;
  const [size, setSize] = useState(existing?.size || ""),
    [color, setColor] = useState(existing?.color || ""),
    [error, setError] = useState(""),
    [guide, setGuide] = useState(false),
    [zoom, setZoom] = useState<string | null>(null),
    [added, setAdded] = useState(false);
  const t = useTokens();
  if (!p || !state)
    return (
      <Screen title="Product">
        <Empty title="This listing is unavailable" />
      </Screen>
    );
  const selected = p.variants.find((v) => v.size === size && v.color === color);
  const add = async () => {
    try {
      setError("");
      await mutate((s) =>
        setBasket(
          s,
          addLine(
            edit ? basket(s).filter((l: any) => l.sku !== edit) : basket(s),
            p,
            { size, color },
            existing?.qty || 1,
          ),
        ),
      );
      setAdded(true);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Screen
      title={p.name}
      footer={
        <>
          <Label strong>{money(p.priceCents)}</Label>
          <Button
            title={busy ? "Saving…" : edit ? "Update bag" : "Add to Bag"}
            disabled={busy}
            onPress={() => void add()}
          />
          {added && (
            <>
              <Label>Saved to your bag.</Label>
              <Button
                title="View Bag"
                variant="secondary"
                onPress={() => router.push("/(tabs)/bag")}
              />
            </>
          )}
        </>
      }
    >
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
      >
        {p.gallery.map((name: string, i: number) => (
          <Pressable
            key={`${name}-${i}`}
            accessibilityRole="button"
            accessibilityLabel="Zoom product photograph"
            onPress={() => setZoom(name)}
            style={{ width: 300, marginRight: 8 }}
          >
            <Photo name={name} height={350} />
          </Pressable>
        ))}
      </ScrollView>
      <Heading>{p.name}</Heading>
      <Label strong>{money(p.priceCents)}</Label>
      {p.originalCents && (
        <Label meta>
          Save {money(p.originalCents - p.priceCents)} from the original price
        </Label>
      )}
      <Label strong>Select size · required</Label>
      <Row>
        {p.sizes.map((v: string) => (
          <Button
            key={v}
            title={v}
            variant={v === size ? "primary" : "secondary"}
            onPress={() => {
              setSize(v);
              setAdded(false);
            }}
          />
        ))}
      </Row>
      <Button
        title="Size guide"
        variant="secondary"
        onPress={() => setGuide(true)}
      />
      <Label strong>Select color · required</Label>
      <Row>
        {p.colors.map((v) => (
          <Button
            key={v.name}
            title={v.name}
            variant={v.name === color ? "primary" : "secondary"}
            onPress={() => {
              setColor(v.name);
              setAdded(false);
            }}
          />
        ))}
      </Row>
      {selected && (
        <Label>
          {selected.stockHold
            ? "Unavailable"
            : `${selected.stock} available in this variant`}
        </Label>
      )}
      {error && <Notice message={error} retry={() => void add()} />}
      <Button
        title={
          (state.wishlists[owner(state)] || []).includes(p.id)
            ? "Remove from wishlist"
            : "Save to wishlist"
        }
        variant="secondary"
        onPress={() =>
          void mutate((s) => toggleWish(s, p.id)).catch((e) =>
            setError(e.message),
          )
        }
      />
      <Heading>Details</Heading>
      <Label>{p.description}</Label>
      <Label meta>
        Ships from {p.origin}. Delivery is quoted at checkout using configured
        pilot road distances. Demo purchase only.
      </Label>
      <Modal
        visible={guide}
        animationType="slide"
        onRequestClose={() => setGuide(false)}
      >
        <Screen title="Size guide" back={false}>
          <Label>
            {p.fit ||
              "Illustrative sizing only. Check garment measurements before choosing."}
          </Label>
          {p.sizeChart?.map((r: any) => (
            <Label key={r.size}>
              {r.size} · UK {r.uk} · EU {r.eu} · {r.measurement}
            </Label>
          ))}
          {p.measurements && <Label>{p.measurements}</Label>}
          <Button title="Done" onPress={() => setGuide(false)} />
        </Screen>
      </Modal>
      <Modal visible={!!zoom} onRequestClose={() => setZoom(null)}>
        <View
          style={{ flex: 1, backgroundColor: t.background, paddingTop: 50 }}
        >
          <Button title="Close image" onPress={() => setZoom(null)} />
          {zoom && <ZoomPhoto name={zoom} />}
        </View>
      </Modal>
    </Screen>
  );
}
