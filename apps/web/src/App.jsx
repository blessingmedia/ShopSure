// Existing approved web motions, transient toast IDs and real custody/event clocks are retained; this migration only gates development fixture entry.
import BrandLogo from "./components/BrandLogo";
import { accounts as controlAccounts, configuration } from "./control/domain";
import { hasPlatformAccess } from "./domain/platformAccess";
import {
  Card as AccessCard,
  CardHeader as AccessHeader,
  CardTitle as AccessTitle,
  CardDescription as AccessDescription,
  CardContent as AccessContent,
} from "./components/ui/card";
import { Button as AccessButton } from "./components/ui/button";
// Existing cart-flight motion and timestamp IDs are retained to preserve commerce feedback; new auth uses the shared reduced-motion contract.
import RetailerApplication from "./screens/RetailerApplication";
import { contactKey } from "./domain/customerAnalytics";
import {
  reviewApplication,
  approvedApplicationFor,
} from "./domain/retailerApplication";
import CustomerSupport from "./components/CustomerSupport";
import {
  transitionOrder,
  canCancelDemoOrder,
  trackingStatus,
} from "./domain/orderState";
import VisualSearchScreen from "./screens/VisualSearchScreen";
import { useCatalog } from "./studio/CatalogProvider";
import {
  canEnterStudio,
  transitionFulfillment,
  confirmCourierReceipt,
  transitionShipment,
  scheduleCollection,
  mediaUrl,
} from "./studio/domain";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from "framer-motion";
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  CreditCard,
  Home,
  Heart,
  MapPin,
  MonitorSmartphone,
  PackageCheck,
  ScanLine,
  ShieldCheck,
  ShoppingCart,
  X,
} from "lucide-react";
import { ASSET, money } from "./data/catalog";
import { StatusBar, Sheet, Toast } from "./components/UI";
import BottomNav from "./components/BottomNav";
import SplashScreen from "./screens/SplashScreen";
import HomeScreen from "./screens/HomeScreen";
import ProductScreen from "./screens/ProductScreen";
import AuthScreen from "./screens/AuthScreen";
import CartScreen from "./screens/CartScreen";
import BrowseScreen from "./screens/BrowseScreen";
import SearchScreen from "./screens/SearchScreen";
import AccountScreen from "./screens/AccountScreen";
import VariantSheet, { SizeGuide } from "./components/VariantSheet";
import CheckoutScreen from "./screens/CheckoutScreen";
import LookScreen from "./screens/LookScreen";
import OrdersScreen from "./screens/OrdersScreen";
import PortalScreen, { DemoAccess } from "./screens/PortalScreen";
import { profiles, initialOperations, towns } from "./data/config";
import {
  addLine,
  validateCart,
  subtotalCents,
  readDemo,
  writeDemo,
  registerCustomer,
  advanceOrder,
  redeemToken,
} from "./domain/commerce";

const StudioWorkspace = React.lazy(() => import("./studio/StudioWorkspace"));
const CollectWorkspace = React.lazy(() => import("./collect/CollectWorkspace"));
const CourierWorkspace = React.lazy(() => import("./courier/CourierWorkspace"));
const ControlWorkspace = React.lazy(() => import("./control/ControlWorkspace"));
const OperationsWorkspace = React.lazy(
  () => import("./operations/OperationsWorkspace"),
);
const SmartHandoffHarness = import.meta.env.DEV
  ? React.lazy(() => import("./dev/SmartHandoffHarness"))
  : null;

const navScreens = ["home", "categories", "trends", "cart", "account"];
const shippingCities = towns;

function FlyToCart({ flight, onDone }) {
  if (!flight) return null;
  return (
    <motion.img
      key={flight.key}
      src={flight.image}
      alt=""
      aria-hidden="true"
      className="pointer-events-none fixed z-[999] rounded-xl object-cover shadow-float"
      initial={{
        left: flight.x,
        top: flight.y,
        width: flight.w,
        height: flight.h,
        opacity: 1,
        rotate: 0,
        scale: 1,
      }}
      animate={{
        left: [flight.x, flight.x + (flight.toX - flight.x) * 0.42, flight.toX],
        top: [flight.y, Math.min(flight.y, flight.toY) - 95, flight.toY],
        width: [flight.w, 48, 24],
        height: [flight.h, 48, 24],
        opacity: [1, 0.96, 0],
        rotate: [0, -12, 15],
        scale: [1, 0.83, 0.32],
      }}
      transition={{
        duration: 0.78,
        times: [0, 0.48, 1],
        ease: [0.25, 0.05, 0.55, 1],
      }}
      onAnimationComplete={onDone}
    />
  );
}

