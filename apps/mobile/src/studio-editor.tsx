import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as Picker from "expo-image-picker";
import { File, Paths } from "expo-file-system";
import { saveListing } from "@shopsure/core/demo/native.js";
import { validateListing } from "@shopsure/core/studio/domain.js";
import { context, Product, useDemo, Variant } from "./state";
import {
  Button,
  Card,
  Empty,
  Field,
  Heading,
  Label,
  money,
  Notice,
  Photo,
  Screen,
  useTokens,
} from "./ui";
import { StudioBadge } from "./studio-products";

const categories = ["Women", "Men", "Jewelry", "Bags", "Shoes", "Accessories"];
const options = (value: string) => [
  ...new Set(
    value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
  ),
];
const cents = (value: string) =>
  /^\d+(\.\d{1,2})?$/.test(value.trim())
    ? Math.round(Number(value) * 100)
    : NaN;

export function Listing() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, mutate, busy } = useDemo();
  const t = useTokens();
  const [listingId] = useState(() => id || context().id("PRODUCT"));
  const existing = state?.catalog.find(
    (p) => p.id === listingId && p.sellerId === state.session?.sellerId,
  );
  const [step, setStep] = useState(0);
  const [name, setName] = useState(existing?.name || "");
  const [price, setPrice] = useState(
    existing ? String(existing.priceCents / 100) : "",
  );
  const [original, setOriginal] = useState(
    existing?.originalCents ? String(existing.originalCents / 100) : "",
  );
  const [category, setCategory] = useState(existing?.category || "Women");
  const [subcategory, setSubcategory] = useState(existing?.subcategory || "");
  const [description, setDescription] = useState(existing?.description || "");
  const [sizes, setSizes] = useState(existing?.sizes.join(", ") || "S, M, L");
  const [colors, setColors] = useState(
    existing?.colors.map((c) => c.name).join(", ") || "Emerald",
  );
  const [variants, setVariants] = useState<Variant[]>(existing?.variants || []);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [gallery, setGallery] = useState<string[]>(existing?.gallery || []);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [picking, setPicking] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const lastTarget = useRef("Draft");
  const pending = useRef(false),
    mounted = useRef(true);
  const ownedPhotos = useRef(new Set<string>());
  useEffect(
    () => () => {
      mounted.current = false;
      // Only copies made by this editor are temporary. Never delete catalog assets
      // or the originals selected from the device library.
      for (const uri of ownedPhotos.current) {
        try {
          new File(uri).delete();
        } catch {
          /* Best-effort local cleanup. */
        }
      }
    },
    [],
  );
  const previous = useCallback(() => {
    Keyboard.dismiss();
    setError("");
    if (step > 0) setStep(step - 1);
    else if (router.canGoBack()) router.back();
    else router.replace("/studio");
  }, [step]);
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (pending.current || picking) return true;
          previous();
          return true;
        },
      );
      return () => subscription.remove();
    }, [previous, picking]),
  );
  if (!state) return null;
  const user = state.session;
  if (
    user?.role !== "retailer" ||
    state.stores[user.sellerId!]?.status !== "Approved" ||
    (id && !existing)
  )
    return (
      <Screen title="Product editor">
        <Empty
          title="This listing is unavailable"
          action="Return to Studio"
          onPress={() => router.replace("/studio")}
        />
      </Screen>
    );

  const configure = () => {
    const sizeList = options(sizes),
      colorList = options(colors);
    if (
      !sizeList.length ||
      sizeList.length > 16 ||
      sizeList.some((v) => v.length > 20) ||
      !colorList.length ||
      colorList.length > 10 ||
      colorList.some((v) => v.length > 32)
    )
      throw Error(
        "Enter 1–16 sizes and 1–10 colours, separated by commas. Keep size names within 20 characters and colours within 32.",
      );
    const next = colorList.flatMap((color) =>
      sizeList.map(
        (size) =>
          variants.find((v) => v.color === color && v.size === size) ||
          existing?.variants.find(
            (v) => v.color === color && v.size === size,
          ) || {
            sku: `${listingId}-variant-${encodeURIComponent(color)}-${encodeURIComponent(size)}`,
            size,
            color,
            stock: 0,
          },
      ),
    );
    setVariants(next);
    return next;
  };
  const build = (current: Product | undefined, configured = variants) => ({
    ...current,
    id: listingId,
    name,
    category,
    subcategory: subcategory.trim(),
    description,
    priceCents: cents(price),
    originalCents: original.trim() ? cents(original) : null,
    sizes: options(sizes),
    colors: options(colors).map(
      (name) =>
        current?.colors.find((c) => c.name === name) || {
          name,
          hex: "#758378",
        },
    ),
    variants: configured.map((v) => {
      const latest = current?.variants.find((c) => c.sku === v.sku) || v;
      const text = quantities[v.sku];
      if (text === undefined) return latest;
      if (!/^\d{1,4}$/.test(text.trim()))
        throw Error("Enter whole on-hand quantities from 0 to 9,999.");
      const onHand = Number(text);
      if (onHand < (latest.reserved || 0))
        throw Error("On-hand stock cannot be below reserved units.");
      return {
        ...latest,
        onHand,
        stock: onHand - (latest.reserved || 0),
        stockInputMode: "onHand",
      };
    }),
    image: gallery[0],
    gallery,
    sellerId: user.sellerId,
    origin: state.stores[user.sellerId!].origin,
    status: current?.status || "Draft",
  });
  const advance = () => {
    Keyboard.dismiss();
    setError("");
    try {
      if (!name.trim() || name.trim().length > 100)
        throw Error("Enter a product name of 1–100 characters.");
      if (
        !Number.isInteger(cents(price)) ||
        cents(price) <= 0 ||
        cents(price) > 10000000
      )
        throw Error(
          "Enter a valid price from US$0.01 to US$100,000, with at most two decimal places.",
        );
      if (
        original.trim() &&
        (!Number.isInteger(cents(original)) || cents(original) <= cents(price))
      )
        throw Error("Compare-at price must be greater than the selling price.");
      if (!gallery.length) throw Error("Add at least one product photograph.");
      if (step === 1)
        validateListing(build(existing, configure()), user, "Draft");
      setStep(Math.min(2, step + 1));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const save = async (target: string) => {
    if (pending.current || picking) return;
    pending.current = true;
    lastTarget.current = target;
    Keyboard.dismiss();
    setError("");
    setNotice("");
    try {
      const configured = configure();
      await mutate((s) => {
        const current = s.catalog.find(
          (p) => p.id === listingId && p.sellerId === s.session?.sellerId,
        );
        if (id && !current) throw Error("This listing is no longer available.");
        if (target === "Published" && current?.status !== "Published")
          throw Error("ShopSure review is required before publication.");
        return saveListing(s, build(current, configured), target, context());
      });
      for (const uri of gallery) ownedPhotos.current.delete(uri);
      setNotice(
        target === "Published"
          ? "Published changes saved."
          : target === "Draft"
            ? "Draft saved."
            : "Submitted for ShopSure review. Publication requires approval.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
    }
  };
  const pick = async () => {
    if (pending.current || picking || gallery.length >= 6) return;
    setPicking(true);
    setError("");
    const added: string[] = [];
    try {
      const permission = await Picker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted)
        throw Error(
          "Photo access denied. Allow access in Android settings, then retry.",
        );
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsMultipleSelection: true,
        selectionLimit: 6 - gallery.length,
      });
      if (result.canceled || !mounted.current) return;
      for (const asset of result.assets.slice(0, 6 - gallery.length)) {
        const extension = asset.mimeType === "image/png" ? "png" : "jpg";
        const target = new File(
          Paths.document,
          `product-${context().id("PHOTO")}.${extension}`,
        );
        new File(asset.uri).copy(target);
        added.push(target.uri);
        ownedPhotos.current.add(target.uri);
      }
      if (mounted.current) setGallery((g) => [...g, ...added]);
    } catch (e) {
      for (const uri of added) {
        try {
          new File(uri).delete();
        } catch {
          /* Local copy only. */
        }
        ownedPhotos.current.delete(uri);
      }
      if (mounted.current) setError((e as Error).message);
    } finally {
      if (mounted.current) setPicking(false);
    }
  };
  const disabled = busy || picking;
  return (
    <Screen
      title={existing ? "Edit product" : "Create product"}
      density="compact"
      contentKey={String(step)}
      header={
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 16,
            borderBottomWidth: 1,
            borderColor: t.border,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={step ? "Previous step" : "Back to products"}
            disabled={disabled}
            onPress={previous}
            style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}
          >
            <Text style={{ fontSize: 24, color: t.primary }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Heading>{existing ? "Edit product" : "Create product"}</Heading>
            <Label meta>Every detail stays with this listing.</Label>
          </View>
        </View>
      }
      footer={
        <>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: 12,
            }}
          >
            {step > 0 && (
              <Button
                title="Previous"
                variant="outline"
                disabled={disabled}
                onPress={previous}
              />
            )}
            {step < 2 ? (
              <Button
                title="Continue"
                variant="studio"
                disabled={disabled}
                onPress={advance}
              />
            ) : (
              <>
                {existing?.status === "Published" ? (
                  <Button
                    title="Save published changes"
                    variant="studio"
                    disabled={disabled}
                    onPress={() => void save("Published")}
                  />
                ) : (
                  <Button
                    title="Submit for review"
                    variant="studio"
                    disabled={disabled}
                    onPress={() => void save("Submitted for Review")}
                  />
                )}
              </>
            )}
          </View>
          {step === 2 && (
            <View style={{ alignItems: "flex-end" }}>
              <Button
                title="Save draft"
                variant="secondary"
                disabled={disabled}
                onPress={() => void save("Draft")}
              />
            </View>
          )}
        </>
      }
    >
      <View style={{ flexDirection: "row", gap: 8 }}>
        {["Details", "Variants", "Review"].map((label, index) => (
          <View
            key={label}
            accessibilityLabel={`Step ${index + 1}: ${label}${step === index ? ", current" : ""}`}
            style={{ flex: 1, gap: 8 }}
          >
            <Label strong={step === index} meta>
              {index + 1} · {label}
            </Label>
            <View
              style={{
                height: 3,
                backgroundColor: step === index ? t.primary : t.border,
              }}
            />
          </View>
        ))}
      </View>
      {!!error && (
        <Notice
          message={error}
          retry={step === 2 ? () => void save(lastTarget.current) : advance}
        />
      )}
      {!!notice && (
        <View accessibilityLiveRegion="polite">
          <Label strong>{notice}</Label>
        </View>
      )}
      {step === 0 && (
        <>
          <Field
            label="Product name"
            value={name}
            onChangeText={setName}
            maxLength={100}
          />
          <View style={{ gap: 8 }}>
            <Label strong>Category</Label>
            <Button
              title={`${category}  ⌄`}
              accessibilityLabel="Choose product category"
              variant="outline"
              onPress={() => {
                Keyboard.dismiss();
                setCategoryOpen(true);
              }}
            />
          </View>
          <Field
            label="Subcategory (optional)"
            value={subcategory}
            onChangeText={setSubcategory}
            maxLength={60}
          />
          <Field
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={5000}
          />
          <View style={{ gap: 12 }}>
            <Label strong>Product images</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              {gallery.map((uri, i) => (
                <View key={`${uri}-${i}`} style={{ width: "46%", gap: 8 }}>
                  <Photo name={uri} height={140} fit="contain" />
                  <Label meta>
                    {i === 0 ? "Cover image" : `Photo ${i + 1}`}
                  </Label>
                  <Button
                    title={`Remove photo ${i + 1}`}
                    variant="secondary"
                    disabled={disabled}
                    onPress={() =>
                      setGallery((g) => g.filter((_, j) => i !== j))
                    }
                  />
                </View>
              ))}
            </View>
            {!gallery.length && (
              <Label meta>
                Add the actual product photography. The first image is the
                cover.
              </Label>
            )}
            {picking && (
              <ActivityIndicator
                color={t.primary}
                accessibilityLabel="Selecting product photographs"
              />
            )}
            <Button
              title="Add product photographs"
              variant="outline"
              disabled={disabled || gallery.length >= 6}
              onPress={() => void pick()}
            />
            <Label meta>{gallery.length} of 6 photographs</Label>
          </View>
          <Card>
            <Heading>Pricing</Heading>
            <Field
              label="Price in USD"
              value={price}
              onChangeText={setPrice}
              keyboardType="decimal-pad"
            />
            <Field
              label="Compare-at price (optional)"
              value={original}
              onChangeText={setOriginal}
              keyboardType="decimal-pad"
            />
          </Card>
        </>
      )}
      {step === 1 && (
        <>
          <Heading>Sizes & colours</Heading>
          <Label meta>
            Use the product’s real options. Bags and jewellery usually use One
            Size.
          </Label>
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
          <Button
            title="Configure variants"
            variant="outline"
            onPress={() => {
              setError("");
              try {
                configure();
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          />
          {!variants.length && (
            <Label meta>Configure the options above to enter stock.</Label>
          )}
          {variants.map((v) => {
            const current =
              existing?.variants.find((x) => x.sku === v.sku) || v;
            return (
              <Card key={v.sku}>
                <Label strong>
                  {v.size} / {v.color}
                </Label>
                <Label meta>
                  {current.stock} available · {current.reserved || 0} reserved
                </Label>
                <Field
                  label="On hand"
                  accessibilityLabel={`On-hand stock · ${v.size} / ${v.color}`}
                  keyboardType="number-pad"
                  maxLength={4}
                  value={
                    quantities[v.sku] ??
                    String(
                      current.onHand ?? current.stock + (current.reserved || 0),
                    )
                  }
                  onChangeText={(value) =>
                    setQuantities((q) => ({ ...q, [v.sku]: value }))
                  }
                />
                {current.stockHold && (
                  <Label meta>
                    This variant is on hold. Updating stock does not clear the
                    hold.
                  </Label>
                )}
              </Card>
            );
          })}
        </>
      )}
      {step === 2 && (
        <>
          <Heading>Review your listing</Heading>
          <Card>
            <Photo name={gallery[0]} height={260} fit="contain" />
            <StudioBadge status={existing?.status || "Draft"} />
            <Heading>{name}</Heading>
            <Label strong>{money(cents(price))}</Label>
            <Label meta>
              {category}
              {subcategory ? ` · ${subcategory}` : ""}
            </Label>
            <Label>{description || "No description added."}</Label>
            <Label meta>
              {variants.length} variants · {gallery.length} photographs
            </Label>
          </Card>
          <Label meta>
            {existing?.status === "Published"
              ? "Save changes to your published listing, or save as a draft to remove it from the marketplace."
              : "ShopSure reviews submitted listings before publication. Saving a draft does not publish it."}{" "}
            Changes are stored on this phone.
          </Label>
        </>
      )}
      <Modal
        visible={categoryOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCategoryOpen(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: t.overlay }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close category choices"
            style={{ flex: 1 }}
            onPress={() => setCategoryOpen(false)}
          />
          <View style={{ flexShrink: 1, padding: 16 }}>
            <ScrollView>
              <Card>
                <Heading>Product category</Heading>
                {categories.map((value) => (
                  <Button
                    key={value}
                    title={value}
                    selected={category === value}
                    variant={category === value ? "studio" : "outline"}
                    onPress={() => {
                      setCategory(value);
                      if (!existing)
                        setSizes(
                          value === "Women" || value === "Men"
                            ? "S, M, L"
                            : value === "Shoes"
                              ? "39, 40, 41, 42, 43"
                              : "One Size",
                        );
                      setCategoryOpen(false);
                    }}
                  />
                ))}
                <Button
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setCategoryOpen(false)}
                />
              </Card>
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}
