import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { AccountHero } from "./profile-ui";
import { CatalogueGridSkeleton, ShoppingEmpty } from "./discovery-ui";
import { AuthHeader, AuthLink, AuthSocialOptions, PasswordField } from "./auth-ui";
import { LiveEmailAccess, type SignupLocation } from "./live-email-access";
import { Modal, View } from "react-native";
import { router } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { beginGoogleSignIn, googleSignInEnabled, liveAuth, liveRequest, signOutLiveSession } from "./live-api";
import type { PilotStaffRole } from "./live-pilot-fulfilment";
import { StudioTheme, Button, Card, Field, Heading, Label, Notice, Screen, Skeleton } from "./ui";

export const cataloguePageSize = 12;
export type LiveSizeMeasurement = { size: string; measurements: string };

export type LiveProduct = {
  previous_minor?:number; discount_percent?:number; seller_name?:string;
  id: string;
  name: string;
  price_minor: number;
  image_key: string | null;
  description?: string | null;
  category?: string | null;
  subcategory?: string | null;
  photo_keys?: string[];
  size_guide?: LiveSizeMeasurement[] | null;
  variants: {
    id: string;
    size: string | null;
    colour?: string | null;
    color?: string | null;
    inStock: boolean;
    stock?: number;
  }[];
};
export async function readCataloguePage(path: string, signal?: AbortSignal) {
  const rows = await liveRequest<LiveProduct[]>(path, "GET", undefined, { signal });
  if (!Array.isArray(rows) || !rows.every((item) =>
    typeof item?.id === "string" && item.id && typeof item.name === "string" &&
    Number.isSafeInteger(item.price_minor) && item.price_minor >= 0 &&
    Array.isArray(item.variants) && item.variants.every((variant) => typeof variant?.inStock === "boolean")
  )) throw new Error("Couldn't read the product list. Try again.");
  return rows;
}

export type LiveLine = {
  variant_id: string;
  image_key?: string | null;
  name: string;
  size: string | null;
  colour?: string | null;
  quantity: number;
  withdrawn?: true;
  insufficient?: true;
  unit_minor: number;
};
export type SavedProduct = { id: string; name: string; active: boolean; price_minor: number | null; image_key: string | null };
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
  collection_only?: boolean;
  items: LiveLine[];
  checkout_group?: string;
};
type CheckoutGroup = { checkout_group: string } & (
  CheckoutPreview | { items: CheckoutPreview["items"]; issue: "variant_unavailable" | "pickup_site_unavailable" }
);
type CheckoutOptions = CheckoutPreview | { groups: CheckoutGroup[] };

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

