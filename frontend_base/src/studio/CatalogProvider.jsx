import {
  controlAction,
  configuration,
  initializeControl,
  accounts as controlAccounts,
} from "../control/domain.js";
import {
  requirePlatformAccess,
  hasPlatformAccess,
} from "../domain/platformAccess.js";
// Timestamped persistence, audit and session guards are business/security logic, not illustrative UI data.
import * as Smart from "../domain/smartHandoff.js";
import * as Courier from "../domain/courier.js";
import * as Collect from "../domain/collect.js";
import { operationsAction } from "../operations/domain.js";
import { recordCustomerEvent } from "../domain/customerAnalytics.js";
import { createStudioOrders } from "./seed";
import {
  inventoryVariant,
  migrateInventorySnapshot,
  reserveInventory,
  finishReservation,
  updateInventoryProduct,
} from "../domain/inventory.js";
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { products as initialProducts } from "../data/catalog";
import { readDemo, writeDemo } from "../domain/commerce";
import { createStudioSeed, STUDIO_VERSION } from "./seed";
import { validateListing, validateCollection } from "./domain";
import { readStudioSnapshot, updateStudioSnapshot } from "./persistence";

const Context = createContext(null);
function migrateGovernance(snapshot) {
  if (snapshot.control?.configuration) return snapshot;
  const next = initializeControl(snapshot);
  next.control.configuration.values.marketplaceStatus = readDemo(
    "operations",
    {},
  ).settings?.maintenance
    ? "Paused"
    : "Active";
  return next;
}
export function CatalogProvider({ children }) {
  const [state, setState] = useState(() =>
      createStudioSeed(readDemo("studio-seed-at", Date.now())),
    ),
    [ready, setReady] = useState(false),
    [storageError, setStorageError] = useState("");
  const current = useRef(state),
    queue = useRef(Promise.resolve()),
    updates = useRef(null);
  useEffect(() => {
    let active = true;
    readStudioSnapshot()
      .then(async (saved) => {
        if (!active) return;
        if (
          saved?.version === STUDIO_VERSION &&
          Array.isArray(saved.catalog) &&
          saved.stores &&
          Array.isArray(saved.collections)
        ) {
          let migrated = migrateInventorySnapshot(
            saved,
            readDemo("inventory", {}),
            readDemo("orders", []),
          );
          const legacyOrders = readDemo("orders", []);
          const storedOrders = migrated.orders || [
            ...legacyOrders,
            ...createStudioOrders(migrated.seededAt).filter(
              (seed) => !legacyOrders.some((o) => o.id === seed.id),
            ),
          ];
          migrated = Smart.initializeSmartHandoff({
            ...migrated,
            orders: storedOrders,
          });
          migrated = migrateGovernance(migrated);
          // Cached browsing must not depend on an online migration write.
          if (navigator.onLine)
            migrated = await updateStudioSnapshot(
              (latest) =>
                migrateGovernance(
                  latest.smartHandoffVersion === 1 ? latest : migrated,
                ),
              migrated,
            );
          if (!active) return;
          current.current = migrated;
          setState(migrated);
        } else {
          let migrated = migrateInventorySnapshot(
            current.current,
            readDemo("inventory", {}),
            readDemo("orders", []),
          );
          const legacyOrders = readDemo("orders", []);
          const storedOrders = migrated.orders || [
            ...legacyOrders,
            ...createStudioOrders(migrated.seededAt).filter(
              (seed) => !legacyOrders.some((o) => o.id === seed.id),
            ),
          ];
          migrated = Smart.initializeSmartHandoff({
            ...migrated,
            orders: storedOrders,
          });
          migrated = await updateStudioSnapshot(
            (latest) =>
              migrateGovernance(
                latest.smartHandoffVersion === 1 ? latest : migrated,
              ),
            migrated,
          );
          if (!active) return;
          current.current = migrated;
          setState(migrated);
        }
        setReady(true);
      })
      .catch(() => {
        if (active) {
          setStorageError(
            "Persistent Studio storage is unavailable. Browsing works; changes cannot be saved.",
          );
          setReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      const task = queue.current
        .catch(() => {})
        .then(async () => {
          try {
            const snapshot = await readStudioSnapshot();
            if (active && snapshot?.smartHandoffVersion === 1) {
              current.current = snapshot;
              setState(snapshot);
            }
          } catch {
            if (active)
              setStorageError(
                "Could not refresh collection updates. Reload to retry.",
              );
          }
        });
      queue.current = task;
    };
    const visible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const channel =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel("shopsure-smarthandoff-updates");
    updates.current = channel;
    if (channel) channel.onmessage = refresh;
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", visible);
    // Separate browser profiles cannot receive each other's BroadcastChannel messages.
    const poll = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) refresh();
    }, 1500);
    return () => {
      active = false;
      updates.current = null;
      channel?.close();
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", visible);
      clearInterval(poll);
    };
  }, []);
  useEffect(() => {
    writeDemo("studio-seed-at", state.seededAt);
  }, [state.seededAt]);
  const commit = (updater) => {
    if (!ready)
      return Promise.reject(
        Error("Studio data is still loading. Please try again."),
      );
    const task = queue.current
      .catch(() => {})
      .then(async () => {
        const next = await updateStudioSnapshot(updater, current.current);
        current.current = next;
        setState(next);
        setStorageError("");
        updates.current?.postMessage({ type: "snapshot-saved" });
        return next;
      });
    queue.current = task;
    return task;
  };
  const allProducts = useMemo(
    () =>
      state.catalog.map((p) => ({
        ...p,
        variants: p.variants.map((v) => ({
          ...v,
          ...inventoryVariant(v),
        })),
      })),
    [state.catalog],
  );
  const products = useMemo(
    () =>
      allProducts
        .filter(
          (p) =>
            p.status === "Published" &&
            configuration(state).categories.includes(p.category),
        )
        .map((p) => ({
          ...p,
          variants: p.variants.map((v) => ({
            ...v,
            stock: v.stockHold ? 0 : v.stock,
          })),
        })),
    [allProducts],
  );
  const appendAudit = (state, user, message) =>
    [{ actor: user.id, message, at: Date.now() }, ...state.audit].slice(0, 100);
  async function saveProduct(user, product, target) {
    if (!ready) throw Error("Studio data is still loading. Please try again.");
    const existing = current.current.catalog.find((p) => p.id === product.id);
    if (target === "Published" && existing?.status !== "Published")
      throw Error("ShopSure moderation must approve this listing first.");
    if (existing && existing.sellerId !== user.sellerId)
      throw Error("You can edit only your own listings.");
    const approvals = readDemo("operations", { retailers: [] }).retailers;
    if (
      !approvals.some((r) => r.id === user?.sellerId && r.status === "Approved")
    )
      throw Error("Approved retailer required.");
    if (!configuration(current.current).categories.includes(product.category))
      throw Error("This category is not enabled in platform configuration.");
    const validated = validateListing(
        product,
        user,
        target,
        configuration(current.current).categories,
      ),
      now = Date.now();
    if (
      current.current.catalog.some(
        (p) =>
          p.id !== product.id &&
          p.variants.some((v) =>
            validated.variants.some((x) => x.sku === v.sku),
          ),
      )
    )
      throw Error("SKU identities must be unique across the catalog.");
    const nextProduct = {
      ...validated,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await commit((s) => ({
      ...s,
      catalog: existing
        ? s.catalog.map((p) =>
            p.id === product.id ? updateInventoryProduct(p, nextProduct) : p,
          )
        : [updateInventoryProduct(null, nextProduct), ...s.catalog],
      audit: appendAudit(s, user, `Saved ${nextProduct.name} as ${target}`),
    }));
    return nextProduct;
  }
  async function moderateProduct(user, id, decision, reason = "") {
    if (!["admin", "superadmin"].includes(user?.role))
      throw Error("ShopSure moderation profile required.");
    if (!["Published", "Changes Required", "Rejected"].includes(decision))
      throw Error("Choose an allowed moderation result.");
    if (decision === "Rejected" && !reason.trim())
      throw Error("Give a reason for rejecting this listing.");
    await commit((s) => {
      requirePlatformAccess(s, user);
      const product = s.catalog.find((p) => p.id === id);
      if (product?.status !== "Submitted for Review")
        throw Error("Only submitted listings can be reviewed.");
      return {
        ...s,
        catalog: s.catalog.map((p) =>
          p.id === id
            ? {
                ...p,
                status: decision,
                moderationReason: reason.trim().slice(0, 500),
                updatedAt: Date.now(),
              }
            : p,
        ),
        notifications: [
          {
            id: crypto.randomUUID(),
            sellerId: product.sellerId,
            title:
              decision === "Published"
                ? "Product approved"
                : decision === "Rejected"
                  ? "Product rejected"
                  : "Product changes requested",
            body:
              product.name +
              (reason.trim() ? ": " + reason.trim().slice(0, 500) : ""),
            route: { tab: "Products", productId: id },
            at: Date.now(),
            read: false,
          },
          ...s.notifications,
        ],
        audit: appendAudit(s, user, `${decision}: ${product.name}`),
      };
    });
  }
  async function saveStore(user, store) {
    if (user?.role !== "retailer" || store.id !== user.sellerId)
      throw Error("You can edit only your own store.");
    if (
      !store.name.trim() ||
      store.name.length > 70 ||
      !store.description.trim() ||
      store.description.length > 500
    )
      throw Error(
        "Add a store name and description within the displayed limits.",
      );
    await commit((s) => ({
      ...s,
      stores: { ...s.stores, [store.id]: store },
      audit: appendAudit(s, user, "Updated storefront settings"),
    }));
  }
  async function saveCollection(user, collection) {
    const validated = validateCollection(
      collection,
      current.current.catalog,
      user,
    );
    await commit((s) => {
      const existing = s.collections.find((c) => c.id === collection.id);
      if (existing && existing.sellerId !== user.sellerId)
        throw Error("You can edit only your own collections.");
      return {
        ...s,
        collections: existing
          ? s.collections.map((c) =>
              c.id === collection.id
                ? { ...validated, sellerId: user.sellerId }
                : c,
            )
          : [...s.collections, { ...validated, sellerId: user.sellerId }],
        audit: appendAudit(s, user, "Saved collection " + validated.name),
      };
    });
  }
  async function reorderCollections(user, id, delta) {
    await commit((s) => {
      const collections = [...s.collections],
        index = collections.findIndex(
          (c) => c.id === id && c.sellerId === user?.sellerId,
        ),
        other = index + delta;
      if (
        user?.role !== "retailer" ||
        index < 0 ||
        !collections[other] ||
        collections[other].sellerId !== user.sellerId
      )
        throw Error("This collection cannot move further.");
      [collections[index], collections[other]] = [
        collections[other],
        collections[index],
      ];
      return { ...s, collections };
    });
  }
  const markRead = (id) =>
    commit((s) => ({
      ...s,
      notifications: s.notifications.map((n) =>
        !id || n.id === id ? { ...n, read: true } : n,
      ),
    }));
  const reset = async () => {
    if (!import.meta.env.DEV) throw Error("Development fixture only.");
    await commit((snapshot) => {
      if (
        snapshot.orders.some((order) => !order.studioFixture) ||
        Object.keys(snapshot.reservations || {}).length ||
        snapshot.pickupBatches.length ||
        snapshot.exceptions.some((issue) => issue.status === "OPEN")
      )
        throw Error(
          "Catalog reset is unavailable while purchase records, stock reservations or open issues exist. Use a fresh browser profile for a separate demo.",
        );
      const seed = migrateInventorySnapshot(createStudioSeed());
      return Smart.initializeSmartHandoff({
        ...seed,
        control: snapshot.control,
        operations: snapshot.operations,
        customerActivity: snapshot.customerActivity,
        orders: snapshot.orders,
        handoffAudit: snapshot.handoffAudit,
        audit: appendAudit(
          snapshot,
          { id: "development-fixture" },
          "Reset unused catalog fixture",
        ),
      });
    });
  };
  return (
    <Context.Provider
      value={{
        ...state,
        orders: state.orders || [],
        pickupBatches: state.pickupBatches || [],
        custodyReceipts: state.custodyReceipts || [],
        shipments: state.shipments || [],
        smartState: state,
        controlAction: (user, action, input) =>
          commit((s) => {
            const session = readDemo("customer-session", null);
            if (session?.id !== user?.id || session?.role !== user?.role)
              throw Error("Your session changed. Sign in again.");
            return controlAction(s, user, action, input);
          }),
        recordCustomerActivity: (input) =>
          commit((s) => recordCustomerEvent(s, input)),
        operationsAction: (user, action, input) =>
          commit((s) => {
            const session = readDemo("customer-session", null);
            const access = readDemo("operations", { admins: [] });
            if (
              session?.id !== user?.id ||
              session?.role !== "admin" ||
              (session?.expiresAt != null && session.expiresAt <= Date.now()) ||
              !hasPlatformAccess(s, user, "admin") ||
              !controlAccounts(s, access).some(
                (a) =>
                  a.id === user.id &&
                  a.role === "admin" &&
                  a.status === "Active",
              )
            )
              throw Error(
                "Your Operations session is no longer authorized. Sign in again.",
              );
            return operationsAction(s, user, action, input);
          }),
        collectAction: (action, user, ...args) => {
          if (
            ![
              "prepareCollectDemo",
              "identifyIncoming",
              "receiveAndStore",
              "verifyCollection",
              "releaseParcel",
              "reportCollectIssue",
              "setCollectShift",
              "clearCollectValidation",
              "saveCollectPreferences",
              "relocateCollectParcel",
              "configureCollectStorage",
              "saveCollectEmployeeProfile",
              "markCollectNotificationsRead",
            ].includes(action)
          )
            return Promise.reject(Error("Unknown Collect action."));
          return commit((s) => {
            requirePlatformAccess(s, user);
            return Collect[action](s, user, ...args);
          });
        },
        courierAction: (action, user, ...args) => {
          if (
            !Object.prototype.hasOwnProperty.call(Courier, action) ||
            typeof Courier[action] !== "function" ||
            ![
              "prepareCourierDemo",
              "arrival",
              "validateCode",
              "inspectGoods",
              "acceptGoods",
              "withdrawConfirmation",
              "reportCourierIssue",
              "setDuty",
              "createHubTask",
              "movementAction",
              "prepareNextMovement",
            ].includes(action)
          )
            return Promise.reject(Error("Unknown courier action."));
          return commit((s) => {
            requirePlatformAccess(s, user);
            return Courier[action](s, user, ...args);
          });
        },
        smartPlaceOrder: (order) =>
          commit((s) => {
            if (configuration(s).marketplaceStatus !== "Active")
              throw Error(
                "The marketplace is paused. Please return when ordering reopens.",
              );
            return Smart.createSmartOrder(s, order);
          }),
        smartCancelOrder: (user, id) =>
          commit((s) => Smart.cancelSmartOrder(s, user, id)),
        smartConfirm: (user, id) =>
          commit((s) => Smart.retailerConfirm(s, user, id)),
        smartReportIssue: (user, id, sku, reason) =>
          commit((s) =>
            Smart.reportAvailabilityIssue(s, user, id, sku, reason),
          ),
        smartReady: (user, id) =>
          commit((s) => Courier.readyForCourierDemo(s, user, id)),
        startDeliveryDemo: (user) =>
          commit((s) => Courier.startRetailerCourierDemo(s, user)),
        renewDeliveryDemo: (user, id) =>
          commit((s) => Courier.renewCourierDemoPickup(s, user, id)),
        smartAssign: (user, id, collector, window) =>
          commit((s) => Smart.assignPickup(s, user, id, collector, window)),
        smartVerify: (user, code, items) =>
          commit((s) => Smart.verifyHandoff(s, user, code, items)),
        smartAcknowledge: (user, id) =>
          commit((s) => Smart.acknowledgeHandoff(s, user, id)),
        reportStockDiscrepancy: (user, productId, sku, count, reason) =>
          commit((s) =>
            Smart.reportStockDiscrepancy(
              s,
              user,
              productId,
              sku,
              count,
              reason,
            ),
          ),
        updateOrders: (updater) =>
          commit((s) => ({ ...s, orders: updater(s.orders || []) })),
        products,
        allProducts,
        reserveOrder: (order) =>
          commit((s) => {
            if (configuration(s).marketplaceStatus !== "Active")
              throw Error(
                "The marketplace is paused. Please return when ordering reopens.",
              );
            return reserveInventory(s, order);
          }),
        finishOrderReservation: (id, outcome, unavailableSku) =>
          commit((s) => finishReservation(s, id, outcome, unavailableSku)),
        createApplicantStore: (application) =>
          commit((s) => ({
            ...s,
            stores: {
              ...s.stores,
              [application.id]: s.stores[application.id] || {
                id: application.id,
                name: application.name,
                description:
                  application.description || "Independent fashion retailer",
                origin: application.origin,
                location: application.origin + ", Zimbabwe",
                cover: "studio-store-cover.webp",
                logo: null,
                hours: {
                  weekdays: "By arrangement",
                  saturday: "By arrangement",
                  sunday: "Closed",
                },
                payout: {
                  method: "Demo only",
                  reference: "Not configured",
                  currency: "USD",
                },
              },
            },
          })),
        ready,
        storageError,
        saveProduct,
        moderateProduct,
        saveStore,
        saveCollection,
        reorderCollections,
        markRead,
        reset,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useCatalog() {
  return (
    useContext(Context) || {
      products: initialProducts,
      allProducts: initialProducts,
    }
  );
}
