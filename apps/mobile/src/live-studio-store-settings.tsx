import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { randomUUID } from "expo-crypto";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { useLiveShop } from "./live-shop";
import {
  Button,
  Card,
  Empty,
  Field,
  Heading,
  Label,
  Notice,
  Skeleton,
} from "./ui";

type ProductChoice = { id: string; name: string };
type Collection = { id: string; name: string; product_ids: string[] };
type Hours = { opens: string; closes: string } | null;
type Settings = {
  revision: string | null;
  description: string;
  pickup_notes: string;
  hours: Hours[];
  collections: Collection[];
  storefront?: { retailer_id: string; published_revision: string | null };
};
type Section = "Details" | "Collection hours" | "Collections";

const path = "/api/retailer/studio/store";
const sections: Section[] = ["Details", "Collection hours", "Collections"];
const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isStoreSettings(
  record: Settings | null | undefined,
): record is Settings {
  return (
    !!record &&
    (record.revision === null || typeof record.revision === "string") &&
    typeof record.description === "string" &&
    typeof record.pickup_notes === "string" &&
    Array.isArray(record.hours) &&
    record.hours.length === 7 &&
    Array.isArray(record.collections)
  );
}

export function LiveStudioStoreSettings({
  products,
  openProducts,
}: {
  products?: ProductChoice[];
  openProducts: () => void;
}) {
  const shop = useLiveShop();
  const [saved, setSaved] = useState<Settings | null>();
  const [draft, setDraft] = useState<Settings>();
  const [section, setSection] = useState<Section>("Details");
  const [collectionId, setCollectionId] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState(false);
  const lock = useRef(false);

  const request = shop?.requestWithSession;
  useEffect(() => {
    if (!request) return;
    let active = true;
    void request<Settings>(path).then(
      (record) => {
        if (!active) return;
        if (!isStoreSettings(record)) {
          setError("Store settings could not be loaded.");
          return;
        }
        setSaved(record);
        setDraft(record);
        setError("");
      },
      (failure) => {
        if (!active) return;
        if (failure instanceof ApiFailure && failure.status === 404)
          setSaved(null);
        else setError("Store settings could not be loaded.");
      },
    );
    return () => {
      active = false;
    };
  }, [request, attempt]);

  useEffect(() => {
    if (!savedMessage) return;
    const timer = setTimeout(() => setSavedMessage(false), 3500);
    return () => clearTimeout(timer);
  }, [savedMessage]);

  if (saved === null) return null;
  const reload = () => {
    setError("");
    setAttempt((value) => value + 1);
  };
  if (!draft)
    return error ? <Notice message={error} retry={reload} /> : <Skeleton />;

  function edit<K extends keyof Settings>(key: K, value: Settings[K]) {
    setDraft((current) => current && { ...current, [key]: value });
    setSavedMessage(false);
  }
  const changed = JSON.stringify(saved) !== JSON.stringify(draft);
  const invalidHours = draft.hours.some(
    (row) =>
      row &&
      (!time.test(row.opens) ||
        !time.test(row.closes) ||
        row.opens >= row.closes),
  );
  const invalidCollections = draft.collections.some(({ name }) => !name.trim());

  async function save() {
    if (
      !request ||
      !draft ||
      lock.current ||
      invalidHours ||
      invalidCollections
    )
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const { storefront: _storefront, ...input } = draft;
      const record = await request<Settings>(path, "PUT", input);
      if (!isStoreSettings(record))
        throw new Error("Store settings response is unavailable.");
      setSaved(record);
      setDraft(record);
      setSavedMessage(true);
    } catch (failure) {
      setError(
        failure instanceof ApiFailure &&
          (failure.status === 409 || failure.outcomeUnknown)
          ? "Refresh settings to check whether your changes were saved."
          : "Store settings could not be saved. Try again.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  async function publish(published: boolean) {
    if (!request || !draft?.revision || changed || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const storefront = await request<NonNullable<Settings["storefront"]>>(
        path + "/publication",
        "PUT",
        { revision: draft.revision, published },
      );
      setSaved({ ...draft, storefront });
      setDraft({ ...draft, storefront });
    } catch (failure) {
      setError(
        failure instanceof ApiFailure &&
          failure.code === "storefront_contact_details"
          ? "Remove phone numbers, email addresses and links before publishing."
          : "Refresh settings to confirm the public storefront status.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  const selected = draft.collections.find(({ id }) => id === collectionId);
  const updateCollection = (value: Collection) =>
    edit(
      "collections",
      draft.collections.map((item) => (item.id === value.id ? value : item)),
    );
  function addCollection() {
    const id = randomUUID();
    edit("collections", [
      ...draft!.collections,
      { id, name: "", product_ids: [] },
    ]);
    setCollectionId(id);
  }

  return (
    <Card>
      <Heading>Store settings</Heading>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {sections.map((item) => (
          <Button
            key={item}
            title={item}
            shape="pill"
            variant={section === item ? "secondary" : "outline"}
            selected={section === item}
            onPress={() => setSection(item)}
          />
        ))}
      </View>
      {section === "Details" && (
        <>
          <Field
            label="Storefront description"
            multiline
            value={draft.description}
            maxLength={1000}
            editable={!busy}
            onChangeText={(value) => edit("description", value)}
          />
          <Field
            label="ShopSure pickup instructions"
            multiline
            value={draft.pickup_notes}
            maxLength={400}
            editable={!busy}
            onChangeText={(value) => edit("pickup_notes", value)}
          />
        </>
      )}
      {section === "Collection hours" && (
        <>
          <Label meta>
            Enter the hours ShopSure can collect from your shop, in Harare time.
          </Label>
          {days.map((day, index) => {
            const row = draft.hours[index];
            const setHours = (value: Hours) =>
              edit(
                "hours",
                draft.hours.map((entry, pos) =>
                  pos === index ? value : entry,
                ),
              );
            return (
              <View key={day} style={{ gap: 8 }}>
                <Label strong>{day}</Label>
                <Button
                  title={row ? `Close ${day}` : `Set ${day} hours`}
                  variant="outline"
                  disabled={busy}
                  onPress={() =>
                    setHours(row ? null : { opens: "09:00", closes: "17:00" })
                  }
                />
                {row && (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label={`${day} opens`}
                        value={row.opens}
                        editable={!busy}
                        maxLength={5}
                        onChangeText={(opens) => setHours({ ...row, opens })}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field
                        label={`${day} closes`}
                        value={row.closes}
                        editable={!busy}
                        maxLength={5}
                        onChangeText={(closes) => setHours({ ...row, closes })}
                      />
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </>
      )}
      {section === "Collections" && (
        <>
          {!!draft.collections.length && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {draft.collections.map((item) => (
                <Button
                  key={item.id}
                  title={item.name || "New collection"}
                  variant="outline"
                  selected={item.id === collectionId}
                  onPress={() => setCollectionId(item.id)}
                />
              ))}
            </View>
          )}
          {!draft.collections.length && (
            <Label meta>Create a collection to group related listings.</Label>
          )}
          <Button
            title="Create collection"
            variant="outline"
            disabled={busy || draft.collections.length >= 12}
            onPress={addCollection}
          />
          {selected && (
            <>
              <Field
                label="Collection name"
                value={selected.name}
                maxLength={80}
                editable={!busy}
                onChangeText={(name) => updateCollection({ ...selected, name })}
              />
              {!products && <Skeleton />}
              {products?.length === 0 && (
                <Empty
                  title="No products to add"
                  action="Open products"
                  onPress={openProducts}
                />
              )}
              {products?.map(({ id, name }) => {
                const included = selected.product_ids.includes(id);
                return (
                  <Button
                    key={id}
                    title={name}
                    selected={included}
                    variant={included ? "secondary" : "outline"}
                    disabled={
                      busy || (!included && selected.product_ids.length >= 50)
                    }
                    accessibilityLabel={`${included ? "Remove" : "Add"} ${name} ${included ? "from" : "to"} collection`}
                    onPress={() =>
                      updateCollection({
                        ...selected,
                        product_ids: included
                          ? selected.product_ids.filter((value) => value !== id)
                          : [...selected.product_ids, id],
                      })
                    }
                  />
                );
              })}
              <Button
                title="Remove collection from draft"
                variant="outline"
                disabled={busy}
                onPress={() => {
                  edit(
                    "collections",
                    draft.collections.filter(({ id }) => id !== selected.id),
                  );
                  setCollectionId("");
                }}
              />
            </>
          )}
        </>
      )}
      {changed && invalidHours && (
        <Notice message="Use HH:MM and a closing time after the opening time." />
      )}
      {changed && invalidCollections && (
        <Notice message="Give each collection a name." />
      )}
      {error && (
        <Notice
          message={error}
          retry={reload}
          retryLabel="Reload saved settings"
        />
      )}
      {draft.storefront && (
        <View style={{ gap: 8 }}>
          <Label strong>Public storefront</Label>
          <Label meta>
            {draft.storefront.published_revision
              ? "Published"
              : "Private draft"}
          </Label>
          <Button
            title={
              draft.storefront.published_revision
                ? "Publish latest settings"
                : "Publish storefront"
            }
            variant="outline"
            disabled={
              busy ||
              changed ||
              !draft.revision ||
              draft.storefront.published_revision === draft.revision
            }
            onPress={() => void publish(true)}
          />
          {draft.storefront.published_revision && (
            <>
              <Button
                title="View public storefront"
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: "/store",
                    params: { sellerId: draft.storefront!.retailer_id },
                  })
                }
              />
              <Button
                title="Unpublish storefront"
                variant="outline"
                disabled={busy || changed}
                onPress={() => void publish(false)}
              />
            </>
          )}
        </View>
      )}
      {savedMessage && (
        <View accessibilityLiveRegion="polite">
          <Label>Store settings saved.</Label>
        </View>
      )}
      <Button
        title={busy ? "Saving…" : "Save store settings"}
        disabled={busy || !changed || invalidHours || invalidCollections}
        onPress={() => void save()}
      />
      {changed && (
        <Button
          title="Discard changes"
          variant="outline"
          disabled={busy}
          onPress={() => {
            if (saved) setDraft(saved);
            setError("");
          }}
        />
      )}
    </Card>
  );
}
