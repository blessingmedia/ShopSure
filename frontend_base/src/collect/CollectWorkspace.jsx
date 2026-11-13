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
import CollectFeedback, { OperationalBanner } from "./CollectFeedback";
import { feedbackFor } from "./collectErrorPresentation";
import { RelocateParcel } from "./CollectStorage";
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
  relocate: "Move parcel",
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
    [feedback, setFeedback] = useState(null),
    [fieldErrors, setFieldErrors] = useState({}),
    [condition, setCondition] = useState(""),
    [syncFailed, setSyncFailed] = useState(false),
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
  const message = (body) => {
    if (body)
      setFeedback((previous) =>
        previous?.kind === "dialog"
          ? previous
          : {
              id: crypto.randomUUID(),
              kind: "toast",
              severity: "success",
              title: body,
            },
      );
  };
  const notify = (title, body = "", severity = "error") =>
    setFeedback((previous) =>
      previous?.kind === "dialog" || previous?.code
        ? previous
        : { id: crypto.randomUUID(), kind: "toast", severity, title, body },
    );
  const clearField = (field) =>
    setFieldErrors((e) => ({ ...e, [field]: undefined }));
  const reject = (e, action) => {
    const next = feedbackFor(e);
    const context = next.context;
    if (next.code === "ALREADY_COLLECTED" && context.receiptId)
      next.actionLabel = "View collection record";
    if (next.code === "BLOCKED_EXCEPTION" && context.parcelId)
      next.actionLabel = "View issue";
    if (["SHIFT_UNRESOLVED", "RECEIVING_UNRESOLVED"].includes(next.code))
      next.actionLabel = "Resume unfinished work";
    setFeedback({ ...next, id: crypto.randomUUID() });
    if (next.field)
      setFieldErrors((old) => ({ ...old, [next.field]: next.body }));
    setSyncFailed(["NETWORK", "OFFLINE"].includes(next.code));
    console.info("[Collect operation rejected]", {
      code: next.code,
      action,
      parcelId: context.parcelId,
    });
    if (next.field)
      requestAnimationFrame(() => {
        const field = document.querySelector(
          `[data-collect-field="${next.field}"]`,
        );
        field?.focus({ preventScroll: true });
        field?.scrollIntoView({ block: "nearest" });
      });
  };
  const act = async (action, ...args) => {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    setError("");
    setFieldErrors({});
    setFeedback(null);
    try {
      const next = await actionRef.current(action, user, ...args);
      setSyncFailed(false);
      return next;
    } catch (e) {
      reject(e, action);
      return null;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  useEffect(() => {
    if (!ready || !authorized) return;
    if (state.collectVersion === 1 && state.collectStorageVersion === 1) {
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
        if (alive) {
          setError(
            "Your centre workspace could not be loaded. Check your connection and retry.",
          );
          console.info("[Collect initialization rejected]", {
            code: e.code || "LOAD_FAILED",
          });
        }
      });
    return () => {
      alive = false;
    };
  }, [
    ready,
    authorized,
    user.id,
    retry,
    online,
    state.collectVersion,
    state.collectStorageVersion,
  ]);
  useEffect(() => {
    if (!writeDemo(draftKey, draft))
      setCondition(
        "Draft storage is unavailable. Keep this screen open and reconnect before proceeding.",
      );
  }, [draft, draftKey]);
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) {
        setSyncFailed(false);
        message("Connection restored. Retry any unfinished confirmation.");
      }
    };
    const viewport = () =>
      document.documentElement.style.setProperty(
        "--cl-keyboard-inset",
        `${Math.max(0, window.innerHeight - (window.visualViewport?.height || window.innerHeight) - (window.visualViewport?.offsetTop || 0))}px`,
      );
    window.visualViewport?.addEventListener("resize", viewport);
    viewport();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    const timer = setInterval(() => tick((n) => n + 1), 15000);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      clearInterval(timer);
      window.visualViewport?.removeEventListener("resize", viewport);
    };
  }, []);
  const nav = (next, push = true) => {
    if (lock.current) {
      notify(
        "Saving your confirmation",
        "Wait for the result before leaving this screen.",
      );
      return;
    }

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
      if (lock.current) {
        window.history.pushState({ collect: routeRef.current }, "");
        notify(
          "Saving your confirmation",
          "Wait for the result before leaving this screen.",
        );
        return;
      }
      const next = e.state?.collect || { tab: "Scan" };
      nav(next, false);
    };
    window.addEventListener("popstate", pop);
    const key = (e) => {
      if (
        e.key === "Escape" &&
        routeRef.current.screen &&
        !document.querySelector(".cl-dialog[open]")
      )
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
    notify,
    fieldErrors,
    clearField,
    setCondition,
    showDialog: (options) =>
      setFeedback({ id: crypto.randomUUID(), kind: "dialog", ...options }),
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
            <button
              aria-label="Back"
              disabled={busy}
              onClick={() => {
                if (route.screen === "storage")
                  nav({
                    tab: "Parcels",
                    screen: "receive",
                    parcelId: route.parcelId,
                  });
                else if (
                  route.screen === "receive" &&
                  receiving &&
                  route.stage !== "identify"
                )
                  nav({
                    tab: "Parcels",
                    screen: "receive",
                    stage: "identify",
                    parcelId: receiving.parcelId,
                  });
                else nav({ tab: route.tab });
              }}
            >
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
              <img src="/assets/avatar.webp" alt="" />
            </button>
          </header>
        ) : null}
        {!online ? (
          <OperationalBanner>
            Offline ? drafts stay on this device. Reconnect to confirm a
            handover.
          </OperationalBanner>
        ) : busy ? (
          <OperationalBanner busy>
            Checking and saving. Please keep this screen open.
          </OperationalBanner>
        ) : syncFailed || storageError ? (
          <OperationalBanner>
            Changes could not be saved. Your draft is retained; retry when
            connected.
          </OperationalBanner>
        ) : state.collectionCentres?.find((c) => c.centreId === user.centreId)
            ?.operationalStatus !== "ACTIVE" ? (
          <OperationalBanner>
            This centre is unavailable. Contact Centre Management; handovers are
            blocked.
          </OperationalBanner>
        ) : condition ? (
          <OperationalBanner>{condition}</OperationalBanner>
        ) : p?.collectStatus === "EXCEPTION" ? (
          <OperationalBanner>
            Parcel on hold. Keep it secured while Operations reviews the issue.
          </OperationalBanner>
        ) : null}
        <div className="cl-scroll scroll-area" ref={scroll}>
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
            {[
              "detail",
              "verify",
              "released",
              "receipt",
              "exception",
              "relocate",
            ].includes(route.screen) &&
              (p ? (
                route.screen === "relocate" ? (
                  <RelocateParcel parcel={p} />
                ) : route.screen === "detail" ? (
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
        <CollectFeedback
          feedback={feedback}
          onClose={() => setFeedback(null)}
          onAction={() => {
            const f = feedback;
            setFeedback(null);
            if (f.onAction) {
              f.onAction();
              return;
            }
            if (f.code === "ALREADY_COLLECTED")
              nav({
                tab: "History",
                screen: "receipt",
                parcelId: f.context.parcelId,
                receiptId: f.context.receiptId,
              });
            else if (f.code === "BLOCKED_EXCEPTION")
              nav({
                tab: "Parcels",
                screen: "exception",
                parcelId: f.context.parcelId,
              });
            else if (receiving)
              nav({
                tab: "Parcels",
                screen: "receive",
                parcelId: receiving.parcelId,
              });
            else if (verification)
              nav({
                tab: "Scan",
                screen: "verify",
                parcelId: verification.parcelId,
              });
          }}
        />
        {!scanner && (
          <nav className="cl-bottom-nav" aria-label="Collect navigation">
            {tabs.map(([tab, Icon]) => (
              <button
                key={tab}
                aria-current={route.tab === tab ? "page" : undefined}
                disabled={busy}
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
