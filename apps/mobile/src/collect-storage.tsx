import React, { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Collect from "@shopsure/core/domain/collect.js";
import { context } from "./state";
import { Card, Heading, Label, Notice, Photo, Row, useTokens } from "./ui";
import { CollectAction, parcelReference } from "./collect-presentation";

export function CollectRelocation({
  state,
  user,
  parcel,
  busy,
  onMove,
  open,
  onOpenChange,
}: any) {
  const t = useTokens(),
    setOpen = onOpenChange,
    [locationId, setLocationId] = useState(""),
    [moved, setMoved] = useState(false),
    [error, setError] = useState("");
  const pending = useRef(false),
    operation = useRef<string | null>(null);
  if (
    parcel.custody !== "CENTRE" ||
    !parcel.shelf ||
    parcel.collectStatus === "COLLECTED"
  )
    return null;
  const locations = Collect.shelfAvailability(
    state,
    user,
    parcel.packageType || "STANDARD",
  );
  const selected = locations.find(
    (slot: any) => slot.locationId === locationId,
  );
  const save = async () => {
    if (pending.current) return;
    if (!selected?.available || !moved) {
      setError("Choose an available shelf and confirm the physical move.");
      return;
    }
    pending.current = true;
    operation.current ||= context().id("RELOCATE");
    try {
      await onMove({
        locationId,
        physicallyMoved: moved,
        operationId: operation.current,
      });
      setOpen(false);
      setLocationId("");
      setMoved(false);
      setError("");
      operation.current = null;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
    }
  };
  if (!open)
    return (
      <CollectAction
        title="Change storage location"
        icon="file-tray-stacked-outline"
        variant="outline"
        disabled={busy}
        onPress={() => setOpen(true)}
      />
    );
  return (
    <View style={{ gap: 16 }}>
      <Heading>Move parcel</Heading>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 64, overflow: "hidden", borderRadius: 10 }}>
            <Photo
              name="shopsure-sealed-parcel.webp"
              label="Illustrative sealed parcel"
              height={72}
            />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Label strong>{parcelReference(parcel.parcelId)}</Label>
            <Label>Currently on Shelf {parcel.shelf}</Label>
          </View>
        </View>
      </Card>
      <Label strong>Choose the new location</Label>
      <Row>
        {locations
          .filter((slot: any) => slot.compatible)
          .map((slot: any) => (
            <Pressable
              key={slot.locationId}
              accessibilityRole="button"
              accessibilityLabel={`Move to ${slot.displayCode}`}
              accessibilityState={{
                disabled: busy || !slot.available,
                selected: locationId === slot.locationId,
              }}
              disabled={busy || !slot.available}
              onPress={() => {
                setLocationId(slot.locationId);
                setMoved(false);
                setError("");
                operation.current = null;
              }}
              style={{ width: "31%", opacity: slot.available ? 1 : 0.55 }}
            >
              <Card spacing="compact">
                <Ionicons
                  name={
                    locationId === slot.locationId
                      ? "checkmark-circle"
                      : "file-tray-outline"
                  }
                  size={23}
                  color={locationId === slot.locationId ? t.primary : t.muted}
                />
                <Label strong>{slot.displayCode}</Label>
                <Label meta>{slot.reason}</Label>
                <Label meta>
                  {slot.occupied} of {slot.capacity} slots
                </Label>
              </Card>
            </Pressable>
          ))}
      </Row>
      <Label meta>
        This records a physical move inside your centre. The parcel stays in
        centre custody and any prior collection verification is cleared.
      </Label>
      <CollectAction
        title="I physically moved the parcel"
        selected={moved}
        icon={moved ? "checkbox-outline" : "square-outline"}
        variant={moved ? "primary" : "outline"}
        disabled={busy || !selected?.available}
        onPress={() => setMoved(!moved)}
      />
      {error && <Notice message={error} retry={() => void save()} />}
      <CollectAction
        title="Confirm storage move"
        icon="arrow-forward-outline"
        disabled={busy || !selected?.available || !moved}
        onPress={() => void save()}
      />
      <CollectAction
        title="Cancel without moving"
        variant="outline"
        disabled={busy}
        onPress={() => {
          setOpen(false);
          setLocationId("");
          setMoved(false);
          setError("");
          operation.current = null;
        }}
      />
    </View>
  );
}
