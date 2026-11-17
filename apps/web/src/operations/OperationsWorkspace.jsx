import BrandLogo from "../components/BrandLogo";
import { accounts as controlAccounts } from "../control/domain.js";
import { hasPlatformAccess } from "../domain/platformAccess.js";
// Real clocks enforce session expiry and audit timestamps; retain these security/business contracts.
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Home,
  Package,
  Store,
  Truck,
  MapPin,
  UserPlus,
  Headphones,
  ChartNoAxesColumn,
  Settings as SettingsIcon,
  Search,
  Bell,
  Menu,
  LogOut,
  ArrowUpRight,
  X,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useCatalog } from "../studio/CatalogProvider";
import { readDemo, writeDemo } from "../domain/commerce";
import { initialOperations } from "../data/config";
import { initializeCollectStorage } from "../domain/collectStorage";
import { OperationsContext } from "./OperationsContext";
import { Modal, Empty, date } from "./OperationsUI";
import {
  caseRecords,
  authorizeAdmin,
  exportCsv,
  invitationStatus,
} from "./domain";
import Overview from "./Overview";
import { Orders, Shipments } from "./Records";
import Retailers from "./Retailers";
import Centres from "./Centres";
import Invitations from "./Invitations";
import Support from "./Support";
import Reports from "./Reports";
import Settings from "./Settings";
import "./operations.css";
import "./operations-refresh.css";
import { ThemeToggle } from "../theme/ThemeProvider";

