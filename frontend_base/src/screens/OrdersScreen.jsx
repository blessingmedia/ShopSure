import SmartOrderTracking from "../components/SmartOrderTracking";
import CollectCustomerTracking from "../components/CollectCustomerTracking";
import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { motion } from "framer-motion";
import {
  customerTimelines,
  trackingStatus,
  collectionState,
  canCancelDemoOrder,
} from "../domain/orderState";
import { useMoney, CurrencyNotice } from "../components/Currency";
import { formatCurrency } from "../domain/currency";
import DevOrderControls from "../dev/DevOrderControls";
const date = (value) =>
  new Date(value).toLocaleString("en-GB", { timeZone: "Africa/Harare" });
export default function OrdersScreen({
  orders,
  selectedId,
  onSelect,
  onBack,
  onAdvance,
  onSupport,
  onCancel,
  smartState,
}) {
  const { cents } = useMoney(),
    order = orders.find((o) => o.id === selectedId),
    [qr, setQr] = useState(""),
    [qrError, setQrError] = useState(false),
    [now, setNow] = useState(Date.now()),
    [cancelConfirm, setCancelConfirm] = useState(false);
  const collection = order ? collectionState(order, now) : "not-ready";
  useEffect(() => {
    setNow(Date.now());
    const expires = order?.token?.expires;
    if (!expires || expires <= Date.now()) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.min(2147483000, expires - Date.now() + 5),
    );
    return () => clearTimeout(timer);
  }, [order?.token?.expires]);
  useEffect(() => {
    let active = true;
    setQr("");
    setQrError(false);
    if (collection === "ready")
      QRCode.toDataURL(order.token.value, { width: 240, margin: 2 })
        .then((src) => {
          if (active) setQr(src);
        })
        .catch(() => {
          if (active) setQrError(true);
        });
    return () => {
      active = false;
    };
  }, [order?.token?.value, collection]);
  return (
    <div className="workflow">
      <header>
        <button onClick={onBack}>← Back</button>
        <h1>{order ? "Order details" : "My orders"}</h1>
      </header>
      <CurrencyNotice />
      <div className="workflow-body">
        <p className="demo-note">
          Demo order record only. No real payment or shipment was created.
        </p>
        {!order ? (
          !orders.length ? (
            <div className="empty">
              <h2>No orders yet</h2>
              <p>Your demo orders will appear here after checkout.</p>
            </div>
          ) : (
            orders.map((o) => (
              <button
                className="panel text-left w-full"
                key={o.id}
                onClick={() => onSelect(o.id)}
              >
                <strong>
                  {o.id} · {cents(o.totalCents)}
                </strong>
                <p>
                  {trackingStatus(o.status)} · {o.town}
                </p>
                <small>{date(o.createdAt)}</small>
              </button>
            ))
          )
        ) : (
          <>
            <motion.section
              initial={{ scale: 0.98 }}
              animate={{ scale: 1 }}
              className="panel"
            >
              <h2>
                {order.status === "Placed" ? "Demo order received" : order.id}
              </h2>
              <p className="order-number">
                {order.id} · {date(order.createdAt)}
              </p>
              {order.shipment && (
                <section className="demo-note">
                  <strong>ShopSure shipment: {order.shipment.status}</strong>
                  <p>
                    Simulated shipment updates. Live vehicle tracking will
                    depend on an integrated delivery provider. For updates or
                    issues, contact ShopSure support.
                  </p>
                </section>
              )}
              {order.exception && <p role="status">{order.exception}</p>}
              <strong className="text-brand-700" data-order-status>
                {trackingStatus(order.status)}
              </strong>
              <p>
                {order.method === "pickup"
                  ? `Collection at ${order.centreName}`
                  : `Home delivery to ${order.address?.street}`}
                , {order.town}
              </p>
              <p>
                Estimated timing: awaiting ShopSure operations confirmation.
              </p>
            </motion.section>
            {order.lines.map((l) => (
              <div className="quote-row" key={l.sku}>
                <span>
                  {l.name}
                  <small>
                    {l.color} · {l.size} × {l.qty}
                  </small>
                </span>
                <strong>{cents(l.priceCents * l.qty)}</strong>
              </div>
            ))}
            <div className="quote-row">
              <span>Items</span>
              <span>{cents(order.subtotalCents)}</span>
            </div>
            {order.quote.groups.map((g) => (
              <div className="quote-row" key={g.key}>
                <span>
                  {g.origin} → {order.town}
                  <small>{g.distanceKm} km</small>
                </span>
                <span>{cents(g.cents)}</span>
              </div>
            ))}
            <div className="total">
              <span>Order total</span>
              <strong>{cents(order.totalCents)}</strong>
            </div>
            <p className="usd-settlement">
              Order record: {formatCurrency(order.totalCents, "USD")} USD ·
              unpaid demo.
            </p>
            {order.smartHandoff ? (
              <SmartOrderTracking state={smartState} order={order} />
            ) : (
              <>
                <h2>Order journey</h2>
                <ol className="timeline">
                  {customerTimelines[order.method].map((s, i) => {
                    const event = order.events.find(
                      (e) => trackingStatus(e.status) === s,
                    );
                    return (
                      <li
                        key={s}
                        className={
                          event ||
                          (order.status !== "Cancelled" &&
                            i <=
                              customerTimelines[order.method].indexOf(
                                trackingStatus(order.status),
                              ))
                            ? "done"
                            : ""
                        }
                      >
                        {s}
                        {event && <small>{date(event.at)}</small>}
                      </li>
                    );
                  })}
                  {order.status === "Cancelled" && (
                    <li className="done">
                      Cancelled
                      <small>
                        Local demo cancellation only; no payment was taken.
                      </small>
                    </li>
                  )}
                </ol>
              </>
            )}
            {smartState && <CollectCustomerTracking state={smartState} order={order}/>}
            {collection === "ready" && (
              <section className="panel text-center">
                <h2>Your collection QR</h2>
                {qr ? (
                  <img
                    src={qr}
                    width="220"
                    height="220"
                    className="mx-auto"
                    alt={`Collection QR for ${order.id}`}
                  />
                ) : (
                  <p role="status">
                    {qrError
                      ? "QR image unavailable. Use the manual code below."
                      : "Preparing QR image…"}
                  </p>
                )}
                <p className="break-all font-bold select-all">
                  {order.token.value}
                </p>
                <p>
                  For {order.id} at {order.centreName}, {order.town} only.
                </p>
                <p>
                  Show the QR or read the manual code to the assigned pickup
                  team. Keep your code private. Expires{" "}
                  {date(order.token.expires)}.
                </p>
                <p className="privacy-caption">
                  Frontend token simulation only. Real collection requires
                  secure server verification.
                </p>
              </section>
            )}
            {collection === "expired" && (
              <section className="panel">
                <h2>Collection code expired</h2>
                <p>
                  Your previous code is no longer valid. Ask ShopSure support to
                  arrange a replacement; no replacement is issued automatically
                  by this demo.
                </p>
                <p className="break-all">Expired code: {order.token.value}</p>
              </section>
            )}
            {collection === "collected" && (
              <motion.div
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                className="panel"
              >
                ✓ Collection verified. This one-time code cannot be used again.
              </motion.div>
            )}
            <button className="secondary" onClick={onSupport}>
              Contact ShopSure support
            </button>
            <details className="order-policy">
              <summary>Cancellation & returns</summary>
              <p>
                Production eligibility and refund rules require business
                approval. This demo can cancel only a local order before
                physical collection verification begins. No payment or refund is
                processed.
              </p>
              {canCancelDemoOrder(order) && (
                <button
                  className="secondary"
                  onClick={() => setCancelConfirm(true)}
                >
                  Cancel demo order
                </button>
              )}
              <button className="secondary" onClick={onSupport}>
                Ask ShopSure about returns
              </button>
              {cancelConfirm && (
                <div className="panel">
                  <p>
                    Cancel this local demo order and restore its demo stock?
                  </p>
                  <button
                    className="secondary"
                    onClick={() => setCancelConfirm(false)}
                  >
                    Keep order
                  </button>
                  <button
                    className="primary"
                    onClick={() => {
                      onCancel(order.id);
                      setCancelConfirm(false);
                    }}
                  >
                    Confirm demo cancellation
                  </button>
                </div>
              )}
            </details>
            {!order.smartHandoff && (
              <DevOrderControls order={order} onAdvance={onAdvance} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
