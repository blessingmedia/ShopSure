import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  ChartNoAxesColumn,
  FileText,
  Home,
  Layers,
  LogOut,
  MapPin,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  Shirt,
  Store,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ThemeToggle, useTheme } from "../theme/ThemeProvider";
import { readWorkspaceSection } from "./workspace-section.js";
import logo from "./assets/workspace-logo.webp";
import compactLogo from "./assets/workspace-logo-compact.webp";
import controlLogo from "./assets/workspace-logo-control.webp";
import operationsLogo from "./assets/workspace-logo-operations.webp";
import "../operations/operations.css";
import "../operations/operations-refresh.css";
import "../control/control.css";
import "./workspace-shell.css";

const sections = {
  operator: [
    [
      "",
      "Overview",
      Home,
      "Operations overview",
      "Coordinate orders and fulfillment.",
    ],
    [
      "orders",
      "Orders",
      Package,
      "Orders",
      "Review orders and move them through fulfillment.",
    ],
    ["retailers", "Retailers", Store, "Retailers"],
    ["catalogue", "Sample catalogue", Package, "Sample catalogue"],
    [
      "outfit-editor",
      "Outfit editor",
      Shirt,
      "Outfit editor",
      "Curate the looks customers can shop in Trends.",
    ],
    ["demo-orders", "Demo orders", Package, "Demo orders"],
    [
      "shipments",
      "Shipments",
      Truck,
      "Shipments",
      "Follow packed orders through pickup.",
    ],
    ["centres", "Pickup Centres", MapPin, "Pickup centres"],
    [
      "reports",
      "Reports",
      ChartNoAxesColumn,
      "Operations reports",
      "Review the orders visible to your role.",
    ],
  ],
  control: [
    [
      "",
      "Platform Overview",
      Home,
      "Platform overview",
      "ShopSure platform governance",
    ],
    ["retailers", "Retailers", Store, "Retailers"],
    ["catalogue", "Sample catalogue", Package, "Sample catalogue"],
    ["roles", "Role assignments", Layers, "Role assignments"],
    ["health", "System health", Activity, "System health"],
    ["demo-orders", "Demo orders", Package, "Demo orders"],
    [
      "audit",
      "Audit Logs",
      FileText,
      "Audit logs",
      "Review recorded changes across ShopSure.",
    ],
  ],
};
const settings = [
  "settings",
  "Settings",
  Settings,
  "Workspace settings",
  "Manage your profile, session and appearance.",
];
const controlOrders = ["orders", "Orders", Package, "Orders"];
export const staffRoleLabels = {
  admin: "Administrator",
  superadmin: "Superadmin",
  retailer: "Retailer",
  pickup_operator: "Pickup operator",
  deliverer: "Courier",
};
export const canReadPartnerDirectories = (role) =>
  role === "admin" || role === "superadmin";