const navigation = [
  ["", "Overview", Home],
  ["orders", "Orders", Package],
  ["retailers", "Retailers", Store],
  ["shipments", "Shipments", Truck],
  ["centres", "Pickup Centres", MapPin],
  ["invitations", "Invitations", UserPlus],
  ["support", "Support", Headphones],
  ["reports", "Reports", ChartNoAxesColumn],
];
const titles = {
  "": ["Operations overview", "ShopSure pilot · Harare–Gweru corridor"],
  orders: ["Orders", "Monitor orders and coordinate fulfillment."],
  retailers: [
    "Partner approvals",
    "Review businesses and manage access to ShopSure.",
  ],
  shipments: [
    "Shipments",
    "Coordinate pickups, track parcels and investigate exceptions.",
  ],
  centres: ["Pickup centres", "Manage collection centres, storage and staff."],
  invitations: [
    "Staff invitations",
    "Manage access for approved partners and centre teams.",
  ],
  support: [
    "Support & exceptions",
    "Investigate issues and keep operations moving.",
  ],
  reports: [
    "Operations reports",
    "Understand recorded order and fulfillment activity.",
  ],
  settings: [
    "Operations settings",
    "Your profile, notifications and delegated controls.",
  ],
};
function route() {
  const parts = location.pathname
    .replace(/^\/operations\/?/, "")
    .split("/")
    .filter(Boolean);
  return {
    area: parts[0] || "",
    id: parts[1] || null,
    extra: parts.length > 2,
    query: new URLSearchParams(location.search),
  };
}
export default function OperationsWorkspace({
  user,
  operations,
  onOperations,
  onLogout,
}) {
  const catalog = useCatalog(),
    s = catalog.smartState,
    [current, setCurrent] = useState(route),
    [drawer, setDrawer] = useState(false),
    [search, setSearch] = useState(false),
    [notifications, setNotifications] = useState(false),
    [account, setAccount] = useState(false),
    [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState(null),
    [requests, setRequests] = useState(() => readDemo("support-requests", []));
  const [collapsed, setCollapsed] = useState(() =>
    readDemo("operations-nav-collapsed", false),
  );
  const lock = useRef(false),
    timer = useRef(null),
    content = useRef(null);
  const [, refreshSessionExpiry] = useState(0);
  useEffect(() => {
    if (user?.expiresAt == null) return;
    const expiryTimer = setTimeout(
      () => refreshSessionExpiry((n) => n + 1),
      Math.max(0, user.expiresAt - Date.now() + 1),
    );
    return () => clearTimeout(expiryTimer);
  }, [user?.expiresAt]);
  const expired = user?.expiresAt != null && user.expiresAt <= Date.now();
  const allowed =
    user?.role === "admin" &&
    hasPlatformAccess(s, user, "admin") &&
    controlAccounts(s, operations).some(
      (a) => a.id === user.id && a.role === "admin" && a.status === "Active",
    ) &&
    (user.expiresAt == null || user.expiresAt > Date.now());
  const go = useCallback((path) => {
    history.pushState({}, "", `/operations${path ? "/" + path : ""}`);
    setCurrent(route());
    setDrawer(false);
    setSearch(false);
    setNotifications(false);
    setAccount(false);
    content.current?.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    const pop = () => setCurrent(route());
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => {
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    const refresh = () => setRequests(readDemo("support-requests", []));
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const run = async (task, message) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      authorizeAdmin(readDemo("customer-session", null), s);
      if (
        !controlAccounts(s, readDemo("operations", initialOperations)).some(
          (a) =>
            a.id === user.id && a.role === "admin" && a.status === "Active",
        )
      )
        throw Error("This administrator has been suspended.");
      await task();
      setFeedback({ message, error: false });
      return true;
    } catch (e) {
      setFeedback({
        message: e.message || "Could not save this change. Please try again.",
        error: true,
      });
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setFeedback(null), 7000);
    }
  };
  const act = (action, input, message) =>
    run(() => catalog.operationsAction(user, action, input), message);
  const download = (rows, columns, name) =>
    run(async () => {
      await catalog.operationsAction(user, "export", {
        id: name,
        count: rows.length,
      });
      exportCsv(rows, columns, name);
    }, "CSV report downloaded");
  const review = async (updated) => {
    const latest = readDemo("operations", initialOperations),
      previous = latest.retailers.find((r) => r.id === updated.id);
    if (
      !previous ||
      !["Pending", "In review", "Changes requested"].includes(previous.status)
    )
      throw Error("The application has changed. Refresh before deciding.");
    if (updated.status === "Approved")
      await catalog.createApplicantStore(updated);
    await catalog.operationsAction(user, "notifyReview", {
      title: `Retailer application: ${updated.status}`,
      target: `retailers/${updated.id}`,
      customerId: updated.customerId,
      sellerId: updated.id,
      body:
        updated.status === "Changes requested" || updated.status === "Rejected"
          ? updated.decisionReason
          : "Your application review is complete.",
    });
    const next = {
      ...latest,
      retailers: latest.retailers.map((r) =>
        r.id === updated.id ? updated : r,
      ),
      audit: [
        {
          actor: user.id,
          message: `${updated.status}: ${updated.id}`,
          at: Date.now(),
          previous: previous.status,
        },
        ...latest.audit,
      ],
    };
    if (!writeDemo("operations", next))
      throw Error("Application decision could not be persisted. Please retry.");
    onOperations(next);
  };
  const cases = useMemo(() => caseRecords(s, requests), [s, requests]);
  const noticeItems = useMemo(
    () =>
      [
        ...operations.retailers
          .filter((r) => ["Pending", "In review"].includes(r.status))
          .map((r) => ({
            id: `review-${r.id}`,
            title: `Review ${r.name}`,
            detail: "Retailer application",
            target: `retailers/${r.id}`,
            at: r.submittedAt,
            category: "Retailer approvals",
          })),
        ...s.catalog
          .filter((p) => p.status === "Submitted for Review")
          .map((p) => ({
            id: `product-${p.id}`,
            title: `Review ${p.name}`,
            detail: "Product listing",
            target: "retailers?tab=products",
            at: p.updatedAt || p.createdAt,
            category: "Retailer approvals",
          })),
        ...cases
          .filter((c) => c.status !== "Resolved")
          .map((c) => ({
            id: `case-${c.id}`,
            title: c.title,
            detail: c.relatedId || "Support case",
            target: `support/${c.id}`,
            at: c.createdAt,
            category:
              c.assignedTo === user?.id
                ? "Assigned support cases"
                : "Shipment exceptions",
          })),
        ...(s.operations?.invitations || [])
          .filter((i) => invitationStatus(i) === "Pending")
          .map((i) => ({
            id: `invite-${i.id}`,
            title: `Invitation pending: ${i.name}`,
            detail: "Simulated staff invitation",
            target: `invitations/${i.id}`,
            at: i.createdAt,
            category: "Staff invitations",
          })),
        ...(s.operations?.notifications || []).map((n) => ({
          ...n,
          detail: "Application decision",
          category: "Retailer approvals",
        })),
      ]
        .filter(
          (n) =>
            s.operations?.preferences?.notifications?.[n.category] !== false,
        )
        .sort((a, b) => (b.at || 0) - (a.at || 0)),
    [operations, s, cases, user?.id],
  );
  const unread = noticeItems.filter((n) => !s.operations?.read?.includes(n.id));
  const invalid =
    !titles[current.area] ||
    current.extra ||
    (["reports", "settings"].includes(current.area) && current.id);
  const [title, subtitle] = titles[current.area] || [
    "Page not found",
    "Choose a workspace from the navigation.",
  ];
  const displayName =
    s.operations?.preferences?.name || user?.name || "Operations Admin";
  const nav = (mobile = false) => (
    <>
      <div className="op-brand-row">
        <a
          className="op-logo"
          href="/operations"
          onClick={(e) => {
            e.preventDefault();
            go("");
          }}
        >
          <BrandLogo
            compact={collapsed && !mobile}
            lightSrc="/assets/shopsure_logo_transparent_background.png"
            darkSrc={`${import.meta.env.BASE_URL}assets/shopsure-operations-dark.png`}
          />
        </a>
        {!mobile && (
          <button
            type="button"
            className="op-icon"
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            onClick={() => {
              setCollapsed(!collapsed);
              writeDemo("operations-nav-collapsed", !collapsed);
            }}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
          </button>
        )}
      </div>
      <nav
        aria-label={
          mobile ? "Mobile Operations navigation" : "Operations navigation"
        }
      >
        {navigation.map(([path, name, Icon]) => (
          <a
            key={name}
            href={`/operations${path ? "/" + path : ""}`}
            aria-current={current.area === path ? "page" : undefined}
            aria-label={name}
            title={collapsed && !mobile ? name : undefined}
            onClick={(e) => {
              e.preventDefault();
              go(path);
            }}
          >
            <Icon size={21} strokeWidth={1.65} />
            <span className="op-nav-text">{name}</span>
            {current.area === path && <ChevronRight size={15} />}
          </a>
        ))}
      </nav>
      <div className="op-sidebar-bottom">
        <a
          href="/operations/settings"
          className={current.area === "settings" ? "active" : ""}
          aria-label="Settings"
          onClick={(e) => {
            e.preventDefault();
            go("settings");
          }}
        >
          <SettingsIcon size={20} />
          <span className="op-nav-text">Settings</span>
        </a>
        <button
          className="op-profile"
          onClick={() => {
            setDrawer(false);
            setAccount(true);
          }}
        >
          <span className="op-avatar">
            {displayName
              .split(" ")
              .map((n) => n[0])
              .slice(0, 2)
              .join("")}
          </span>
          <span>
            <strong>{displayName}</strong>
            <small>Operations Admin</small>
          </span>
        </button>
      </div>
    </>
  );
  if (!allowed)
    return (
      <div className="op-access">
        <BrandLogo
          lightSrc="/assets/shopsure_logo_transparent_background.png"
          darkSrc={`${import.meta.env.BASE_URL}assets/shopsure-operations-dark.png`}
        />
        <span className="op-eyebrow">OPERATIONS WORKSPACE</span>
        <h1>
          {expired
            ? "Session expired"
            : user
              ? "Access restricted"
              : "Sign in to Operations"}
        </h1>
        <p>
          {expired
            ? "Your Operations session has ended. Sign in again to continue."
            : user
              ? "This workspace requires an active, provisioned Admin account."
              : "Your session is unavailable or has ended. Sign in with the approved Admin demo profile."}
        </p>
        <a className="op-button primary" href="/?operationsLogin=1">
          {user ? "Choose another demo profile" : "Sign in to ShopSure"}
        </a>
        <a className="op-text-button" href="/">
          Return to marketplace
        </a>
        <small>
          Demo access only. Production authentication requires a backend
          identity service.
        </small>
      </div>
    );
  if (!catalog.ready)
    return (
      <div className="op-access" role="status">
        <h1>Opening Operations</h1>
        <p>Loading shared commerce and logistics records…</p>
      </div>
    );
  const value = {
    s,
    catalog,
    user,
    operations,
    go,
    id: current.id,
    query: current.query,
    run,
    act,
    review,
    busy,
    cases,
    feedback,
    download,
  };
  return (
    <OperationsContext.Provider value={value}>
      <div
        className={`op-app ${s.operations?.preferences?.density === "Compact" ? "compact" : ""}`}
      >
        <a className="op-skip" href="#operations-main">
          Skip to content
        </a>
        <aside className={`op-sidebar ${collapsed ? "is-collapsed" : ""}`}>
          {nav()}
        </aside>
        <div className="op-workspace" ref={content}>
          <header className="op-header">
            <button
              className="op-icon op-menu"
              aria-label="Open navigation"
              onClick={() => setDrawer(true)}
            >
              <Menu size={22} />
            </button>
            <div className="op-page-heading">
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
            <div className="op-header-tools">
              <ThemeToggle className="op-icon" />
              <button
                className="op-global-search"
                onClick={() => setSearch(true)}
              >
                <Search size={19} />
                <span>Search orders, retailers, shipments…</span>
                <kbd>⌘ K</kbd>
              </button>
              <button
                className="op-icon op-mobile-search"
                aria-label="Search Operations"
                onClick={() => setSearch(true)}
              >
                <Search size={21} />
              </button>
              <button
                className="op-icon op-notification-bell"
                aria-label={`Notifications (${unread.length} unread)`}
                onClick={() => setNotifications(true)}
              >
                <Bell size={21} />
                {unread.length > 0 && <span />}
              </button>
              <button
                className="op-avatar"
                title="Open account menu"
                onClick={() => setAccount(true)}
              >
                <span aria-hidden="true">
                  {displayName
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")}
                </span>
                <span className="sr-only">Open account menu</span>
              </button>
            </div>
          </header>
          <main id="operations-main" className="op-main">
            <div className="op-context-line">
              <span>
                <span className="op-live-dot" />
                Harare–Gweru pilot · Shared demo records
              </span>
              <span>
                {new Intl.DateTimeFormat("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "Africa/Harare",
                }).format(Date.now())}
              </span>
            </div>
            {catalog.storageError && (
              <div role="alert" className="op-banner error">
                {catalog.storageError}
              </div>
            )}
            {invalid ? (
              <Empty title="Page not found">
                Choose a workspace from the navigation.
              </Empty>
            ) : current.area === "" ? (
              <Overview />
            ) : current.area === "orders" ? (
              <Orders />
            ) : current.area === "retailers" ? (
              <Retailers />
            ) : current.area === "shipments" ? (
              <Shipments />
            ) : current.area === "centres" ? (
              <Centres />
            ) : current.area === "invitations" ? (
              <Invitations key={location.pathname + location.search} />
            ) : current.area === "support" ? (
              <Support key={location.pathname + location.search} />
            ) : current.area === "reports" ? (
              <Reports />
            ) : (
              <Settings />
            )}
            <footer className="op-footer">
              <span>ShopSure Operations</span>
              <span>Pilot environment · Simulated services</span>
            </footer>
          </main>
        </div>
        {drawer && (
          <Modal title="Workspace navigation" onClose={() => setDrawer(false)}>
            <div className="op-drawer">{nav(true)}</div>
          </Modal>
        )}
        {search && (
          <SearchDialog
            s={s}
            operations={operations}
            cases={cases}
            go={go}
            onClose={() => setSearch(false)}
          />
        )}
        {notifications && (
          <Modal title="Notifications" onClose={() => setNotifications(false)}>
            <div className="op-page-actions">
              <span>{unread.length} unread</span>
              <button
                className="op-text-button"
                disabled={busy || !unread.length}
                onClick={() =>
                  act(
                    "read",
                    { ids: unread.map((n) => n.id) },
                    "Notifications marked as read",
                  )
                }
              >
                Mark all as read
              </button>
            </div>
            {noticeItems.length ? (
              noticeItems.map((n) => (
                <button
                  className={`op-notice ${s.operations?.read?.includes(n.id) ? "read" : ""}`}
                  key={n.id}
                  onClick={async () => {
                    await act("read", { ids: [n.id] }, "Notification read");
                    go(n.target);
                  }}
                >
                  <strong>{n.title}</strong>
                  <span>
                    {n.detail} · {date(n.at)}
                  </span>
                </button>
              ))
            ) : (
              <Empty title="No notifications" />
            )}
          </Modal>
        )}
        {account && (
          <Modal title="Operations account" onClose={() => setAccount(false)}>
            <h3>{displayName}</h3>
            <p className="op-muted">Active Admin demo profile</p>
            <div className="op-account-actions">
              <button className="op-button" onClick={() => go("settings")}>
                <SettingsIcon size={17} />
                Account settings
              </button>
              <a href="/" target="_blank" rel="noopener" className="op-button">
                Open marketplace
                <ArrowUpRight size={17} />
              </a>
              <button
                className="op-button danger"
                onClick={() => {
                  setAccount(false);
                  onLogout();
                }}
              >
                <LogOut size={17} />
                Sign out of ShopSure
              </button>
            </div>
          </Modal>
        )}
        {feedback && (
          <div
            className={`op-feedback ${feedback.error ? "error" : ""}`}
            role={feedback.error ? "alert" : "status"}
          >
            <span>{feedback.message}</span>
            <button
              aria-label="Dismiss message"
              onClick={() => setFeedback(null)}
            >
              <X size={17} />
            </button>
          </div>
        )}
      </div>
    </OperationsContext.Provider>
  );
}
function SearchDialog({ s, operations, cases, go, onClose }) {
  const [q, setQ] = useState(""),
    [active, setActive] = useState(0);
  const records = [
    ...s.orders.map((o) => ({
      title: o.id,
      subtitle: `Order · ${o.town}`,
      target: `orders/${o.id}`,
    })),
    ...operations.retailers.map((r) => ({
      title: r.name,
      subtitle: `Retailer · ${r.origin || r.id}`,
      target: `retailers/${r.id}`,
    })),
    ...s.shipments.map((sh) => ({
      title: sh.shipmentId,
      subtitle: `Shipment · ${sh.orderId}`,
      target: `shipments/${sh.shipmentId}`,
    })),
    ...s.pickupBatches.map((b) => ({
      title: b.batchId,
      subtitle: "Pickup batch",
      target: `shipments/${b.batchId}`,
    })),
    ...initializeCollectStorage(s).collectionCentres.map((c) => ({
      title: c.name,
      subtitle: `Collection centre · ${c.town}`,
      target: `centres/${c.centreId}`,
    })),
    ...cases.map((c) => ({
      title: c.title,
      subtitle: `Support · ${c.id}`,
      target: `support/${c.id}`,
    })),
  ];
  const results = records
    .filter(
      (r) =>
        !q ||
        `${r.title} ${r.subtitle}`.toLowerCase().includes(q.toLowerCase()),
    )
    .slice(0, 12);
  return (
    <Modal title="Search Operations" onClose={onClose}>
      <label className="op-search">
        <Search size={19} />
        <input
          autoFocus
          data-autofocus
          type="search"
          aria-label="Search all Operations records"
          placeholder="Order ID, business, shipment or case…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              setActive((i) =>
                Math.max(
                  0,
                  Math.min(
                    results.length - 1,
                    i + (e.key === "ArrowDown" ? 1 : -1),
                  ),
                ),
              );
            }
            if (e.key === "Enter" && results[active]) {
              e.preventDefault();
              go(results[active].target);
            }
          }}
          aria-controls="op-search-results"
          aria-activedescendant={
            results[active] ? `op-result-${active}` : undefined
          }
          role="combobox"
          aria-expanded="true"
          autoComplete="off"
        />
      </label>
      <div id="op-search-results" role="listbox" aria-label="Search results">
        {results.map((r, i) => (
          <button
            id={`op-result-${i}`}
            key={r.target}
            className={`op-search-result ${active === i ? "active" : ""}`}
            role="option"
            aria-selected={active === i}
            onClick={() => go(r.target)}
          >
            <span>
              <strong>{r.title}</strong>
              <small>{r.subtitle}</small>
            </span>
            <ArrowUpRight size={16} />
          </button>
        ))}
      </div>
      {!results.length && (
        <Empty title="No records found">
          Try a reference, town or business name.
        </Empty>
      )}
      <p className="op-footnote">
        ↑ ↓ to choose · Enter to open · Escape to close
      </p>
    </Modal>
  );
}
