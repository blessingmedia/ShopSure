import CollectionDetails, {
  CollectionsSection,
} from "../components/SmartCollections";
import { useCatalog } from "../CatalogProvider";
import React, { useEffect, useState, useRef } from "react";
import { ArrowLeft, Package, ChevronRight, Info } from "lucide-react";
import useScreenState from "../../hooks/useScreenState";
import {
  PageHeading,
  Badge,
  Panel,
  PrimaryButton,
  EmptyState,
  StudioImage,
  Field,
} from "../components/StudioUI";
import StudioOrderRow from "../components/StudioOrderRow";
import { fulfillmentStatus, studioMoney } from "../domain";
import { customerTracking } from "../../domain/smartHandoff";
const bucket = (o, id) => {
  const s = fulfillmentStatus(o, id);
  if (s === "Cancelled") return "Cancelled";
  if (s === "Exception" || s === "Unavailable") return "Exceptions";
  if (s === "Collection verification pending") return "Ready";
  return s === "New"
    ? "New"
    : ["Available"].includes(s)
      ? "Available"
      : s === "Ready for ShopSure collection"
        ? "Ready"
        : "Completed";
};
function statusReadyNeedsDispatch(order, batches) {
  if (!order.smartHandoff) return true;
  return batches.some(
    (b) =>
      b.collectionItems.some((i) => i.orderId === order.id) &&
      b.handoffState === "PENDING_COLLECTION" &&
      (!b.assignedCourierId || b.credential?.expiresAt < Date.now()),
  );
}
export default function Orders({
  orders,
  user,
  products,
  route,
  onNavigate,
  onTransition,
}) {
  const [filter, setFilter] = useScreenState("studio-order-filter", "All"),
    [error, setError] = useState(""),
    [demoBusy, setDemoBusy] = useState(false),
    [unavailableSku, setUnavailableSku] = useState("");
  const { pickupBatches, smartState, startDeliveryDemo } = useCatalog();
  const demoLock = useRef(false);
  const beginDeliveryDemo = async () => {
    if (demoLock.current) return;
    demoLock.current = true;
    setDemoBusy(true);
    setError("");
    try {
      const next = await startDeliveryDemo(user);
      const demo = next.orders.find(
        (o) =>
          o.courierDemoCourierId === "deliverer-demo" &&
          o.fulfillmentGroups.some(
            (g) => g.collectionStatus === "PENDING_COLLECTION",
          ),
      );
      if (demo) onNavigate({ tab: "Orders", orderId: demo.id });
    } catch (e) {
      setError(e.message);
    } finally {
      demoLock.current = false;
      setDemoBusy(false);
    }
  };
  const filters = useRef(null);
  useEffect(() => {
    if (route.filter) setFilter(route.filter);
  }, [route.filter]);
  const order = orders.find((o) => o.id === route.orderId);
  const open = (o) => onNavigate({ tab: "Orders", orderId: o.id });
  if (route.batchId)
    return (
      <CollectionDetails
        user={user}
        batchId={route.batchId}
        onBack={() => onNavigate({ tab: "Orders" })}
      />
    );
  if (order) {
    const status = fulfillmentStatus(order, user.sellerId),
      target = {
        New: "Available",
        Available: "Ready for ShopSure collection",
        ...(statusReadyNeedsDispatch(order, pickupBatches)
          ? { "Ready for ShopSure collection": "Ready for ShopSure collection" }
          : {}),
      }[status],
      lines = order.lines.filter((l) => l.sellerId === user.sellerId),
      events = order.fulfillment?.[user.sellerId]?.events || [],
      ownGroupIds =
        order.fulfillmentGroups
          ?.filter((g) => g.retailerId === user.sellerId)
          .map((g) => g.groupId) || [],
      tracking = order.smartHandoff
        ? customerTracking(smartState, order).groups.filter((g) =>
            ownGroupIds.includes(g.groupId),
          )
        : [];
    return (
      <div className="studio-page">
        <button
          className="studio-back"
          onClick={() => onNavigate({ tab: "Orders" })}
        >
          <ArrowLeft size={16} />
          All orders
        </button>
        <PageHeading
          title={order.id.replace("SS-STUDIO-", "SS-")}
          description="Confirm stock. ShopSure handles fulfillment."
        />
        <div className="studio-detail-summary">
          <strong>Assigned items</strong>
          <Badge status={status} />
        </div>
        {order.courierDemoCourierId && (
          <p className="studio-demo-caption">
            Demo order: mark ready, then open the courier task.
          </p>
        )}
        {order.exception && (
          <p role="status" className="studio-info">
            {order.exception}
          </p>
        )}
        {order.smartHandoff &&
          pickupBatches
            .filter(
              (b) =>
                b.retailerId === user.sellerId &&
                b.collectionItems.some((i) => i.orderId === order.id) &&
                b.status !== "CANCELLED",
            )
            .map((b) => (
              <PrimaryButton
                key={b.batchId}
                onClick={() =>
                  onNavigate({ tab: "Orders", batchId: b.batchId })
                }
              >
                {b.handoffState === "COURIER_VERIFIED"
                  ? "Review handover"
                  : b.handoffState === "COLLECTED"
                    ? "View handover receipt"
                    : "Show pickup code"}
              </PrimaryButton>
            ))}
        {target && (
          <PrimaryButton
            icon={Package}
            onClick={async () => {
              try {
                await onTransition(order.id, target);
                setError("");
              } catch (e) {
                setError(e.message);
              }
            }}
          >
            {
              {
                Available: "Confirm available",
                "Ready for ShopSure collection":
                  status === "Ready for ShopSure collection"
                    ? "Send to courier demo"
                    : "Ready for collection",
              }[target]
            }
          </PrimaryButton>
        )}
        <Panel title="Order items">
          {lines.map((l) => (
            <div className="studio-order-detail-line" key={l.sku}>
              <StudioImage
                image={
                  products.find((p) => p.id === l.id)?.image ||
                  "clean-blazer.webp"
                }
                alt={l.name}
              />
              <div>
                <strong>{l.name}</strong>
                <p>
                  {l.color} / {l.size} · Qty {l.qty}
                </p>
                <p>SKU {l.sku}</p>
                <p>{studioMoney(l.priceCents * l.qty)} · demo item total</p>
              </div>
            </div>
          ))}
        </Panel>
        <div className="studio-info">
          <Info size={20} />
          <p>Check the items, then mark them ready for collection.</p>
        </div>
        <details className="studio-handoff-details">
          <summary>Collection details</summary>
          <p>
            Pickup:{" "}
            {products.find((p) => p.id === lines[0].id)?.origin || "Harare"}
          </p>
          <p>
            {order.fulfillment?.[user.sellerId]?.handoffRef ||
              `HO-${order.id}-${user.sellerId}`}
          </p>
          <p>ShopSure handles collection and onward delivery.</p>
        </details>

        <details className="studio-handoff-details">
          <summary>Collection history</summary>
          <ol className="studio-timeline">
            {[
              "New",
              "Available",
              "Ready for ShopSure collection",
              "Collected by ShopSure",
            ].map((s, i) => (
              <li
                key={s}
                className={
                  (
                    order.smartHandoff
                      ? s === "New" || events.some((e) => e.status === s)
                      : i <=
                        [
                          "New",
                          "Available",
                          "Ready for ShopSure collection",
                          "Collected by ShopSure",
                        ].indexOf(status)
                  )
                    ? "done"
                    : ""
                }
              >
                <div>
                  {{
                    New: "Awaiting confirmation",
                    Available: "Availability confirmed",
                  }[s] || s}
                  {events.find((e) => e.status === s) && (
                    <small>
                      {new Date(
                        events.find((e) => e.status === s).at,
                      ).toLocaleString("en-GB", { timeZone: "Africa/Harare" })}
                    </small>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </details>
        {status === "New" && lines.length > 1 && (
          <Field label="Unavailable item">
            <select
              value={
                lines.some((l) => l.sku === unavailableSku)
                  ? unavailableSku
                  : lines[0].sku
              }
              onChange={(e) => setUnavailableSku(e.target.value)}
            >
              {lines.map((l) => (
                <option key={l.sku} value={l.sku}>
                  {l.name} / {l.color} / {l.size}
                </option>
              ))}
            </select>
          </Field>
        )}
        {status === "New" && (
          <p className="studio-demo-caption">
            Reporting an issue pauses new sales of the affected SKU and sends
            the order for ShopSure review. Existing reservations stay held until
            ShopSure resolves the issue.
          </p>
        )}
        {status === "New" && (
          <button
            className="studio-outline-button w-full"
            onClick={async () => {
              try {
                await onTransition(
                  order.id,
                  "Unavailable",
                  lines.some((l) => l.sku === unavailableSku)
                    ? unavailableSku
                    : lines[0].sku,
                );
              } catch (e) {
                setError(e.message);
              }
            }}
          >
            Report issue
          </button>
        )}
        <Panel title="ShopSure shipment status">
          {order.smartHandoff ? (
            tracking.map((g) => (
              <p key={g.groupId}>
                {tracking.length > 1 ? `${g.label}: ` : ""}
                {status === "Collection verification pending"
                  ? "ShopSure is verifying physical receipt. Custody has not transferred."
                  : g.status === "Placed"
                    ? "Awaiting ShopSure collection"
                    : g.status === "Confirmed"
                      ? "Availability confirmed / awaiting ShopSure collection"
                      : g.status}
                {g.shipment === "AWAITING_PROCESSING" &&
                  " / Packaging and shipping pending"}
              </p>
            ))
          ) : (
            <>
              <p>
                {order.shipment?.status ||
                  ([
                    "In Transit",
                    "Out for Delivery",
                    "Ready for Pickup",
                    "Delivered",
                    "Collected",
                    "Cancelled",
                  ].includes(order.status)
                    ? order.status
                    : status === "Collected by ShopSure"
                      ? status
                      : status === "Collection verification pending"
                        ? "ShopSure is verifying physical receipt. Custody has not transferred."
                        : status === "Exception"
                          ? "ShopSure reviewing an item issue"
                          : "Awaiting ShopSure collection")}
              </p>
              <p>{order.shipment?.collectionNote}</p>
            </>
          )}
          <p className="studio-demo-caption">
            Collection timing and any agreed drop-off point are confirmed by
            ShopSure. Delivery updates are simulated; live vehicle tracking
            depends on a future courier integration.
          </p>
        </Panel>
        {error && (
          <p role="alert" className="studio-error">
            {error}
          </p>
        )}
        {user.sellerId === "boutique" &&
          ["Collected by ShopSure", "Exception"].includes(status) && (
            <Panel title="Repeat delivery demo">
              <p>
                Keep this receipt and start a fresh sample order. Mark the new
                order ready to send it to Tawanda.
              </p>
              <PrimaryButton disabled={demoBusy} onClick={beginDeliveryDemo}>
                Create delivery demo order
              </PrimaryButton>
            </Panel>
          )}
        <p className="studio-demo-caption">
          Local fulfillment simulation. This workflow never certifies a physical
          delivery or payment.
        </p>
      </div>
    );
  }
  const visible = orders.filter(
      (o) => filter === "All" || bucket(o, user.sellerId) === filter,
    ),
    count = (type) =>
      orders.filter((o) => bucket(o, user.sellerId) === type).length;
  return (
    <div className="studio-page">
      <PageHeading
        title="Orders"
        description="Confirm availability and make goods ready for ShopSure collection."
      />
      <div className="studio-order-filters">
        <div
          ref={filters}
          className="studio-filter-chips"
          aria-label="Order status filters"
        >
          {[
            "All",
            "New",
            "Available",
            "Ready",
            "Completed",
            "Cancelled",
            "Exceptions",
          ].map((s) => (
            <button
              key={s}
              aria-pressed={filter === s}
              onClick={() => setFilter(s)}
            >
              {{
                New: "Awaiting confirmation",
                Available: "Availability confirmed",
              }[s] || s}{" "}
              ({s === "All" ? orders.length : count(s)})
            </button>
          ))}
        </div>
        <button
          className="studio-filter-scroll"
          aria-label="Scroll order status filters"
          onClick={() => {
            const list = filters.current;
            list.scrollBy({
              left:
                list.scrollLeft + list.clientWidth >= list.scrollWidth - 2
                  ? -list.scrollWidth
                  : 180,
              behavior: "auto",
            });
          }}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="studio-order-brief">
        <strong>{count("New") + count("Available")} availability tasks</strong>
        <span>{count("Ready")} ready for collection</span>
      </div>
      <div className="studio-info studio-order-info">
        <Info size={20} />
        <p>
          You sell. ShopSure handles delivery and all customer communication.
        </p>
      </div>
      {user.sellerId === "boutique" && (
        <Panel title="Delivery demo">
          <p>
            Create a new sample order, then mark it ready for collection to send
            it to Tawanda. Previous orders and receipts are kept. Sample stock
            is added when needed.
          </p>
          <PrimaryButton disabled={demoBusy} onClick={beginDeliveryDemo}>
            Create delivery demo order
          </PrimaryButton>
        </Panel>
      )}
      {error && (
        <p role="alert" className="studio-error">
          {error}
        </p>
      )}
      <CollectionsSection
        user={user}
        onOpen={(b) => onNavigate({ tab: "Orders", batchId: b.batchId })}
      />
      {visible.length ? (
        visible.map((o) => (
          <StudioOrderRow
            key={o.id}
            order={o}
            sellerId={user.sellerId}
            products={products}
            onOpen={open}
          />
        ))
      ) : (
        <EmptyState
          title="No orders in this view"
          description="Assigned orders will appear here as ShopSure receives them."
        />
      )}
    </div>
  );
}