function PrototypeSidebar({ navigate, screen, product, cartCount }) {
  const quick = [
    { id: "home", label: "Home feed", num: "01" },
    { id: "product", label: "Product details", num: "02" },
    { id: "auth", label: "Sign in / Sign up", num: "03" },
    {
      id: "cart",
      label: `Shopping cart${cartCount ? ` (${cartCount})` : ""}`,
      num: "04",
    },
  ];
  return (
    <aside className="desktop-panel hidden lg:flex flex-col gap-5 mr-10 self-center">
      <div className="flex items-center gap-2">
        <span className="w-9 h-9 rounded-[11px] bg-brand-700 text-white grid place-items-center">
          <ShoppingCart size={19} />
        </span>
        <span className="font-black text-[20px] tracking-[-.06em] text-brand-800">
          ShopSure<span className="text-[#81be5c]">.</span>
        </span>
      </div>
      <div>
        <span className="text-[10px] text-brand-700 uppercase tracking-[.2em] font-extrabold">
          Android experience / v1.0
        </span>
        <h1 className="font-black text-[34px] tracking-[-.065em] leading-[1.08] mt-3 text-[#173426]">
          Shopping,
          <br />
          <span className="text-brand-700">brought to life.</span>
        </h1>
        <p className="text-[#64796b] text-[12px] leading-[21px] mt-3">
          Interactive React prototype inspired by the ShopSure launch designs.
          Explore every flow right in the phone.
        </p>
      </div>
      <div className="bg-white/80 border border-white rounded-[20px] p-4 shadow-[0_8px_40px_rgba(16,56,31,.05)]">
        <p className="font-extrabold text-[11px] tracking-[.16em] text-[#7c9483] mb-3">
          QUICK NAVIGATE
        </p>
        <div className="space-y-1.5">
          {quick.map((item) => (
            <button
              key={item.id}
              onClick={() => navigate(item.id, { productId: product.id })}
              className={`w-full flex items-center gap-3 text-left p-2.5 rounded-xl transition-colors ${screen === item.id ? "bg-brand-50 text-brand-700" : "hover:bg-[#f5f9f6] text-[#395140]"}`}
            >
              <span className="font-extrabold text-[11px] opacity-40">
                {item.num}
              </span>
              <span className="text-[12px] font-bold flex-1">{item.label}</span>
              <ArrowRight size={14} />
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2 text-[#779080] text-[11px] leading-[18px]">
        <p>
          Tap products, swipe the gallery, save favorites, and watch items fly
          into your bag.
        </p>
      </div>
      <p className="text-[#94a399] text-[10px]">
        UI prototype only · No live inventory or payments
      </p>
    </aside>
  );
}

function WorkspaceAccess({ title, copy, onChoose, onHome }) {
  return (
    <div className="workspace-access">
      <div>
        <AccessCard>
          <AccessHeader>
            <ShieldCheck size={30} className="text-primary" />
            <AccessTitle>
              <h1>{title}</h1>
            </AccessTitle>
            <AccessDescription>{copy}</AccessDescription>
          </AccessHeader>
          <AccessContent>
            <div className="flex flex-col gap-3">
              <AccessButton type="button" size="lg" onClick={onChoose}>
                Choose another profile
              </AccessButton>
              <AccessButton
                type="button"
                size="lg"
                variant="outline"
                onClick={onHome}
              >
                Return to marketplace
              </AccessButton>
            </div>
          </AccessContent>
        </AccessCard>
      </div>
    </div>
  );
}
function App() {
  const {
    products,
    allProducts,
    orders,
    updateOrders: setOrders,
    smartPlaceOrder,
    smartCancelOrder,
    smartConfirm,
    smartReady,
    smartReportIssue,
    smartState,
    reserveOrder,
    finishOrderReservation,
    createApplicantStore,
    recordCustomerActivity,
    ready,
  } = useCatalog();
  const reducedMotion = useReducedMotion();
  const [page, setPage] = useState(() => {
    if (
      new URLSearchParams(window.location.search).has("operationsLogin") ||
      new URLSearchParams(window.location.search).has("controlLogin")
    )
      return { id: "demo-access" };
    const session = readDemo("customer-session", null);
    if (session?.role === "pickup") return { id: "collect" };
    if (session?.role === "deliverer") return { id: "courier" };
    if (
      session?.role === "retailer" &&
      readDemo("workspace", "shopping") === "studio"
    )
      return { id: "studio", ...readDemo("studio-route", { tab: "Overview" }) };
    if (readDemo("pending-checkout", false) === true)
      return { id: readDemo("customer-session", null) ? "checkout" : "auth" };
    const productId = new URLSearchParams(window.location.search).get(
      "product",
    );
    return products.some((p) => p.id === productId)
      ? { id: "product", productId }
      : { id: "splash" };
  });
  const history = useRef([]);
  const selectedProduct =
    products.find((p) => p.id === page.productId) ||
    allProducts.find((p) => p.id === page.productId) ||
    products[0];
  const pageRef = useRef(page);
  const deepLinkResolved = useRef(false);
  useEffect(() => {
    if (!ready || deepLinkResolved.current) return;
    deepLinkResolved.current = true;
    const id = new URLSearchParams(window.location.search).get("product");
    if (id && products.some((p) => p.id === id))
      setPage({ id: "product", productId: id });
  }, [ready, products]);
  useEffect(() => {
    pageRef.current = page;
  }, [page]);
  const [cart, setCart] = useState(() => readDemo("cart", []));
  const [favorites, setFavorites] = useState(() => readDemo("favorites", []));
  const [city, setCity] = useState("Harare");
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [flight, setFlight] = useState(null);
  const [user, setUser] = useState(() => {
    const record = readDemo("customer-session", null);
    const application = approvedApplicationFor(
      record,
      readDemo("operations", { retailers: [] }).retailers,
    );
    if (application)
      return {
        ...registerCustomer(record),
        role: "retailer",
        sellerId: application.id,
      };
    if (record?.role === "customer") return registerCustomer(record);
    // Retain the pending demo identity while the canonical grant loads; each
    // privileged workspace validates it against the shared snapshot before use.
    if (
      record &&
      ["admin", "superadmin"].includes(record.role) &&
      (profiles.some((p) => p.id === record.id) ||
        /^invited-INV-[a-f0-9-]+$/i.test(record.id)) &&
      (record.expiresAt == null || Number.isFinite(record.expiresAt))
    )
      return record;
    const profile = profiles.find(
      (p) =>
        p.id === record?.id &&
        p.role === record?.role &&
        p.sellerId === record?.sellerId,
    );
    if (
      !profile ||
      (record.expiresAt != null && !Number.isFinite(record.expiresAt))
    )
      return null;
    return record.expiresAt == null
      ? profile
      : { ...profile, expiresAt: record.expiresAt };
  });
  useEffect(() => {
    // Capture the current tab's identity, including existing tabs updated in place.
    if (user && user.role !== "customer") writeDemo("customer-session", user);
  }, [user]);
  const [variantRequest, setVariantRequest] = useState(null);
  const [pendingCheckout, setPendingCheckout] = useState(
    () => readDemo("pending-checkout", false) === true,
  );
  useEffect(() => {
    writeDemo("pending-checkout", pendingCheckout);
  }, [pendingCheckout]);
  const [notificationsReadAt, setNotificationsReadAt] = useState(() =>
    readDemo("notifications-read-at", 0),
  );
  const customerUpdates = orders.filter(
    (o) =>
      ["customer", "retailer"].includes(user?.role) && o.customerId === user.id,
  );
  const collectionAlerts = (smartState.notifications || []).filter(
    (n) => n.type === "COLLECTION_READY" && n.customerId === user?.id,
  );
  const applicationAlerts = (smartState.notifications || []).filter(
    (n) => user?.id && n.type === "RETAILER_REVIEW" && n.customerId === user.id,
  );
  const unreadUpdates =
    customerUpdates.filter(
      (o) =>
        Math.max(
          o.createdAt,
          ...o.events.map((e) => e.at),
          ...collectionAlerts
            .filter((n) => n.orderId === o.id)
            .map((n) => n.at),
        ) > notificationsReadAt,
    ).length +
    applicationAlerts.filter((n) => n.at > notificationsReadAt).length;
  const showNotifications = () => {
    const now = Date.now();
    setNotificationsReadAt(now);
    writeDemo("notifications-read-at", now);
    setModal("notifications");
  };

  const [operations, setOperations] = useState(() =>
    readDemo("operations", initialOperations),
  );
  const [operationsBlocked, setOperationsBlocked] = useState(false);
  useEffect(() => {
    const sync = (e) => {
      if (!e || e.key === "shopsure-demo-v2-operations")
        setOperations(readDemo("operations", initialOperations));
      if (
        e?.key === "shopsure-demo-v2-customer-session" &&
        e.newValue === "null"
      ) {
        sessionStorage.setItem("shopsure-demo-v2-customer-session", "null");
        setUser(null);
      }
    };
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  useEffect(() => {
    if (!writeDemo("cart", cart))
      notify("Demo storage is unavailable; your bag will not survive refresh.");
  }, [cart]);
  useEffect(() => {
    writeDemo("favorites", favorites);
  }, [favorites]);

  useEffect(() => {
    writeDemo("operations", operations);
  }, [operations]);
  const tabState = useRef({});
  const audit = (message) =>
    setOperations((prev) => ({
      ...prev,
      audit: [
        {
          message,
          actor: user?.role || "customer demo control",
          at: Date.now(),
        },
        ...prev.audit,
      ].slice(0, 100),
    }));
  const toastTimeout = useRef(null);

  const notify = useCallback((text) => {
    clearTimeout(toastTimeout.current);
    setToast({ id: Date.now() + Math.random(), text });
    toastTimeout.current = setTimeout(() => setToast(null), 3000);
  }, []);
  useEffect(() => () => clearTimeout(toastTimeout.current), []);
  const navigate = useCallback((id, extra = {}) => {
    setModal(null);
    if (id === "studio" && Object.keys(extra).length === 0)
      extra = readDemo("studio-route", { tab: "Overview" });
    const prev = pageRef.current;
    const next =
      navScreens.includes(id) && Object.keys(extra).length === 0
        ? tabState.current[id]?.page || { id, ...extra }
        : { id, ...extra };
    // A parent route must clear child identifiers, not match their subset.
    // Products and Products/editor are different destinations.
    if (
      Object.keys(prev).length === Object.keys(next).length &&
      Object.entries(next).every(([key, value]) => prev[key] === value)
    )
      return;
    const scroll = document.querySelector(".scroll-area");
    if (navScreens.includes(prev.id))
      tabState.current[prev.id] = {
        page: prev,
        scroll: scroll?.scrollTop || 0,
      };
    if (
      prev.id !== "splash" &&
      (prev.id !== id || Object.keys(extra).length > 0)
    )
      history.current.push(prev);
    if (prev.id !== next.id || Object.keys(extra).length > 0)
      window.history.pushState({ shopSure: true }, "");
    if (extra.category) tabState.current.home = { page: next, scroll: 0 };
    pageRef.current = next;
    setPage(next);
  }, []);
  useEffect(() => {
    if (page.id === "studio") {
      const { id, ...route } = page;
      writeDemo("studio-route", route);
      writeDemo("workspace", "studio");
    }
  }, [page]);
  const back = useCallback(() => {
    if (variantRequest) {
      setVariantRequest(null);
      return;
    }
    if (modal) {
      setModal(null);
      return;
    }
    if (history.current.length) window.history.back();
    else {
      pageRef.current = { id: "home" };
      setPage({ id: "home" });
    }
  }, [modal, variantRequest]);
  useEffect(() => {
    const t = setTimeout(
      () => setPage((p) => (p.id === "splash" ? { id: "home" } : p)),
      2450,
    );
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const onKey = (e) => {
      if (window.location.pathname.startsWith("/operations")) return;
      if (["courier", "collect"].includes(pageRef.current.id)) return;
      if (e.key === "Escape") {
        back();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [back]);

  useEffect(() => {
    const listener = (event) => {
      if (window.location.pathname.startsWith("/operations")) return;
      if (pageRef.current.id === "collect") return;
      if (pageRef.current.id === "courier" && event.state?.courier) return;
      setModal(null);
      setVariantRequest(null);
      setPage(history.current.pop() || { id: "home" });
    };
    window.addEventListener("popstate", listener);
    return () => window.removeEventListener("popstate", listener);
  }, []);
  const cartCount = useMemo(
    () => cart.reduce((n, item) => n + item.qty, 0),
    [cart],
  );
  const toggleFavorite = useCallback(
    (id) => {
      const saved = favorites.includes(id);
      setFavorites((prev) =>
        saved ? prev.filter((x) => x !== id) : [...prev, id],
      );
      notify(saved ? "Removed from wishlist" : "Saved to wishlist");
    },
    [favorites, notify],
  );
  const openProduct = useCallback(
    (p) => {
      navigate("product", { productId: p.id });
    },
    [navigate],
  );
  const navToCategory = useCallback(
    (category) => navigate("home", { category }),
    [navigate],
  );

  const addCart = useCallback(
    (p, event, opts = {}) => {
      const qty = opts.qty || 1;
      try {
        const next = addLine(cart, p, opts, qty);
        setCart(next);
      } catch (error) {
        setVariantRequest({ product: p, opts });
        notify(error.message);
        return;
      }
      const inProduct = !!document.getElementById("product-detail-photo");
      const source = inProduct
        ? document.getElementById("product-detail-photo")
        : event?.currentTarget?.closest("article")?.querySelector("img");
      const target = document.getElementById(
        inProduct ? "product-cart-target" : "cart-nav-target",
      );
      if (source && target) {
        const a = source.getBoundingClientRect(),
          b = target.getBoundingClientRect();
        setFlight({
          key: Date.now(),
          image: mediaUrl(p.image),
          x: a.left + a.width * 0.35,
          y: a.top + a.height * 0.35,
          w: Math.min(a.width * 0.42, 85),
          h: Math.min(a.height * 0.42, 85),
          toX: b.left + b.width / 2,
          toY: b.top + b.height / 2,
        });
      }
      notify(`${qty} × ${p.name} added to your bag`);
    },
    [notify, cart, products],
  );
  const changeQty = useCallback(
    (key, delta) =>
      setCart((prev) =>
        prev.map((l) => {
          if (l.key !== key) return l;
          const v = products
            .find((p) => p.id === l.id)
            ?.variants.find((v) => v.sku === l.sku);
          if (!v || (delta > 0 && l.qty + delta > v.stock)) {
            notify("Available stock limit reached.");
            return l;
          }
          return { ...l, qty: Math.max(1, l.qty + delta) };
        }),
      ),
    [notify, products],
  );
  const removeItem = useCallback(
    (key) => {
      setCart((prev) => prev.filter((i) => i.key !== key));
      notify("Item removed from your bag");
    },
    [notify],
  );
  const shareProduct = async (p) => {
    const link = `${window.location.origin}${window.location.pathname}?product=${encodeURIComponent(p.id)}`;
    try {
      await navigator.clipboard.writeText(link);
      notify("Product link copied to clipboard");
    } catch {
      notify(`${p.name} • ${money(p.price)} — Share link in the full app`);
    }
  };
  const signIn = async ({ name, email, remember, mode = "login" }) => {
    const profile = registerCustomer({ name });
    let activitySaved = true;
    try {
      await recordCustomerActivity({
        type: mode === "signup" ? "signup" : "login",
        key: await contactKey(email),
        at: Date.now(),
        id: crypto.randomUUID(),
      });
    } catch {
      activitySaved = false;
    }
    setUser(profile);
    writeDemo("customer-session", remember ? profile : null);
    const destination = pendingCheckout
      ? "checkout"
      : page.returnTo || "account";
    setPendingCheckout(false);
    navigate(destination);
    notify(
      activitySaved
        ? "Demo customer signed in. Your bag and wishlist are preserved."
        : "Demo signed in. Activity could not sync; reconnect to record analytics.",
    );
  };
  const logout = () => {
    writeDemo("customer-session", null);
    writeDemo("workspace", "shopping");
    setUser(null);
    notify("Logged out of the demo profile");
  };
  const openOperations = () => {
    const tab = window.open("/operations", "_blank");
    if (tab) {
      tab.opener = null;
      setOperationsBlocked(false);
    } else setOperationsBlocked(true);
  };
  const openControl = () => {
    const tab = window.open("/control", "_blank");
    if (tab) {
      tab.opener = null;
    } else {
      notify(
        "Your browser blocked the Control tab. Open Control from your workspace link.",
      );
      navigate("portal");
    }
  };
  const beginCheckout = () => {
    if (configuration(smartState).marketplaceStatus !== "Active") {
      notify("The marketplace is paused. Please return when ordering reopens.");
      return;
    }
    const errors = validateCart(cart, products);
    if (errors.length) {
      notify(errors[0]);
      return;
    }
    if (user && !["customer", "retailer"].includes(user.role)) {
      notify("Switch to a customer demo profile to check out.");
      return;
    }
    if (!user) {
      setPendingCheckout(true);
      navigate("auth");
    } else navigate("checkout");
  };
  const checkoutBusy = useRef(false);
  const placeOrder = async (details) => {
    if (checkoutBusy.current || !cart.length) return;
    if (
      !user ||
      !["customer", "retailer"].includes(user.role) ||
      configuration(smartState).marketplaceStatus !== "Active"
    ) {
      notify(
        "Demo ordering unavailable. Sign in as a customer or check system settings.",
      );
      return;
    }
    const errors = validateCart(cart, products);
    if (errors.length) {
      notify(errors[0]);
      return;
    }
    const id = "SS-" + Date.now().toString(36).toUpperCase();
    const order = {
      ...details,
      id,
      customerId: user.id,
      createdAt: Date.now(),
      status: "Placed",
      currency: "USD",
      events: [{ status: "Placed", at: Date.now() }],
      delivererId: "courier-1",
      centreName: operations.centres.find((c) => c.id === details.centreId)
        ?.name,
      lines: cart.map((l) => {
        const p = products.find((p) => p.id === l.id);
        return {
          ...l,
          name: p.name,
          image: p.image,
          origin: p.origin,
          priceCents: p.priceCents,
          sellerId: p.sellerId,
        };
      }),
    };
    checkoutBusy.current = true;
    try {
      await smartPlaceOrder(order);
    } catch (error) {
      notify(error.message);
      checkoutBusy.current = false;
      return;
    }
    setCart([]);
    checkoutBusy.current = false;
    setPendingCheckout(false);
    writeDemo("pending-checkout", false);
    navigate("orders", { orderId: id });
    audit("Placed demo order " + id);
  };
  const cancelOrder = async (id) => {
    const order = orders.find((o) => o.id === id);
    if (
      !order ||
      !["customer", "retailer"].includes(user?.role) ||
      order.customerId !== user.id ||
      !canCancelDemoOrder(order)
    ) {
      notify("This demo order cannot be cancelled at its current stage.");
      return;
    }
    try {
      if (order.smartHandoff) await smartCancelOrder(user, id);
      else await finishOrderReservation(id, "released");
    } catch (error) {
      notify(error.message);
      return;
    }
    if (!order.smartHandoff)
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id && canCancelDemoOrder(o)
            ? transitionOrder(o, "Cancelled")
            : o,
        ),
      );
    audit("Cancelled local demo order " + id);
    notify("Demo order cancelled. No payment or refund was processed.");
  };
  const advance = (id) => {
    if (orders.find((o) => o.id === id)?.smartHandoff) {
      notify("SmartHandoff progresses through verified collection operations.");
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === id ? advanceOrder(o) : o)));
    audit("Advanced demo order " + id);
  };
  const verify = (code, centreId) => {
    if (user?.role !== "pickup" || user.centreId !== centreId)
      return "Assigned pickup profile required.";
    if (orders.some((o) => o.smartHandoff && o.token?.value === code))
      return "SmartHandoff final handover requires a shipment-scoped verification service.";
    const result = redeemToken(orders, code, centreId);
    if (result.error) return result.error;
    setOrders((prev) =>
      prev.map((o) => (o.id === result.order.id ? result.order : o)),
    );
    audit("Redeemed collection " + result.order.id);
    return "Collection confirmed. One-time code redeemed.";
  };
  const activeNav = navScreens.includes(page.id)
    ? page.id
    : page.id === "wishlist"
      ? "account"
      : null;

  if (
    window.location.pathname === "/control" ||
    window.location.pathname.startsWith("/control/")
  )
    return (
      <React.Suspense
        fallback={<div role="status">Opening ShopSure Control...</div>}
      >
        <ControlWorkspace
          user={user}
          operations={operations}
          onLogout={logout}
        />
      </React.Suspense>
    );
  if (!user && ["courier", "collect", "studio"].includes(page.id))
    return (
      <WorkspaceAccess
        title="Session ended"
        copy="Sign in with an authorized demo profile to reopen this workspace. Your saved work is preserved."
        onChoose={() => navigate("demo-access")}
        onHome={() => navigate("home")}
      />
    );
  if (
    user &&
    ["pickup", "deliverer"].includes(user.role) &&
    !hasPlatformAccess(smartState, user)
  )
    return (
      <WorkspaceAccess
        title="Access restricted"
        copy="Your workspace assignment has changed. Choose an authorized demo profile."
        onChoose={() => {
          logout();
          navigate("demo-access");
        }}
        onHome={() => {
          logout();
          navigate("home");
        }}
      />
    );
  if (
    window.location.pathname === "/operations" ||
    window.location.pathname.startsWith("/operations/")
  )
    return (
      <React.Suspense
        fallback={
          <div role="status" style={{ padding: 32 }}>
            Opening ShopSure Operations…
          </div>
        }
      >
        <OperationsWorkspace
          user={user}
          operations={operations}
          onOperations={setOperations}
          onLogout={logout}
        />
      </React.Suspense>
    );
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-full h-full w-full flex justify-center items-center bg-[#edf2ec] overflow-hidden">
        {operationsBlocked && (
          <div
            role="alert"
            className="fixed top-4 z-[999] bg-white border rounded-xl p-4 shadow-lg"
          >
            <p>Your browser blocked the Operations tab.</p>
            <button className="primary" onClick={openOperations}>
              Open Operations
            </button>
            <a href="/operations" className="ml-4 underline">
              Continue in this tab
            </a>
          </div>
        )}
        {!["courier", "collect", "auth"].includes(page.id) && (
          <PrototypeSidebar
            navigate={navigate}
            screen={page.id}
            product={selectedProduct}
            cartCount={cartCount}
          />
        )}
        <main
          className={`device-shell ${page.id === "auth" ? "auth-device" : ""}`}
          aria-label="Interactive ShopSure Android phone preview"
        >
          <div className="phone-viewport">
            <StatusBar />
            <div className="phone-inner">
              <>
                <motion.div
                  key={
                    page.id === "product"
                      ? `product:${selectedProduct.id}`
                      : page.id
                  }
                  className="absolute inset-0"
                  data-screen={page.id}
                  onAnimationComplete={(definition) => {
                    if (
                      definition.opacity !== 1 ||
                      !navScreens.includes(page.id)
                    )
                      return;
                    const saved = tabState.current[page.id];
                    const scroll = document.querySelector(
                      `[data-screen="${page.id}"] .scroll-area`,
                    );
                    if (saved && scroll) scroll.scrollTop = saved.scroll;
                  }}
                  initial={{
                    opacity: 1,
                    x: page.id === "splash" || reducedMotion ? 0 : 8,
                  }}
                  animate={{ opacity: 1, x: 0 }}

                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  {page.id === "splash" && (
                    <SplashScreen onSkip={() => setPage({ id: "home" })} />
                  )}
                  {page.id === "home" && (
                    <HomeScreen
                      city={city}
                      notificationCount={unreadUpdates}
                      initialCategory={page.category}
                      onLocation={() => setModal("location")}
                      onSearch={() => navigate("search")}
                      onScan={() => navigate("visual-search")}
                      onNotifications={showNotifications}
                      onAccount={() => navigate("account")}
                      onOpen={openProduct}
                      onAdd={addCart}
                      onFavorite={toggleFavorite}
                      favorites={favorites}
                      onCategory={navToCategory}
                      onGo={navigate}
                      cartCount={cartCount}
                      onLook={() => navigate("look")}
                    />
                  )}
                  {page.id === "visual-search" && (
                    <VisualSearchScreen
                      onBack={back}
                      onOpen={openProduct}
                      onAdd={addCart}
                      onFavorite={toggleFavorite}
                      favorites={favorites}
                    />
                  )}
                  {page.id === "product" &&
                    (products.some((p) => p.id === page.productId) ? (
                      <ProductScreen
                        product={selectedProduct}
                        city={city}
                        onBack={back}
                        onFavorite={toggleFavorite}
                        favorite={favorites.includes(selectedProduct.id)}
                        onCart={() => navigate("cart")}
                        onShare={shareProduct}
                        onLocation={() => setModal("location")}
                        onSizeGuide={() => setModal("size-guide")}
                        onAdd={addCart}
                        cartCount={cartCount}
                      />
                    ) : (
                      <div className="workflow">
                        <div className="workflow-body">
                          <h1>Product unavailable</h1>
                          <p>
                            This listing may be archived or awaiting ShopSure
                            review.
                          </p>
                          <button
                            className="primary"
                            onClick={() => navigate("home")}
                          >
                            Browse styles
                          </button>
                        </div>
                      </div>
                    ))}
                  {page.id === "auth" && (
                    <AuthScreen
                      pendingCheckout={pendingCheckout}
                      onPartner={() => {
                        void import("./studio/StudioWorkspace");
                        navigate("demo-access");
                      }}
                      onBack={back}
                      onSignIn={signIn}
                      onSocial={(platform) =>
                        notify(
                          `${platform} sign-in needs backend configuration`,
                        )
                      }
                      onToast={notify}
                    />
                  )}
                  {page.id === "cart" && (
                    <CartScreen
                      items={cart}
                      onBack={back}
                      onBrowse={() => navigate("home")}
                      onChangeQty={changeQty}
                      onRemove={removeItem}
                      onEdit={(product, line) =>
                        setVariantRequest({ product, line })
                      }
                      onCheckout={beginCheckout}
                    />
                  )}
                  {page.id === "checkout" &&
                    (["customer", "retailer"].includes(user?.role) ? (
                      <CheckoutScreen
                        cart={cart}
                        user={user}
                        operations={operations}
                        onBack={back}
                        onOrder={placeOrder}
                      />
                    ) : (
                      <div className="workflow-body">
                        Customer sign-in required.
                        <button className="primary" onClick={beginCheckout}>
                          Sign in
                        </button>
                      </div>
                    ))}
                  {page.id === "look" && (
                    <LookScreen
                      onBack={back}
                      onOpen={openProduct}
                      onComplete={(items, choices, event) => {
                        try {
                          let next = cart;
                          items.forEach((p) => {
                            next = addLine(next, p, choices[p.id], 1);
                          });
                          setCart(next);
                          notify("All three selected SKUs added to your bag.");
                          navigate("cart");
                          setTimeout(() => {
                            const target =
                              document.getElementById("cart-nav-target");
                            if (target) {
                              const b = target.getBoundingClientRect();
                              setFlight({
                                key: Date.now(),
                                image: ASSET + items[0].image,
                                x: b.left - 120,
                                y: b.top - 250,
                                w: 100,
                                h: 100,
                                toX: b.left,
                                toY: b.top,
                              });
                            }
                          }, 300);
                        } catch (e) {
                          notify(e.message);
                        }
                      }}
                    />
                  )}
                  {page.id === "orders" && (
                    <OrdersScreen
                      orders={orders.filter(
                        (o) =>
                          ["customer", "retailer"].includes(user?.role) &&
                          o.customerId === user.id,
                      )}
                      selectedId={page.orderId}
                      onSelect={(orderId) => navigate("orders", { orderId })}
                      onBack={() =>
                        page.orderId ? navigate("orders") : navigate("account")
                      }
                      onAdvance={advance}
                      smartState={smartState}
                      onCancel={cancelOrder}
                      onSupport={() => setModal("support")}
                    />
                  )}
                  {import.meta.env.DEV && page.id === "demo-access" && (
                    <DemoAccess
                      onBack={back}
                      onSmartHandoff={
                        import.meta.env.DEV &&
                        new URLSearchParams(window.location.search).get(
                          "demoTools",
                        ) === "1"
                          ? () => navigate("smart-handoff-test")
                          : undefined
                      }
                      onProfile={(profile) => {
                        if (
                          profile.role === "admin" &&
                          !controlAccounts(smartState, operations).some(
                            (a) =>
                              a.id === profile.id &&
                              a.status === "Active" &&
                              a.role === "admin",
                          )
                        ) {
                          notify("This demo admin is suspended.");
                          return;
                        }
                        if (!hasPlatformAccess(smartState, profile)) {
                          notify(
                            "This demo account no longer has active workspace access.",
                          );
                          return;
                        }
                        setUser(profile);
                        writeDemo("customer-session", profile);
                        if (profile.role === "superadmin") {
                          openControl();
                          navigate("home");
                          return;
                        }
                        if (profile.role === "admin") {
                          openOperations();
                          navigate("home");
                          return;
                        }
                        writeDemo(
                          "workspace",
                          profile.role === "retailer" ? "studio" : "shopping",
                        );
                        navigate(
                          profile.role === "customer"
                            ? "account"
                            : profile.role === "retailer"
                              ? "studio"
                              : profile.role === "deliverer"
                                ? "courier"
                                : profile.role === "pickup"
                                  ? "collect"
                                  : "portal",
                        );
                      }}
                      onApply={() =>
                        user && ["customer", "retailer"].includes(user.role)
                          ? navigate("retailer-application")
                          : navigate("auth", {
                              returnTo: "retailer-application",
                            })
                      }
                    />
                  )}
                  {import.meta.env.DEV &&
                    SmartHandoffHarness &&
                    page.id === "smart-handoff-test" &&
                    new URLSearchParams(window.location.search).get(
                      "demoTools",
                    ) === "1" && (
                      <React.Suspense
                        fallback={
                          <p role="status">Opening development tools</p>
                        }
                      >
                        <SmartHandoffHarness
                          onBack={() => navigate("demo-access")}
                        />
                      </React.Suspense>
                    )}
                  {page.id === "retailer-application" && user && (
                    <RetailerApplication
                      user={user}
                      application={operations.retailers.find(
                        (r) => r.customerId === user.id,
                      )}
                      onBack={back}
                      onSubmit={async (safe) => {
                        const old = operations.retailers.find(
                          (r) => r.customerId === user.id,
                        );
                        const application = {
                          ...safe,
                          id: old?.id || "retailer-" + user.id,
                          customerId: user.id,
                        };
                        setOperations((prev) => ({
                          ...prev,
                          retailers: [
                            ...prev.retailers.filter(
                              (r) => r.id !== application.id,
                            ),
                            application,
                          ],
                        }));
                      }}
                      onStudio={async (application) => {
                        if (application.status !== "Approved") return;
                        await createApplicantStore(application);
                        const profile = {
                          ...user,
                          role: "retailer",
                          sellerId: application.id,
                        };
                        if (!hasPlatformAccess(smartState, profile)) {
                          notify(
                            "This demo account no longer has active workspace access.",
                          );
                          return;
                        }
                        setUser(profile);
                        writeDemo("customer-session", profile);
                        navigate("studio");
                      }}
                    />
                  )}
                  {page.id === "studio" && (
                    <React.Suspense
                      fallback={
                        <div className="h-full bg-white p-5">
                          <BrandLogo
                            lightSrc={ASSET + "logo-header.webp"}
                            className="w-36"
                          />
                          <p role="status" className="mt-5">
                            Opening ShopSure Studio
                          </p>
                        </div>
                      }
                    >
                      <StudioWorkspace
                        user={user}
                        route={page}
                        orders={orders}
                        operations={operations}
                        onNavigate={(route) => navigate("studio", route)}
                        onShopping={() => {
                          writeDemo("workspace", "shopping");
                          navigate("home");
                        }}
                        onLogout={() => {
                          logout();
                          navigate("account");
                        }}
                        onNotify={notify}
                        onOpen={openProduct}
                        onAdd={addCart}
                        onFavorite={toggleFavorite}
                        favorites={favorites}
                        onTransition={async (id, target, unavailableSku) => {
                          const order = orders.find((o) => o.id === id);
                          if (!order) throw Error("Order not found.");
                          if (target === "Ready for ShopSure collection") {
                            await smartReady(user, id);
                            return;
                          }
                          if (order.smartHandoff && target !== "Unavailable") {
                            if (target === "Available")
                              await smartConfirm(user, id);
                            else if (target === "Ready for ShopSure collection")
                              await smartReady(user, id);
                            else
                              throw Error(
                                "Use the collection acknowledgment to transfer custody.",
                              );
                            return;
                          }
                          if (order.smartHandoff && target === "Unavailable") {
                            await smartReportIssue(
                              user,
                              id,
                              unavailableSku ||
                                order.lines.find(
                                  (l) => l.sellerId === user.sellerId,
                                ).sku,
                              "Retailer reported ordered item unavailable",
                            );
                            return;
                          }
                          const next = transitionFulfillment(
                            order,
                            user,
                            target,
                            Date.now(),
                            unavailableSku,
                          );
                          if (target === "Unavailable")
                            await finishOrderReservation(
                              id,
                              "released",
                              next.fulfillment[user.sellerId].unavailableSku,
                            );
                          setOrders((previous) =>
                            previous.map((o) => (o.id === id ? next : o)),
                          );
                          audit("Retailer availability " + id + ": " + target);
                          notify("Order updated: " + target);
                        }}
                      />
                    </React.Suspense>
                  )}
                  {page.id === "collect" &&
                    user?.role === "pickup" &&
                    ready && (
                      <React.Suspense
                        fallback={<p role="status">Opening ShopSure Collect</p>}
                      >
                        <CollectWorkspace
                          user={user}
                          onLogout={() => {
                            logout();
                            navigate("demo-access");
                          }}
                        />
                      </React.Suspense>
                    )}
                  {page.id === "courier" &&
                    user?.role === "deliverer" &&
                    ready && (
                      <React.Suspense
                        fallback={<p role="status">Opening ShopSure Courier</p>}
                      >
                        <CourierWorkspace
                          user={user}
                          onLogout={() => {
                            logout();
                            navigate("demo-access");
                          }}
                        />
                      </React.Suspense>
                    )}
                  {page.id === "portal" && user?.role === "admin" && (
                    <div className="workflow-body">
                      <h1>ShopSure Operations</h1>
                      <p>Open your dedicated administrative workspace.</p>
                      <button className="primary" onClick={openOperations}>
                        Open Operations
                      </button>
                      <button
                        className="secondary"
                        onClick={() => navigate("home")}
                      >
                        Back to marketplace
                      </button>
                    </div>
                  )}
                  {page.id === "portal" && user?.role === "superadmin" && (
                    <div className="workflow-body">
                      <h1>ShopSure Control</h1>
                      <button onClick={openControl}>Open Control</button>
                      <a
                        href="/control"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Continue to Control
                      </a>
                      <button onClick={() => navigate("home")}>
                        Back to marketplace
                      </button>
                    </div>
                  )}
                  {page.id === "portal" &&
                    !["admin", "superadmin"].includes(user?.role) && (
                      <PortalScreen
                        user={user}
                        orders={orders}
                        operations={operations}
                        onBack={() => navigate("home")}
                        onLogout={() => {
                          logout();
                          navigate("account");
                        }}
                        onReviewApplication={async (id, decision) => {
                          const application = operations.retailers.find(
                            (r) => r.id === id,
                          );
                          const reviewed = reviewApplication(
                            user,
                            application,
                            decision,
                          );
                          if (decision === "Approved" && reviewed.customerId)
                            await createApplicantStore(reviewed);
                          setOperations((prev) => ({
                            ...prev,
                            retailers: prev.retailers.map((r) =>
                              r.id === id ? reviewed : r,
                            ),
                            audit: [
                              {
                                actor: user.id,
                                message: `${decision}: ${id}`,
                                at: Date.now(),
                              },
                              ...prev.audit,
                            ],
                          }));
                        }}
                        onOperations={(next, message) => {
                          if (!["admin", "superadmin"].includes(user?.role))
                            return;
                          setOperations({
                            ...next,
                            audit: [
                              { actor: user.role, message, at: Date.now() },
                              ...next.audit,
                            ],
                          });
                        }}
                        onOrderStatus={async (id, status, mode) => {
                          try {
                            const order = orders.find((o) => o.id === id);
                            if (order?.smartHandoff)
                              throw Error(
                                "SmartHandoff orders require the two-party collection protocol. Use the development harness for collector simulation.",
                              );
                            const next =
                              status === "Collection scheduled"
                                ? scheduleCollection(order, user, mode)
                                : status === "Collected by ShopSure"
                                  ? confirmCourierReceipt(order, user)
                                  : transitionShipment(order, user, status);
                            if (status === "Collected by ShopSure")
                              await finishOrderReservation(id, "collected");
                            setOrders((prev) =>
                              prev.map((o) => (o.id === id ? next : o)),
                            );
                            audit(
                              "Updated demo shipment " + id + ": " + status,
                            );
                          } catch (error) {
                            notify(error.message);
                          }
                        }}
                        onVerify={verify}
                      />
                    )}
                  {(page.id === "categories" ||
                    page.id === "trends" ||
                    page.id === "wishlist") && (
                    <BrowseScreen
                      newOnly={!!page.newOnly}
                      type={page.id}
                      onCategory={navToCategory}
                      onSearch={() => navigate("search")}
                      onOpen={openProduct}
                      onAdd={addCart}
                      favorites={favorites}
                      onFavorite={toggleFavorite}
                      onGo={navigate}
                    />
                  )}
                  {page.id === "search" && (
                    <SearchScreen
                      onBack={back}
                      onOpen={openProduct}
                      onAdd={addCart}
                      onFavorite={toggleFavorite}
                      favorites={favorites}
                    />
                  )}
                  {page.id === "account" && (
                    <AccountScreen
                      user={user}
                      city={city}
                      onApply={() =>
                        user && ["customer", "retailer"].includes(user.role)
                          ? navigate("retailer-application")
                          : navigate("auth", {
                              returnTo: "retailer-application",
                            })
                      }
                      favoriteCount={favorites.length}
                      cartCount={cartCount}
                      onStudio={
                        canEnterStudio(user, operations.retailers)
                          ? () => navigate("studio")
                          : null
                      }
                      onLogin={() => navigate("auth")}
                      onPartner={() => {
                        void import("./studio/StudioWorkspace");
                        navigate("demo-access");
                      }}
                      onOrders={() =>
                        ["customer", "retailer"].includes(user?.role)
                          ? navigate("orders")
                          : navigate("auth", { returnTo: "orders" })
                      }
                      onSupport={() => setModal("support")}
                      onGo={navigate}
                      onLocation={() => setModal("location")}
                      onNotifications={showNotifications}
                      onLogout={logout}
                      onToast={notify}
                    />
                  )}
                </motion.div>
              </>
              {activeNav && (
                <BottomNav
                  active={activeNav}
                  onGo={navigate}
                  cartCount={cartCount}
                />
              )}
              <Toast message={page.id === "collect" ? null : toast} />
              <Sheet
                open={modal === "location"}
                onClose={() => setModal(null)}
                title="Where should we deliver?"
              >
                <p className="text-xs leading-5 text-subtle mb-4">
                  Choose a city to personalize your ShopSure delivery
                  experience.
                </p>
                <div className="space-y-1">
                  {Object.keys(operations.shipping.routeKm).map((c) => (
                    <button
                      key={c}
                      onClick={() => {
                        setCity(c);
                        setModal(null);
                        notify(`Delivery location changed to ${c}`);
                      }}
                      className="w-full flex items-center gap-3 py-3 px-2 rounded-lg hover:bg-brand-50 text-left"
                    >
                      <MapPin size={17} className="text-brand-700" />
                      <span className="text-sm font-semibold flex-1">
                        {c}, Zimbabwe
                      </span>
                      {city === c && (
                        <Check className="text-brand-700" size={19} />
                      )}
                    </button>
                  ))}
                </div>
              </Sheet>
              <Sheet
                open={modal === "size-guide"}
                onClose={() => setModal(null)}
                title="ShopSure Size Guide"
              >
                <SizeGuide product={selectedProduct} />
              </Sheet>
              <Sheet
                open={modal === "notifications"}
                onClose={() => setModal(null)}
                title="Your notifications"
              >
                <p className="privacy-caption">
                  Order updates from this device's demo records. No
                  push-notification service is connected.
                </p>
                {applicationAlerts.map((n) => (
                  <button
                    className="panel text-left w-full"
                    key={n.id}
                    onClick={() => {
                      setModal(null);
                      navigate("retailer-application");
                    }}
                  >
                    <strong>{n.title}</strong>
                    <p>{n.body}</p>
                  </button>
                ))}
                {customerUpdates.length
                  ? customerUpdates.map((o) => (
                      <button
                        className="panel text-left w-full"
                        key={o.id}
                        onClick={() => navigate("orders", { orderId: o.id })}
                      >
                        <strong>{o.id}</strong>
                        {collectionAlerts
                          .filter((n) => n.orderId === o.id)
                          .map((n) => (
                            <p key={n.id}>
                              {n.title}: {n.parcelId}
                            </p>
                          ))}
                        <p>
                          {trackingStatus(o.status)} · {o.town}
                        </p>
                      </button>
                    ))
                  : !applicationAlerts.length && (
                      <p className="empty">No order updates yet.</p>
                    )}
              </Sheet>
              <CustomerSupport
                open={modal === "support"}
                onClose={() => setModal(null)}
                orderId={page.orderId}
              />
              <VariantSheet
                request={variantRequest}
                onClose={() => setVariantRequest(null)}
                onConfirm={(choice) => {
                  try {
                    const r = variantRequest;
                    const base = r.line
                      ? cart.filter((l) => l.key !== r.line.key)
                      : cart;
                    const next = addLine(
                      base,
                      r.product,
                      choice,
                      r.line?.qty || r.opts?.qty || 1,
                    );
                    setCart(next);
                    setVariantRequest(null);
                    notify("Selected SKU saved to your bag.");
                    const target =
                      document.getElementById("cart-nav-target") ||
                      document.getElementById("product-cart-target");
                    if (target) {
                      const b = target.getBoundingClientRect();
                      setFlight({
                        key: Date.now(),
                        image: ASSET + r.product.image,
                        x: b.left - 60,
                        y: b.top - 180,
                        w: 70,
                        h: 70,
                        toX: b.left,
                        toY: b.top,
                      });
                    }
                  } catch (e) {
                    notify(e.message);
                  }
                }}
              />
            </div>
            <div className="phone-bottom-indicator" />
          </div>
        </main>
        <FlyToCart
          flight={reducedMotion ? null : flight}
          onDone={() => setFlight(null)}
        />
        {!["courier", "collect"].includes(page.id) && (
          <div className="hidden xl:flex flex-col ml-9 w-[185px] self-center gap-5">
            <div className="w-10 h-10 rounded-xl bg-white/80 grid place-items-center text-brand-700">
              <MonitorSmartphone size={22} />
            </div>
            <p className="text-[#51745c] font-bold text-[12px]">
              Designed for Android.
              <br />
              Built with React.
            </p>
            <div className="h-px bg-[#cddfd0]" />
            <div className="space-y-3 text-[11px] text-[#73907b]">
              <p>✓ Animated navigation</p>
              <p>✓ Swipe-style gallery</p>
              <p>✓ Fly-to-cart motion</p>
              <p>✓ Product variants</p>
              <p>✓ Working local cart</p>
            </div>
            <p className="text-[10px] text-[#a4b3a7] leading-[17px]">
              Use on a phone or resize your browser to test the mobile layout.
            </p>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}

export default App;
