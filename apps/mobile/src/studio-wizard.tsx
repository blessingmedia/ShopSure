import React, { useEffect, useState } from "react";
import { AppState, Alert, BackHandler, View } from "react-native";
import Storage from "expo-sqlite/kv-store";
import { Image } from "expo-image";
import { IconAction } from "./catalog";
import { pickStudioPhotos } from "./studio-photo-picker";
import {
  beginSession,
  clearSession,
  loadSession,
  saveSession,
  type Session,
} from "./studio-session";
import { StudioHeader } from "./studio-overview";
import { Screen, Row, Heading, Label, Button, Notice, useTokens } from "./ui";
import { Stock, group, readyGroup, type Group } from "./studio-variant-groups";
import { minorUnits } from "./studio-colour";
import type { ProductForm } from "./live-retailer-studio";

type Draft = { form: ProductForm; groups: Group[]; step: number };
function initial(scope: string): Draft {
  const existing = Storage.getItemSync(scope);
  if (existing) {
    const saved = JSON.parse(existing) as Draft;
    if (!saved.form || !saved.groups?.length || ![0, 1, 2].includes(saved.step))
      throw Error("Invalid local draft");
    return saved;
  }
  return {
    form: { name: "", category: "", description: "", price: "" },
    groups: [group("")],
    step: 0,
  };
}
export function Progress({ step }: { step: number }) {
  const t = useTokens();
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {["Details", "Stock", "Photos", "Review"].map((title, i) => (
          <View key={title} style={{ flex: 1, gap: 5, alignItems: "center" }}>
            <View
              style={{
                height: 4,
                width: "100%",
                borderRadius: 4,
                backgroundColor: i <= step ? t.primary : t.border,
              }}
            />
            <Label strong={i === step} meta>
              {title}
            </Label>
          </View>
        ))}
      </View>
    </View>
  );
}
export function ListingWizard({
  scope,
  ProductFields,
  busy,
  error,
  cancel,
  save,
}: {
  scope: string;
  ProductFields: typeof import("./live-retailer-studio").ProductFields;
  busy: boolean;
  error: string;
  cancel: () => void;
  save: (input: object) => void;
}) {
  const [retry, setRetry] = useState(0);
  const restored = React.useMemo(() => {
    try {
      return initial(scope);
    } catch {
      return null;
    }
  }, [scope, retry]);
  if (!restored)
    return (
      <Screen title="Add product" header={<StudioHeader />}>
        <Notice
          message="Your local draft could not be read. Try again before creating a listing."
          retry={() => setRetry((n) => n + 1)}
        />
        <Button title="Back to products" onPress={cancel} />
      </Screen>
    );
  return (
    <DraftSteps
      {...{ scope, busy, error, cancel, save, ProductFields, restored }}
    />
  );
}
function DraftSteps({
  scope,
  busy,
  error,
  cancel,
  save,
  ProductFields,
  restored,
}: React.ComponentProps<typeof ListingWizard> & { restored: Draft }) {
  const [draft, setDraft] = useState(restored),
    [saved, setSaved] = useState(true);
  const { form, groups, step } = draft;
  const coverKey = scope + ".cover";
  const [coverError, setCoverError] = useState(false);
  const [cover, setCover] = useState<Session | undefined>(() => {
    try {
      return loadSession(coverKey);
    } catch {
      setCoverError(true);
      return undefined;
    }
  });
  const [removed, setRemoved] = useState<Session | undefined>(() => {
    try {
      return loadSession(coverKey + ".removed");
    } catch {
      return undefined;
    }
  });
  const [picking, setPicking] = useState(false);
  async function pickCover() {
    setPicking(true);
    try {
      const photos = await pickStudioPhotos(1);
      if (!photos.length) return;
      const old = cover ?? removed;
      const next = beginSession(
        coverKey,
        photos,
        undefined,
        old && { ...old, assets: [] },
      );
      Storage.removeItemSync(coverKey + ".removed");
      setCover(next);
      setRemoved(undefined);
      setCoverError(false);
    } catch {
      setCoverError(true);
    } finally {
      setPicking(false);
    }
  }
  function toggleCover() {
    try {
      if (cover) {
        saveSession(coverKey + ".removed", cover);
        Storage.removeItemSync(coverKey);
        setRemoved(cover);
        setCover(undefined);
      } else if (removed) {
        saveSession(coverKey, removed);
        Storage.removeItemSync(coverKey + ".removed");
        setCover(removed);
        setRemoved(undefined);
      }
      setCoverError(false);
    } catch {
      setCoverError(true);
    }
  }
  function persist(value: Draft) {
    try {
      Storage.setItemSync(scope, JSON.stringify(value));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  function edit(change: Partial<Draft>) {
    if (busy||picking) return;
    const next = { ...draft, ...change };
    setDraft(next);
    persist(next);
  }
  function back() {
    if (busy||picking) return;
    if (step) edit({ step: step - 1 });
    else if (saved) cancel();
    else persist(draft);
  }
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    const life = AppState.addEventListener("change", (state) => {
      if (state !== "active" && !busy) persist(draft);
    });
    return () => {
      handler.remove();
      life.remove();
    };
  });
  const price = minorUnits(form.price);
  const variants = groups.flatMap((g) =>
    g.rows.map((row) => ({
      size: g.size || null,
      ...(row.colour && { colour: row.colour }),
      stock: Number(row.stock),
    })),
  );
  const guide = groups
    .filter((g) => g.size && g.measurements.trim())
    .map((g) => ({ size: g.size, measurements: g.measurements.trim() }));
  const missing = groups
    .filter((g) => !readyGroup(g))
    .map((g) => g.size || "One size");
  const issue =
    step === 0
      ? !form.name.trim()
        ? "Enter a product name."
        : !price
          ? "Enter a USD price between 0.01 and 10,000."
          : !form.classification_id && !form.proposal
            ? "Choose a category and subcategory."
            : !form.description.trim()
              ? "Describe the product."
              : ""
      : variants.length > 128
        ? "Choose up to 128 combinations."
        : guide.length > 16
          ? "Add measurements for up to 16 sizes."
          : step === 2 && missing.length
            ? "Enter stock for " + missing.join(", ") + ". Use 0 for sold out."
            : "";
  function next() {
    if (issue || busy || picking) return;
    if (step < 2) {
      edit({ step: step + 1 });
      return;
    }
    save({
      name: form.name.trim(),
      category: form.category,
      classification_id: form.classification_id,
      proposal: form.proposal,
      description: form.description.trim(),
      base_minor: price,
      variants,
      ...(guide.length && { size_guide: guide }),
    });
  }
  return (
    <Screen
      title="Add product"
      header={<StudioHeader />}
      contentKey={String(step)}
      density="compact"
      footer={
        <>
          {!!error && <Notice message={error} />}
          {!!issue && <Label>{issue}</Label>}
          {(step===2||step===0&&!cover)&&<Label meta>{cover?"Cover ready · Add two other views in Photos":"You’ll need 3 photos · Front, back and side"}</Label>}
          <Button
            title={
              busy
                ? "Saving…"
                : step === 0
                  ? "Continue to stock"
                  : step === 1
                    ? "Set stock"
                    : error
                      ? "Retry save"
                      : "Continue to photos"
            }
            disabled={busy || picking || !!issue}
            onPress={next}
          />
        </>
      }
    >
      <Row>
        <IconAction
          name="arrow-back"
          label="Back"
          disabled={busy || picking}
          onPress={back}
        />
        <Heading>
          {["Add product", "Sizes & colours", "Stock by colour"][step]}
        </Heading>
        {saved && !!form.name.trim() && (
          <Label meta>{busy ? "Saving…" : "✓ On device"}</Label>
        )}
      </Row>
      <Progress step={step ? 1 : 0} />
      {!saved && (
        <Notice
          message="Device save failed"
          retryLabel="Retry save"
          retry={() => persist(draft)}
        />
      )}
      {step === 0 ? (
        <>
          <Row>
            <View style={{ flex: 1 }}>
              <Heading>Product details</Heading>
            </View>
            {!cover && (
              <Button
                title="Add cover"
                icon="image-outline"
                variant="secondary"
                disabled={picking || busy}
                onPress={pickCover}
              />
            )}
            {removed && (
              <IconAction
                name="arrow-undo-outline"
                label="Restore cover"
                disabled={picking || busy}
                onPress={toggleCover}
              />
            )}
          </Row>
          {cover && (
            <View>
              <Image
                source={{ uri: cover.assets[0].uri }}
                contentFit="contain"
                accessibilityLabel="Draft cover"
                style={{ width: "100%", aspectRatio: 1.8, borderRadius: 12 }}
              />
              <View
                style={{
                  position: "absolute",
                  right: 6,
                  bottom: 6,
                  flexDirection: "row",
                  gap: 4,
                }}
              >
                <IconAction
                  name="swap-horizontal-outline"
                  label="Replace cover"
                  disabled={picking || busy}
                  onPress={pickCover}
                />
                <IconAction
                  name="trash-outline"
                  label="Remove cover"
                  disabled={picking || busy}
                  onPress={toggleCover}
                />
              </View>
            </View>
          )}
          {coverError && (
            <Notice
              message="Could not open the cover. Choose it again or continue without it."
              retry={pickCover}
            />
          )}
          <ProductFields
            form={form}
            change={(form) => edit({ form })}
            studioDetails
            busy={busy}
          />
          <Button
            title="Discard draft" disabled={busy||picking}
            variant="outline"
            onPress={() =>
              Alert.alert(
                "Discard this draft?",
                "This removes the unsent details and stock from this device.",
                [
                  { text: "Keep editing", style: "cancel" },
                  {
                    text: "Discard",
                    style: "destructive",
                    onPress: () => {
                      try {
                        clearSession(coverKey);
                        clearSession(coverKey + ".removed");
                        Storage.removeItemSync(scope);
                      } catch {
                        setSaved(false);
                        return;
                      }
                      cancel();
                    },
                  },
                ],
              )
            }
          />
        </>
      ) : (
        <>
          <Row>
            {cover && (
              <Image
                source={{ uri: cover.assets[0].uri }}
                style={{ width: 54, height: 54, borderRadius: 10 }}
              />
            )}
            <View style={{ flex: 1 }}>
              <Label strong>{form.name}</Label>
            </View>
          </Row>
          <View
            pointerEvents={busy ? "none" : "auto"}
            accessibilityElementsHidden={busy}
            importantForAccessibility={busy ? "no-hide-descendants" : "auto"}
            style={{ gap: 12 }}
          >
            <Stock
              scope={scope}
              groups={groups}
              change={(groups) => edit({ groups })}
              category={form.category}
              child={form.child ?? ""}
              quantities={step === 2}
            />
          </View>
        </>
      )}
    </Screen>
  );
}
