import React from "react";
import { motion } from "framer-motion";
import {
  Package,
  Truck,
  ChevronRight,
  MapPin,
  Map,
  Check,
  Clock,
} from "lucide-react";
export const photo = (name) => "/assets/courier/" + name + ".webp";
export function Avatar({ profile, large = false }) {
  return profile.id === "deliverer-demo" ? (
    <img
      className={large ? "c-avatar c-avatar-large" : "c-avatar"}
      src={photo("tawanda-avatar")}
      alt={profile.name}
    />
  ) : (
    <span
      className={
        "c-avatar c-avatar-initials " + (large ? "c-avatar-large" : "")
      }
      aria-label={profile.name}
    >
      {profile.name
        .split(" ")
        .map((n) => n[0])
        .join("")}
    </span>
  );
}
export const date = (t) =>
  t
    ? new Date(t).toLocaleString("en-GB", {
        timeZone: "Africa/Harare",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Window not assigned";
export const labels = {
  ASSIGNED: "Awaiting pickup",
  AT_PICKUP: "At pickup",
  CODE_VALIDATED: "Code verified",
  MANIFEST_INSPECTED: "Goods checked",
  COURIER_ACCEPTED: "Awaiting retailer",
  HANDOVER_COMPLETED: "Completed",
  IN_TRANSIT: "In transit",
  RECEIVER_PENDING: "Awaiting receiver",
  CANCELLED: "Canceled",
};
export function Button({
  children,
  onClick,
  secondary = false,
  disabled = false,
  ...props
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.18 }}
      className={"c-button " + (secondary ? "c-secondary" : "")}
      disabled={disabled}
      onClick={onClick}
      {...props}
    >
      {children}
    </motion.button>
  );
}
export function Card({ children, className = "" }) {
  return <section className={"c-card " + className}>{children}</section>;
}
export function Tile({ icon: Icon = Package }) {
  return (
    <span className="c-tile">
      <Icon size={28} strokeWidth={1.9} />
    </span>
  );
}
export function Badge({ status }) {
  return (
    <span className={"c-badge c-state-" + status}>
      <i />
      {labels[status] || status}
    </span>
  );
}
export function Notice({ children, warning = false }) {
  return (
    <div className={"c-notice " + (warning ? "c-warning" : "")} role="status">
      {children}
    </div>
  );
}
export function AssignmentCard({ assignment: a, onOpen, priority = false }) {
  return (
    <Card
      className={
        priority
          ? "c-priority"
          : a.currentStatus === "HANDOVER_COMPLETED"
            ? "c-completed-assignment"
            : ""
      }
    >
      {priority && (
        <span className="c-eyebrow">
          {a.currentStatus === "COURIER_ACCEPTED"
            ? "Next: retailer confirmation"
            : "Next assignment"}
        </span>
      )}
      <button className="c-assignment" onClick={() => onOpen(a.assignmentId)}>
        <Tile icon={a.assignmentType === "RETAILER_PICKUP" ? Package : Truck} />
        <div>
          <h2>{a.reference}</h2>
          <p>
            {a.origin} → {a.destination}
          </p>
          <small>
            {a.batch
              ? a.batch.collectionItems.reduce(
                  (n, i) =>
                    n +
                    (["COURIER_ACCEPTED", "HANDOVER_COMPLETED"].includes(
                      a.currentStatus,
                    )
                      ? i.acceptedQuantity
                      : i.expectedQuantity),
                  0,
                ) +
                (a.currentStatus === "HANDOVER_COMPLETED"
                  ? " goods handed over"
                  : a.currentStatus === "COURIER_ACCEPTED"
                    ? " goods checked"
                    : " goods to collect")
              : "Assigned goods transfer"}
          </small>
        </div>
        <ChevronRight size={20} />
      </button>
      <div className="c-card-foot">
        <Badge status={a.currentStatus} />
        {a.authorizedWindow && (
          <small>
            <Clock size={14} /> {date(a.authorizedWindow.start)}
          </small>
        )}
      </div>
      {priority && (
        <Button onClick={() => onOpen(a.assignmentId)}>
          {a.currentStatus === "COURIER_ACCEPTED"
            ? "View handoff status"
            : "View assignment"}{" "}
          <ChevronRight size={21} />
        </Button>
      )}
    </Card>
  );
}
export function RouteTimeline({ next, onMap }) {
  return (
    <Card>
      <div className="c-section-heading">
        <div>
          <h2>
            <MapPin size={22} /> Today’s route
          </h2>
          <p>
            Harare → Gweru <span>(A5 Corridor)</span>
          </p>
        </div>
        {onMap && (
          <button
            className="c-map-button"
            onClick={onMap}
            aria-label="View route itinerary"
          >
            <Map size={18} />
          </button>
        )}
      </div>
      <div className="c-route-line">
        {["Harare", "Norton", "Chegutu", "Kadoma", "Kwekwe", "Gweru"].map(
          (t) => (
            <div key={t} className={next?.startsWith(t) ? "c-next-stop" : ""}>
              <MapPin size={23} />
              <span>{t}</span>
            </div>
          ),
        )}
      </div>
      <div className="c-route-caption">
        <small>Next assigned stop · planned route</small>
        <strong>{next || "No remaining stops"}</strong>
      </div>
    </Card>
  );
}
export function Progress({ stage }) {
  const active =
    {
      ASSIGNED: 0,
      AT_PICKUP: 0,
      CODE_VALIDATED: 2,
      MANIFEST_INSPECTED: 3,
      COURIER_ACCEPTED: 3,
      HANDOVER_COMPLETED: 4,
    }[stage] ?? 0;
  return (
    <Card>
      <h2>SmartHandoff progress</h2>
      <ol className="c-progress">
        {["Verify retailer", "Scan code", "Check goods", "Both confirm"].map(
          (s, i) => (
            <li className={i <= active ? "active" : ""} key={s}>
              <span>{i < active ? <Check size={15} /> : i + 1}</span>
              <small>{s}</small>
            </li>
          ),
        )}
      </ol>
    </Card>
  );
}
export function Manifest({ batch, children }) {
  return (
    <Card>
      <h2>Item manifest ({batch.collectionItems.length})</h2>
      {batch.collectionItems.map((i) => (
        <div className="c-manifest" key={i.itemId}>
          <img
            src={i.image?.startsWith("/") ? i.image : "/assets/" + i.image}
            alt={i.name}
            loading="lazy"
          />
          <div>
            <h3>{i.name}</h3>
            <p>
              {i.color} / {i.size}
            </p>
            <small>SKU: {i.sku}</small>
            <p>
              Expected: {i.expectedQuantity} · Accepted: {i.acceptedQuantity}
            </p>
            {i.exceptionQuantity > 0 && (
              <small>Outstanding: {i.exceptionQuantity}</small>
            )}
          </div>
        </div>
      ))}
      {children}
    </Card>
  );
}
