import BrandLogo from "../components/BrandLogo";
import React, { useEffect, useRef, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import {
  Package,
  Route,
  History,
  User,
  Bell,
  ChevronDown,
  ArrowLeft,
  X,
  CloudOff,
} from "lucide-react";
import { useCatalog } from "../studio/CatalogProvider";
import { profileFor, assignmentsFor, organizations } from "../domain/courier";
import { Avatar } from "./CourierUI";
import QRCodeScanner from "./QRCodeScanner";
import Handoff from "./Handoff";
import { CourierProvider } from "./CourierContext";
import CourierTabs from "./CourierTabs";
import CourierAssignment from "./CourierAssignment";
import CourierReceipt from "./CourierReceipt";
import CourierSheets from "./CourierSheets";
import "./courier.css";

const tabs = [
  ["Tasks", Package],
  ["Route", Route],
  ["History", History],
  ["Profile", User],
];
function courierStorage(key, fallback) {
  if (!key.startsWith("route-")) return localStorage;
  const name = "shopsure-courier-" + key;
  if (sessionStorage.getItem(name) === null)
    sessionStorage.setItem(
      name,
      localStorage.getItem(name) || JSON.stringify(fallback),
    );
  return sessionStorage;
}
function read(key, fallback) {
  try {
    return (
      JSON.parse(
        courierStorage(key, fallback).getItem("shopsure-courier-" + key),
      ) ?? fallback
    );
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    const name = "shopsure-courier-" + key;
    const serialized = JSON.stringify(value);
    courierStorage(key, value).setItem(name, serialized);
    if (key.startsWith("route-")) localStorage.setItem(name, serialized);
  } catch {}
}
const scrollKey = (view) =>
  [view.tab, view.screen || "tab", view.id || view.receiptId || ""].join(":");
export default function CourierWorkspace({ user, onLogout }) {
  const catalog = useCatalog(),
    s = catalog.smartState,
    p = profileFor(user),
    organization = (s.deliveryOrganizations || organizations).find(
      (o) => o.organizationId === p.organizationId,
    );
  const [view, setView] = useState(() =>
      read("route-" + p.id, { tab: "Tasks" }),
    ),
    [sheet, setSheet] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [online, setOnline] = useState(navigator.onLine),
    [sync, setSync] = useState(""),
    [filter, setFilter] = useState("All"),
    [days, setDays] = useState(7),
    [issue, setIssue] = useState(() => read("issue-" + p.id, "")),
    [camera, setCamera] = useState(() => read("camera", "environment")),
    [cameras, setCameras] = useState([]),
    [notifications, setNotifications] = useState(() =>
      read("notifications", true),
    );
  const scroll = useRef(null),
    positions = useRef({}),
    stack = useRef([]),
    busyRef = useRef(false);
  const all = assignmentsFor(s, user),
    active = all.filter(
      (a) => !["HANDOVER_COMPLETED", "CANCELLED"].includes(a.currentStatus),
    ),
    next = active[0],
    a = all.find((a) => a.assignmentId === view.id),
    duty = s.courierAvailability?.[p.id] !== false;
  const receipts = s.custodyReceipts.filter((r) => r.collectorId === p.id),
    issues = s.exceptions.filter(
      (e) =>
        e.courierId === p.id || all.some((a) => a.assignmentId === e.batchId),
    ),
    records = [
      ...receipts.map((r) => ({
        ...r,
        kind: r.assignmentId ? "Deliveries" : "Handoffs",
        title: r.assignmentId
          ? "Hub delivery"
          : "Handoff receipt " + r.reference,
        at: r.timestamp,
      })),
      ...issues.map((e) => ({
        ...e,
        kind: "Exceptions",
        title: "Exception · " + e.status,
        at: e.at,
      })),
    ]
      .filter((r) => Date.now() - r.at <= days * 86400000)
      .sort((a, b) => b.at - a.at);
  const nav = (v, push = true) => {
    const key = scrollKey(view);
    positions.current[key] = scroll.current?.scrollTop || 0;
    if (push) {
      stack.current.push(view);
      window.history.pushState({ courier: true }, "");
    }
    setView(v);
    save("route-" + p.id, v);
    setMessage("");
  };
  useEffect(() => {
    if (
      view.screen === "confirm" &&
      a &&
      ["ASSIGNED", "AT_PICKUP", "CANCELLED"].includes(a.currentStatus)
    ) {
      const nextView = {
        tab: "Tasks",
        id: a.assignmentId,
        screen: "assignment",
      };
      setView(nextView);
      save("route-" + p.id, nextView);
      setMessage(
        a.currentStatus === "CANCELLED"
          ? "This assignment was canceled."
          : "The pickup code changed. Verify the current code before confirming goods.",
      );
    }
  }, [view.screen, a?.assignmentId, a?.currentStatus, p.id]);
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
      setSync(
        navigator.onLine
          ? "Reconnected · local demo data available"
          : "Offline · drafts saved locally",
      );
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    window.history.replaceState({ ...window.history.state, courier: true }, "");
  }, []);
  useEffect(() => {
    if (scroll.current)
      scroll.current.scrollTop = positions.current[scrollKey(view)] || 0;
  }, [view]);
  useEffect(() => {
    if (!sheet) return;
    const previous = document.activeElement;
    const handle = (e) => {
      if (e.key === "Escape") {
        setSheet("");
        return;
      }
      if (e.key === "Tab") {
        const els = [
          ...document.querySelectorAll(
            ".c-sheet button,.c-sheet input,.c-sheet select,.c-sheet textarea,.c-sheet summary",
          ),
        ].filter((e) => !e.disabled && e.getClientRects().length);
        const first = els[0],
          last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handle);
    return () => {
      document.removeEventListener("keydown", handle);
      previous?.focus?.();
    };
  }, [sheet]);
  useEffect(() => {
    const back = () => {
      const previous = stack.current.pop();
      if (previous) {
        setView(previous);
        save("route-" + p.id, previous);
      } else {
        setView({ tab: "Tasks" });
        save("route-" + p.id, { tab: "Tasks" });
      }
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [p.id]);
  const act = async (action, ...args) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setMessage("");
    setSync("Saving local demo changes…");
    try {
      const sensitive = [
        "prepareCourierDemo",
        "validateCode",
        "inspectGoods",
        "acceptGoods",
        "withdrawConfirmation",
        "movementAction",
        "prepareNextMovement",
      ];
      if (sensitive.includes(action) && !navigator.onLine)
        throw Error(
          "Pending verification — reconnect to complete. Your draft is saved.",
        );
      await catalog.courierAction(action, user, ...args);
      setSync("Saved on this device");
      return true;
    } catch (e) {
      setMessage(e.message);
      setSync(
        navigator.onLine
          ? "Save failed · retry the action"
          : "Offline · sync pending",
      );
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const open = (id) => nav({ tab: "Tasks", id, screen: "assignment" });
  const onAction = async (action, id, ...args) => {
    if (await act(action, id, ...args)) {
      if (action === "inspectGoods" || action === "acceptGoods")
        nav({ tab: "Tasks", id, screen: "confirm" });
    }
  };
  const itemReceipt = receipts.find(
    (r) =>
      r.receiptId === a?.batch?.custodyReceiptId ||
      r.assignmentId === a?.assignmentId,
  );
  const openReceipt = (r) => {
    nav({ tab: "History", screen: "receipt", receiptId: r.receiptId });
  };
  const receipt = receipts.find((r) => r.receiptId === view.receiptId);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Harare",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  );
  const title =
    view.screen === "scanner"
      ? "Scan pickup code"
      : view.screen === "confirm"
        ? "Confirm handoff"
        : view.screen === "receipt"
          ? "Custody receipt"
          : a
            ? "Assignment " + a.reference
            : view.tab === "Tasks"
              ? ""
              : view.tab === "Route"
                ? "Today’s route"
                : view.tab;
  const begin = async () => {
    if (
      a.currentStatus === "ASSIGNED" &&
      !(await act("arrival", a.assignmentId))
    )
      return;
    nav({ tab: "Tasks", id: a.assignmentId, screen: "scanner" });
  };
  const logout = () => {
    if (
      active.some((a) =>
        ["COURIER_ACCEPTED", "IN_TRANSIT", "RECEIVER_PENDING"].includes(
          a.currentStatus,
        ),
      )
    )
      setSheet("Sign out");
    else onLogout();
  };
  const model = {
    view,
    active,
    next,
    p,
    s,
    busy,
    act,
    nav,
    open,
    setSheet,
    all,
    days,
    setDays,
    records,
    setFilter,
    filter,
    duty,
    organization,
    logout,
    setMessage,
    openReceipt,
    a,
    begin,
    itemReceipt,
    receipt,
    sheet,
    message,
    issue,
    setIssue,
    notifications,
    setNotifications,
    online,
    sync,
    setSync,
    camera,
    setCamera,
    cameras,
    setCameras,
    onLogout,
    save,
  };
  return (
    <CourierProvider value={model}>
      <MotionConfig reducedMotion="user">
        <div className="courier-workspace">
          <header className="c-header">
            {view.screen ? (
              <>
                <button
                  aria-label="Back"
                  onClick={() =>
                    nav(
                      { tab: view.tab === "History" ? "History" : "Tasks" },
                      false,
                    )
                  }
                >
                  <ArrowLeft size={25} />
                </button>
                <h1>{title}</h1>
              </>
            ) : (
              <div className="c-brand">
                <BrandLogo
                  lightSrc="/assets/courier/shopsure-wordmark.webp"
                />
                <strong>Courier</strong>
              </div>
            )}
            <div className="c-header-actions">
              <button
                aria-label="Notifications"
                onClick={() => setSheet("Notifications")}
              >
                <Bell size={25} />
                {active.length > 0 && <span>{active.length}</span>}
              </button>
              <button
                aria-label="Open courier profile"
                onClick={() => nav({ tab: "Profile" })}
              >
                <Avatar profile={p} />
                <ChevronDown size={16} />
              </button>
            </div>
          </header>
          {(!online || catalog.storageError) && (
            <div className="c-connection" role="status">
              <CloudOff size={16} />
              {catalog.storageError ||
                "Offline · saved tasks available. Reconnect to verify goods."}
            </div>
          )}
          <div className="c-scroll" ref={scroll}>
            {message && (
              <div className="c-error" role="alert">
                {message}
                <button
                  aria-label="Dismiss message"
                  onClick={() => setMessage("")}
                >
                  <X size={18} />
                </button>
              </div>
            )}
            {!view.screen && (
              <div className="c-page-heading">
                <div>
                  <h1>
                    {view.tab === "Tasks"
                      ? `Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}, ${p.name.split(" ")[0]}`
                      : title}
                  </h1>
                  <p>
                    {view.tab === "Tasks"
                      ? "Let’s deliver more happiness today."
                      : view.tab === "Route"
                        ? new Date().toLocaleDateString("en-GB", {
                            timeZone: "Africa/Harare",
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          }) + " · Harare → Gweru (A5 Corridor)"
                        : view.tab === "History"
                          ? "Your recent handoffs and deliveries."
                          : ""}
                  </p>
                </div>
                {view.tab === "Tasks" && (
                  <button
                    className="c-duty"
                    onClick={() => act("setDuty", !duty)}
                    aria-pressed={duty}
                  >
                    <i />
                    {duty ? "On duty" : "Off duty"}
                    <ChevronDown size={16} />
                  </button>
                )}
              </div>
            )}
            <CourierTabs />
            <CourierAssignment />
            {a && view.screen === "scanner" && (
              <QRCodeScanner
                assignment={a}
                busy={busy}
                camera={camera}
                onVerify={async (code) => {
                  if (await act("validateCode", a.assignmentId, code)) {
                    nav({
                      tab: "Tasks",
                      id: a.assignmentId,
                      screen: "confirm",
                    });
                    return true;
                  }
                  return false;
                }}
              />
            )}
            {a && view.screen === "confirm" && (
              <Handoff
                key={a.assignmentId}
                assignment={a}
                busy={busy}
                onAction={onAction}
                onIssue={() => setSheet("Report an issue")}
                onCancel={() => setSheet("Cancel handoff?")}
                onReceipt={() => openReceipt(itemReceipt)}
              />
            )}
            <CourierReceipt />
          </div>
          <nav className="c-bottom-nav" aria-label="Courier navigation">
            {tabs.map(([tab, Icon]) => (
              <button
                key={tab}
                aria-current={view.tab === tab ? "page" : undefined}
                onClick={() => nav({ tab })}
              >
                {view.tab === tab && (
                  <motion.span
                    layoutId="courier-active"
                    className="c-nav-active"
                    transition={{ duration: 0.2 }}
                  />
                )}
                <Icon size={26} />
                <span>{tab}</span>
              </button>
            ))}
          </nav>
          <CourierSheets />
        </div>
      </MotionConfig>
    </CourierProvider>
  );
}
