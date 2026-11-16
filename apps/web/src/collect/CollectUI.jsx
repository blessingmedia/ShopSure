import { createPortal } from "react-dom";
import { useCollect } from "./CollectContext";
import React from "react";
import { motion } from "framer-motion";
import {
  Package,
  ChevronRight,
  MapPin,
  ShieldCheck,
  Check,
  X,
  Search as SearchIcon,
} from "lucide-react";
export const stamp = (at) =>
  at
    ? new Date(at).toLocaleString("en-GB", {
        timeZone: "Africa/Harare",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Awaiting receipt";
export const dayKey = (at) =>
  new Date(at).toLocaleDateString("en-CA", { timeZone: "Africa/Harare" });
export function Button({ secondary, children, className = "", ...props }) {
  return (
    <motion.button
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.16 }}
      className={`cl-button ${secondary ? "cl-secondary" : ""} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}
export function Card({ children, className = "" }) {
  return <section className={`cl-card ${className}`}>{children}</section>;
}
export function Notice({
  children,
  warning = false,
  icon: Icon = ShieldCheck,
}) {
  return (
    <div className={`cl-notice ${warning ? "cl-warning" : ""}`}>
      <Icon size={23} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
export function Tile({ icon: Icon = Package }) {
  return (
    <span className="cl-tile">
      <Icon size={28} strokeWidth={1.8} aria-hidden="true" />
    </span>
  );
}
const statuses = {
  READY: "Ready",
  INCOMING: "Incoming",
  COLLECTED: "Collected",
  EXCEPTION: "On hold",
};
export function Badge({ status, children }) {
  return (
    <span className={`cl-badge cl-status-${status || "READY"}`}>
      {children || statuses[status] || status}
    </span>
  );
}
export function ParcelCard({ parcel: p, onClick, compact }) {
  return (
    <button
      type="button"
      className={`cl-parcel ${compact ? "cl-compact" : ""}`}
      onClick={onClick}
    >
      <Tile />
      <span className="cl-parcel-copy">
        <strong>{p.parcelId}</strong>
        <small>{p.orderId}</small>
        <span>
          <MapPin size={14} />
          {p.shelf ? `Shelf ${p.shelf}` : "Receiving bay"}
        </span>
      </span>
      <Badge status={p.collectStatus} />
      <ChevronRight size={20} />
    </button>
  );
}
export function ParcelSummary({ parcel: p }) {
  return (
    <div className="cl-summary">
      <img
        src="/assets/courier/shopsure-sealed-parcel.webp"
        alt="Sealed ShopSure parcel"
      />
      <div>
        <small>ORDER {p.orderId}</small>
        <h2>{p.parcelId}</h2>
        <Badge status={p.collectStatus}>
          {p.collectStatus === "READY" ? "Ready for collection" : null}
        </Badge>
      </div>
    </div>
  );
}
export function CheckList({ labels, values, onChange }) {
  return (
    <div className="cl-checklist">
      {labels.map(([key, label]) => (
        <label key={key}>
          <input
            type="checkbox"
            checked={!!values[key]}
            onChange={(e) => onChange({ ...values, [key]: e.target.checked })}
          />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
}
export function Stepper({ step }) {
  return (
    <ol className="cl-stepper" aria-label="Receiving progress">
      {["Scan", "Check", "Store"].map((label, i) => (
        <li
          key={label}
          aria-current={step === i ? "step" : undefined}
          className={i <= step ? "cl-step-active" : ""}
        >
          <span>{i < step ? <Check size={18} /> : i + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}
export function Fields({ rows }) {
  return (
    <dl className="cl-fields">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Search({ value, setValue, placeholder }) {
  return (
    <div className="cl-search-wrap">
      <SearchIcon size={19} aria-hidden="true" />
      <input
        className="cl-search"
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      {value && (
        <button aria-label="Clear search" onClick={() => setValue("")}>
          <X size={19} />
        </button>
      )}
    </div>
  );
}
export function Filters({ options, value, onChange }) {
  return (
    <div className="cl-filters" aria-label="Filter records">
      {options.map(([id, label]) => (
        <button
          key={id}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function TaskActions({ children }) {
  const { actionHost } = useCollect();
  return actionHost
    ? createPortal(
        <div className="cl-task-actions">{children}</div>,
        actionHost,
      )
    : null;
}
