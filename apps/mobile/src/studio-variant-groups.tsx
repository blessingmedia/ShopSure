import React, { useState } from "react";
import {
  Alert,
  View,
  Pressable,
  Text,
  TextInput,
  ScrollView,
} from "react-native";
import { Button, Field, Heading, Label, Notice, Row, useTokens } from "./ui";
import { Eyedropper } from "./studio-eyedropper";
import { shadeFill, stockUnits } from "./studio-colour";

export type Option = { id: number; colour: string; stock: string };
export type Group = {
  size: string;
  rows: Option[];
  measurements: string;
  chest?: string;
  length?: string;
  unit?: "cm" | "in";
};
export const group = (size: string): Group => ({
  size,
  rows: [{ id: 0, colour: "", stock: "" }],
  measurements: "",
});
export const readyGroup = (g: Group) =>
  g.rows.length > 0 && g.rows.every((r) => stockUnits(r.stock) !== undefined);
const colours = [
  "Brown",
  "Black",
  "Beige",
  "Cream",
  "Red",
  "Ivory",
  "Emerald",
  "Navy",
  "Blue",
  "Green",
  "Tan",
  "Grey",
  "Pink",
  "White",
  "Burgundy",
];
export function Stock({
  scope,
  category,
  child,
  groups,
  change,
  quantities,
}: {
  scope: string;
  category: string;
  child: string;
  groups: Group[];
  change: (v: Group[]) => void;
  quantities: boolean;
}) {
  const t = useTokens();
  const [active, setActive] = useState(""),
    [custom, setCustom] = useState(""),
    [bulk, setBulk] = useState(""),
    [setting, setSetting] = useState(false),
    [guide, setGuide] = useState(false);
  const [undo, setUndo] = useState<Group[]>(),
    [picker, setPicker] = useState<{ camera: boolean; row?: Option }>(),
    [error, setError] = useState("");
  const current = groups.find((g) => g.size === active) ?? groups[0];
  const sizes =
    category === "Shoes"
      ? Array.from({ length: 13 }, (_, i) => "EU " + (i + 35))
      : child === "Rings"
        ? ["5", "6", "7", "8", "9", "10"]
        : ["Women", "Men"].includes(category)
          ? ["S", "M", "L", "XL", "XXL", "XS", "XXXL"]
          : [];
  const label = current.size || "One size";
  const total = current.rows.reduce(
    (n, r) => n + (stockUnits(r.stock) ?? 0),
    0,
  );
  function update(next: Group, remember = false) {
    if (remember) setUndo(groups);
    else setUndo(undefined);
    change(groups.map((g) => (g === current ? next : g)));
    setError("");
  }
  function rows(list: Option[], remember = true) {
    update({ ...current, rows: list.length ? list : group("").rows }, remember);
  }
  function selectSize(size: string, confirmed = false) {
    if (!size && groups.length > 1 && !confirmed) {
      Alert.alert(
        "Switch to one size?",
        "Keep the colours and quantities for " +
          label +
          " and remove all other sizes?",
        [
          { text: "Keep sizes", style: "cancel" },
          {
            text: "Switch to one size",
            style: "destructive",
            onPress: () => selectSize("", true),
          },
        ],
      );
      return;
    }
    const match = groups.find(
      (g) => g.size.toLowerCase() === size.toLowerCase(),
    );
    if (match) {
      setActive(match.size);
      return;
    }
    setUndo(groups);
    if (!size || !groups[0].size) change([{ ...current, size }]);
    else change([...groups, group(size)]);
    setActive(size);
    setCustom("");
    setSetting(false);
  }
  function colour(value: string, edit?: Option) {
    const match = current.rows.find(
      (r) =>
        r.colour.toLowerCase() === value.toLowerCase() && r.id !== edit?.id,
    );
    if (match) {
      setError("This shade is already selected for " + label + ".");
      return;
    }
    if (edit)
      rows(current.rows.map((r) => (r === edit ? { ...r, colour: value } : r)));
    else if (!current.rows[0].colour)
      rows([{ ...current.rows[0], colour: value }]);
    else
      rows([
        ...current.rows,
        {
          id: Math.max(...current.rows.map((r) => r.id)) + 1,
          colour: value,
          stock: "",
        },
      ]);
  }
  function measure(patch: Partial<Group>) {
    const next = { ...current, ...patch };
    const unit = next.unit ?? "cm";
    const entries = [
      next.chest && "Chest " + next.chest + " " + unit,
      next.length && "Length " + next.length + " " + unit,
    ];
    update({ ...next, measurements: entries.filter(Boolean).join(", ") });
  }
  function quantity(row: Option, stock: string) {
    rows(
      current.rows.map((r) => (r === row ? { ...r, stock } : r)),
      false,
    );
  }
  return (
    <>
      {!quantities && (
        <>
          <Heading>Which sizes do you sell?</Heading>
          <Row>
            {[
              ...new Set([
                ...sizes,
                ...groups.map((g) => g.size).filter(Boolean),
              ]),
            ].map((size) => (
              <Button
                key={size}
                title={(groups.some((g) => g.size === size) ? "✓ " : "") + size}
                variant={current.size === size ? "studio" : "secondary"}
                onPress={() => selectSize(size)}
              />
            ))}
          </Row>
          <Row>
            <Button
              title="One size"
              selected={!current.size}
              variant={current.size ? "outline" : "studio"}
              onPress={() => selectSize("")}
            />
            <View style={{ flex: 1 }}>
              <Field
                label="Custom size"
                value={custom}
                onChangeText={setCustom}
                maxLength={40}
              />
            </View>
            <Button
              title="Add"
              disabled={!custom.trim()}
              onPress={() => selectSize(custom.trim())}
            />
          </Row>
        </>
      )}
      {groups.length > 1 && (
        <>
          <Row>
            {groups.map((g) => (
              <Button
                key={g.size}
                title={g.size + (readyGroup(g) ? " ✓" : "")}
                variant={current === g ? "studio" : "secondary"}
                onPress={() => {
                  setActive(g.size);
                  setSetting(false);
                }}
              />
            ))}
          </Row>
          {!quantities && (
            <Row>
              <Button
                title={"Remove " + label}
                variant="outline"
                onPress={() => {
                  setUndo(groups);
                  change(groups.filter((g) => g !== current));
                }}
              />
              {groups
                .filter(
                  (g) =>
                    g !== current &&
                    g.rows[0].colour &&
                    !current.rows[0].colour,
                )
                .map((g) => (
                  <Button
                    key={g.size}
                    title={"Copy colours from " + g.size}
                    variant="outline"
                    onPress={() =>
                      rows(g.rows.map((r) => ({ ...r, stock: "" })))
                    }
                  />
                ))}
            </Row>
          )}
        </>
      )}
      {!quantities ? (
        <>
          <Heading>{"Colours for " + label}</Heading>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {[
              ...new Set([
                ...current.rows.map((r) => r.colour).filter(Boolean),
                ...colours,
              ]),
            ].map((c) => {
              const selected = current.rows.find((r) => r.colour === c);
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: !!selected }}
                  accessibilityLabel={c}
                  key={c}
                  style={{ alignItems: "center", gap: 5, minWidth: 58 }}
                  onPress={() =>
                    selected
                      ? rows(current.rows.filter((r) => r !== selected))
                      : colour(c)
                  }
                >
                  <View
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 27,
                      padding: 3,
                      borderWidth: 2,
                      borderColor: selected ? t.primary : t.border,
                    }}
                  >
                    <View
                      style={{
                        flex: 1,
                        borderRadius: 24,
                        backgroundColor: shadeFill(c),
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {!!selected && (
                        <Text
                          style={{
                            color: "white",
                            backgroundColor: "#172337",
                            fontSize: 17,
                            borderRadius: 10,
                          }}
                        >
                          {" "}
                          ✓{" "}
                        </Text>
                      )}
                    </View>
                  </View>
                  <Label>{c}</Label>
                </Pressable>
              );
            })}
          </ScrollView>
          <Row>
            <Button
              title="Add colour"
              icon="add"
              variant="secondary"
              onPress={() => setPicker({ camera: false })}
            />
            <Button
              title="Sample colour"
              icon="eyedrop-outline"
              variant="secondary"
              onPress={() => setPicker({ camera: true })}
            />
          </Row>
          <Button
            title="No colour options"
            variant="outline"
            disabled={!current.rows[0].colour}
            onPress={() => rows([])}
          />
        </>
      ) : (
        <>
          <View
            style={{ backgroundColor: t.accent, padding: 14, borderRadius: 12 }}
          >
            <Label strong>
              {label +
                " · " +
                (current.rows[0].colour
                  ? current.rows.length +
                    (current.rows.length === 1 ? " colour · " : " colours · ")
                  : "") +
                total +
                " units"}
            </Label>
          </View>
          {current.rows.map((r) => (
            <View key={r.id}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  borderBottomWidth: 1,
                  borderColor: t.border,
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Edit colour " + r.colour}
                  style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    minHeight: 54,
                  }}
                  onPress={() => setPicker({ camera: false, row: r })}
                >
                  {!!r.colour && (
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: shadeFill(r.colour),
                        borderWidth: 1,
                        borderColor: t.border,
                      }}
                    />
                  )}
                  <View style={{ flex: 1 }}>
                    <Label strong>{r.colour || label}</Label>
                  </View>
                </Pressable>
                <Button
                  title="−"
                  accessibilityLabel={"Decrease " + r.colour}
                  variant="secondary"
                  onPress={() =>
                    quantity(
                      r,
                      String(Math.max(0, (stockUnits(r.stock) ?? 0) - 1)),
                    )
                  }
                />
                <TextInput
                  accessibilityLabel={"Stock for " + label + " " + r.colour}
                  keyboardType="number-pad"
                  style={{
                    width: 64,
                    height: 48,
                    textAlign: "center",
                    fontSize: 16,
                    color: t.foreground,
                  }}
                  value={r.stock}
                  placeholder="—"
                  placeholderTextColor={t.muted}
                  onChangeText={(value) => quantity(r, value)}
                />
                <Button
                  title="+"
                  accessibilityLabel={"Increase " + r.colour}
                  variant="secondary"
                  onPress={() =>
                    quantity(
                      r,
                      String(Math.min(100000, (stockUnits(r.stock) ?? 0) + 1)),
                    )
                  }
                />
                {!!r.colour && (
                  <Button
                    title="×"
                    accessibilityLabel={"Remove " + r.colour}
                    variant="outline"
                    onPress={() => rows(current.rows.filter((v) => v !== r))}
                  />
                )}
              </View>
              {!!r.stock && stockUnits(r.stock) === undefined && (
                <Notice message="Enter a whole number from 0 to 100,000." />
              )}
            </View>
          ))}
          <Button
            title={"Set all quantities for " + label}
            variant="outline"
            onPress={() => setSetting(!setting)}
          />
          {setting && (
            <>
              <Field
                label="Units per option"
                value={bulk}
                keyboardType="number-pad"
                onChangeText={setBulk}
              />
              <Button
                title={"Apply to " + label}
                disabled={stockUnits(bulk) === undefined}
                onPress={() => {
                  rows(current.rows.map((r) => ({ ...r, stock: bulk })));
                  setSetting(false);
                }}
              />
            </>
          )}
        </>
      )}
      {undo && (
        <Button
          title="Undo last change"
          variant="secondary"
          onPress={() => {
            change(undo);
            setUndo(undefined);
          }}
        />
      )}
      {!!error && <Notice message={error} />}
      {!!current.size && (
        <>
          <Button
            title={label + " measurements · Optional"}
            icon="resize-outline"
            variant="outline"
            onPress={() => setGuide(!guide)}
          />
          {guide && (category === "Men" || category === "Women") && (
            <>
              <Row>
                {(["cm", "in"] as const).map((unit) => (
                  <Button
                    key={unit}
                    title={unit}
                    variant={
                      (current.unit ?? "cm") === unit ? "studio" : "outline"
                    }
                    onPress={() => measure({ unit })}
                  />
                ))}
              </Row>
              <Row>
                {(["chest", "length"] as const).map((key) => (
                  <View key={key} style={{ flex: 1 }}>
                    <Field
                      label={
                        (key === "chest" ? "Chest" : "Length") +
                        " (" +
                        (current.unit ?? "cm") +
                        ")"
                      }
                      value={current[key] ?? ""}
                      keyboardType="decimal-pad"
                      onChangeText={(value) => {
                        if (/^[0-9]{0,3}([.][0-9]{0,2})?$/.test(value))
                          measure({ [key]: value });
                      }}
                    />
                  </View>
                ))}
              </Row>
            </>
          )}
          {guide && (
            <Field
              label={"Measurements for " + label}
              maxLength={120}
              value={current.measurements}
              onChangeText={(measurements) =>
                update({
                  ...current,
                  measurements,
                  chest: undefined,
                  length: undefined,
                })
              }
              placeholder="Include units for each measurement"
            />
          )}
          {!guide && !!current.measurements && (
            <Label>{current.measurements}</Label>
          )}
        </>
      )}
      {picker && (
        <Eyedropper
          scope={scope}
          camera={picker.camera}
          initialName={picker.row?.colour
            .replace(/\s*#[a-f0-9]{6}$/i, "")
            .trim()}
          initial={shadeFill(picker.row?.colour ?? "")}
          close={() => setPicker(undefined)}
          choose={(v) => {
            colour(v, picker.row);
            setPicker(undefined);
          }}
        />
      )}
    </>
  );
}
