import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AuthHeader, AuthLink, AuthSocialOptions } from "./auth-ui";
import { Modal, View } from "react-native";
import { router } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { liveAuth, liveRequest, signOutLiveSession } from "./live-api";
import type { PilotStaffRole } from "./live-pilot-fulfilment";
import { Button, Card, Field, Heading, Label, Notice, Screen, Skeleton } from "./ui";

export const cataloguePageSize = 12;

export type LiveProduct = {
  id: string;
  name: string;
  price_minor: number;
  image_key: string | null;
  photo_keys?: string[];
  variants: {
    id: string;
    size: string | null;
    colour?: string | null;
    color?: string | null;
    inStock: boolean;
  }[];
};
export type LiveLine = {
  variant_id: string;
  name: string;
  size: string | null;
  colour?: string | null;
  quantity: number;
  withdrawn?: true;
  unit_minor: number;
};
export type LiveOrder = {
  id: string;
  status: string;
  currency?: "USD" | "ZWG";
  total_minor: number;
  method?: "pickup" | "delivery";
  subtotal_minor?: number;
  shipping_minor?: number;
  items?:
    | {
        name: string;
        size?: string | null;
        colour?: string | null;
        quantity: number;
        unit_minor: number;
        line_minor?: number;
      }[]
    | null;
};

export type CheckoutPreview = {
  currency: "USD";
  subtotal_minor: number;
  pickup_site: { id: string; name: string };
  items: LiveLine[];
};

const checkoutMessages: Record<string, string> = {
  cart_empty: "Your bag is empty. Add an item before checking collection.",
  select_one_retailer: "Review your bag and keep items from one retailer.",
  variant_unavailable: "An item is no longer available. Review your bag.",
  pickup_site_unavailable: "Collection is unavailable for this retailer.",
};

function useRead<T>(
  read: () => Promise<T>,
  onError: (failure: unknown) => void,
) {
  const [value, setValue] = useState<T>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef<Promise<boolean> | null>(null);
  function refresh() {
    if (inFlight.current) return inFlight.current;
    setLoading(true);
    setError("");
    const pending = read()
      .then(
        (data) => {
          setValue(data);
          return true;
        },
        (failure) => {
          onError(failure);
          setError((failure as Error).message);
          return false;
        },
      )
      .finally(() => {
        setLoading(false);
        inFlight.current = null;
      });
    inFlight.current = pending;
    return pending;
  }
  return { value, setValue, loading, error, refresh, reading: inFlight };
}

