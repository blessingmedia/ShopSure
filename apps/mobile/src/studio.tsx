import React, { useState } from "react";
import { Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Picker from "expo-image-picker";
import { File, Paths } from "expo-file-system";
import * as Smart from "@shopsure/core/domain/smartHandoff.js";
import * as Courier from "@shopsure/core/domain/courier.js";
import { calculateInsights } from "@shopsure/core/studio/domain.js";
import { saveListing } from "@shopsure/core/demo/native.js";
import { useDemo, context, Product } from "./state";
import { CredentialQR } from "./qr";
import {
  StudioHeader,
  StudioNavigation,
  StudioOverview,
} from "./studio-overview";
import {
  Screen,
  Card,
  Heading,
  Label,
  Button,
  Field,
  Row,
  Photo,
  Notice,
  Empty,
  money,
  CopyCode,
} from "./ui";
function PickupCode({
  state,
  batch,
  user,
}: {
  state: any;
  batch: any;
  user: any;
}) {
  let value;
  try {
    value = Smart.pickupCredential(state, batch.batchId, user);
  } catch (e) {
    return <Notice message={(e as Error).message} />;
  }
  return (
    <>
      <CredentialQR value={value} label="Retailer pickup QR" />
      <Label>Manual pickup code: {batch.credential.manualCode}</Label>
      <CopyCode value={batch.credential.manualCode} />
    </>
  );
}
export function Studio() {
  const { state, mutate, busy } = useDemo(),
    [tab, setTab] = useState("Overview"),
    [days, setDays] = useState(30),
    [error, setError] = useState("");
  if (!state) return null;
  const user = state.session;
  if (
    user?.role !== "retailer" ||
    state.stores[user.sellerId!]?.status !== "Approved"
  )
    return (
      <Screen title="Studio">
        <Empty title="Approved retailer access required" />
      </Screen>
    );
  const products = state.catalog.filter((p) => p.sellerId === user.sellerId),
    orders = state.orders.filter((o: any) =>
      o.lines.some((l: any) => l.sellerId === user.sellerId),
    );
  const act = async (fn: any) => {
    try {
      await mutate(fn);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const batches = state.pickupBatches.filter(
    (b: any) => b.retailerId === user.sellerId,
  );
  return (
    <Screen
      title="Retailer Studio"
      contentKey={tab}
      density="compact"
      header={<StudioHeader />}
      footerVariant="navigation"
      footer={<StudioNavigation tab={tab} onSelect={setTab} />}
    >
      {error && <Notice message={error} />}
      {tab === "Insights" && (
        <>
          <Row>
            {[7, 30, 90].map((value) => (
              <Button
                key={value}
                title={`${value} days`}
                variant={value === days ? "studio" : "secondary"}
                onPress={() => setDays(value)}
              />
            ))}
          </Row>
          <Card>
            <Heading>Recorded demo sales</Heading>
            <Label>
              Completed sales{" "}
              {money(
                calculateInsights(orders, user.sellerId, days).revenueCents,
              )}
            </Label>
            <Label>
              {calculateInsights(orders, user.sellerId, days).orders} completed
              orders · {calculateInsights(orders, user.sellerId, days).units}{" "}
              units
            </Label>
            <Label meta>
              Derived from persisted demonstration records; no production
              revenue is claimed.
            </Label>
          </Card>
        </>
      )}
      {tab === "Overview" && (
        <StudioOverview
          store={state.stores[user.sellerId!]}
          products={products}
          orders={orders}
          onTab={setTab}
        />
      )}
      {tab === "Insights" && (
        <>
          <Heading>{state.stores[user.sellerId!].name}</Heading>
          <Card>
            <Label>
              {products.filter((p) => p.status === "Published").length}
              published products
            </Label>
            <Label>{orders.length} assigned demo orders</Label>
            <Label meta>
              Insights use recorded orders only. Open Orders for fulfillment
              details.
            </Label>
          </Card>
          <Button
            title="Review inventory"
            variant="studio"
            onPress={() => setTab("Products")}
          />
          <Button
            title="Review fulfillment"
            variant="secondary"
            onPress={() => setTab("Orders")}
          />
        </>
      )}
      {tab === "Products" && (
        <>
          <Button
            title="Create a listing"
            variant="studio"
            onPress={() => router.push("/listing")}
          />
          {!products.length ? (
            <Empty
              title="No listings yet"
              action="Create listing"
              onPress={() => router.push("/listing")}
            />
          ) : (
            products.map((p) => (
              <Card key={p.id}>
                <Photo name={p.image} height={180} />
                <Label strong>{p.name}</Label>
                <Label>
                  {money(p.priceCents)} · {p.status}
                </Label>
                <Label meta>
                  {p.variants.reduce((n, v) => n + v.stock, 0)} available units
                  across {p.variants.length} variants
                </Label>
                <Button
                  title="Edit product / stock"
                  variant="studio"
                  onPress={() => router.push(`/listing?id=${p.id}`)}
                />
              </Card>
            ))
          )}
        </>
      )}
      {tab === "Orders" && (
        <>
          {!orders.length && (
            <Empty title="No assigned orders" action="Browse marketplace" />
          )}
          {batches.map((b: any) => (
            <Card key={b.batchId}>
              <Label strong>SmartHandoff · {b.reference}</Label>
              <Label>{b.handoffState}</Label>
              {b.credential && !b.credential.used && (
                <PickupCode state={state} batch={b} user={user} />
              )}
              {b.verification && b.handoffState !== "COLLECTED" && (
                <>
                  <Label>
                    Courier verified
                    {b.verification.acceptedItems.reduce(
                      (n: number, i: any) => n + i.acceptedQuantity,
                      0,
                    )}
                    units. Check the goods and courier before acknowledgment.
                  </Label>
                  <Button
                    title="Acknowledge physical handoff"
                    disabled={busy || b.handoffState !== "COURIER_VERIFIED"}
                    onPress={() =>
                      Alert.alert(
                        "Confirm handoff?",
                        "Confirm you physically handed the verified merchandise to the assigned courier.",
                        [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Confirm",
                            onPress: () =>
                              void act((s: any) =>
                                Smart.acknowledgeHandoff(
                                  s,
                                  user,
                                  b.batchId,
                                  context(),
                                ),
                              ),
                          },
                        ],
                      )
                    }
                  />
                </>
              )}
              {b.custodyReceiptId && (
                <Label>Receipt: {b.custodyReceiptId}</Label>
              )}
            </Card>
          ))}
          {orders.map((o: any) => (
            <Card key={o.id}>
              <Label strong>{o.id}</Label>
              {o.lines
                .filter((l: any) => l.sellerId === user.sellerId)
                .map((l: any) => (
                  <Label key={l.sku}>
                    {l.name} · {l.size}/{l.color} × {l.qty}
                  </Label>
                ))}
              <Label>{o.status}</Label>
              <Label meta>
                Prepare goods for verified ShopSure pickup. ShopSure handles
                packing and logistics.
              </Label>
              <Button
                title="Confirm availability"
                variant="studio"
                disabled={busy || !o.smartHandoff}
                onPress={() =>
                  void act((s: any) =>
                    Smart.retailerConfirm(s, user, o.id, context()),
                  )
                }
              />
              <Button
                title="Ready for ShopSure pickup"
                disabled={busy || !o.smartHandoff}
                onPress={() =>
                  void act((s: any) =>
                    Smart.retailerReady(s, user, o.id, context()),
                  )
                }
              />
              {__DEV__ && (
                <Button
                  title="Request local demo dispatch"
                  variant="secondary"
                  disabled={busy}
                  onPress={() =>
                    void act((s: any) =>
                      Courier.readyForCourierDemo(s, user, o.id, context()),
                    )
                  }
                />
              )}
            </Card>
          ))}
        </>
      )}
      {tab === "Store" && (
        <Card>
          <Heading>{state.stores[user.sellerId!].name}</Heading>
          <Label>{state.stores[user.sellerId!].description}</Label>
          <Label>{state.stores[user.sellerId!].location} · Approved</Label>
          <Button
            title="Retailer profile / settings"
            variant="studio"
            onPress={() => router.push("/store-settings")}
          />
        </Card>
      )}
    </Screen>
  );
}
export function Listing() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { state, mutate, busy } = useDemo();
  const [listingId] = useState(() => id || context().id("PRODUCT"));
  const existing = state?.catalog.find(
    (p) => p.id === listingId && p.sellerId === state.session?.sellerId,
  );
  const [name, setName] = useState(existing?.name || ""),
    [price, setPrice] = useState(
      existing ? String(existing.priceCents / 100) : "",
    ),
    [category, setCategory] = useState(existing?.category || "Women"),
    [description, setDescription] = useState(existing?.description || ""),
    [sizes, setSizes] = useState(existing?.sizes.join(", ") || "S, M, L"),
    [colors, setColors] = useState(
      existing?.colors.map((c) => c.name).join(", ") || "Emerald",
    ),
    [variants, setVariants] = useState(existing?.variants || []),
    [gallery, setGallery] = useState<string[]>(existing?.gallery || []),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  if (!state) return null;
  const user = state.session;
  if (user?.role !== "retailer")
    return (
      <Screen title="Listing">
        <Empty title="Retailer access required" />
      </Screen>
    );
  const configure = () => {
    const sizeList = [
        ...new Set(
          sizes
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ],
      colorList = [
        ...new Set(
          colors
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ];
    setVariants(
      colorList.flatMap((color, ci) =>
        sizeList.map((size, si) => {
          const old = variants.find(
            (v) => v.size === size && v.color === color,
          );
          return (
            old || { sku: `${listingId}-${ci}-${si}`, size, color, stock: 0 }
          );
        }),
      ),
    );
  };
  const pick = async () => {
    try {
      setError("");
      const p = await Picker.requestMediaLibraryPermissionsAsync();
      if (!p.granted)
        throw Error(
          "Photo access denied. Allow access in Android settings, then retry.",
        );
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsMultipleSelection: true,
        selectionLimit: Math.max(1, 6 - gallery.length),
      });
      if (result.canceled) return;
      const photos = result.assets.slice(0, 6 - gallery.length).map((a) => {
        const source = new File(a.uri),
          target = new File(
            Paths.document,
            `product-${context().id("PHOTO")}.${a.uri.split(".").pop() || "jpg"}`,
          );
        source.copy(target);
        return target.uri;
      });
      setGallery((g) => [...g, ...photos]);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const save = async (target: string) => {
    try {
      setError("");
      if (!variants.length) throw Error("Configure variants and stock first.");
      const productId = listingId;
      const input = {
        ...existing,
        id: productId,
        name,
        priceCents: Math.round(Number(price) * 100),
        category,
        description,
        sizes: sizes
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
        colors: colors
          .split(",")
          .map((x) => ({ name: x.trim(), hex: "#777777" }))
          .filter((x) => x.name),
        variants: variants.map((v) => ({ ...v })),
        image: gallery[0],
        gallery,
        origin: state.stores[user.sellerId!].origin,
        sellerId: user.sellerId,
        status: existing?.status || "Draft",
      };
      await mutate((s) => saveListing(s, input, target, context()));
      setNotice(
        target === "Draft"
          ? "Draft saved."
          : "Submitted for ShopSure review. Publication requires approval.",
      );
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Screen title={existing ? "Edit product" : "Create product"}>
      <Field label="Product name" value={name} onChangeText={setName} />
      <Field
        label="Price in USD"
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
      />
      <Label strong>Category</Label>
      <Row>
        {["Women", "Men", "Jewelry", "Bags", "Shoes", "Accessories"].map(
          (v) => (
            <Button
              key={v}
              title={v}
              variant={category === v ? "studio" : "secondary"}
              onPress={() => setCategory(v)}
            />
          ),
        )}
      </Row>
      <Field
        label="Description"
        value={description}
        onChangeText={setDescription}
        multiline
      />
      <Field
        label="Sizes (comma separated)"
        value={sizes}
        onChangeText={setSizes}
      />
      <Field
        label="Colors (comma separated)"
        value={colors}
        onChangeText={setColors}
      />
      <Button title="Configure variants" variant="studio" onPress={configure} />
      {variants.map((v, i) => (
        <Field
          key={v.sku}
          label={`${v.size} / ${v.color} · available stock`}
          value={String(v.stock)}
          keyboardType="number-pad"
          onChangeText={(value) =>
            setVariants((list) =>
              list.map((x, j) =>
                j === i ? { ...x, stock: Number(value) } : x,
              ),
            )
          }
        />
      ))}
      {gallery.map((uri, i) => (
        <Card key={uri}>
          <Photo name={uri} height={150} />
          <Button
            title={`Remove photo ${i + 1}`}
            variant="secondary"
            onPress={() => setGallery((g) => g.filter((_, j) => i !== j))}
          />
        </Card>
      ))}
      <Button
        title="Add product photographs"
        variant="studio"
        disabled={gallery.length >= 6}
        onPress={() => void pick()}
      />
      {error && <Notice message={error} />}
      {notice && <Label>{notice}</Label>}
      <Button
        title="Save draft"
        variant="secondary"
        disabled={busy}
        onPress={() => void save("Draft")}
      />
      <Button
        title="Submit for review"
        variant="studio"
        disabled={busy}
        onPress={() => void save("Submitted for Review")}
      />
    </Screen>
  );
}
export function StoreSettings() {
  const { state, mutate } = useDemo(),
    [description, setDescription] = useState(
      state?.stores[state?.session?.sellerId || ""]?.description || "",
    ),
    [notice, setNotice] = useState("");
  const user = state?.session;
  if (user?.role !== "retailer")
    return (
      <Screen title="Store settings">
        <Empty title="Retailer access required" />
      </Screen>
    );
  return (
    <Screen title="Store settings">
      <Label>
        Store approval, seller identity and logistics permissions are managed by
        ShopSure.
      </Label>
      <Field
        label="Store description"
        value={description}
        onChangeText={setDescription}
        multiline
      />
      <Button
        title="Save description"
        variant="studio"
        onPress={() =>
          void mutate((s) => ({
            ...s,
            stores: {
              ...s.stores,
              [user.sellerId!]: {
                ...s.stores[user.sellerId!],
                description: description.trim().slice(0, 1000),
              },
            },
          }))
            .then(() => setNotice("Store description saved."))
            .catch((e) => setNotice(e.message))
        }
      />
      <Label>{notice}</Label>
    </Screen>
  );
}
