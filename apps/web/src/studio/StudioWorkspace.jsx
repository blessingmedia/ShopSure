import BrandLogo from "../components/BrandLogo";
import React, { useState, useRef, useLayoutEffect, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Home,
  Box,
  ClipboardList,
  BarChart3,
  Store as StoreIcon,
  Bell,
  ChevronDown,
  Check,
  ArrowRight,
  ShoppingBag,
  Settings,
  LogOut,
  Eye,
  Archive,
  Edit,
  CheckCheck,
} from "lucide-react";
import { ASSET } from "../data/catalog";
import { readDemo, writeDemo } from "../domain/commerce";
import ProductScreen from "../screens/ProductScreen";
import { SizeGuide } from "../components/VariantSheet";
import { useCatalog } from "./CatalogProvider";
import { canEnterStudio } from "./domain";
import {
  Dialog,
  StudioImage,
  EmptyState,
  PrimaryButton,
} from "./components/StudioUI";
import Overview from "./pages/Overview";
import Products from "./pages/Products";
import ProductEditor from "./pages/ProductEditor";
import Orders from "./pages/Orders";
import Insights from "./pages/Insights";
import Store from "./pages/Store";
import StoreSettings from "./pages/StoreSettings";
import Collections from "./pages/Collections";
import PublicStore from "./pages/PublicStore";
import "./studio.css";
const tabs = [
  { id: "Overview", Icon: Home },
  { id: "Products", Icon: Box },
  { id: "Orders", Icon: ClipboardList },
  { id: "Insights", Icon: BarChart3 },
  { id: "Store", Icon: StoreIcon },
];
export default function StudioWorkspace({
  user,
  route,
  orders,
  operations,
  onNavigate,
  onShopping,
  onLogout,
  onNotify,
  onTransition,
  onOpen,
  onAdd,
  onFavorite,
  favorites,
}) {
  const [previewGuide, setPreviewGuide] = useState(false);
  const catalog = useCatalog(),
    {
      allProducts,
      stores,
      collections,
      notifications,
      ready,
      storageError,
      saveProduct,
      markRead,
    } = catalog;
  const [overlay, setOverlay] = useState(null),
    [settings, setSettings] = useState(null),
    [preview, setPreview] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [readOrders, setReadOrders] = useState(() =>
    readDemo("studio-order-notifications", []),
  );
  const scroll = useRef(null),
    positions = useRef({}),
    tab = tabs.some((t) => t.id === route.tab) ? route.tab : "Overview",
    key = [
      tab,
      route.view,
      route.productId,
      route.orderId,
      route.filter,
      route.batchId,
    ].join(":");
  useLayoutEffect(() => {
    const node = scroll.current;
    if (node) node.scrollTop = positions.current[key] || 0;
    return () => {
      if (node) positions.current[key] = node.scrollTop;
    };
  }, [key]);
  useEffect(() => {
    setOverlay(null);
    setSettings(null);
    setError("");
  }, [key]);
  if (!canEnterStudio(user, operations.retailers))
    return (
      <div className="studio-theme">
        <EmptyState
          title="Studio access unavailable"
          description="An approved, assigned retailer demo profile is required."
          action={
            <button className="studio-primary" onClick={onShopping}>
              Return to Shopping
            </button>
          }
        />
      </div>
    );
  const store = stores[user.sellerId],
    owned = allProducts.filter((p) => p.sellerId === user.sellerId),
    ownedCollections = collections.filter((c) => c.sellerId === user.sellerId),
    assigned = orders.filter((o) =>
      o.lines.some((l) => l.sellerId === user.sellerId),
    );
  if (!store)
    return (
      <div className="studio-theme">
        <EmptyState
          title="Store setup required"
          description="This approved retailer does not yet have a configured storefront."
          action={
            <button className="studio-primary" onClick={onShopping}>
              Return to Shopping
            </button>
          }
        />
      </div>
    );
  const go = (next) => {
    setOverlay(null);
    setSettings(null);
    onNavigate(next);
  };
  const edit = (product, stockOnly = false) =>
    go({
      tab: "Products",
      view: "editor",
      stockOnly,
      ...(product ? { productId: product.id } : {}),
    });
  const openOrder = (order) => go({ tab: "Orders", orderId: order.id });
  const orderNotifications = assigned
    .filter(
      (o) =>
        !o.studioFixture || o.fulfillment?.[user.sellerId]?.status === "New",
    )
    .map((o) => ({
      id: "order-" + o.id,
      title: "Assigned order " + o.id.replace("SS-STUDIO-", "SS-"),
      body: "Review the assigned variants and confirm stock availability.",
      at: o.createdAt,
      read: readOrders.includes(o.id),
      orderId: o.id,
      route: { tab: "Orders", orderId: o.id },
    }));
  const notices = [
      ...notifications.filter((n) => n.sellerId === user.sellerId),
      ...orderNotifications,
    ].sort((a, b) => b.at - a.at),
    unread = notices.filter((n) => !n.read).length;
  const readNotice = async (n) => {
    if (n.orderId) {
      const next = [...new Set([...readOrders, n.orderId])];
      setReadOrders(next);
      writeDemo("studio-order-notifications", next);
    } else await markRead(n.id);
  };
  const menu = (p, event) => {
    setError("");
    setOverlay({ type: "product", product: p, anchor: event.currentTarget });
  };
  return (
    <div className="studio-theme" data-workspace="studio">
      <header className="studio-header">
        <div className="studio-brand">
          <BrandLogo lightSrc="/assets/courier/shopsure-wordmark.webp" />
          <span>Studio</span>
        </div>
        <button
          className="studio-icon-button"
          aria-label={`Studio notifications${unread ? `, ${unread} unread` : ""}`}
          onClick={() => setOverlay({ type: "notifications" })}
        >
          <Bell size={22} />
          {unread > 0 && <span className="studio-unread">{unread}</span>}
        </button>
        <button
          className="studio-profile-trigger"
          aria-label="Retailer profile menu"
          aria-haspopup="dialog"
          aria-expanded={overlay?.type === "profile"}
          onClick={(e) =>
            setOverlay({
              type: "profile",
              anchor: e.currentTarget,
            })
          }
        >
          <StudioImage
            image={store.logo || "studio-pleated-dress.webp"}
            alt="Retailer avatar"
          />
          <ChevronDown size={16} />
        </button>
      </header>
      <div className="studio-scroll" ref={scroll} data-studio-scroll>
        {storageError && (
          <p role="alert" className="studio-error">
            {storageError}
          </p>
        )}
        {!ready ? (
          <p role="status" className="studio-demo-caption">
            Restoring your saved Studio…
          </p>
        ) : (
          <>
            {tab === "Overview" && (
              <Overview
                store={store}
                products={owned}
                orders={assigned}
                onNavigate={go}
                onEdit={edit}
                onMenu={menu}
                onOrder={openOrder}
              />
            )}
            {tab === "Products" &&
              (route.view === "editor" ? (
                <ProductEditor
                  key={route.productId || "new"}
                  product={owned.find((p) => p.id === route.productId)}
                  user={user}
                  onBack={() => go({ tab: "Products" })}
                  onSaved={(p) => {
                    onNotify(`${p.name} saved · ${p.status}`);
                    go({
                      tab: "Products",
                      filter: p.status === "Draft" ? "Drafts" : p.status,
                    });
                  }}
                  stockOnly={route.stockOnly}
                  onPreview={setPreview}
                />
              ) : (
                <Products
                  products={owned}
                  route={route}
                  onEdit={edit}
                  onMenu={menu}
                />
              ))}
            {tab === "Orders" && (
              <Orders
                orders={assigned}
                products={allProducts}
                user={user}
                route={route}
                onNavigate={go}
                onTransition={onTransition}
              />
            )}
            {tab === "Insights" && (
              <Insights
                orders={orders}
                products={owned}
                user={user}
                onEdit={edit}
                onNavigate={go}
              />
            )}
            {tab === "Store" &&
              (route.view === "collections" ? (
                <Collections
                  collections={ownedCollections}
                  products={owned}
                  user={user}
                  onNavigate={go}
                  onNotify={onNotify}
                />
              ) : route.view === "public" ? (
                <PublicStore
                  store={store}
                  products={owned}
                  collections={ownedCollections}
                  collectionId={route.collectionId}
                  onNavigate={go}
                  onOpen={onOpen}
                  onAdd={onAdd}
                  onFavorite={onFavorite}
                  favorites={favorites}
                />
              ) : (
                <Store
                  store={store}
                  products={owned}
                  collections={ownedCollections}
                  onSettings={setSettings}
                  onNavigate={go}
                />
              ))}
          </>
        )}
      </div>
      <nav className="studio-bottom-nav" aria-label="Studio navigation">
        {tabs.map(({ id, Icon }) => (
          <button
            key={id}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => go({ tab: id })}
          >
            {tab === id && (
              <motion.span
                layoutId="studio-active-tab"
                transition={{ duration: 0.18 }}
              />
            )}
            <Icon strokeWidth={tab === id ? 2.4 : 1.8} />
            <span>{id}</span>
          </button>
        ))}
      </nav>
      {overlay?.type === "profile" && (
        <Dialog
          title={store.name}
          className="studio-menu"
          anchor={overlay.anchor}
          onClose={() => setOverlay(null)}
        >
          <div className="studio-profile-identity">
            <p>Retailer account</p>
          </div>
          <button
            className="studio-menu-item current"
            onClick={() => setOverlay(null)}
          >
            <StoreIcon size={19} />
            <span>
              <strong>ShopSure Studio</strong>
              <small>Current workspace</small>
            </span>
            <Check size={17} />
          </button>
          <button className="studio-menu-item" onClick={onShopping}>
            <ShoppingBag size={19} />
            <span>
              <strong>Switch to Shopping</strong>
              <small>Browse ShopSure as a customer</small>
            </span>
            <ArrowRight size={17} />
          </button>
          <div className="studio-menu-divider" />
          <button
            className="studio-menu-item"
            onClick={() => {
              setOverlay(null);
              setSettings("account");
            }}
          >
            <Settings size={18} />
            <span>Account settings</span>
          </button>
          <button className="studio-menu-item" onClick={onLogout}>
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
        </Dialog>
      )}
      {overlay?.type === "product" && (
        <Dialog
          title={overlay.product.name}
          className="studio-menu"
          anchor={overlay.anchor}
          onClose={() => setOverlay(null)}
        >
          <button
            className="studio-menu-item"
            onClick={() => edit(overlay.product)}
          >
            <Edit size={18} />
            <span>Edit product & inventory</span>
          </button>
          <button
            className="studio-menu-item"
            onClick={() => {
              setPreview(overlay.product);
              setOverlay(null);
            }}
          >
            <Eye size={18} />
            <span>Customer preview</span>
          </button>
          <button
            className="studio-menu-item"
            onClick={() =>
              setOverlay({ type: "archive", product: overlay.product })
            }
          >
            <Archive size={18} />
            <span>
              {overlay.product.status === "Archived"
                ? "Restore as draft"
                : "Archive product"}
            </span>
          </button>
        </Dialog>
      )}
      {overlay?.type === "archive" && (
        <Dialog
          title={
            overlay.product.status === "Archived"
              ? "Restore this listing?"
              : "Archive this listing?"
          }
          onClose={() => setOverlay(null)}
        >
          <p className="studio-review-facts">
            {overlay.product.status === "Archived"
              ? "Restore privately as a draft. ShopSure review is required before publishing."
              : "This removes the listing from public discovery. Existing order records remain intact, and you can restore it as a draft."}
          </p>
          {error && (
            <p role="alert" className="studio-error">
              {error}
            </p>
          )}
          <PrimaryButton
            icon={Archive}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await saveProduct(
                  user,
                  overlay.product,
                  overlay.product.status === "Archived" ? "Draft" : "Archived",
                );
                setOverlay(null);
                onNotify("Listing updated");
              } catch (e) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Confirm{" "}
            {overlay.product.status === "Archived" ? "restore" : "archive"}
          </PrimaryButton>
        </Dialog>
      )}
      {overlay?.type === "notifications" && (
        <Dialog title="Studio notifications" onClose={() => setOverlay(null)}>
          <button
            className="studio-text-link"
            onClick={async () => {
              try {
                await markRead();
                const ids = orderNotifications.map((n) => n.orderId);
                setReadOrders(ids);
                writeDemo("studio-order-notifications", ids);
              } catch (e) {
                onNotify(e.message);
              }
            }}
          >
            <CheckCheck size={17} />
            Mark all as read
          </button>
          {notices.length ? (
            notices.map((n) => (
              <div
                key={n.id}
                className={`studio-notification ${n.read ? "" : "unread"}`}
              >
                <button
                  onClick={async () => {
                    try {
                      await readNotice(n);
                      go(
                        n.route.productId
                          ? { ...n.route, view: "editor" }
                          : n.route,
                      );
                    } catch (e) {
                      onNotify(e.message);
                    }
                  }}
                >
                  <strong>{n.title}</strong>
                  <p>{n.body}</p>
                  <small>
                    {new Date(n.at).toLocaleDateString("en-GB", {
                      timeZone: "Africa/Harare",
                    })}
                  </small>
                </button>
                {!n.read && (
                  <button
                    className="studio-icon-button"
                    aria-label={`Mark ${n.title} as read`}
                    onClick={() =>
                      readNotice(n).catch((e) => onNotify(e.message))
                    }
                  >
                    <Check size={17} />
                  </button>
                )}
              </div>
            ))
          ) : (
            <EmptyState
              title="You’re up to date"
              description="New order, review and stock events will appear here."
            />
          )}
        </Dialog>
      )}
      {settings && (
        <StoreSettings
          key={settings}
          type={settings}
          store={store}
          user={user}
          products={owned}
          operations={operations}
          onClose={() => setSettings(null)}
          onSaved={() => onNotify("Store settings saved")}
        />
      )}
      {preview && (
        <Dialog
          title="Customer product preview"
          onClose={() => setPreview(null)}
          className="studio-full-preview"
        >
          <div className="studio-preview-phone">
            <ProductScreen
              previewOnly
              product={preview}
              city="Harare"
              onBack={() => setPreview(null)}
              onFavorite={() =>
                onNotify(
                  "Preview only. Wishlist actions are available in Shopping.",
                )
              }
              favorite={false}
              onCart={() =>
                onNotify(
                  "Your shopping bag is preserved. Switch to Shopping to check out.",
                )
              }
              onShare={() =>
                onNotify(
                  "Unpublished preview links are private to this device.",
                )
              }
              onLocation={() => onNotify("Demo corridor: Harare to Gweru")}
              onSizeGuide={() => setPreviewGuide(true)}
              onAdd={() =>
                onNotify(
                  "Preview only. Published items can be added from Shopping.",
                )
              }
              cartCount={0}
            />
          </div>
        </Dialog>
      )}
      {preview && previewGuide && (
        <Dialog
          title="Size guide preview"
          onClose={() => setPreviewGuide(false)}
        >
          <SizeGuide product={preview} />
        </Dialog>
      )}
    </div>
  );
}
