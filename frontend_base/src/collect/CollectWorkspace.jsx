import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ScanLine,
  Package,
  History as HistoryIcon,
  UserRound,
  MapPin,
  Bell,
} from "lucide-react";
import { useCatalog } from "../studio/CatalogProvider";
import { collectStaff, localParcels, centreName } from "../domain/collect";
import { readDemo, writeDemo } from "../domain/commerce";
import { CollectContext } from "./CollectContext";
import { Badge, Notice } from "./CollectUI";
import { ScanHome, Parcels, ParcelDetails } from "./CollectInventory";
import CollectReceiving from "./CollectReceiving";
import {
  Verification,
  ReleaseConfirmed,
  ExceptionForm,
} from "./CollectRelease";
import { History, Profile } from "./CollectActivity";
import ScanCamera from "./ScanCamera";
import "./collect.css";
const tabs = [
  ["Scan", ScanLine],
  ["Parcels", Package],
  ["History", HistoryIcon],
  ["Profile", UserRound],
];
const titles = {
  scanner: "Scan customer collection code",
  detail: "Parcel details",
  receive: "Receive incoming parcel",
  storage: "Assign storage location",
  verify: "Collection verification",
  released: "Collection completed",
  receipt: "Custody receipt",
  exception: "Report collection issue",
};
export default function CollectWorkspace({ user, onLogout }) {
  const {
    smartState: state,
    collectAction,
    ready,
    storageError,
  } = useCatalog();
  const authorized = collectStaff.some(
    (p) =>
      p.id === user?.id &&
      user?.role === "pickup" &&
      p.centreId === user.centreId,
  );
  const routeKey = `collect-route-${user.id}`,
    draftKey = `collect-draft-${user.id}`;
  const [route, setRoute] = useState(() => readDemo(routeKey, { tab: "Scan" })),
    [draft, setDraft] = useState(() => readDemo(draftKey, {})),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, message] = useState(""),
    [online, setOnline] = useState(navigator.onLine),
    [initialized, setInitialized] = useState(false),
    [retry, setRetry] = useState(0),
    [, tick] = useState(0);
  const [listState, setListState] = useState({ search: "", filter: "ALL" }),
    [historyState, setHistoryState] = useState({
      search: "",
      filter: "ALL",
      days: "7",
    });
  const scroll = useRef(null),
    positions = useRef({}),
    routeRef = useRef(route),
    actionRef = useRef(collectAction),
    lock = useRef(false),
    titleRef = useRef(null);
  actionRef.current = collectAction;
  const act = async (action, ...args) => {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      return await actionRef.current(action, user, ...args);
    } catch (e) {
      setError(
        e.message ||
          "Save failed. Your draft is retained; retry when connected.",
      );
      return null;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  useEffect(() => {
    if (!ready || !authorized) return;
    if (state.collectVersion === 1) {
      setInitialized(true);
      return;
    }
    let alive = true;
    actionRef
      .current("prepareCollectDemo", user)
      .then(() => {
        if (alive) setInitialized(true);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [ready, authorized, user.id, retry, online, state.collectVersion]);
  useEffect(() => {
    if (!writeDemo(draftKey, draft))
      setError(
        "Draft storage is unavailable. Keep this screen open and reconnect before proceeding.",
      );
  }, [draft, draftKey]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    const timer = setInterval(() => tick((n) => n + 1), 15000);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      clearInterval(timer);
    };
  }, []);
  const nav = (next, push = true) => {
    positions.current[JSON.stringify(routeRef.current)] =
      scroll.current?.scrollTop || 0;
    if (next.filter) {
      if (next.tab === "Parcels")
        setListState((s) => ({ ...s, filter: next.filter }));
      else setHistoryState((s) => ({ ...s, filter: next.filter }));
    }
    const target = { ...next };
    delete target.filter;
    routeRef.current = target;
    setRoute(target);
    writeDemo(routeKey, target);
    setError("");
    if (push)
      window.history.pushState(
        { collect: target },
        "",
        `#collect/${target.tab.toLowerCase()}${target.screen ? "/" + target.screen : ""}`,
      );
  };
  useEffect(() => {
    window.history.replaceState(
      { collect: routeRef.current },
      "",
      `#collect/${routeRef.current.tab.toLowerCase()}`,
    );
    const pop = (e) => {
      const next = e.state?.collect || { tab: "Scan" };
      nav(next, false);
    };
    window.addEventListener("popstate", pop);
    const key = (e) => {
      if (e.key === "Escape" && routeRef.current.screen)
        nav({ tab: routeRef.current.tab });
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useLayoutEffect(() => {
    if (scroll.current)
      scroll.current.scrollTop = positions.current[JSON.stringify(route)] || 0;
    titleRef.current?.focus({ preventScroll: true });
  }, [route]);
  if (!authorized)
    return (
      <div className="collect-workspace">
        <Notice warning>
          Invited collection staff with a centre assignment are required.
        </Notice>
      </div>
    );
  if (!initialized || !state.collectVersion)
    return (
      <div className="collect-workspace cl-loading">
        <p role="status">{error || "Opening ShopSure Collect…"}</p>
        {error && (
          <button onClick={() => setRetry((n) => n + 1)}>Retry loading</button>
        )}
      </div>
    );
  const parcels = localParcels(state, user),
    p = parcels.find((p) => p.parcelId === route.parcelId),
    name = centreName(user.centreId),
    duty = state.collectShifts[user.id] !== false,
    receiving = state.collectReceiving[user.id],
    verification = state.collectVerifications[user.id],
    preferences = state.collectPreferences[user.id] || {};
  const ctx = {
    state,
    user: collectStaff.find((p) => p.id === user.id),
    parcels,
    nav,
    route,
    act,
    busy,
    duty,
    name,
    receiving,
    verification,
    preferences,
    draft,
    setDraft,
    message,
    listState,
    setListState,
    historyState,
    setHistoryState,
    onLogout,
  };
  const scanner = route.screen === "scanner";
  return (
    <CollectContext.Provider value={ctx}>
      <div className="collect-workspace" aria-busy={busy}>
        {route.screen ? (
          <header
            className={`cl-header cl-detail-header ${route.screen === "verify" ? "cl-verification-header" : ""}`}
          >
            {route.screen === "verify" && (
              <img
                className="cl-verification-logo"
                src="/assets/courier/shopsure-wordmark.webp"
                alt="ShopSure"
              />
            )}
            <button aria-label="Back" onClick={() => nav({ tab: route.tab })}>
              <ArrowLeft size={24} />
            </button>
            <div>
              <h1 ref={titleRef} tabIndex={-1}>
                {titles[route.screen] || "ShopSure Collect"}
              </h1>
              <p>
                <MapPin size={15} />
                {name}
              </p>
            </div>
          </header>
        ) : route.tab !== "Scan" ? (
          <header className="cl-header">
            <div className="cl-brand">
              <img
                src="/assets/courier/shopsure-wordmark.webp"
                alt="ShopSure"
              />
              <strong>Collect</strong>
            </div>
            <button
              aria-label="Expected parcel notifications"
              onClick={() => {
                setListState({ search: "", filter: "INCOMING" });
                nav({ tab: "Parcels" });
              }}
            >
              <Bell size={23} />
              {preferences.notifications !== false &&
                parcels.some((p) => p.collectStatus === "INCOMING") && (
                  <span className="cl-alert-dot" />
                )}
            </button>
            <button
              className="cl-avatar"
              aria-label="My profile"
              onClick={() => nav({ tab: "Profile" })}
            >
              CO
            </button>
          </header>
        ) : null}
        <div className="cl-scroll scroll-area" ref={scroll}>
          {!online && (
            <Notice warning>
              Offline · drafts saved locally. Receiving and release require
              reconnection and validation.
            </Notice>
          )}
          {(error || storageError) && (
            <div role="alert" className="cl-error">
              {error || storageError}
              <button onClick={() => setError("")} aria-label="Dismiss error">
                ×
              </button>
            </div>
          )}
          {notice && (
            <div role="status" className="cl-feedback">
              {notice}
              <button
                onClick={() => message("")}
                aria-label="Dismiss notification"
              >
                ×
              </button>
            </div>
          )}
          {!route.screen && route.tab !== "Scan" && route.tab !== "Profile" && (
            <div className="cl-centre-line">
              <MapPin size={16} />
              {name}
              <Badge>{duty ? "Active shift" : "Off duty"}</Badge>
            </div>
          )}
          <motion.div
            className="cl-content"
            key={`${route.tab}-${route.screen || ""}-${route.parcelId || ""}`}
            initial={{ opacity: 1, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            {!route.screen && route.tab === "Scan" && <ScanHome />}
            {!route.screen && route.tab === "Parcels" && <Parcels />}
            {!route.screen && route.tab === "History" && <History />}
            {!route.screen && route.tab === "Profile" && <Profile />}
            {scanner && (
              <ScanCamera
                expectedId={route.parcelId}
                onVerify={async (code) => {
                  const next = await act(
                    "verifyCollection",
                    code,
                    route.parcelId,
                  );
                  if (!next) return false;
                  nav({
                    tab: "Scan",
                    screen: "verify",
                    parcelId: next.collectVerifications[user.id].parcelId,
                  });
                  return true;
                }}
              />
            )}
            {["receive", "storage"].includes(route.screen) && (
              <CollectReceiving />
            )}
            {["detail", "verify", "released", "receipt", "exception"].includes(
              route.screen,
            ) &&
              (p ? (
                route.screen === "detail" ? (
                  <ParcelDetails parcel={p} />
                ) : route.screen === "verify" ? (
                  <Verification parcel={p} />
                ) : route.screen === "exception" ? (
                  <ExceptionForm parcel={p} />
                ) : (
                  <ReleaseConfirmed
                    parcel={p}
                    receiptOnly={route.screen === "receipt"}
                  />
                )
              ) : (
                <Notice warning>
                  Parcel unavailable in your assigned centre.
                </Notice>
              ))}
          </motion.div>
          <p className="cl-sync" role="status">
            {busy
              ? "Validating and saving…"
              : error
                ? "Save failed · retry the action"
                : online
                  ? "Demo workspace · shared demo synchronization"
                  : "Offline · sync pending for drafts only"}
          </p>
        </div>
        {!scanner && (
          <nav className="cl-bottom-nav" aria-label="Collect navigation">
            {tabs.map(([tab, Icon]) => (
              <button
                key={tab}
                aria-current={route.tab === tab ? "page" : undefined}
                onClick={() => nav({ tab })}
              >
                {route.tab === tab && (
                  <motion.span
                    className="cl-nav-active"
                    layoutId="collect-active-tab"
                    transition={{ duration: 0.18 }}
                  />
                )}
                <Icon size={25} strokeWidth={1.8} />
                <span>{tab}</span>
              </button>
            ))}
          </nav>
        )}
      </div>
    </CollectContext.Provider>
  );
}
