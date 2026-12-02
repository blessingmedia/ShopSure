import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { chooseImageUpload } from "./customer-photo";
import { apiOrigin, liveAuth, liveRequest } from "./live-api";
import { CurrencyNote, CurrencySwitch } from "./currency";
import { useLiveShop, type LiveProduct } from "./live-shop";
import {
  Button,
  Card,
  Empty,
  Field,
  Heading,
  Label,
  Notice,
  Photo,
  Row,
  Screen,
  Skeleton,
  money,
  useMoney,
} from "./ui";

type Variant = {
  id: string;
  size: string | null;
  colour?: string | null;
  stock: number;
};
type Product = {
  id: string;
  name: string;
  base_minor: number;
  active: boolean;
  variants: Variant[];
  photo_keys: string[];
};
const cataloguePath = "/api/retailer/products";
const stockCount = (value: string) =>
  /^\d{1,6}$/.test(value) && Number(value) <= 100000;
const messages: Record<string, string> = {
  retailer_approval_required:
    "An approved retailer account is required to open Studio.",
  product_needs_two_photos:
    "Add at least two different photos before publishing.",
  duplicate_photo: "That photo is already in this gallery.",
  gallery_changed: "The gallery changed. Refresh your products.",
  variant_stock_changed: "Stock changed. Refresh your products.",
};