function useLiveStore(onExpired: () => void, guest: boolean, wishlistEnabled: boolean, deliveryPreferencesEnabled: boolean) {
  function revoke(failure: unknown) {
    if (!guest && failure instanceof ApiFailure && [401, 403].includes(failure.status))
      onExpired();
  }

  const catalogue = useRead(
    () =>
      readCataloguePage("/api/catalogue?limit=" + cataloguePageSize),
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
    return catalogue.refresh();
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
      const next = await readCataloguePage(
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
  const deliveryPreferences = useRead(() => liveRequest<{ delivery_town: string | null }>("/api/account/preferences"), revoke);
  const deliveryLock = useRef(false);
  const [deliveryBusy, setDeliveryBusy] = useState(false);
  const [deliveryError, setDeliveryError] = useState("");
  async function refreshDelivery() {
    if (!deliveryPreferencesEnabled || deliveryLock.current) return;
    setDeliveryError("");
    await deliveryPreferences.refresh();
  }
  async function saveDeliveryTown(town: string | null) {
    if (!deliveryPreferencesEnabled || !deliveryPreferences.value || deliveryPreferences.error || deliveryPreferences.reading.current || deliveryLock.current) return;
    deliveryLock.current = true;
    setDeliveryBusy(true);
    setDeliveryError("");
    try {
      const result = await liveRequest<{ delivery_town: string | null }>("/api/account/preferences", "PUT", {
        delivery_town: town, expected_town: deliveryPreferences.value.delivery_town,
      });
      deliveryPreferences.setValue(result);
      return result.delivery_town === town;
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.status === 401) revoke(failure);
      else if (failure instanceof ApiFailure && (failure.outcomeUnknown || failure.status === 409)) {
        if (await deliveryPreferences.refresh()) setDeliveryError("Check the refreshed delivery preference before changing it again.");
      } else setDeliveryError((failure as Error).message);
    } finally {
      deliveryLock.current = false;
      setDeliveryBusy(false);
    }
  }
  const wishlist = useRead(() => liveRequest<SavedProduct[]>("/api/account/wishlist"), revoke);
  const wishlistLock = useRef(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [wishlistError, setWishlistError] = useState("");
  async function refreshWishlist() {
    if (wishlistLock.current) return;
    setWishlistError("");
    if (wishlistEnabled) await wishlist.refresh();
  }
  async function changeWishlist(id: string, saved: boolean) {
    if (!wishlistEnabled || wishlistLock.current || wishlist.reading.current || wishlist.error || !wishlist.value) return;
    wishlistLock.current = true;
    setWishlistBusy(true);
    setWishlistError("");
    try {
      await liveRequest("/api/account/wishlist/" + encodeURIComponent(id), "PUT", { saved });
      await wishlist.refresh();
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.status === 401) revoke(failure);
      else if (failure instanceof ApiFailure && failure.outcomeUnknown) {
        if (await wishlist.refresh()) setWishlistError("The request was interrupted. Check the refreshed wishlist before trying again.");
      }
      else setWishlistError(failure instanceof ApiFailure && failure.code === "wishlist_limit"
        ? "Your wishlist can hold up to 100 products. Remove one and try again."
        : (failure as Error).message);
    } finally {
      wishlistLock.current = false;
      setWishlistBusy(false);
    }
  }
  const orders = useRead(() => liveRequest<LiveOrder[]>("/api/orders"), revoke);
  const checkout = useRead(async () => {
    try {
      return await liveRequest<CheckoutOptions>("/api/checkout/preview");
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
    return { id:data.user.id, name, email };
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
  }, []);
  useEffect(() => {
    if (!guest) void refreshBag();
  }, [guest]);
  useEffect(() => { if (wishlistEnabled) void refreshWishlist(); }, [wishlistEnabled]);
  useEffect(() => { if (deliveryPreferencesEnabled) void refreshDelivery(); }, [deliveryPreferencesEnabled]);
  return {
    catalogue: { ...catalogue, refresh: refreshCatalogue },
    loadMoreCatalogue,
    moreLoading,
    moreError,
    hasMoreCatalogue:
      !endOfCatalogue && (catalogue.value?.length ?? 0) >= cataloguePageSize,
    bag,
    wishlistEnabled,
    deliveryPreferencesEnabled,
    deliveryPreferences,
    deliveryBusy,
    deliveryError,
    refreshDelivery,
    saveDeliveryTown,
    wishlist,
    wishlistBusy,
    wishlistError,
    refreshWishlist,
    changeWishlist,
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
      openSignIn: (reason?: string,kind?:"signup"|"seller") => void;
      signOut: () => Promise<void>;
      pilotCheckout: boolean;
      pilotFulfilment: boolean;
      pilotRetailer: boolean;
      studioDetails: boolean;
  taxonomy?: boolean;
      studioFulfilment: boolean;
      studioOrderHistory: boolean;
      studioStoreSettings: boolean;
      profileEdit: boolean;
      notificationsEnabled: boolean;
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
  studioDetails, taxonomy,
  studioFulfilment,
  studioOrderHistory,
  studioStoreSettings,
  wishlistEnabled,
  deliveryPreferencesEnabled,
  profileEdit,
  notificationsEnabled,
}: {
  children: React.ReactNode;
  guest: boolean;
  openSignIn: (reason?: string,kind?:"signup"|"seller") => void;
  onExpired: () => void;
  signOut: () => Promise<void>;
  pilotCheckout: boolean;
  pilotFulfilment: boolean;
  pilotRetailer: boolean;
  studioDetails: boolean;
  taxonomy?: boolean;
  studioFulfilment: boolean;
  studioOrderHistory: boolean;
  studioStoreSettings: boolean;
  wishlistEnabled: boolean;
  deliveryPreferencesEnabled: boolean;
  profileEdit: boolean;
  notificationsEnabled: boolean;
}) {
  const active = useRef(true);
  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const state = useLiveStore(() => { if (active.current) onExpired(); }, guest, wishlistEnabled, deliveryPreferencesEnabled);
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
        studioDetails, taxonomy,
        studioFulfilment,
        studioOrderHistory,
        studioStoreSettings,
        profileEdit,
        notificationsEnabled,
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
  const [storeEpoch, setStoreEpoch] = useState(0);
  const [registrationAvailable, setRegistrationAvailable] = useState(false);
  const [emailCodeAvailable, setEmailCodeAvailable] = useState(false);
  const [detailedSignup, setDetailedSignup] = useState(false);
  const [signupLocation, setSignupLocation] = useState<SignupLocation>();
  const [emailAccessMode, setEmailAccessMode] = useState<"signup" | "recovery" | null>(null);
  const [checkingRegistration, setCheckingRegistration] = useState(false);
  const [registrationCheckFailed, setRegistrationCheckFailed] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [name, setName] = useState("");
  const [enrollmentCode, setEnrollmentCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pilotCheckout, setPilotCheckout] = useState(false);
  const [pilotFulfilment, setPilotFulfilment] = useState(false);
  const [pilotRetailer, setPilotRetailer] = useState(false);
  const [taxonomy,setTaxonomy]=useState(false);
  const [studioDetails, setStudioDetails] = useState(false);
  const [studioFulfilment, setStudioFulfilment] = useState(false);
  const [studioOrderHistory, setStudioOrderHistory] = useState(false);
  const [studioStoreSettings, setStudioStoreSettings] = useState(false);
  const [wishlistEnabled, setWishlistEnabled] = useState(false);
  const [deliveryPreferencesEnabled, setDeliveryPreferencesEnabled] = useState(false);
  const [profileEdit, setProfileEdit] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function restore(interactive = false) {
    setError("");
    try {
      const {
        role,
        pilot_checkout,
        pilot_fulfilment,
        pilot_retailer,
        pilot_taxonomy, pilot_catalogue_details,
        pilot_studio_fulfilment,
        studio_order_history,
        studio_store_settings,
        wishlist,
        delivery_preferences,
        profile_edit,
        notifications,
      } = await liveRequest<{
        role: string;
        pilot_checkout?: boolean;
        pilot_fulfilment?: boolean;
        pilot_retailer?: boolean;
        pilot_taxonomy?:boolean; pilot_catalogue_details?: boolean;
        pilot_studio_fulfilment?: boolean;
        studio_order_history?: boolean;
        studio_store_settings?: boolean;
        wishlist?: boolean;
        delivery_preferences?: boolean;
        profile_edit?: boolean;
        notifications?: boolean;
      }>("/api/me");
      setPilotCheckout(pilot_checkout === true);
      setPilotFulfilment(pilot_fulfilment === true);
      setPilotRetailer(pilot_retailer === true);
      setTaxonomy(pilot_taxonomy===true);
      setStudioDetails(pilot_catalogue_details === true);
      setStudioFulfilment(pilot_studio_fulfilment === true);
      setStudioOrderHistory(studio_order_history === true);
      setStudioStoreSettings(studio_store_settings === true);
      setWishlistEnabled(wishlist === true);
      setDeliveryPreferencesEnabled(delivery_preferences === true);
      setProfileEdit(profile_edit === true);
      setNotificationsEnabled(notifications === true);
      if (role === "customer") { setSignInReason(null); setPhase("customer"); }
      else if (
        pilot_fulfilment === true &&
        staffWorkspace &&
        (role === "deliverer" || role === "pickup_operator")
      )
        setPhase(role);
      else setPhase("denied");
    } catch (failure) {
      if (interactive) throw failure;
      if (failure instanceof ApiFailure && failure.status === 401)
        setPhase("signed-out");
      else if (failure instanceof ApiFailure && failure.status === 403)
        setPhase("denied");
      else {
        setPhase("offline");
        setError("Check your Wi-Fi or mobile data, then try again.");
      }
    }
  }
  useEffect(() => {
    void restore();
  }, []);

  const [staffAvailable, setStaffAvailable] = useState(false);
  const [invited, setInvited] = useState(false);

  const authAttempt=useRef(0);
  const [sellerAuth,setSellerAuth]=useState(false);
  async function checkRegistration(signup=false) {
    const attempt=++authAttempt.current;
    setStaffAvailable(false);
    setRegistrationAvailable(false);
    setEmailCodeAvailable(false);
    setRegistrationCheckFailed(false);
    setCheckingRegistration(true);
    try {
      const capability = await liveRequest<{ enabled: boolean; emailCode?: boolean; staffInvitations?: boolean; contactDetails?: boolean; signupLocation?: SignupLocation }>("/api/auth/registration");
      if(attempt!==authAttempt.current)return;
      if(signup){
        if(capability?.emailCode)setEmailAccessMode("signup");
        else if(capability?.enabled)setRegistrationMode(true);
        else setError("Registration is currently unavailable.");
      }
      setStaffAvailable(capability?.staffInvitations === true);
      setRegistrationAvailable(capability?.enabled === true);
      setEmailCodeAvailable(capability?.emailCode === true);
      setDetailedSignup(capability?.contactDetails === true);
      setSignupLocation(capability?.signupLocation);
    } catch (failure) {
      if(attempt!==authAttempt.current)return;
      setRegistrationCheckFailed(!(failure instanceof ApiFailure && failure.status === 404));
    } finally {
      if(attempt===authAttempt.current)setCheckingRegistration(false);
    }
  }

  function setRegistrationMode(value: boolean, staff = false) {
    setInvited(staff);
    setRegistering(value);
    setError("");
    setName("");
    setEnrollmentCode("");
    setPassword("");
    setShowPassword(false);
  }

  async function signIn() {
    if (lock.current || !liveAuth || !email.trim() || !password) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      let uncertain = false;
      if (registering) {
        try {
          const result = await liveRequest<{ ok: boolean }>(
            invited ? "/api/staff/invitations/redeem" : "/api/auth/sign-up/email",
            "POST",
            { name: name.trim(), email: email.trim(), password, code: enrollmentCode.trim() },
          );
          uncertain = result?.ok !== true;
        } catch (failure) {
          if (!(failure instanceof ApiFailure) || !failure.outcomeUnknown) throw failure;
          uncertain = true;
        }
      }
      const result = await liveAuth.signIn.email({
        email: email.trim(),
        password,
        fetchOptions: { timeout: 12000 },
      });
      if (result.error) {
        setError(registering
          ? uncertain
            ? "Account creation could not be confirmed. Retry or sign in with the same details."
            : "Sign-in could not be confirmed. Check your password or try signing in again."
          : "Sign-in could not be confirmed. Check your details and connection.");
        return;
      }
      await restore(true);
      setRegistrationMode(false);
    } catch (failure) {
      const code = failure instanceof ApiFailure ? failure.code : undefined;
      if (invited && code === "invitation_unavailable")
        setError("Use the latest invitation and the email it was sent to. Ask Operations for a new code if it expired.");
      else if (invited && code === "invitation_limited")
        setError("Too many attempts. Try again in a minute.");
      else if (registering && code === "registration_denied")
        setError("Check the enrollment code issued for this email address.");
      else if (registering && code === "invalid_input")
        setError("Check your name, email, code and password length.");
      else if (registering && code === "registration_limited")
        setError("Too many registration attempts. Wait a minute before retrying.");
      else if (registering)
        setError("Account creation could not be confirmed. Retry or sign in with the same details.");
      else
        setError("Sign-in could not be confirmed. Check your details and connection.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    if (lock.current || !googleSignInEnabled) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await beginGoogleSignIn();
      await restore(true);
    } catch (failure) {
      const noSession = failure instanceof ApiFailure && failure.status === 401;
      setError(
        noSession
          ? "Google sign-in wasn't completed. Try again or sign in with email."
          : "Google sign-in could not be confirmed. Try again or sign in with email.",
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
      setEmail("");
      setError("");
      setSignInReason(null);
      setStoreEpoch((epoch) => epoch + 1);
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
      ++authAttempt.current;
      setSignInReason(null);
      setEmailAccessMode(null);
      setRegistrationMode(false);
    };
    const AuthTheme=sellerAuth?StudioTheme:React.Fragment;
    const title = invited ? "Accept staff invitation" : registering ? "Create account" : "Sign in";
    const canSubmit = Boolean(email.trim() && password &&
      (!registering || (name.trim() && enrollmentCode.trim() && (!invited || /^[A-Za-z0-9_-]{43}$/.test(enrollmentCode.trim())) && password.length >= 12 && password.length <= 128)));
    return (
      <>
        <CustomerStore
          key={storeEpoch}
          guest={guest}
          openSignIn={(reason = "Sign in to save your style and follow your orders.",kind) => {
            setError("");
            setSellerAuth(!!kind);
            setSignInReason(reason);
            void checkRegistration(kind==="signup");
          }}
          onExpired={() => {
            setEmail("");
            setPassword("");
            setSignInReason(null);
            setStoreEpoch((epoch) => epoch + 1);
            setPhase("signed-out");
          }}
          signOut={signOut}
          pilotCheckout={!guest && pilotCheckout}
          pilotFulfilment={!guest && pilotFulfilment}
          pilotRetailer={!guest && pilotRetailer}
          taxonomy={!guest&&taxonomy}
          studioDetails={!guest && studioDetails}
          studioFulfilment={!guest && studioFulfilment}
          studioOrderHistory={!guest && studioOrderHistory}
          studioStoreSettings={!guest && studioStoreSettings}
          wishlistEnabled={!guest && wishlistEnabled}
          deliveryPreferencesEnabled={!guest && deliveryPreferencesEnabled}
          profileEdit={!guest && profileEdit}
          notificationsEnabled={!guest && notificationsEnabled}
        >
          {children}
        </CustomerStore>
        {guest && (
          <Modal visible={signInReason !== null} animationType="none" onRequestClose={closeSignIn}>
            <AuthTheme><Screen title={title} back={false} density="compact" header={<AuthHeader onBack={closeSignIn} disabled={busy} />}>
              <View style={{ width: "100%", maxWidth: 420, alignSelf: "center", gap: 12 }}>
                {emailAccessMode ? <LiveEmailAccess key={emailAccessMode} mode={emailAccessMode} initialEmail={email} detailedSignup={detailedSignup} location={emailAccessMode === "signup" ? signupLocation : undefined}
                  onBack={() => setEmailAccessMode(null)} onDone={(address) => {
                    setEmail(address);
                    setPassword("");
                    setSignInReason(emailAccessMode === "signup" ? "Your account is ready. Sign in to continue." : "Password updated. Sign in with your new password.");
                    setEmailAccessMode(null);
                  }} /> : <>
                <View style={{ gap: 4 }}>
                  <Heading>{invited ? "Join your ShopSure team" : registering ? "Create your ShopSure account" : "Welcome back."}</Heading>
                  <Label>{invited ? "Use the email address and private code from your invitation." : registering ? "Use the enrollment code issued for your email address." : signInReason}</Label>
                </View>
                {registering ? <Field label="Name" value={name} onChangeText={setName}
                  autoComplete="name" maxLength={80} editable={!busy} /> : <AuthSocialOptions busy={busy} onGoogle={googleSignInEnabled ? () => void signInWithGoogle() : undefined} />}
                <Field label="Email" value={email} onChangeText={setEmail}
                  placeholder="Enter your email" keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!busy} />
                {registering && <Field label={invited ? "Invitation code" : "Enrollment code"} value={enrollmentCode}
                  onChangeText={setEnrollmentCode} autoCapitalize="none" autoCorrect={false}
                  secureTextEntry editable={!busy} />}
                <PasswordField visible={showPassword} onToggle={() => setShowPassword(value => !value)} value={password} onChangeText={setPassword}
                  placeholder="Enter password" autoComplete={registering ? "new-password" : "current-password"} editable={!busy}
                  onSubmitEditing={() => { if (canSubmit) void signIn(); }} />
                {invited && <Label meta>Choose a password with 12 to 128 characters.</Label>}
                {registering && !invited && <Label meta>Use 12 to 128 characters. Email verification and automated password reset are unavailable in this pilot.</Label>}
                {!!error && <Notice message={error} />}
                <Button title={busy ? (registering ? "Creating account..." : "Signing in...") : title}
                  disabled={busy || !canSubmit} onPress={() => void signIn()} />
                {checkingRegistration && <Skeleton />}
                {!registering && staffAvailable && <AuthLink title="Accept staff invitation" disabled={busy} onPress={() => setRegistrationMode(true, true)} />}
                {!registering && registrationCheckFailed && <Notice message="Account enrollment status is unavailable." retry={() => void checkRegistration()} />}
                {!registering && emailCodeAvailable && <>
                  <AuthLink title="Create an account" disabled={busy} onPress={() => setEmailAccessMode("signup")} />
                  <AuthLink title="Forgot password?" disabled={busy} onPress={() => setEmailAccessMode("recovery")} />
                </>}
                {(registering || (registrationAvailable && !emailCodeAvailable)) && <AuthLink
                  title={registering ? "Back to sign in" : "Create a pilot account"}
                  disabled={busy} onPress={() => setRegistrationMode(!registering)} />}
                <AuthLink title="Keep browsing" disabled={busy} onPress={closeSignIn} />
                </>}
              </View>
            </Screen></AuthTheme>
          </Modal>
        )}
      </>
    );
  }

  if (phase === "deliverer" || phase === "pickup_operator") {
    return staffWorkspace?.({
      role: phase,
      signOut,
      onExpired: () => {
        setEmail("");
        setPassword("");
        setPhase("signed-out");
      },
    });
  }

  return (
    <Screen title="ShopSure" back={false} density="compact">
      {phase === "loading" && <CatalogueGridSkeleton />}
      {phase === "offline" && (
        <Card>
          <ShoppingEmpty
            kind="connection"
            title="ShopSure couldn’t connect"
            description={error || "Check your Wi-Fi or mobile data, then try again."}
            action="Retry"
            onPress={() => {
              setPhase("loading");
              void restore();
            }}
          />
        </Card>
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
      {shop?.guest&&<AccountHero/>}
      <Card spacing="compact">
        <Heading>{shop?.guest ? "Keep your shopping going." : title + " is currently unavailable"}</Heading>
        <Label>{shop?.guest ? reason : "This feature is not available yet."}</Label>
        {shop?.guest && <Button title="Sign in to continue" onPress={() => shop.openSignIn(reason)} />}
        <Button title="Keep browsing" variant="secondary" onPress={() => router.navigate("/(tabs)")} />
      </Card>
    </Screen>
  );
}
