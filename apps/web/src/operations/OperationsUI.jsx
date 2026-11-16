// Native accessible tables/selects preserve established filtering and keyboard contracts in this additive ReUI refresh.
import React, { useContext, useEffect, useRef, useState } from "react";
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Inbox,
  Download,
} from "lucide-react";
import { OperationsContext } from "./OperationsContext";
import { Badge as RegistryBadge } from "../components/reui/badge";

export const label = (value) =>
  String(value || "Not recorded")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
export const date = (at) =>
  at
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Africa/Harare",
      }).format(at)
    : "Not recorded";
export const money = (cents) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    (cents || 0) / 100,
  );
export function Badge({ children }) {
  const text = String(children || "Not recorded");
  const type = /exception|reject|high|unavailable|revoked|issue/i.test(text)
    ? "red"
    : /pending|review|await|setup|changes|expired|packing/i.test(text)
      ? "amber"
      : /approved|active|published|collected|delivered|resolved|ready|operational/i.test(
            text,
          )
        ? "green"
        : "neutral";
  return (
    <RegistryBadge
      variant={
        {
          red: "destructive-light",
          amber: "warning-light",
          green: "success-light",
          neutral: "outline",
        }[type]
      }
    >
      {label(text)}
    </RegistryBadge>
  );
}
export function Card({ title, aside, children, className = "" }) {
  return (
    <section className={`op-card ${className}`}>
      {(title || aside) && (
        <div className="op-card-heading">
          <h2>{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}
export function Empty({
  title = "No matching records",
  children = "Try another search or change the filters.",
}) {
  return (
    <div className="op-empty">
      <Inbox size={30} />
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
export function Field({ label: caption, children }) {
  const id = React.useId();
  const control = React.Children.toArray(children).some(
    (c) =>
      React.isValidElement(c) &&
      ["input", "select", "textarea"].includes(c.type),
  );
  return (
    <div className="op-field">
      {control ? <label htmlFor={id}>{caption}</label> : <span>{caption}</span>}
      {React.Children.map(children, (c) =>
        React.isValidElement(c) &&
        ["input", "select", "textarea"].includes(c.type)
          ? React.cloneElement(c, { id })
          : c,
      )}
    </div>
  );
}
export function Modal({ title, children, onClose, wide = false }) {
  const ref = useRef(null);
  const context = useContext(OperationsContext);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`op-dialog ${wide ? "wide" : ""}`}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="op-dialog-head">
        <h2>{title}</h2>
        <button className="op-icon" aria-label="Close dialog" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      <div className="op-dialog-body">
        {context?.feedback?.error && (
          <div className="op-banner error" role="alert">
            {context.feedback.message}
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}
export function Confirm({ title, children, onConfirm, onClose, busy }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="op-confirm-copy">{children}</div>
      <div className="op-actions">
        <button className="op-button" onClick={onClose}>
          Cancel
        </button>
        <button
          className="op-button primary"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Saving…" : "Confirm decision"}
        </button>
      </div>
    </Modal>
  );
}
export function SearchInput({
  value,
  onChange,
  placeholder = "Search records…",
  name = "Search records",
}) {
  return (
    <label className="op-search">
      <Search size={18} />
      <input
        type="search"
        aria-label={name}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Table({
  rows,
  columns,
  onOpen,
  keyOf = (r) => r.id,
  empty,
  exportName,
  pageSize = 8,
  search = true,
  initialQuery = "",
  initialStatus = "",
  statusOf = (r) => r.status,
  extra,
}) {
  const { download } = useContext(OperationsContext);
  const [q, setQ] = useState(initialQuery),
    [status, setStatus] = useState(initialStatus),
    [page, setPage] = useState(0),
    [sort, setSort] = useState(null);
  useEffect(() => {
    setStatus(initialStatus);
    setPage(0);
  }, [initialStatus]);
  const statuses = [...new Set(rows.map(statusOf).filter(Boolean))];
  let filtered = rows.filter(
    (r) =>
      (!status || statusOf(r) === status) &&
      (!q ||
        columns.some((c) =>
          String(c.value(r) ?? "")
            .toLowerCase()
            .includes(q.toLowerCase()),
        )),
  );
  if (sort) {
    const c = columns.find((c) => c.key === sort.key);
    filtered = [...filtered].sort(
      (a, b) =>
        String(c.value(a) ?? "").localeCompare(
          String(c.value(b) ?? ""),
          undefined,
          { numeric: true },
        ) * sort.direction,
    );
  }
  const safePage = Math.min(
    page,
    Math.max(0, Math.ceil(filtered.length / pageSize) - 1),
  );
  const visible = filtered.slice(
    safePage * pageSize,
    (safePage + 1) * pageSize,
  );
  return (
    <>
      <div className="op-toolbar">
        {search && (
          <SearchInput
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(0);
            }}
          />
        )}
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All statuses</option>
          {[...new Set([...statuses, ...(status ? [status] : [])])].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {extra}
        <select
          className="op-mobile-sort"
          aria-label="Sort records"
          value={sort ? `${sort.key}:${sort.direction}` : ""}
          onChange={(e) => {
            const [key, direction] = e.target.value.split(":");
            setSort(key ? { key, direction: Number(direction) } : null);
          }}
        >
          <option value="">Sort records</option>
          {columns.flatMap((c) => [
            <option key={c.key + "asc"} value={`${c.key}:1`}>
              {c.title} {String.fromCharCode(8593)}
            </option>,
            <option key={c.key + "desc"} value={`${c.key}:-1`}>
              {c.title} {String.fromCharCode(8595)}
            </option>,
          ])}
        </select>
        {exportName && (
          <button
            className="op-button"
            onClick={() =>
              download(
                filtered.map((r) =>
                  Object.fromEntries(columns.map((c) => [c.title, c.value(r)])),
                ),
                columns.map((c) => c.title),
                exportName,
              )
            }
          >
            <Download size={16} />
            Export CSV
          </button>
        )}
      </div>
      {!visible.length ? (
        <Empty title={empty} />
      ) : (
        <div className="op-table-wrap">
          <table className="op-table">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key} scope="col">
                    <button
                      onClick={() =>
                        setSort({
                          key: c.key,
                          direction: sort?.key === c.key ? -sort.direction : 1,
                        })
                      }
                    >
                      {c.title}
                      <ArrowUpDown size={12} />
                    </button>
                  </th>
                ))}
                {onOpen && (
                  <th scope="col">
                    <span className="sr-only">Details</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={keyOf(r)}>
                  {columns.map((c, i) => (
                    <td key={c.key} data-label={c.title}>
                      {i === 0 && onOpen ? (
                        <button className="op-link" onClick={() => onOpen(r)}>
                          {c.render ? c.render(r) : c.value(r)}
                        </button>
                      ) : c.render ? (
                        c.render(r)
                      ) : (
                        c.value(r)
                      )}
                    </td>
                  ))}
                  {onOpen && (
                    <td className="op-row-action">
                      <button
                        className="op-icon"
                        aria-label={`View ${columns[0].value(r)}`}
                        onClick={() => onOpen(r)}
                      >
                        <ChevronRight size={17} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="op-pagination">
        <span>
          {filtered.length
            ? `${safePage * pageSize + 1}–${Math.min((safePage + 1) * pageSize, filtered.length)} of ${filtered.length} records`
            : "0 records"}
        </span>
        <div>
          <button
            className="op-icon"
            aria-label="Previous page"
            disabled={!safePage}
            onClick={() => setPage(safePage - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <span>
            {safePage + 1} /{" "}
            {Math.max(1, Math.ceil(filtered.length / pageSize))}
          </span>
          <button
            className="op-icon"
            aria-label="Next page"
            disabled={(safePage + 1) * pageSize >= filtered.length}
            onClick={() => setPage(safePage + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </>
  );
}
export function Timeline({ events = [] }) {
  return events.length ? (
    <ol className="op-timeline">
      {events.map((e, i) => (
        <li key={e.eventId || i}>
          <strong>{label(e.type || e.action || e.status || e.message)}</strong>
          <p>
            {date(e.at)}
            {e.actorId || e.actor ? ` · ${e.actorId || e.actor}` : ""}
          </p>
          {(e.reason || e.text) && <p>{e.reason || e.text}</p>}
        </li>
      ))}
    </ol>
  ) : (
    <p className="op-muted">No recorded events.</p>
  );
}
