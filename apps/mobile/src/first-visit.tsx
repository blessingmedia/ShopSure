import React, { useEffect, useState } from "react";
import {
  View,
  Modal,
  ScrollView,
  Text,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import Storage from "expo-sqlite/kv-store";
import { listingCategories } from "@shopsure/core/studio/domain.js";
import { art } from "./category-art";
import { useLiveShop } from "./live-shop";
import { useDisplayCurrency } from "./display-currency";
import {
  Button,
  Field,
  Heading,
  Label,
  Notice,
  Row,
  Skeleton,
  useTokens,
} from "./ui";
import { apiOrigin, liveRequest } from "./live-api";
import { writeDeliveryTown } from "./delivery-preference";
import { towns } from "@shopsure/core/data/config.js";
import type { SignupLocation } from "./live-email-access";
export { rankPicks } from "./first-visit-state";

const prefix = "shopsure.visit.v1." + apiOrigin;
// The tab may already be mounted when the chooser is opened from Preferences.
// This transient intent is consumed only after the Shop tab receives focus.
let pendingSettings = false;
export function requestShoppingSettings() {
  pendingSettings = true;
}
export function hasShoppingRequest() {
  return pendingSettings;
}
export function takeShoppingRequest() {
  const pending = pendingSettings;
  pendingSettings = false;
  return pending;
}
export function visitMode() {
  try {
    return Storage.getItemSync(prefix);
  } catch {
    return null;
  }
}
export function rememberVisit(mode: "shop" | "retailer") {
  try {
    Storage.setItemSync(prefix, mode);
    return true;
  } catch {
    return false;
  }
}

const listeners = new Set<() => void>();
function usePreferenceKey() {
  const shop = useLiveShop();
  return !shop
    ? null
    : shop.guest
      ? prefix + ".guest.picks"
      : shop.profile.value?.id
        ? prefix + ".user." + shop.profile.value.id + ".picks"
        : null;
}
function readPicks(key: string | null): string[] | null {
  if (!key) return null;
  try {
    const value = JSON.parse(Storage.getItemSync(key) ?? "null");
    return Array.isArray(value)
      ? value.filter((v) => listingCategories.includes(v))
      : null;
  } catch {
    return null;
  }
}
function usePreferences() {
  const key = usePreferenceKey();
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const update = () => setRev((n) => n + 1);
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, []);
  return React.useMemo(() => readPicks(key), [key, rev]);
}
const empty: string[] = [];
export const useShopPreferences = () => usePreferences() ?? empty;