function useLiveStore(onExpired: () => void, guest: boolean) {
  function revoke(failure: unknown) {
    if (!guest && failure instanceof ApiFailure && [401, 403].includes(failure.status))
      onExpired();
  }

  const catalogue = useRead(
    () =>
      liveRequest<LiveProduct[]>("/api/catalogue?limit=" + cataloguePageSize),
    revoke,
  );
  const [moreLoading, setMoreLoading] = useState(false);
  const [moreError, setMoreError] = useState("");
  const moreLock = useRef(false);
  const [endOfCatalogue, setEndOfCatalogue] = useState(false);

  async function refreshCatalogue() {
    if (moreLock.current) return;
    setEndOfCatalogue(false);
    setMoreError("");
    await catalogue.refresh();
  }

  async function loadMoreCatalogue() {
    const current = catalogue.value;
    if (
      !current?.length ||
      catalogue.reading.current ||
      moreLock.current ||
      endOfCatalogue
    )
      return;
    moreLock.current = true;
    setMoreLoading(true);
    setMoreError("");
    try {
      const next = await liveRequest<LiveProduct[]>(
        "/api/catalogue?limit=" +
          cataloguePageSize +
          "&after=" +
          current[current.length - 1].id,
      );
      const loaded = new Set(current.map(({ id }) => id));
      const additions = next.filter(({ id }) => !loaded.has(id));
      catalogue.setValue([...current, ...additions]);
      if (additions.length < cataloguePageSize) setEndOfCatalogue(true);
    } catch (failure) {
      revoke(failure);
      setMoreError((failure as Error).message);
    } finally {
      moreLock.current = false;
      setMoreLoading(false);
    }
  }
  const bag = useRead(() => liveRequest<LiveLine[]>("/api/cart"), revoke);
  const orders = useRead(() => liveRequest<LiveOrder[]>("/api/orders"), revoke);
  const checkout = useRead(async () => {
    try {
      return await liveRequest<CheckoutPreview>("/api/checkout/preview");
    } catch (failure) {
      if (failure instanceof ApiFailure) {
        if (failure.status === 404 && failure.code === "not_found") return null;
        const message = checkoutMessages[failure.code ?? ""];
        if (failure.status === 409 && message) throw new Error(message);
      }
      throw failure;
    }
  }, revoke);
  const profile = useRead(async () => {
    if (!liveAuth) throw new Error("The ShopSure API is unavailable.");
    const { data, error } = await liveAuth.getSession({
      query: { disableRefresh: true },
      fetchOptions: { timeout: 12000 },
    });
    if (error) {
      if ([401, 403].includes(error.status)) onExpired();
      throw new Error(
        "Your account details could not be loaded. Please retry.",
      );
    }
    if (!data) {
      onExpired();
      return null;
    }
    const { name, email } = data.user;
    return { name, email };
  }, revoke);

  async function requestWithSession<T>(
    ...args: Parameters<typeof liveRequest>
  ) {
    try {
      return await liveRequest<T>(...args);
    } catch (failure) {
      if (!(
        failure instanceof ApiFailure &&
        failure.code === "retailer_approval_required"
      ))
        revoke(failure);
      throw failure;
    }
  }
  function sendPilotCheckout<T>(action: "quote" | "confirm", body: object) {
    return requestWithSession<T>("/api/checkout/pilot/" + action, "POST", body);
  }
  const writeLock = useRef(false);
  const requiresRead = useRef(false);
  const retryAt = useRef(0);
  const [busy, setBusy] = useState(false);
  const [bagError, setBagError] = useState("");
  const [bagStatus, setBagStatus] = useState("");

  async function readOrder(id: string, signal: AbortSignal) {
    try {
      try {
        return await liveRequest<LiveOrder>(
          "/api/orders/" + encodeURIComponent(id),
          "GET",
          undefined,
          { signal },
        );
      } catch (failure) {
        if (!(failure instanceof ApiFailure) || failure.status !== 404)
          throw failure;
        if (failure.code === "order_not_found") return null;
        if (failure.code !== "not_found") throw failure;
      }
      // Older API revisions only expose the authenticated order list.
      const history = await liveRequest<LiveOrder[]>(
        "/api/orders",
        "GET",
        undefined,
        { signal },
      );
      return history.find((item) => item.id === id) ?? null;
    } catch (failure) {
      revoke(failure);
      throw failure;
    }
  }

  async function readPickupCode(id: string, pilot = false) {
    try {
      const orderId = encodeURIComponent(id);
      return await liveRequest<{ code: string }>(
        pilot
          ? `/api/pilot/fulfilment/${orderId}/code`
          : `/api/orders/${orderId}/pickup`,
      );
    } catch (failure) {
      revoke(failure);
      throw failure;
    }
  }

  async function refreshBag() {
    if (guest || writeLock.current) return false;
    const confirmed = await bag.refresh();
    if (confirmed) {
      requiresRead.current = false;
      setBagError("");
    }
    return confirmed;
  }

  async function changeBag(variantId: string, quantity: number) {
    if (
      guest ||
      writeLock.current ||
      bag.reading.current ||
      requiresRead.current ||
      !bag.value
    )
      return false;
    if (retryAt.current > new Date().getTime()) {
      setBagError("Too many requests. Wait before trying again.");
      return false;
    }
    writeLock.current = true;
    setBusy(true);
    setBagError("");
    setBagStatus("Updating bag...");
    try {
      const expectedQuantity =
        bag.value.find((line) => line.variant_id === variantId)?.quantity ?? 0;
      const cart = await liveRequest<LiveLine[]>(
        "/api/cart",
        "PUT",
        { variantId, quantity },
        { headers: { "X-ShopSure-Cart-Quantity": String(expectedQuantity) } },
      );
      if (!Array.isArray(cart)) {
        requiresRead.current = true;
        setBagStatus("");
        setBagError("Check your bag to confirm the change.");
        return false;
      }
      bag.setValue(cart);
      setBagStatus("Bag updated.");
      return true;
    } catch (failure) {
      revoke(failure);
      setBagStatus("");
      if (failure instanceof ApiFailure) {
        retryAt.current = failure.retryAt ?? 0;
        requiresRead.current = failure.outcomeUnknown || failure.status === 409;
        setBagError(
          failure.code === "cart_quantity_changed"
            ? "This item's quantity changed. Refresh your bag to review it."
            : failure.status === 409
              ? "Stock or bag availability changed. Refresh your bag before trying again."
              : failure.message,
        );
      } else {
        requiresRead.current = true;
        setBagError("Check your bag to confirm the change.");
      }
      return false;
    } finally {
      writeLock.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    void refreshCatalogue();
    if (!guest) void refreshBag();
  }, []);
  return {
    catalogue: { ...catalogue, refresh: refreshCatalogue },
    loadMoreCatalogue,
    moreLoading,
    moreError,
    hasMoreCatalogue:
      !endOfCatalogue && (catalogue.value?.length ?? 0) >= cataloguePageSize,
    bag,
    orders,
    checkout,
    sendPilotCheckout,
    requestWithSession,
    profile,
    busy,
    bagError,
    bagStatus,
    refreshBag,
    changeBag,
    readOrder,
    readPickupCode,
  };
}

