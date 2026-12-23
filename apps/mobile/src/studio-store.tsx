import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import * as Picker from "expo-image-picker";
import { File, Paths } from "expo-file-system";
import {
  saveRetailerCollection,
  saveRetailerStore,
} from "@shopsure/core/demo/native.js";
import { shippingConfig } from "@shopsure/core/data/config.js";
import { context, useDemo } from "./state";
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
  useTokens,
} from "./ui";
import { StudioBadge } from "./studio-products";

const sections = [
  {
    id: "details",
    title: "Storefront details",
    caption: "Name, description and photographs",
    icon: "storefront-outline",
  },
  {
    id: "collections",
    title: "Collections",
    caption: "Organise your fashion edit",
    icon: "pricetags-outline",
  },
  {
    id: "hours",
    title: "Business hours",
    caption: "When ShopSure can collect",
    icon: "time-outline",
  },
  {
    id: "corridor",
    title: "Delivery corridor",
    caption: "Configured pilot coverage",
    icon: "car-outline",
  },
  {
    id: "returns",
    title: "Return policy & notes",
    caption: "Platform policy and pickup instructions",
    icon: "return-down-back-outline",
  },
  {
    id: "payout",
    title: "Payment settings",
    caption: "Fictional demo preferences only",
    icon: "card-outline",
  },
  {
    id: "review",
    title: "ShopSure review status",
    caption: "Store and listing approvals",
    icon: "shield-checkmark-outline",
  },
] as const;

