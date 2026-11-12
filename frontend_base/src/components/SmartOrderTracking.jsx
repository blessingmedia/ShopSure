import React from "react";
import { customerTracking } from "../domain/smartHandoff";
const labels = {
  Placed: "Order placed",
  Confirmed: "Availability confirmed",
  "Preparing for ShopSure collection": "Preparing for ShopSure collection",
  "Collected by ShopSure": "Collected by ShopSure",
  "Processing at ShopSure": "Processing at ShopSure",
  Dispatched: "Dispatched",
  "In Transit": "In transit",
  "Ready for Pickup": "Ready for pickup",
  "Out for Delivery": "Out for delivery",
  Collected: "Collected",
  Delivered: "Delivered",
  Cancelled: "Cancelled",
};
export default function SmartOrderTracking({ state, order }) {
  const tracking = customerTracking(state, order);
  const journey = [
    "Placed",
    "Confirmed",
    "Preparing for ShopSure collection",
    "Collected by ShopSure",
    "Processing at ShopSure",
    "In Transit",
    order.method === "pickup" ? "Ready for Pickup" : "Out for Delivery",
    order.method === "pickup" ? "Collected" : "Delivered",
  ];
  return (
    <section aria-label="ShopSure fulfillment tracking">
      <h2>Order journey</h2>
      <p>
        ShopSure handles collection, packaging, delivery and all support.
        Collection from a retailer does not mean your goods have shipped.
      </p>
      <ol className="timeline">
        {journey.map((stage) => {
          const e = order.events.find((e) => e.status === stage);
          return (
            <li key={stage} className={e ? "done" : ""}>
              {labels[stage]}
              {e && (
                <small>
                  {new Date(e.at).toLocaleString("en-GB", {
                    timeZone: "Africa/Harare",
                  })}
                </small>
              )}
            </li>
          );
        })}
        {order.status === "Cancelled" && <li className="done">Cancelled</li>}
      </ol>
      {tracking.groups.length > 1 && (
        <p className="demo-note">
          Your order has {tracking.groups.length} delivery groups. Each
          progresses separately; the order completes after all groups reach
          their final handover.
        </p>
      )}
      {tracking.groups.map((g) => (
        <section className="panel" key={g.groupId}>
          <h3 className="font-bold">{g.label}</h3>
          <p data-group-status>{labels[g.status] || g.status}</p>
          {g.items.map((i, index) => (
            <p key={index}>
              {i.name} / {i.color} / {i.size} × {i.quantity}
              {i.acceptedQuantity > 0
                ? ` / ${i.acceptedQuantity} received by ShopSure`
                : ""}
            </p>
          ))}
          {g.shipment === "AWAITING_PROCESSING" && (
            <p>
              Goods received by ShopSure. Packaging and shipping are pending.
            </p>
          )}
          {g.status === "Partially collected by ShopSure" && (
            <p>
              ShopSure received part of this group and is coordinating the
              outstanding items. Contact ShopSure support for help.
            </p>
          )}
        </section>
      ))}
      <p className="privacy-caption">
        Demo tracking only. No live carrier GPS, payment settlement or
        production handover verification.
      </p>
    </section>
  );
}
