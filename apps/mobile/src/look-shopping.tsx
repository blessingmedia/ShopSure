import React, { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { useLiveShop } from "./live-shop";
import { Button, Heading, Row, Label, Notice, useMoney, useTokens } from "./ui";
import type { TrendLook, TrendProduct } from "./trend-presentation";
export function LookShopping({
  look,
  open,
}: {
  look: TrendLook;
  open: (p: TrendProduct) => void;
}) {
  const shop = useLiveShop()!,
    { money } = useMoney(),
    t = useTokens();
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<string[]>([]);
  const [failed, setFailed] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  // A retry must not increment an already acknowledged or ambiguous line.
  const targets = useRef(new Map<string, number>());
  const chosen = look.items
    .map((i) => i.product)
    .filter(
      (p) =>
        !added.includes(p.id) &&
        p.variants.some((v) => v.inStock && v.id === selected[p.id]),
    );
  async function add() {
    if (lock.current) return;
    if (shop.guest) {
      shop.openSignIn("Sign in to add your chosen pieces.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setFailed("");
    try {
      for (const p of chosen) {
        const variant = selected[p.id];
        const quantity =
          shop.bag.value?.find((l) => l.variant_id === variant)?.quantity ?? 0;
        const target = targets.current.get(variant) ?? quantity + 1;
        targets.current.set(variant, target);
        if (quantity < target && !(await shop.changeBag(variant, target))) {
          setFailed(
            "Check " +
              p.name +
              " in your bag. Confirmed items are marked below. Refresh before retrying.",
          );
          break;
        }
        setAdded((prev) => [...prev, p.id]);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <Heading>{look.title}</Heading>
      {!!look.curator_name && (
        <Label meta>Curated by {look.curator_name}</Label>
      )}
      {look.items.map(({ product: p }, i) => (
        <View key={p.id} style={{ gap: 6 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"View " + p.name}
            onPress={() => open(p)}
          >
            <Row>
              <View style={{ flex: 1 }}>
                <Label strong>
                  {i + 1}. {p.name} ›
                </Label>
                {!!p.seller_name && <Label meta>Sold by {p.seller_name}</Label>}
              </View>
              <Label strong>{money(p.price_minor)}</Label>
            </Row>
          </Pressable>
          {added.includes(p.id) ? (
            <Label strong>✓ Added to bag</Label>
          ) : !p.variants.some((v) => v.inStock) ? (
            <Label>Currently unavailable</Label>
          ) : (
            <Row>
              {p.variants.map((v) => {
                const title =
                  [v.size, v.colour ?? v.color].filter(Boolean).join(" · ") ||
                  "One size";
                const picked = selected[p.id] === v.id;
                return (
                  <Pressable
                    key={v.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{
                      checked: picked,
                      disabled: !v.inStock || busy,
                    }}
                    disabled={busy || !v.inStock}
                    onPress={() =>
                      setSelected({ ...selected, [p.id]: picked ? "" : v.id })
                    }
                    style={{
                      justifyContent: "center",
                      minHeight: 48,
                      paddingHorizontal: 12,
                      borderRadius: 10,
                      backgroundColor: picked ? t.accent : t.card,
                      borderColor: picked ? t.primary : t.border,
                      borderWidth: 1,
                    }}
                  >
                    <Label>
                      {picked ? "✓ " : ""}
                      {title}
                      {!v.inStock ? " · Sold out" : ""}
                    </Label>
                  </Pressable>
                );
              })}
            </Row>
          )}
        </View>
      ))}
      {!!(failed || shop.bagError) && (
        <Notice
          message={failed || shop.bagError}
          retryLabel="Refresh bag"
          retry={async () => {
            if (await shop.refreshBag()) setFailed("");
          }}
        />
      )}
      {!!chosen.length && (
        <Label strong>
          {chosen.length} selected ·{" "}
          {money(chosen.reduce((n, p) => n + p.price_minor, 0))}
        </Label>
      )}
      {added.length < look.items.length && (
        <Button
          title={
            busy
              ? "Adding…"
              : chosen.length
                ? "Add selected to bag"
                : "Choose your pieces"
          }
          disabled={
            busy ||
            !chosen.length ||
            !!failed ||
            (!shop.guest &&
              (!shop.bag.value || shop.bag.loading || !!shop.bagError))
          }
          onPress={() => void add()}
        />
      )}
      {(!!added.length || !!failed) && (
        <Button
          title="View bag"
          variant="outline"
          disabled={busy}
          onPress={() => router.push("/(tabs)/bag")}
        />
      )}
    </View>
  );
}
