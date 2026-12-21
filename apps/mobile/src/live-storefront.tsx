import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { liveRequest } from "./live-api";
import { CatalogueTile } from "./live-screens";
import type { LiveProduct } from "./live-shop";
import {
  Button,
  Card,
  Empty,
  Heading,
  Label,
  Notice,
  Screen,
  Skeleton,
} from "./ui";

type Store = {
  id: string;
  name: string;
  description: string;
  collections: { id: string; name: string; product_ids: string[] }[];
  products: LiveProduct[];
};

export function LiveStorefront() {
  const { sellerId } = useLocalSearchParams<{ sellerId: string }>();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    id: string;
    store?: Store;
    absent?: boolean;
    error?: boolean;
  }>();
  const [selection, setSelection] = useState<{
    storeId: string;
    collectionId: string;
  }>();
  useEffect(() => {
    if (!sellerId) return;
    const abort = new AbortController();
    void liveRequest<Store>(
      "/api/catalogue/stores/" + encodeURIComponent(sellerId),
      "GET",
      undefined,
      { signal: abort.signal },
    ).then(
      (store) => {
        if (abort.signal.aborted) return;
        if (
          typeof store?.name !== "string" ||
          !Array.isArray(store.products) ||
          !Array.isArray(store.collections)
        )
          return setState({ id: sellerId, error: true });
        setState({ id: sellerId, store });
      },
      (error) => {
        if (!abort.signal.aborted)
          setState({
            id: sellerId,
            ...(error instanceof ApiFailure && error.status === 404
              ? { absent: true }
              : { error: true }),
          });
      },
    );
    return () => abort.abort();
  }, [sellerId, attempt]);

  const current = state?.id === sellerId ? state : undefined;
  const store = current?.store;
  const active =
    selection?.storeId === sellerId
      ? store?.collections.find(({ id }) => id === selection.collectionId)
      : undefined;
  const selected = active ? new Set(active.product_ids) : undefined;
  const products = store?.products.filter(
    ({ id }) => !selected || selected.has(id),
  );
  const browse = () => router.replace("/(tabs)");
  const retry = () => {
    setState(undefined);
    setAttempt((value) => value + 1);
  };
  return (
    <Screen title={store?.name ?? "Storefront"} density="compact">
      {!sellerId || current?.absent ? (
        <Empty
          title="This storefront is unavailable"
          action="Browse Shop"
          onPress={browse}
        />
      ) : current?.error ? (
        <Notice message="The storefront could not be loaded." retry={retry} />
      ) : !store ? (
        <>
          <Skeleton />
          <Skeleton />
        </>
      ) : (
        <>
          {store.description ? (
            <Card>
              <Label>{store.description}</Label>
            </Card>
          ) : null}
          {store.collections.length > 0 && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Button
                title="All products"
                shape="pill"
                variant={active ? "outline" : "secondary"}
                selected={!active}
                onPress={() => setSelection(undefined)}
              />
              {store.collections.map(({ id, name }) => (
                <Button
                  key={id}
                  title={name}
                  shape="pill"
                  variant={active?.id === id ? "secondary" : "outline"}
                  selected={active?.id === id}
                  onPress={() =>
                    setSelection({ storeId: store.id, collectionId: id })
                  }
                />
              ))}
            </View>
          )}
          <Heading>{active?.name ?? "Products"}</Heading>
          {products?.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              {products.map((product) => (
                <View
                  key={product.id}
                  style={{ flexBasis: "47%", flexGrow: 1 }}
                >
                  <CatalogueTile product={product} />
                </View>
              ))}
            </View>
          ) : (
            <Empty
              title="No products are available"
              action="Browse Shop"
              onPress={browse}
            />
          )}
        </>
      )}
    </Screen>
  );
}
