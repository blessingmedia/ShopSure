import React, { useState } from "react";
import { View, FlatList, Pressable, Text } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { categories, lookIds } from "@shopsure/core/data/catalog.js";
import { owner, toggleWish } from "@shopsure/core/demo/native.js";
import { useDemo, Product } from "./state";
import {
  Screen,
  Card,
  Heading,
  Label,
  Button,
  Field,
  Row,
  Photo,
  Empty,
  Notice,
  money,
  useTokens,
} from "./ui";
import { assets } from "./assets";
export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {products.map((p) => (
        <View key={p.id} style={{ width: "48%" }}>
          <ProductTile product={p} />
        </View>
      ))}
    </View>
  );
}
export function ProductTile({ product: p }: { product: Product }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${money(p.priceCents)}`}
      onPress={() => router.push(`/product/${p.id}`)}
      style={{ flex: 1, gap: 8 }}
    >
      <Photo name={p.image} height={190} />
      <Label>{p.name}</Label>
      <Label strong>{money(p.priceCents)}</Label>
      {p.originalCents && (
        <Label meta>Previously {money(p.originalCents)}</Label>
      )}
    </Pressable>
  );
}
export function Browse({ mode = "home" }: { mode?: string }) {
  const { state } = useDemo();
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("All");
  if (!state) return null;
  const saved = state.wishlists[owner(state)] || [];
  const products = state.catalog.filter(
    (p) =>
      p.status === "Published" &&
      (mode !== "wishlist" || saved.includes(p.id)) &&
      (mode !== "look" || lookIds.includes(p.id)) &&
      (category === "All" || p.category === category) &&
      `${p.name} ${p.category}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <Screen
      title={
        mode === "home"
          ? "ShopSure"
          : mode === "look"
            ? "Shop the Look"
            : mode === "wishlist"
              ? "Your wishlist"
              : mode === "categories"
                ? "Categories"
                : mode === "trends"
                  ? "Trending styles"
                  : "Search"
      }
      back={!["home", "categories", "trends"].includes(mode)}
      list={
        mode === "home"
          ? undefined
          : {
              data: products,
              renderItem: ({ item }) => <ProductTile product={item} />,
              empty: (
                <Empty
                  title={
                    mode === "wishlist"
                      ? "Save something you love"
                      : "No styles found"
                  }
                  action="Explore styles"
                  onPress={() => {
                    setQuery("");
                    setCategory("All");
                    if (mode === "wishlist") router.push("/(tabs)");
                  }}
                />
              ),
            }
      }
    >
      {mode === "home" && (
        <>
          <Image
            source={assets["shopsure_logo_transparent_background.png"]}
            contentFit="contain"
            style={{ height: 60, width: 180 }}
          />
          <Label meta>Delivering along the Harare–Gweru pilot corridor</Label>
          <Button
            title={
              "Delivery location · " +
              (state.preferences[owner(state)]?.town || "Harare")
            }
            variant="secondary"
            onPress={() => router.push("/preferences")}
          />
          <Row>
            <Button
              title="Search"
              variant="secondary"
              onPress={() => router.push("/search")}
            />
            <Button
              title="Image search"
              variant="secondary"
              onPress={() => router.push("/visual-search")}
            />
          </Row>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Shop the curated emerald look"
            onPress={() => router.push("/look")}
          >
            <Photo name="hero-green.webp" height={210} />
          </Pressable>
          <Heading>Fresh finds, local style</Heading>
        </>
      )}
      <Field
        label="Search styles"
        value={query}
        onChangeText={setQuery}
        placeholder="Blazers, bags, shoes…"
        returnKeyType="search"
      />
      <Row>
        {["All", ...categories.map((c) => c.id)].map((id) => (
          <Button
            key={id}
            title={id}
            variant={id === category ? "primary" : "secondary"}
            onPress={() => setCategory(id)}
          />
        ))}
      </Row>
      {mode === "home" &&
        (!products.length ? (
          <Empty
            title="No styles found"
            action="Explore all styles"
            onPress={() => {
              setQuery("");
              setCategory("All");
            }}
          />
        ) : (
          <ProductGrid products={products.slice(0, 6)} />
        ))}
      {mode === "home" && (
        <>
          <Heading>Men Picks</Heading>
          <ProductGrid
            products={state.catalog
              .filter((p) => p.status === "Published" && p.category === "Men")
              .slice(0, 4)}
          />
          <Heading>Women Picks</Heading>
          <ProductGrid
            products={state.catalog
              .filter((p) => p.status === "Published" && p.category === "Women")
              .slice(0, 4)}
          />
          <Button
            title="Shop the Look"
            variant="secondary"
            onPress={() => router.push("/look")}
          />
          <Heading>Trending styles</Heading>
          <ProductGrid
            products={state.catalog
              .filter((p) => p.status === "Published" && p.isNew)
              .slice(0, 4)}
          />
        </>
      )}
    </Screen>
  );
}