export function StudioStore({ onInsights }: { onInsights: () => void }) {
  const { state } = useDemo(),
    t = useTokens();
  if (!state || state.session?.role !== "retailer") return null;
  const store = state.stores[state.session.sellerId!];
  const products = state.catalog.filter(
    (p) => p.sellerId === store.id && p.status === "Published",
  );
  const collections = state.collections.filter(
    (c: any) => c.sellerId === store.id,
  );
  return (
    <>
      <Heading>Store</Heading>
      <Label meta>Your business details and Studio settings.</Label>
      <Card spacing="compact">
        <Photo
          name={store.cover}
          label={`${store.name} cover`}
          aspectRatio={768 / 167}
        />
        <View style={{ padding: 8, gap: 12 }}>
          <View
            importantForAccessibility="no-hide-descendants"
            style={{
              marginTop: -36,
              width: 56,
              height: 56,
              borderRadius: 28,
              overflow: "hidden",
              borderWidth: 3,
              borderColor: t.card,
              backgroundColor: t.accent,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {store.logo ? (
              <View style={{ width: "100%" }}>
                <Photo
                  key={store.logo}
                  name={store.logo}
                  height={50}
                  fit="contain"
                />
              </View>
            ) : (
              <Text
                style={{
                  color: t.primary,
                  fontSize: 20,
                  fontFamily: "Inter-Bold",
                }}
              >
                {store.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((word: string) => word[0])
                  .join("")
                  .toUpperCase()}
              </Text>
            )}
          </View>
          <Heading>{store.name}</Heading>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Ionicons name="location-outline" size={18} color={t.muted} />
            <Label meta>{store.location}</Label>
          </View>
          <Label>{store.description}</Label>
          <StudioBadge status={store.status} label="Approved demo store" />
          <View style={{ alignItems: "flex-start" }}>
            <Button
              title="View public store"
              variant="outline"
              onPress={() =>
                router.push({
                  pathname: "/store",
                  params: { sellerId: store.id },
                })
              }
            />
          </View>
        </View>
      </Card>
      <Card>
        <Label strong>Store snapshot</Label>
        <Row>
          <View style={{ flex: 1 }}>
            <Heading>{products.length}</Heading>
            <Label meta>Published products</Label>
          </View>
          <View style={{ flex: 1 }}>
            <Heading>{collections.length}</Heading>
            <Label meta>Collections</Label>
          </View>
        </Row>
        <View style={{ alignItems: "flex-start" }}>
          <Button
            title="View insights"
            variant="outline"
            onPress={onInsights}
          />
        </View>
      </Card>
      <Heading>Featured collections</Heading>
      <ScrollCollections collections={collections} products={products} />
      <Card>
        {sections.map((section) => (
          <Pressable
            key={section.id}
            accessibilityRole="button"
            accessibilityLabel={section.title}
            onPress={() =>
              router.push(
                section.id === "collections"
                  ? "/studio-collections"
                  : {
                      pathname: "/store-settings",
                      params: { section: section.id },
                    },
              )
            }
            style={{
              minHeight: 64,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Ionicons name={section.icon} size={22} color={t.primary} />
            <View style={{ flex: 1, gap: 4 }}>
              <Label strong>{section.title}</Label>
              <Label meta>{section.caption}</Label>
            </View>
            <Ionicons name="chevron-forward" size={18} color={t.muted} />
          </Pressable>
        ))}
      </Card>
      <Label meta>
        Settings and photographs are saved on this phone. Approval refers to the
        existing demo store.
      </Label>
    </>
  );
}
function ScrollCollections({
  collections,
  products,
}: {
  collections: any[];
  products: any[];
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {collections.length ? (
        collections.map((c) => (
          <View key={c.id} style={{ width: "48%" }}>
            <Card spacing="compact">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit collection ${c.name}`}
                onPress={() =>
                  router.push({
                    pathname: "/studio-collection",
                    params: { id: c.id },
                  })
                }
              >
                <Photo
                  name={
                    c.image ||
                    products.find((p) => c.productIds.includes(p.id))?.image ||
                    "studio-store-cover.webp"
                  }
                  height={110}
                />
                <View style={{ padding: 8, gap: 4 }}>
                  <Label strong>{c.name}</Label>
                  <Label meta>
                    {products.filter((p) => c.productIds.includes(p.id)).length}{" "}
                    published products
                  </Label>
                </View>
              </Pressable>
            </Card>
          </View>
        ))
      ) : (
        <Empty
          title="Create your first collection"
          action="Create collection"
          onPress={() => router.push("/studio-collection")}
        />
      )}
    </View>
  );
}

export function StoreSettings() {
  const { section = "details" } = useLocalSearchParams<{ section?: string }>();
  const { state, mutate, busy } = useDemo();
  const store = state?.stores[state.session?.sellerId || ""];
  const [name, setName] = useState(store?.name || ""),
    [description, setDescription] = useState(store?.description || ""),
    [hours, setHours] = useState<Record<string, string>>(store?.hours || {}),
    [notes, setNotes] = useState(store?.packagingNotes || ""),
    [method, setMethod] = useState(store?.payout?.method || "Bank transfer"),
    [reference, setReference] = useState(store?.payout?.reference || "DEMO-"),
    [photos, setPhotos] = useState<Record<string, string | null>>({}),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [picking, setPicking] = useState(false);
  const pending = useRef(false),
    mounted = useRef(true),
    owned = useRef(new Set<string>()),
    retry = useRef<"save" | "cover" | "logo">("save");
  const clearDraftPhotos = () => {
    for (const uri of owned.current) {
      try {
        new File(uri).delete();
      } catch {
        /* Only uncommitted application copies. */
      }
    }
    owned.current.clear();
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // A pending save owns its copies until persistence resolves. The save's
      // finally block cleans up any copies that were not committed.
      if (!pending.current) clearDraftPhotos();
    };
  }, []);
  if (!state) return null;
  if (
    state.session?.role !== "retailer" ||
    !store ||
    store.status !== "Approved"
  )
    return (
      <Screen title="Store settings">
        <Empty
          title="Approved retailer access required"
          action="Return to Studio"
          onPress={() => router.replace("/studio")}
        />
      </Screen>
    );
  if (
    !sections.some((item) => item.id === section && item.id !== "collections")
  )
    return (
      <Screen title="Store settings">
        <Empty
          title="Choose a store setting"
          action="Storefront details"
          onPress={() =>
            router.replace({
              pathname: "/store-settings",
              params: { section: "details" },
            })
          }
        />
      </Screen>
    );
  const save = async () => {
    if (pending.current || picking) return;
    pending.current = true;
    setError("");
    setNotice("");
    Keyboard.dismiss();
    retry.current = "save";
    try {
      const patch =
        section === "details"
          ? { name, description, ...photos }
          : section === "hours"
            ? { hours }
            : section === "returns"
              ? { packagingNotes: notes }
              : { payout: { method, reference, currency: "USD" } };
      const next = await mutate((s) =>
        saveRetailerStore(s, { id: store.id, ...patch }),
      );
      for (const uri of Object.values(photos))
        if (uri) owned.current.delete(uri);
      clearDraftPhotos();
      const root = Paths.document.uri.endsWith("/")
        ? Paths.document.uri
        : Paths.document.uri + "/";
      for (const key of Object.keys(photos)) {
        const previous = store[key];
        // Only generated store copies inside this app's documents directory.
        // Never remove a gallery original or a file referenced by another record.
        if (
          typeof previous === "string" &&
          previous.startsWith(root) &&
          /^store-PHOTO-[a-z0-9-]+\.(jpg|png)$/i.test(
            previous.slice(root.length),
          ) &&
          !JSON.stringify(next).includes(previous)
        ) {
          try {
            new File(previous).delete();
          } catch {
            /* The old copy may already be absent. */
          }
        }
      }
      if (mounted.current) setNotice("Store settings saved.");
    } catch (e) {
      if (mounted.current) setError((e as Error).message);
    } finally {
      pending.current = false;
      if (!mounted.current) clearDraftPhotos();
    }
  };
  const pick = async (key: "cover" | "logo") => {
    if (pending.current || picking) return;
    setPicking(true);
    setError("");
    retry.current = key;
    try {
      const permission = await Picker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted)
        throw Error(
          "Photo access denied. Allow access in Android settings, then retry.",
        );
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsEditing: true,
        aspect: key === "cover" ? [768, 167] : [1, 1],
      });
      if (result.canceled || !mounted.current) return;
      const asset = result.assets[0],
        target = new File(
          Paths.document,
          `store-${context().id("PHOTO")}.${asset.mimeType === "image/png" ? "png" : "jpg"}`,
        );
      new File(asset.uri).copy(target);
      owned.current.add(target.uri);
      setPhotos((old) => ({ ...old, [key]: target.uri }));
    } catch (e) {
      if (mounted.current) setError((e as Error).message);
    } finally {
      if (mounted.current) setPicking(false);
    }
  };
  const editable = ["details", "hours", "returns", "payout"].includes(section);
  return (
    <Screen
      title={sections.find((s) => s.id === section)?.title || "Store settings"}
      density="compact"
      footer={
        editable ? (
          <View style={{ alignItems: "flex-end" }}>
            <Button
              title="Save settings"
              variant="studio"
              disabled={busy || picking}
              onPress={() => void save()}
            />
          </View>
        ) : undefined
      }
    >
      {!!error && (
        <Notice
          message={error}
          retry={() =>
            retry.current === "save" ? void save() : void pick(retry.current)
          }
        />
      )}
      {!!notice && (
        <View accessibilityLiveRegion="polite">
          <Label strong>{notice}</Label>
        </View>
      )}
      {section === "details" && (
        <>
          <Field
            label="Store display name"
            value={name}
            onChangeText={setName}
            maxLength={70}
          />
          <Field
            label="Store description"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={500}
          />
          <Card>
            <Label strong>Approved location</Label>
            <Label>{store.location}</Label>
            <Label meta>
              Dispatch origin: {store.origin}. ShopSure reviews location and
              origin changes.
            </Label>
          </Card>
          <Heading>Store photographs</Heading>
          {(["cover", "logo"] as const).map((key) => {
            const selected = Object.prototype.hasOwnProperty.call(photos, key)
              ? photos[key]
              : store[key];
            const photo =
              key === "cover"
                ? selected || "studio-store-cover.webp"
                : selected;
            const removable =
              key === "logo" ? !!photo : photo !== "studio-store-cover.webp";
            return (
              <Card key={key}>
                <Label strong>
                  {key === "cover" ? "Store cover" : "Store logo"}
                </Label>
                {photo ? (
                  <Photo
                    key={photo}
                    name={photo}
                    label={
                      key === "cover"
                        ? "Store cover preview"
                        : "Store logo preview"
                    }
                    height={key === "logo" ? 80 : undefined}
                    aspectRatio={key === "cover" ? 768 / 167 : undefined}
                    fit={key === "cover" ? "cover" : "contain"}
                  />
                ) : (
                  <Label meta>No custom store logo selected.</Label>
                )}
                <Row>
                  <Button
                    title={
                      key === "cover"
                        ? "Change cover photo"
                        : "Change store logo"
                    }
                    variant="outline"
                    icon="image-outline"
                    disabled={busy || picking}
                    onPress={() => void pick(key)}
                  />
                  {removable && (
                    <Button
                      title={
                        key === "cover"
                          ? "Restore default cover"
                          : "Remove store logo"
                      }
                      icon={
                        key === "cover" ? "refresh-outline" : "trash-outline"
                      }
                      variant="secondary"
                      disabled={busy || picking}
                      onPress={() => {
                        setPhotos((current) => ({ ...current, [key]: null }));
                        setNotice("");
                      }}
                    />
                  )}
                </Row>
              </Card>
            );
          })}
          {picking && (
            <ActivityIndicator accessibilityLabel="Selecting store photograph" />
          )}
          <Label meta>Photos stay on this phone. They are not uploaded.</Label>
          <Label meta>Photo changes apply when you save settings.</Label>
        </>
      )}
      {section === "hours" && (
        <>
          <Label>When can ShopSure collect from your store?</Label>
          <Label meta>
            This helps plan pickup. It is not a customer delivery-time promise.
          </Label>
          {[
            ["weekdays", "Monday–Friday"],
            ["saturday", "Saturday"],
            ["sunday", "Sunday"],
          ].map(([key, label]) => (
            <Field
              key={key}
              label={label}
              value={hours[key] || ""}
              maxLength={40}
              onChangeText={(text) =>
                setHours((current) => ({ ...current, [key]: text }))
              }
            />
          ))}
        </>
      )}
      {section === "returns" && (
        <>
          <Card>
            <Heading>ShopSure handles returns</Heading>
            <Label>
              Eligibility, refunds and return timing require the platform’s
              approved policy. Store notes cannot change those rules.
            </Label>
          </Card>
          <Field
            label="Collection instructions for ShopSure"
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={500}
          />
          <Label meta>
            Internal pickup notes only. ShopSure handles packaging and labels.
          </Label>
        </>
      )}
      {section === "payout" && (
        <>
          <Card>
            <Label strong>Demo payment preferences</Label>
            <Label>
              Use a fictional reference beginning DEMO-. No payment provider is
              connected. Do not enter real bank or phone details.
            </Label>
          </Card>
          <Label strong>Demo payout method</Label>
          <Row>
            {["Bank transfer", "EcoCash demo", "Manual demo settlement"].map(
              (value) => (
                <Button
                  key={value}
                  title={value}
                  selected={value === method}
                  variant={value === method ? "studio" : "outline"}
                  onPress={() => setMethod(value)}
                />
              ),
            )}
          </Row>
          <Field
            label="Fictional payout reference"
            value={reference}
            onChangeText={setReference}
            maxLength={40}
            autoCapitalize="characters"
          />
          <Label meta>Settlement currency: USD · No funds are moved.</Label>
        </>
      )}
      {section === "corridor" && (
        <>
          <Card>
            <Heading>Configured pilot corridor</Heading>
            <Label>{Object.keys(shippingConfig.routeKm).join(" → ")}</Label>
            <Label meta>Store origin: {store.origin}</Label>
          </Card>
          <Label>
            ShopSure arranges pickup and onward delivery. Collection times and
            any agreed meeting point must be confirmed by ShopSure.
          </Label>
          <Label meta>
            Demo shipping uses configured road routes and US$
            {(shippingConfig.rateMilliDollars / 1000).toFixed(3)} per kilometre,
            grouped by origin. The checkout quote depends on the actual order
            and destination. No live route or delivery deadline is promised.
          </Label>
        </>
      )}
      {section === "review" && (
        <>
          <Card>
            <Heading>{store.name}</Heading>
            <StudioBadge status={store.status} />
            <Label>Store identity and approval are managed by ShopSure.</Label>
          </Card>
          <Heading>Your listings</Heading>
          {[
            "Published",
            "Draft",
            "Submitted for Review",
            "Changes Required",
            "Archived",
          ].map((status) => (
            <Card key={status}>
              <StudioBadge status={status} />
              <Label>
                {
                  state.catalog.filter(
                    (p) => p.sellerId === store.id && p.status === status,
                  ).length
                }{" "}
                listings
              </Label>
            </Card>
          ))}
          <Label meta>
            Submitting a listing does not publish it. ShopSure approval is
            required.
          </Label>
        </>
      )}
    </Screen>
  );
}

export function StudioCollections() {
  const { state } = useDemo();
  if (
    !state ||
    state.session?.role !== "retailer" ||
    state.stores[state.session.sellerId!]?.status !== "Approved"
  )
    return (
      <Screen title="Collections">
        <Empty title="Approved retailer access required" />
      </Screen>
    );
  const store = state.stores[state.session.sellerId!];
  return (
    <Screen
      title="Collections"
      density="compact"
      footer={
        <View style={{ alignItems: "flex-end" }}>
          <Button
            title="Create collection"
            variant="studio"
            onPress={() => router.push("/studio-collection")}
          />
        </View>
      }
    >
      <Label>
        Group your products into a fashion edit. Only published items appear to
        shoppers.
      </Label>
      <ScrollCollections
        collections={state.collections.filter(
          (c: any) => c.sellerId === store.id,
        )}
        products={state.catalog.filter(
          (p) => p.sellerId === store.id && p.status === "Published",
        )}
      />
    </Screen>
  );
}

export function StudioCollectionEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>(),
    { state, mutate, busy } = useDemo();
  const [collectionId] = useState(() => id || context().id("COLLECTION"));
  const existing = state?.collections.find(
    (c: any) => c.id === collectionId && c.sellerId === state.session?.sellerId,
  );
  const [name, setName] = useState(existing?.name || ""),
    [selected, setSelected] = useState<string[]>(existing?.productIds || []),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const pending = useRef(false),
    t = useTokens();
  if (!state) return null;
  if (
    state.session?.role !== "retailer" ||
    state.stores[state.session.sellerId!]?.status !== "Approved" ||
    (id && !existing)
  )
    return (
      <Screen title="Collection">
        <Empty
          title="This collection is unavailable"
          action="Return to collections"
          onPress={() => router.replace("/studio-collections")}
        />
      </Screen>
    );
  const products = state.catalog.filter(
    (p) => p.sellerId === state.session!.sellerId,
  );
  const save = async () => {
    if (pending.current) return;
    pending.current = true;
    Keyboard.dismiss();
    setError("");
    setNotice("");
    try {
      await mutate((s) =>
        saveRetailerCollection(s, {
          ...existing,
          id: collectionId,
          name,
          productIds: selected,
          image:
            products.find((p) => selected.includes(p.id))?.image ||
            "studio-store-cover.webp",
        }),
      );
      setNotice("Collection saved.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
    }
  };
  return (
    <Screen
      title={existing ? "Edit collection" : "Create collection"}
      density="compact"
      footer={
        <View style={{ alignItems: "flex-end" }}>
          <Button
            title="Save collection"
            variant="studio"
            disabled={busy}
            onPress={() => void save()}
          />
        </View>
      }
    >
      <Field
        label="Collection name"
        value={name}
        onChangeText={setName}
        maxLength={60}
      />
      <Label meta>
        Select your products. Draft and archived items stay hidden from
        shoppers.
      </Label>
      {!!error && <Notice message={error} retry={() => void save()} />}
      {!!notice && (
        <View accessibilityLiveRegion="polite">
          <Label strong>{notice}</Label>
        </View>
      )}
      {!products.length && (
        <Empty
          title="Add products first"
          action="Return to Studio"
          onPress={() => router.replace("/studio")}
        />
      )}
      {products.map((p) => (
        <Card key={p.id}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={`Include ${p.name}`}
            accessibilityState={{ checked: selected.includes(p.id) }}
            onPress={() =>
              setSelected((list) =>
                list.includes(p.id)
                  ? list.filter((value) => value !== p.id)
                  : [...list, p.id],
              )
            }
            style={{
              minHeight: 80,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Ionicons
              name={selected.includes(p.id) ? "checkbox" : "square-outline"}
              size={24}
              color={t.primary}
            />
            <View style={{ width: 48 }}>
              <Photo name={p.image} height={60} fit="contain" />
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <Label strong>{p.name}</Label>
              <StudioBadge status={p.status} />
            </View>
          </Pressable>
        </Card>
      ))}
    </Screen>
  );
}