function Sheet({
  title,
  close,
  children,
  footer,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const t = useTokens(),
    insets = useSafeAreaInsets();
  return (
    <Modal transparent visible animationType="none" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: t.overlay,
          paddingTop: insets.top,
        }}
      >
        <Pressable
          accessibilityLabel="Dismiss"
          onPress={close}
          style={{ position: "absolute", inset: 0 }}
        />
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: "96%",
            paddingHorizontal: 18,
            paddingBottom: Math.max(insets.bottom, 12),
            paddingTop: 10,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            backgroundColor: t.card,
            gap: 12,
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 40,
              height: 4,
              borderRadius: 2,
              backgroundColor: t.border,
            }}
          />
          <Row>
            <View style={{ flex: 1 }}>
              <Heading>{title}</Heading>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={close}
              style={{
                width: 48,
                height: 48,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="close" size={25} color={t.foreground} />
            </Pressable>
          </Row>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 12 }}
          >
            {children}
          </ScrollView>
          {footer}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function PersonalisePicks({ edit = false }: { edit?: boolean }) {
  const key = usePreferenceKey(),
    saved = usePreferences(),
    t = useTokens();
  const [selection, set] = useState<string[] | null>(null),
    [error, setError] = useState(false);
  function save(values: string[]) {
    if (!key) return;
    try {
      Storage.setItemSync(key, JSON.stringify(values));
      listeners.forEach((fn) => fn());
      setError(false);
      set(null);
    } catch {
      setError(true);
    }
  }
  if (!key || (!edit && saved)) return null;
  return (
    <>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button
            title="Personalise my picks"
            variant="secondary"
            icon="options-outline"
            onPress={() => set(saved ?? [])}
          />
        </View>
        {!edit && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss personalisation"
            style={{
              width: 48,
              alignItems: "center",
              justifyContent: "center",
            }}
            onPress={() => save([])}
          >
            <Ionicons name="close" size={22} color={t.foreground} />
          </Pressable>
        )}
      </View>
      {error && !selection && (
        <Notice
          message="Your choice could not be saved."
          retry={() => save([])}
        />
      )}
      {selection && (
        <Sheet
          title="Personalise my picks"
          close={() => set(null)}
          footer={<Button title="Save picks" onPress={() => save(selection)} />}
        >
          <Label>
            See more of what you like first. You can still browse everything.
          </Label>
          <Row>
            {listingCategories.map((name: string) => {
              const selected = selection.includes(name);
              return (
                <Pressable
                  key={name}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={name}
                  onPress={() =>
                    set(
                      selected
                        ? selection.filter((v) => v !== name)
                        : [...selection, name],
                    )
                  }
                  style={{ alignItems: "center", width: "31%", gap: 4 }}
                >
                  <Image
                    source={art[name.toLowerCase()]}
                    style={{
                      width: "90%",
                      maxWidth: 88,
                      aspectRatio: 1,
                      borderRadius: 50,
                      borderWidth: 3,
                      borderColor: selected ? t.primary : t.border,
                    }}
                  />
                  <Label meta strong>
                    {(selected ? "✓ " : "") + name}
                  </Label>
                </Pressable>
              );
            })}
          </Row>
          <Button
            title="Clear choices"
            variant="outline"
            onPress={() => set([])}
          />
          {error && (
            <Notice
              message="Could not save your picks."
              retry={() => save(selection)}
            />
          )}
        </Sheet>
      )}
    </>
  );
}
export function ShoppingSettings({ close }: { close: () => void }) {
  const t = useTokens(),
    money = useDisplayCurrency(),
    shop = useLiveShop();
  const [currency, setCurrency] = useState(money.currency),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [location, setLocation] = useState<SignupLocation>(),
    [failed, setFailed] = useState(false),
    [retry, setRetry] = useState(0);
  const [city, setCity] = useState(""),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    setFailed(false);
    void liveRequest<{ signupLocation?: SignupLocation }>(
      "/api/auth/registration",
      "GET",
      undefined,
      { signal: abort.signal },
    )
      .then((result) => {
        if (!abort.signal.aborted)
          setLocation(
            result?.signupLocation ?? { country: "ZW", cities: towns },
          );
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });
    return () => abort.abort();
  }, [retry]);
  async function commit() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (city) {
        if (!shop?.guest && shop?.deliveryPreferencesEnabled) {
          if (!(await shop.saveDeliveryTown(city)))
            throw Error("City not saved");
        } else await writeDeliveryTown(city);
      }
      await money.select(currency);
      close();
    } catch {
      setError("Could not save your choices. Try again or skip for now.");
    } finally {
      setBusy(false);
    }
  }
  const matches =
    location?.cities.filter((name) =>
      name.toLowerCase().includes(query.trim().toLowerCase()),
    ) ?? [];
  const dismiss = () => {
    if (!busy) close();
  };
  return (
    <Sheet
      title="Shopping settings"
      close={dismiss}
      footer={
        <>
          <Button
            title={busy ? "Saving…" : "Start shopping"}
            disabled={busy}
            onPress={() => void commit()}
          />
          <Pressable
            accessibilityRole="button"
            onPress={dismiss}
            style={{
              minHeight: 48,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text
              style={{
                color: t.primary,
                fontSize: 16,
                fontFamily: "Inter-SemiBold",
              }}
            >
              Skip for now
            </Text>
          </Pressable>
        </>
      }
    >
      {failed ? (
        <Notice
          message="City choices could not be loaded."
          retry={() => setRetry((n) => n + 1)}
        />
      ) : !location ? (
        <Skeleton />
      ) : (
        <>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              borderWidth: 1,
              borderColor: t.border,
              borderRadius: 10,
              minHeight: 48,
              paddingHorizontal: 16,
              gap: 8,
            }}
          >
            <Ionicons name="earth-outline" size={20} color={t.foreground} />
            <Label strong>
              {location.country === "ZW" ? "Zimbabwe" : location.country}
            </Label>
          </View>
          <Button
            icon="location-outline"
            title={city || "Choose city (optional)"}
            variant="outline"
            disabled={busy}
            onPress={() => setSearch(!search)}
          />
          {search && (
            <>
              <Field
                label="Search cities"
                value={query}
                onChangeText={setQuery}
                editable={!busy}
              />
              {matches.length === 0 && <Label>No matching city.</Label>}
              <Row>
                {matches.map((value) => (
                  <Button
                    key={value}
                    title={value}
                    variant={city === value ? "primary" : "secondary"}
                    disabled={busy}
                    onPress={() => {
                      setCity(value);
                      setSearch(false);
                    }}
                  />
                ))}
              </Row>
              <Button
                title="Skip city"
                variant="outline"
                onPress={() => {
                  setCity("");
                  setQuery("");
                  setSearch(false);
                }}
              />
            </>
          )}
        </>
      )}
      <Row>
        {(["USD", "ZWG"] as const).map((code) => (
          <View key={code} style={{ flex: 1 }}>
            <Button
              title={code === "ZWG" ? "ZiG" : "USD"}
              selected={code === currency}
              icon={code === currency ? "checkmark" : undefined}
              variant={code === currency ? "primary" : "outline"}
              disabled={
                busy || (code === "ZWG" && (!money.available || money.stale))
              }
              onPress={() => setCurrency(code)}
            />
          </View>
        ))}
      </Row>
      {(!money.available || money.stale) && (
        <Label meta>
          ZiG needs a current exchange rate. You can shop in USD.
        </Label>
      )}
      {!!error && <Notice message={error} retry={() => void commit()} />}
    </Sheet>
  );
}
