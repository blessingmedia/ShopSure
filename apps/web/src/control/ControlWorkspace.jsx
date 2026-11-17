import BrandLogo from "../components/BrandLogo";
// Real clocks enforce session expiry, audit export cleanup and display preferences; feedback follows the existing single-message Operations pattern.
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Home,
  Users,
  Layers,
  Settings2,
  FileText,
  Activity,
  ShieldCheck,
  Settings as SettingsIcon,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  LogOut,
  X,
  ArrowUpRight,
} from "lucide-react";
import { useCatalog } from "../studio/CatalogProvider";
import { readDemo, writeDemo } from "../domain/commerce";
import { accounts, isOwner, auditEvents } from "./domain";
import { refreshMonitoring, services } from "./monitoring";
import { ControlContext } from "./ControlContext";
import { Button, Input, Status, Avatar, Empty } from "./ControlUI";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../components/ui/dialog";
import { Skeleton } from "../components/ui/skeleton";
import { ThemeToggle } from "../theme/ThemeProvider";
import { csv } from "../operations/domain";
import { Administrators, Roles, Reviews } from "./AccessPages";
import {
  Overview,
  Configuration,
  AuditLogs,
  Health,
  Settings,
} from "./GovernancePages";
import "./control.css";
const navigation = [
  ["", "Platform Overview", Home],
  ["administrators", "Administrators", Users],
  ["roles", "Roles & Permissions", Layers],
  ["configuration", "Configuration", Settings2],
  ["audit", "Audit Logs", FileText],
  ["health", "System Health", Activity],
  ["reviews", "Access Reviews", ShieldCheck],
];
const headings = {
  "": ["Platform overview", "ShopSure platform governance"],
  administrators: [
    "Administrators",
    "Manage trusted people and their platform access.",
  ],
  roles: ["Roles & permissions", "Review privileged access across ShopSure."],
  configuration: [
    "Platform configuration",
    "Manage approved policies across ShopSure.",
  ],
  audit: ["Audit logs", "Review important changes across the platform."],
  health: ["System health", "Monitor available signals and connection status."],
  reviews: ["Access reviews", "Make sure staff access remains appropriate."],
  settings: ["Settings", "Manage your workspace and account preferences."],
};
const pages = {
  "": Overview,
  administrators: Administrators,
  roles: Roles,
  configuration: Configuration,
  audit: AuditLogs,
  health: Health,
  reviews: Reviews,
  settings: Settings,
};
const readRoute = () => ({
  area: window.location.pathname
    .replace(/^\/control\/?/, "")
    .replace(/\/$/, ""),
  query: new URLSearchParams(window.location.search),
});
export default function ControlWorkspace({ user, operations, onLogout }) {
  const catalog = useCatalog(),
    s = catalog.smartState,
    [route, setRoute] = useState(readRoute),
    [collapsed, setCollapsed] = useState(() =>
      readDemo("control-collapsed", matchMedia("(max-width:1023px)").matches),
    ),
    [drawer, setDrawer] = useState(false),
    [overlay, setOverlay] = useState(null),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(null),
    [monitor, setMonitor] = useState({
      fixture: false,
      services: services.map(([name, description]) => ({
        id: name,
        name,
        description,
        status: "Monitoring not connected",
      })),
      incidents: [],
      connections: [],
      checkedAt: null,
    });
  const main = useRef(null),
    lock = useRef(false),
    timer = useRef(null),
    [, refreshExpiry] = useState(0);
  const refreshMonitor = useCallback(async (fixture) => {
    const next = await refreshMonitoring({ fixture });
    setMonitor(next);
  }, []);
  useEffect(() => {
    const media = matchMedia("(max-width:1023px)");
    const sync = () =>
      setCollapsed(readDemo("control-collapsed", media.matches));
    media.addEventListener("change", sync);
    sync();
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    refreshMonitor(false);
    return () => clearTimeout(timer.current);
  }, [refreshMonitor]);
  useEffect(() => {
    if (user?.expiresAt == null) return;
    const id = setTimeout(
      () => refreshExpiry((n) => n + 1),
      Math.max(0, user.expiresAt - Date.now() + 1),
    );
    return () => clearTimeout(id);
  }, [user?.expiresAt]);
  const go = useCallback((path) => {
    window.history.pushState({}, "", `/control${path ? "/" + path : ""}`);
    setRoute(readRoute());
    setDrawer(false);
    setOverlay(null);
    main.current?.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    const pop = () => {
      setRoute(readRoute());
      setDrawer(false);
    };
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOverlay("search");
      }
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const act = async (action, input) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setNotice(null);
    clearTimeout(timer.current);
    try {
      await catalog.controlAction(user, action, input);
      setNotice({
        message: "Saved. The shared workspace and audit log are updated.",
        error: false,
      });
      timer.current = setTimeout(() => setNotice(null), 8000);
      return true;
    } catch (e) {
      setNotice({
        message: e.message || "Unable to save. Try again.",
        error: true,
      });
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const people = accounts(s, operations),
    prefs = s.control?.preferences?.[user?.id] || {},
    name = prefs.name || user?.name || "Platform owner";
  const date = (at) =>
    !Number.isFinite(at)
      ? "Not recorded"
      : prefs.dateFormat === "iso"
        ? new Intl.DateTimeFormat("en-CA", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            timeZone: prefs.timezone || "Africa/Harare",
          }).format(at)
        : new Intl.DateTimeFormat("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: prefs.timezone || "Africa/Harare",
          }).format(at);
  const download = (filename, rows) => {
    const blob = new Blob([csv(rows, Object.keys(rows[0] || {}))], {
        type: "text/csv;charset=utf-8;",
      }),
      url = URL.createObjectURL(blob),
      anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const feedback = { ...notice, clear: () => setNotice(null) },
    value = {
      s,
      user,
      people,
      legacy: operations,
      query: route.query,
      go,
      act,
      busy,
      feedback,
      date,
      download,
      monitor,
      refreshMonitor,
      onLogout,
    };
  if (!user || !isOwner(s, user))
    return (
      <div className="ct-access">
        <BrandLogo
          lightSrc="/assets/shopsure_logo_transparent_background.png"
          darkSrc={`${import.meta.env.BASE_URL}assets/shopsure-control-dark.png`}
        />
        <ShieldCheck size={32} />
        <h1>{user ? "Access restricted" : "Sign in to Control"}</h1>
        <p>
          ShopSure Control requires an active, provisioned Superadmin session.
          Admin and customer access do not grant this workspace.
        </p>
        <a href="/?controlLogin=1">Choose an authorized demo profile</a>
        <a href="/">Return to marketplace</a>
      </div>
    );
  const Page = pages[route.area],
    heading = headings[route.area] || [
      "Page not found",
      "Choose a workspace page to continue.",
    ];
  const notifications = [
    ...(s.control?.reviews || [])
      .filter(
        (r) =>
          prefs.securityAlerts !== false &&
          ["Pending", "Change requested"].includes(r.status),
      )
      .map((r) => ({
        id: r.id,
        title: "Access review awaiting action",
        detail: `Due ${date(r.dueAt)}`,
        path: "reviews",
      })),
    ...(s.control?.roleRequests || [])
      .filter((r) => prefs.adminActivity !== false && r.status === "Pending")
      .map((r) => ({
        id: r.id,
        title: "Privileged role change pending",
        detail: people.find((p) => p.id === r.accountId)?.name || r.accountId,
        path: "roles",
      })),
    ...(s.operations?.invitations || [])
      .filter(
        (i) =>
          prefs.adminActivity !== false &&
          i.role === "admin" &&
          i.status === "Pending",
      )
      .map((i) => ({
        id: i.id,
        title: "Administrator invitation pending",
        detail: i.name,
        path: "administrators",
      })),
    ...(prefs.platformUpdates &&
    s.control?.configuration?.values?.platformUpdates
      ? (s.control?.audit || [])
          .filter((e) => e.action === "configuration")
          .slice(0, 3)
          .map((e) => ({
            id: e.id,
            title: "Platform configuration updated",
            detail: date(e.at),
            path: `audit?event=${e.id}`,
          }))
      : []),
  ];
  const rail = (mobile = false) => (
    <>
      <div className="ct-brand-row">
        <a
          className="ct-logo"
          href="/control"
          onClick={(e) => {
            e.preventDefault();
            go("");
          }}
        >
          <BrandLogo
            compact={collapsed && !mobile}
            lightSrc="/assets/shopsure_logo_transparent_background.png"
            darkSrc={`${import.meta.env.BASE_URL}assets/shopsure-control-dark.png`}
          />
        </a>
        {!mobile && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            onClick={() => {
              setCollapsed(!collapsed);
              writeDemo("control-collapsed", !collapsed);
            }}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} />
            ) : (
              <PanelLeftClose size={17} />
            )}
          </Button>
        )}
      </div>
      <div className="ct-workspace-label">
        <ShieldCheck size={26} />
        <span>
          <strong>ShopSure Control</strong>
          <small>Superadmin workspace</small>
        </span>
      </div>
      <nav
        aria-label={mobile ? "Mobile Control navigation" : "Control navigation"}
      >
        {navigation.map(([path, label, Icon]) => (
          <a
            key={path}
            href={`/control${path ? "/" + path : ""}`}
            title={label}
            aria-label={label}
            aria-current={route.area === path ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault();
              go(path);
            }}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
            {route.area === path && (
              <i className="ct-active-indicator" aria-hidden="true" />
            )}
          </a>
        ))}
      </nav>
      <div className="ct-sidebar-bottom">
        <a
          href="/control/settings"
          aria-label="Settings"
          title="Settings"
          aria-current={route.area === "settings" ? "page" : undefined}
          onClick={(e) => {
            e.preventDefault();
            go("settings");
          }}
        >
          <SettingsIcon size={20} />
          <span>Settings</span>
        </a>
        <button
          type="button"
          className="ct-profile"
          title="Open account menu"
          onClick={() => setOverlay("account")}
        >
          <Avatar name={name} />
          <span>
            <strong>{name}</strong>
            <small>Superadmin · ShopSure Control</small>
          </span>
        </button>
      </div>
    </>
  );
  const searchResults = [
    ...navigation.map(([path, label]) => ({
      id: path,
      title: label,
      detail: "Workspace page",
      path,
    })),
    ...people
      .filter((p) => ["admin", "superadmin"].includes(p.role))
      .map((p) => ({
        id: p.id,
        title: p.name,
        detail: `${p.role} · ${p.scope}`,
        path: `administrators?account=${p.id}`,
      })),
    ...auditEvents(s)
      .slice(0, 30)
      .map((e) => ({
        id: e.id,
        title: e.action,
        detail: date(e.at),
        path: `audit?event=${e.id}`,
      })),
  ]
    .filter((r) =>
      `${r.title} ${r.detail}`.toLowerCase().includes(search.toLowerCase()),
    )
    .slice(0, 12);
  return (
    <ControlContext.Provider value={value}>
      <div className={`ct-app ${collapsed ? "ct-collapsed" : ""}`}>
        <a className="ct-skip" href="#control-main">
          Skip to content
        </a>
        <aside className="ct-sidebar">{rail()}</aside>
        <div className="ct-workspace">
          <header className="ct-header">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="ct-mobile-menu"
              aria-label="Open navigation"
              onClick={() => setDrawer(true)}
            >
              <Menu size={19} />
            </Button>
            <div className="ct-heading">
              <h1>{heading[0]}</h1>
              <p>{heading[1]}</p>
            </div>
            <div className="ct-header-tools">
              <Button
                type="button"
                variant="outline"
                className="ct-global-search"
                aria-label="Search platform, administrators… ⌘ K"
                onClick={() => setOverlay("search")}
              >
                <Search size={17} />
                <span>Search platform, administrators…</span>
                <kbd>⌘ K</kbd>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Notifications"
                onClick={() => setOverlay("notifications")}
              >
                <Bell size={19} />
                {notifications.length > 0 && (
                  <i className="ct-notification-dot" />
                )}
              </Button>
              <ThemeToggle />
              <button
                className="ct-header-profile"
                type="button"
                aria-label={`${name
                  .split(" ")
                  .slice(0, 2)
                  .map((x) => x[0])
                  .join("")
                  .toUpperCase()} Open account menu`}
                onClick={() => setOverlay("account")}
              >
                <Avatar name={name} />
              </button>
            </div>
          </header>
          <main
            id="control-main"
            tabIndex={-1}
            ref={main}
            className="ct-content"
          >
            {catalog.storageError && (
              <div className="ct-error" role="alert">
                {catalog.storageError}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => location.reload()}
                >
                  Retry loading
                </Button>
              </div>
            )}
            {!catalog.ready ? (
              <div
                aria-label="Loading Control records"
                role="status"
                className="ct-loading"
              >
                <Skeleton className="ct-skeleton-line" />
                <Skeleton className="ct-skeleton-panel" />
                <Skeleton className="ct-skeleton-panel" />
              </div>
            ) : Page ? (
              <Page key={`${route.area}-${route.query.toString()}`} />
            ) : (
              <Empty
                title="Page not found"
                action={
                  <Button type="button" onClick={() => go("")}>
                    Open platform overview
                  </Button>
                }
              />
            )}
            <footer className="ct-footer">
              ShopSure Control{" "}
              <span>
                Shared demo records · Production identity and monitoring pending
              </span>
            </footer>
          </main>
        </div>
        {notice && (
          <div
            className={`ct-feedback ${notice.error ? "error" : ""}`}
            role={notice.error ? "alert" : "status"}
          >
            <span>{notice.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setNotice(null)}
            >
              <X size={18} />
            </button>
          </div>
        )}
        {drawer && (
          <Dialog open onOpenChange={setDrawer}>
            <DialogContent className="ct-drawer">
              <DialogHeader className="sr-only">
                <DialogTitle>Control navigation</DialogTitle>
                <DialogDescription>
                  Navigate the Superadmin workspace.
                </DialogDescription>
              </DialogHeader>
              {rail(true)}
            </DialogContent>
          </Dialog>
        )}
        {overlay && (
          <Dialog
            open
            onOpenChange={(open) => {
              if (!open) setOverlay(null);
            }}
          >
            <DialogContent className="ct-layer">
              <DialogHeader>
                <DialogTitle>
                  {overlay === "search"
                    ? "Search Control"
                    : overlay === "notifications"
                      ? "Notifications"
                      : "Your account"}
                </DialogTitle>
                <DialogDescription>
                  {overlay === "search"
                    ? "Find workspace pages, people and audit events."
                    : overlay === "notifications"
                      ? "Open governance work requiring attention."
                      : "Your provisioned demo workspace."}
                </DialogDescription>
              </DialogHeader>
              {overlay === "search" ? (
                <>
                  <Input
                    aria-label="Search platform records"
                    autoFocus
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search pages, accounts, audit events…"
                  />
                  <div className="ct-overlay-results">
                    {searchResults.length ? (
                      searchResults.map((r) => (
                        <button
                          type="button"
                          key={`${r.path}-${r.id}`}
                          onClick={() => go(r.path)}
                        >
                          <strong>{r.title}</strong>
                          <small>{r.detail}</small>
                        </button>
                      ))
                    ) : (
                      <Empty
                        title="No results"
                        action={
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setSearch("")}
                          >
                            Clear search
                          </Button>
                        }
                      />
                    )}
                  </div>
                </>
              ) : overlay === "notifications" ? (
                <div className="ct-overlay-results">
                  {notifications.length ? (
                    notifications.map((n) => (
                      <button
                        type="button"
                        key={n.id}
                        onClick={() => go(n.path)}
                      >
                        <strong>{n.title}</strong>
                        <small>{n.detail}</small>
                      </button>
                    ))
                  ) : (
                    <p>No open governance notifications.</p>
                  )}
                </div>
              ) : (
                <>
                  <div className="ct-person">
                    <Avatar name={name} />
                    <div>
                      <strong>{name}</strong>
                      <p>Superadmin</p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => go("settings")}
                  >
                    Open settings
                  </Button>
                  <Button type="button" variant="outline" onClick={onLogout}>
                    <LogOut size={17} />
                    Sign out
                  </Button>
                  <a href="/" target="_blank" rel="noopener noreferrer">
                    Open marketplace <ArrowUpRight size={14} />
                  </a>
                </>
              )}
            </DialogContent>
          </Dialog>
        )}
      </div>
    </ControlContext.Provider>
  );
}
