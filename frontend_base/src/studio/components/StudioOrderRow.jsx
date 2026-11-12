import React from "react";
import { ChevronRight } from "lucide-react";
import { StudioImage, Badge } from "./StudioUI";
import { fulfillmentStatus } from "../domain";
export function relativeTime(value) {
  const hours = Math.floor((Date.now() - value) / 3600000);
  return hours < 1
    ? "Just now"
    : hours < 24
      ? `${hours} ${hours === 1 ? "hour" : "hours"} ago`
      : `${Math.floor(hours / 24)} days ago`;
}
export default function StudioOrderRow({
  order,
  sellerId,
  products,
  onOpen,
  compact = false,
}) {
  const line = order.lines.find((l) => l.sellerId === sellerId),
    product = products.find((p) => p.id === line.id),
    status = fulfillmentStatus(order, sellerId);
  return (
    <article
      className={`studio-order-row ${compact ? "compact" : ""}`}
      data-studio-order={order.id}
    >
      <button className="studio-order-main" onClick={() => onOpen(order)}>
        <StudioImage
          image={product?.image || "clean-blazer.webp"}
          alt={line.name}
          width="80"
          height="90"
        />
        <div>
          <strong>{order.id.replace("SS-STUDIO-", "SS-")}</strong>
          <span>{line.name}</span>
          <small>
            {line.color} / {line.size} · Qty {line.qty}
            {order.lines.filter((l) => l.sellerId === sellerId).length > 1
              ? " + more"
              : ""}
          </small>
        </div>
      </button>
      <div className="studio-order-state">
        <Badge status={status} />
        <small>{relativeTime(order.createdAt)}</small>
      </div>
      {!compact && (
        <div className="studio-order-action">
          <button
            className={
              status === "New" || status === "Available"
                ? "studio-row-primary"
                : "studio-outline-button"
            }
            onClick={() => onOpen(order)}
          >
            {{
              New: "Confirm available",
              Available: "Ready for collection",
              "Collection verification pending": "Review handover",
              "Collected by ShopSure": order.smartHandoff
                ? "View handover receipt"
                : "View history",
              "Ready for ShopSure collection": order.smartHandoff
                ? "Show pickup code"
                : "View collection",
            }[status] || "View history"}
          </button>
        </div>
      )}
      <button
        className="studio-order-arrow"
        aria-label={`View details ${order.id}`}
        onClick={() => onOpen(order)}
      >
        <ChevronRight size={19} />
      </button>
    </article>
  );
}