export function LiveRetailerStudio() {
  const shop = useLiveShop();
  const [products, setProducts] = useState<Product[]>();
  const [selected, setSelected] = useState("");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const product = products?.find(({ id }) => id === selected);

  async function read() {
    setProducts(await shop!.requestWithSession<Product[]>(cataloguePath));
  }
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      if (failure instanceof ApiFailure) {
        if (failure.outcomeUnknown) setCreating(false);
        setError(
          failure.outcomeUnknown
            ? "The change could not be confirmed. Refresh your products before trying again."
            : (messages[failure.code ?? ""] ?? failure.message),
        );
      } else {
        setError((failure as Error).message);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const enabled = shop?.pilotRetailer;
  useEffect(() => {
    if (enabled) void run(read);
  }, [enabled]);

  if (!enabled)
    return (
      <Screen title="Studio">
        <Empty
          title="Studio is unavailable"
          action="Go to Shop"
          onPress={() => router.replace("/(tabs)")}
        />
      </Screen>
    );
  const write = (path: string, body: object) =>
    run(async () => {
      await shop!.requestWithSession(path, "PUT", body);
      await read();
    });
  return (
    <Screen title="Studio catalogue">
      <Row><Label>Display currency</Label><CurrencySwitch /></Row>
      <CurrencyNote />
      {!!error && (
        <Notice
          message={error}
          retry={() => void run(read)}
          retryLabel="Refresh products"
        />
      )}
      {!products && !error && <Skeleton label="Loading Studio products" />}
      {products && !creating && !product && (
        <>
          {!products.length ? (
            <Empty
              title="No products yet"
              action="Create product draft"
              onPress={() => setCreating(true)}
            />
          ) : (
            <Button
              title="Create product draft"
              disabled={busy}
              onPress={() => setCreating(true)}
            />
          )}
          {products.map((item) => (
            <Card key={item.id}>
              <Heading>{item.name}</Heading>
              <Label>
                {item.active ? "Published" : "Draft"} · Base {money(item.base_minor)}
              </Label>
              <Button
                title={"Manage " + item.name}
                variant="secondary"
                disabled={busy}
                onPress={() => setSelected(item.id)}
              />
            </Card>
          ))}
        </>
      )}
      {creating && (
        <NewProduct
          busy={busy || !!error}
          save={(input) =>
            void run(async () => {
              const created = await shop!.requestWithSession<Product>(
                cataloguePath,
                "POST",
                input,
              );
              setSelected(created.id);
              setCreating(false);
              await read();
            })
          }
          cancel={() => setCreating(false)}
        />
      )}
      {product && !creating && (
        <ManageProduct
          key={product.id}
          product={product}
          busy={busy || !!error}
          back={() => setSelected("")}
          addPhoto={() =>
            void run(async () => {
              const upload = await chooseImageUpload();
              if (!upload) return;
              await shop!.requestWithSession(
                cataloguePath + "/" + product.id + "/photo",
                "PUT",
                undefined,
                { upload },
              );
              await read();
            })
          }
          write={(section, body) =>
            void write(cataloguePath + "/" + product.id + "/" + section, body)
          }
        />
      )}
    </Screen>
  );
}

function NewProduct({
  busy,
  save,
  cancel,
}: {
  busy: boolean;
  save: (body: object) => void;
  cancel: () => void;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [variants, setVariants] = useState([
    { size: "", colour: "", stock: "" },
  ]);
  const canSave =
    name.trim() &&
    /^\d{1,7}$/.test(price) &&
    Number(price) > 0 &&
    Number(price) <= 1000000 &&
    variants.every((v) => stockCount(v.stock)) &&
    new Set(
      variants.map(({ size, colour }) =>
        JSON.stringify([
          size.trim().toLowerCase(),
          colour.trim().toLowerCase(),
        ]),
      ),
    ).size === variants.length;
  function edit(
    index: number,
    field: "size" | "colour" | "stock",
    value: string,
  ) {
    setVariants((items) =>
      items.map((item, position) =>
        position === index ? { ...item, [field]: value } : item,
      ),
    );
  }
  return (
    <Card>
      <Heading>Product draft</Heading>
      <Field
        label="Product name"
        value={name}
        onChangeText={setName}
        editable={!busy}
        maxLength={120}
      />
      <Field
        label="Base price in US cents"
        value={price}
        onChangeText={setPrice}
        editable={!busy}
        keyboardType="number-pad"
        maxLength={7}
      />
      {variants.map((variant, index) => (
        <View key={index} style={{ gap: 8 }}>
          <Field
            label={
              variants.length === 1
                ? "Size (optional for one size)"
                : `Size for option ${index + 1} (optional)`
            }
            value={variant.size}
            onChangeText={(value) => edit(index, "size", value)}
            editable={!busy}
            maxLength={40}
          />
          <Field
            label={
              variants.length === 1
                ? "Colour (optional)"
                : `Colour for option ${index + 1} (optional)`
            }
            value={variant.colour}
            onChangeText={(value) => edit(index, "colour", value)}
            editable={!busy}
            maxLength={40}
          />
          <Field
            label={"Stock for option " + (index + 1)}
            value={variant.stock}
            onChangeText={(value) => edit(index, "stock", value)}
            editable={!busy}
            keyboardType="number-pad"
            maxLength={6}
          />
        </View>
      ))}
      {variants.length < 16 && (
        <Button
          title="Add variant"
          variant="secondary"
          disabled={busy}
          onPress={() =>
            setVariants([...variants, { size: "", colour: "", stock: "" }])
          }
        />
      )}
      {variants.length > 1 && (
        <Button
          title="Remove last variant"
          variant="secondary"
          disabled={busy}
          onPress={() => setVariants(variants.slice(0, -1))}
        />
      )}
      <Button
        title="Save draft"
        disabled={busy || !canSave}
        onPress={() =>
          save({
            name,
            base_minor: Number(price),
            variants: variants.map((v) => ({
              size: v.size.trim() || null,
              ...(v.colour.trim() && { colour: v.colour.trim() }),
              stock: Number(v.stock),
            })),
          })
        }
      />
      <Button title="Back to products" variant="secondary" onPress={cancel} />
    </Card>
  );
}

function ManageProduct({
  product,
  busy,
  write,
  addPhoto,
  back,
}: {
  product: Product;
  busy: boolean;
  write: (section: string, body: object) => void;
  addPhoto: () => void;
  back: () => void;
}) {
  const [selected, setSelected] = useState("");
  const [stock, setStock] = useState<Record<string, string>>({});
  const [cookie, setCookie] = useState("");
  useEffect(() => {
    let current = true;
    void Promise.resolve(liveAuth?.getCookie())
      .then((value) => {
        if (current && value) setCookie(value);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);
  const keys = product.photo_keys;
  const photo = keys.includes(selected) ? selected : keys[0];
  const changeGallery = (next: string[]) =>
    write("gallery", { keys: next, expected_keys: keys });
  return (
    <>
      <Card>
        <Heading>{product.name}</Heading>
        <Label>{product.active ? "Published" : "Draft"}</Label>
        <Label>Retailer base price: {money(product.base_minor)}</Label>
        {product.active && <PublishedPrice productId={product.id} /> }
        {photo && apiOrigin && cookie && (
          <Photo
            key={photo}
            name={
              new URL(
                cataloguePath + "/" + product.id + "/photo/" + photo,
                apiOrigin,
              ).href
            }
            label={"Photo " + (keys.indexOf(photo) + 1) + " of " + keys.length}
            headers={{ Cookie: cookie }}
          />
        )}
        {keys.length > 1 && (
          <Button
            title="Next photo"
            variant="secondary"
            onPress={() =>
              setSelected(keys[(keys.indexOf(photo) + 1) % keys.length])
            }
          />
        )}
        {!product.active && (
          <>
            <Label>
              {keys.length} photos · Two different photos required to publish
            </Label>
            <Row>
              <Button
                title="Add photo"
                variant="secondary"
                disabled={busy || keys.length >= 6}
                onPress={addPhoto}
              />
              {photo && photo !== keys[0] && (
                <Button
                  title="Make cover"
                  variant="secondary"
                  disabled={busy}
                  onPress={() =>
                    changeGallery([
                      photo,
                      ...keys.filter((key) => key !== photo),
                    ])
                  }
                />
              )}
              {photo && (
                <Button
                  title="Remove photo"
                  variant="secondary"
                  disabled={busy}
                  onPress={() =>
                    changeGallery(keys.filter((key) => key !== photo))
                  }
                />
              )}
            </Row>
          </>
        )}
        <Button
          title={product.active ? "Unpublish" : "Publish product"}
          disabled={busy || (!product.active && keys.length < 2)}
          onPress={() => write("publication", { active: !product.active })}
        />
      </Card>
      <Card>
        <Heading>Variant stock</Heading>
        {product.variants.map((variant) => {
          const value = stock[variant.id] ?? String(variant.stock);
          const details = [variant.size ?? "One size", variant.colour]
            .filter(Boolean)
            .join(" · ");
          return (
            <View key={variant.id} style={{ gap: 8 }}>
              <Field
                label={"Stock · " + details}
                value={value}
                editable={!busy}
                keyboardType="number-pad"
                maxLength={6}
                onChangeText={(next) =>
                  setStock({ ...stock, [variant.id]: next })
                }
              />
              <Button
                title={"Save stock · " + details}
                variant="secondary"
                disabled={
                  busy || !stockCount(value) || Number(value) === variant.stock
                }
                onPress={() =>
                  write("variants/" + variant.id, {
                    stock: Number(value),
                    expected_stock: variant.stock,
                  })
                }
              />
            </View>
          );
        })}
      </Card>
      <Button title="Back to products" variant="secondary" onPress={back} />
    </>
  );
}


// Only preview the actual public customer price of a published product.
// Never infer a markup from the retailer's private base price.
function PublishedPrice({ productId }: { productId: string }) {
  const display = useMoney();
  const [result, setResult] = useState<{ price?: number; error?: boolean }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setResult(undefined);
    void liveRequest<LiveProduct>("/api/catalogue/" + encodeURIComponent(productId), "GET", undefined, { signal: controller.signal })
      .then(product => {
        if (controller.signal.aborted) return;
        if (product.id !== productId || !Number.isSafeInteger(product.price_minor) || product.price_minor < 0)
          setResult({ error: true });
        else setResult({ price: product.price_minor });
      }).catch(() => { if (!controller.signal.aborted) setResult({ error: true }); });
    return () => controller.abort();
  }, [productId, attempt]);
  return <View style={{ gap: 6 }}>
    <Label strong>Customer-facing price</Label>
    {!result && <Skeleton shape="form" label="Checking the customer-facing price" />}
    {result?.error && <Notice message="The published price could not be checked." retry={() => setAttempt(value => value + 1)} />}
    {result?.price !== undefined && <>
      <Label>{money(result.price)}</Label>
      {display.currency === "ZWG" && <Label>{display.money(result.price)}</Label>}
      <Button title="Refresh published price" variant="outline"
        onPress={() => { void display.refresh(); setAttempt(value => value + 1); }} />
    </>}
  </View>;
}