export function WorkspaceShell({
  workspace,
  title,
  role,
  pilotFulfilment,
  catalogue,
  trendsOutfitEditor,
  isolatedFixtures,
  onRefresh,
  onSignOut,
  busy,
  problem,
  children,
}) {
  const control = workspace === "control";
  const prefix = control ? "ct" : "op";
  const readSection = () =>
    readWorkspaceSection(window.location.pathname, workspace);
  const [section, setSection] = useState(readSection);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const mobileTriggerRef = useRef(null);
  const searchTriggerRef = useRef(null);
  const { resolvedTheme } = useTheme();
  const available = (
    control && pilotFulfilment
      ? [sections.control[0], controlOrders, ...sections.control.slice(1)]
      : sections[workspace]
  ).flatMap((entry) => {
    const [path, , icon] = entry;
    if (path === "demo-orders")
      return isolatedFixtures &&
        (role === "pickup_operator" || canReadPartnerDirectories(role))
        ? [entry]
        : [];
    if (path === "outfit-editor")
      return role === "admin" && trendsOutfitEditor ? [entry] : [];
    if (path === "catalogue") {
      if (!canReadPartnerDirectories(role) || (!catalogue && !isolatedFixtures))
        return [];
      return catalogue ? [[path, "Catalogue", icon, "Catalogue"]] : [entry];
    }
    return ["retailers", "centres"].includes(path) &&
      !canReadPartnerDirectories(role)
      ? []
      : [entry];
  });
  const active = [...available, settings].find(([path]) => path === section);
  const [, , , heading, description] = active ?? [
    "",
    "",
    null,
    "Page not found",
  ];
  const label = staffRoleLabels[role] ?? "Staff workspace";
  const searchResults = [...available, settings].filter(([, text]) =>
    text.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    function changed() {
      setSection(readWorkspaceSection(window.location.pathname, workspace));
      setMobileOpen(false);
      setSearchOpen(false);
      document.getElementById("staff-main")?.scrollTo(0, 0);
    }
    window.addEventListener("popstate", changed);
    return () => window.removeEventListener("popstate", changed);
  }, [workspace]);

  function go(event, path) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    if (readSection() !== path) window.history.pushState(null, "", `/${path}`);
    setSection(path);
    setMobileOpen(false);
    setSearchOpen(false);
    document.getElementById("staff-main")?.scrollTo(0, 0);
  }

  function link([path, text, Icon]) {
    return (
      <a
        key={path}
        href={`/${path}`}
        aria-current={section === path ? "page" : undefined}
        title={text}
        aria-label={text}
        onClick={(event) => go(event, path)}
      >
        <Icon size={19} aria-hidden="true" />
        <span className={`${prefix}-nav-text`}>{text}</span>
        {control && section === path && (
          <i className="ct-active-indicator" aria-hidden="true" />
        )}
      </a>
    );
  }

  function rail(mobile = false) {
    const image =
      collapsed && !mobile
        ? compactLogo
        : resolvedTheme === "dark"
          ? control
            ? controlLogo
            : operationsLogo
          : logo;
    return (
      <>
        <div className={`${prefix}-brand-row`}>
          <a
            href="/"
            className={`${prefix}-logo`}
            onClick={(event) => go(event, "")}
          >
            <img src={image} alt={title} className="ss-brand-logo" />
          </a>
          {!mobile && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-expanded={!collapsed}
              aria-label={
                collapsed ? "Expand navigation" : "Collapse navigation"
              }
              onClick={() => setCollapsed(!collapsed)}
            >
              {collapsed ? (
                <PanelLeftOpen aria-hidden="true" />
              ) : (
                <PanelLeftClose aria-hidden="true" />
              )}
            </Button>
          )}
        </div>
        <nav
          aria-label={
            mobile ? "Mobile workspace navigation" : "Workspace navigation"
          }
        >
          {available.map(link)}
        </nav>
        <div className={`${prefix}-sidebar-bottom staff-sidebar-bottom`}>
          {link(settings)}
          <div className={`${prefix}-profile staff-rail-account`}>
            <span className={`${prefix}-avatar`} aria-hidden="true">
              {label
                .split(" ")
                .map((part) => part[0])
                .join("")}
            </span>
            <span>
              <strong>{label}</strong>
              <small>{title}</small>
            </span>
          </div>
        </div>
      </>
    );
  }

  return (
    <div
      className={`${prefix}-app staff-shell ${control && collapsed ? "ct-collapsed" : ""}`}
    >
      <a className={`${prefix}-skip`} href="#staff-main">
        Skip to content
      </a>
      <aside
        className={`${prefix}-sidebar ${!control && collapsed ? "is-collapsed" : ""}`}
      >
        {rail()}
      </aside>
      <div className={`${prefix}-workspace`}>
        <header className={`${prefix}-header`}>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Open navigation"
            className={control ? "ct-mobile-menu" : "op-menu"}
            onClick={(event) => {
              mobileTriggerRef.current = event.currentTarget;
              setMobileOpen(true);
            }}
          >
            <Menu aria-hidden="true" />
          </Button>
          <div className={control ? "ct-heading" : "op-page-heading"}>
            <h1>{heading}</h1>
            <p>{description}</p>
          </div>
          <div className={`${prefix}-header-tools staff-shell-tools`}>
            <ThemeToggle />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="staff-shell-search"
              aria-label="Find a workspace section"
              onClick={(event) => {
                searchTriggerRef.current = event.currentTarget;
                setQuery("");
                setSearchOpen(true);
              }}
            >
              <Search aria-hidden="true" />
              <span>Search workspace</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Refresh workspace"
              onClick={onRefresh}
            >
              <RefreshCw aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={onSignOut}
            >
              <LogOut aria-hidden="true" /> <span>Sign out</span>
            </Button>
          </div>
        </header>
        <main
          id="staff-main"
          className={
            control ? "ct-content staff-content" : "op-main staff-content"
          }
        >
          {problem && <p role="alert">{problem}</p>}
          {children(active ? section : null, heading, go)}
        </main>
      </div>
      {/* Removing the dialog on close releases focus even if an exit animation is suspended. */}
      {mobileOpen && (
        <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
          <DialogContent
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              mobileTriggerRef.current?.focus();
            }}
          >
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>Choose a workspace section.</DialogDescription>
            </DialogHeader>
            <div className={`${prefix}-drawer staff-mobile-rail`}>
              {rail(true)}
            </div>
          </DialogContent>
        </Dialog>
      )}
      {searchOpen && (
        <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
          <DialogContent
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              searchTriggerRef.current?.focus();
            }}
          >
            <DialogHeader>
              <DialogTitle>Find a workspace section</DialogTitle>
              <DialogDescription>
                Open a page in this workspace.
              </DialogDescription>
            </DialogHeader>
            <Input
              type="search"
              aria-label="Search sections"
              placeholder="Search sections"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <nav
              className={`${prefix}-drawer staff-search-results`}
              aria-label="Search results"
            >
              {searchResults.length ? (
                searchResults.map(link)
              ) : (
                <p>No matching sections.</p>
              )}
            </nav>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
