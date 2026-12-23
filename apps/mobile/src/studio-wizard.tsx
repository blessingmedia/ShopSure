import React, { useEffect, useState } from "react";
import { AppState, Alert, BackHandler, View } from "react-native";
import Storage from "expo-sqlite/kv-store";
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
  function persist(value: Draft) {
    try {
      Storage.setItemSync(scope, JSON.stringify(value));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  function edit(change: Partial<Draft>) {
    if (busy) return;
    const next = { ...draft, ...change };
    setDraft(next);
    persist(next);
  }
  function back() {
    if (busy) return;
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
    if (issue || busy) return;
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
            disabled={busy || !!issue}
            onPress={next}
          />
        </>
      }
    >
      <Row>
        <Button
          title=""
          icon="arrow-back"
          accessibilityLabel="Back"
          variant="secondary"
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
          <Heading>Product details</Heading>
          <ProductFields
            form={form}
            change={(form) => edit({ form })}
            studioDetails
            busy={busy}
          />
          <Button
            title="Discard draft"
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
                      Storage.removeItemSync(scope);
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
          <Label strong>{form.name}</Label>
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