const LiveStore = createContext<
  | (ReturnType<typeof useLiveStore> & {
      guest: boolean;
      openSignIn: (reason?: string) => void;
      signOut: () => Promise<void>;
      pilotCheckout: boolean;
      pilotFulfilment: boolean;
      pilotRetailer: boolean;
      profileEdit: boolean;
    })
  | null
>(null);
export const useLiveShop = () => useContext(LiveStore);

function CustomerStore({
  children,
  guest,
  openSignIn,
  onExpired,
  signOut,
  pilotCheckout,
  pilotFulfilment,
  pilotRetailer,
  profileEdit,
}: {
  children: React.ReactNode;
  guest: boolean;
  openSignIn: (reason?: string) => void;
  onExpired: () => void;
  signOut: () => Promise<void>;
  pilotCheckout: boolean;
  pilotFulfilment: boolean;
  pilotRetailer: boolean;
  profileEdit: boolean;
}) {
  const state = useLiveStore(onExpired, guest);
  return (
    <LiveStore.Provider
      value={{
        ...state,
        guest,
        openSignIn,
        signOut,
        pilotCheckout,
        pilotFulfilment,
        pilotRetailer,
        profileEdit,
      }}
    >
      {children}
    </LiveStore.Provider>
  );
}

export function LiveCustomerGate({
  children,
  staffWorkspace,
}: {
  children: React.ReactNode;
  staffWorkspace?: (staff: {
    role: PilotStaffRole;
    signOut: () => Promise<void>;
    onExpired: () => void;
  }) => React.ReactNode;
}) {
  const [phase, setPhase] = useState<
    | "loading"
    | "signed-out"
    | "customer"
    | "offline"
    | "denied"
    | PilotStaffRole
  >("loading");
  const [email, setEmail] = useState("");
  const [signInReason, setSignInReason] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [pilotCheckout, setPilotCheckout] = useState(false);
  const [pilotFulfilment, setPilotFulfilment] = useState(false);
  const [pilotRetailer, setPilotRetailer] = useState(false);
  const [profileEdit, setProfileEdit] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function restore() {
    setError("");
    try {
      const {
        role,
        pilot_checkout,
        pilot_fulfilment,
        pilot_retailer,
        profile_edit,
      } = await liveRequest<{
        role: string;
        pilot_checkout?: boolean;
        pilot_fulfilment?: boolean;
        pilot_retailer?: boolean;
        profile_edit?: boolean;
      }>("/api/me");
      setPilotCheckout(pilot_checkout === true);
      setPilotFulfilment(pilot_fulfilment === true);
      setPilotRetailer(pilot_retailer === true);
      setProfileEdit(profile_edit === true);
      if (role === "customer") { setSignInReason(null); setPhase("customer"); }
      else if (
        pilot_fulfilment === true &&
        staffWorkspace &&
        (role === "deliverer" || role === "pickup_operator")
      )
        setPhase(role);
      else setPhase("denied");
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.status === 401)
        setPhase("signed-out");
      else if (failure instanceof ApiFailure && failure.status === 403)
        setPhase("denied");
      else {
        setPhase("offline");
        setError((failure as Error).message);
      }
    }
  }
  useEffect(() => {
    void restore();
  }, []);

  async function signIn() {
    if (lock.current || !liveAuth || !email.trim() || !password) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await liveAuth.signIn.email({
        email: email.trim(),
        password,
      });
      if (result.error)
        throw new Error(
          "Sign-in could not be confirmed. Check your details and connection.",
        );
      setPassword("");
      await restore();
    } catch {
      setError(
        "Sign-in could not be confirmed. Check your details and connection.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function signOut() {
    if (!liveAuth || lock.current) return;
    lock.current = true;
    setPassword("");
    setPhase("loading");
    try {
      await signOutLiveSession();
      setError("");
      setSignInReason(null);
      setPhase("signed-out");
    } catch {
      setPhase("offline");
      setError("Sign-out could not be confirmed. Check your session status.");
    } finally {
      lock.current = false;
    }
  }

  if (phase === "customer" || phase === "signed-out") {
    const guest = phase === "signed-out";
    const closeSignIn = () => {
      if (busy) return;
      setSignInReason(null);
      setPassword("");
      setError("");
      setShowPassword(false);
    };
    return (
      <>
        <CustomerStore
          key={phase}
          guest={guest}
          openSignIn={(reason = "Sign in to save your style and follow your orders.") => {
            setError("");
            setSignInReason(reason);
          }}
          onExpired={() => { setSignInReason(null); setPhase("signed-out"); }}
          signOut={signOut}
          pilotCheckout={!guest && pilotCheckout}
          pilotFulfilment={!guest && pilotFulfilment}
          pilotRetailer={!guest && pilotRetailer}
          profileEdit={!guest && profileEdit}
        >
          {children}
        </CustomerStore>
        {guest && (
          <Modal visible={signInReason !== null} animationType="none" onRequestClose={closeSignIn}>
            <Screen title="Sign in" back={false} density="compact" header={<AuthHeader onBack={closeSignIn} disabled={busy} />}>
              <View style={{ width: "100%", maxWidth: 420, alignSelf: "center", gap: 12 }}>
                <View style={{ gap: 4 }}>
                  <Heading>Welcome back.</Heading>
                  <Label>{signInReason}</Label>
                </View>
                <AuthSocialOptions />
                <Field label="Email" value={email} onChangeText={setEmail}
                  placeholder="Enter your email" keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!busy} />
                <Field label="Password" value={password} onChangeText={setPassword}
                  placeholder="Enter password" secureTextEntry={!showPassword} autoComplete="current-password" editable={!busy}
                  onSubmitEditing={() => void signIn()} />
                <View style={{ alignItems: "flex-end" }}>
                  <AuthLink title={showPassword ? "Hide password" : "Show password"} onPress={() => setShowPassword(value => !value)} />
                </View>
                {!!error && <Notice message={error} />}
                <Button title={busy ? "Signing in..." : "Sign in"}
                  disabled={busy || !email.trim() || !password} onPress={() => void signIn()} />
                <AuthLink title="Keep browsing" disabled={busy} onPress={closeSignIn} />
                <Label meta>Account registration and password recovery are not available in this build.</Label>
              </View>
            </Screen>
          </Modal>
        )}
      </>
    );
  }

  if (phase === "deliverer" || phase === "pickup_operator") {
    return staffWorkspace?.({
      role: phase,
      signOut,
      onExpired: () => setPhase("signed-out"),
    });
  }

  return (
    <Screen title="ShopSure" back={false}>
      {phase === "loading" && <Skeleton />}
      {!!error && (
        <Notice
          message={error}
          retry={phase === "offline" ? () => void restore() : undefined}
        />
      )}
      {phase === "denied" && (
        <Card>
          <Heading>Customer account required</Heading>
          <Button title="Sign out" onPress={() => void signOut()} />
        </Card>
      )}
    </Screen>
  );
}

export function LiveProtected({
  title, reason, children,
}: { title: string; reason: string; children?: React.ReactNode }) {
  const shop = useLiveShop();
  if (shop && !shop.guest && children) return <>{children}</>;
  return (
    <Screen title={title} density="compact">
      <Card>
        <Heading>{shop?.guest ? "Make it yours." : title + " is currently unavailable"}</Heading>
        <Label>{shop?.guest ? reason : "This feature is not available yet."}</Label>
        {shop?.guest && <Button title="Sign in to continue" onPress={() => shop.openSignIn(reason)} />}
        <Button title="Keep browsing" variant="secondary" onPress={() => router.navigate("/(tabs)")} />
      </Card>
    </Screen>
  );
}
