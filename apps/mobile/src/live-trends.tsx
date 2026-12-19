import React, { useMemo } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ShoppingEmpty } from "./discovery-ui";
import { apiOrigin } from "./live-api";
import { cataloguePageSize, useLiveShop, type LiveProduct } from "./live-shop";
import { Button, Card, Heading, Label, Notice, Photo, Screen, Skeleton, useMoney, useTokens } from "./ui";

function rankProducts(products: LiveProduct[]) {
  const categoryPositions = new Map<string, number>();
  return products
    .map((product) => ({
      product,
      cover: product.image_key || product.photo_keys?.[0],
      available: product.variants.filter((variant) => variant.inStock).length,
    }))
    .filter(({ cover, available }) => cover && available > 0)
    .sort((a, b) => b.available - a.available || a.product.id.localeCompare(b.product.id))
    .map((entry) => {
      const category = entry.product.category || "";
      const position = categoryPositions.get(category) ?? 0;
      categoryPositions.set(category, position + 1);
      return { id: entry.product.id, ...entry, position };
    })
    .sort((a, b) => a.position - b.position);
}

const emptyProducts: LiveProduct[] = [];
const frame = { width: "100%" as const, maxWidth: 540, alignSelf: "center" as const };

export function LiveTrends() {
  const shop = useLiveShop()!;
  const { money, refresh: refreshCurrency } = useMoney();
  const { accent } = useTokens();
  const products = shop.catalogue.value ?? emptyProducts;
  const ranked = useMemo(() => {
    const pages = [];
    for (let offset = 0; offset < products.length; offset += cataloguePageSize) {
      pages.push(rankProducts(products.slice(offset, offset + cataloguePageSize)));
    }
    return pages.flat();
  }, [products]);
  const refresh = () => void Promise.all([shop.catalogue.refresh(), refreshCurrency()]);
  const loadMore = () => void shop.loadMoreCatalogue();
  const loading = (!shop.catalogue.value && !shop.catalogue.error) || shop.moreLoading;
  const error = shop.catalogue.error || shop.moreError;

  return (
    <Screen
      title="Trends"
      back={false}
      density="compact"
      list={{
        columns: 1,
        data: ranked,
        renderItem: ({ item }: { item: ReturnType<typeof rankProducts>[number] }) => (
          <View style={frame}>
            <Card spacing="compact">
              {item.cover && apiOrigin && (
                <Photo
                  name={new URL("/media/" + encodeURIComponent(item.cover) + "/thumb", apiOrigin).href}
                  aspectRatio={0.83}
                  label={item.product.name}
                />
              )}
              {!!item.product.category && <Label meta>{item.product.category}</Label>}
              <Heading>{item.product.name}</Heading>
              <Label strong>{money(item.product.price_minor)}</Label>
              <Button
                title="View product"
                accessibilityLabel={"View " + item.product.name}
                onPress={() => router.push("/product/" + item.id)}
              />
            </Card>
          </View>
        ),
        empty: !loading && !error && !shop.hasMoreCatalogue && (
          <ShoppingEmpty
            title="No in-stock picks right now"
            description="Check again for newly available styles."
            action="Refresh Trends"
            onPress={refresh}
          />
        ),
        footer: loading ? (
          <View style={[frame, { gap: 12 }]} accessibilityRole="progressbar" accessibilityLabel="Loading styles">
            <View style={{ aspectRatio: 0.83, backgroundColor: accent, borderRadius: 12 }} />
            <Skeleton />
          </View>
        ) : error ? (
          <Notice message={error} retry={shop.catalogue.error ? refresh : loadMore} />
        ) : shop.hasMoreCatalogue ? (
          <Button title="Load more styles" variant="outline" onPress={loadMore} />
        ) : null,
      }}
    >
      {null}
    </Screen>
  );
}
