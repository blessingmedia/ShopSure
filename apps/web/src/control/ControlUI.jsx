import React, { useMemo, useState } from "react";
import { Search, ChevronRight, ArrowUpRight, Inbox } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/reui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
} from "../components/ui/alert-dialog";
import {
  DataGrid,
  DataGridContainer,
  dataGridFeatures,
} from "../components/reui/data-grid/data-grid";
import { DataGridScrollArea } from "../components/reui/data-grid/data-grid-scroll-area";
import { DataGridTable } from "../components/reui/data-grid/data-grid-table";
import { useTable } from "@tanstack/react-table";
import { useControl } from "./ControlContext";
export { Button, Input };
export const roleName = (r) =>
  ({
    customer: "Customer",
    retailer: "Retailer",
    deliverer: "Deliverer",
    pickup: "Pickup Centre",
    admin: "Admin",
    superadmin: "Superadmin",
  })[r] || r;
export function Status({ children }) {
  const text = String(children);
  const variant = /suspend|revok|unavailable|critical|blocked/i.test(text)
    ? "destructive-light"
    : /pending|degrad|change requested|warning|paused|investigat/i.test(text)
      ? "warning-light"
      : /active|approved|confirm|completed|resolved|operational|accepted/i.test(
            text,
          )
        ? "success-light"
        : "outline";
  return (
    <Badge variant={variant} radius="full">
      {text}
    </Badge>
  );
}
export function Panel({
  title,
  description,
  icon: Icon,
  action,
  children,
  className = "",
}) {
  return (
    <Card className={`ct-panel ${className}`}>
      <CardHeader>
        <div className="ct-panel-title">
          {Icon && <Icon size={23} aria-hidden="true" />}
          <div>
            <CardTitle>
              <h2>{title}</h2>
            </CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {action && <div className="ct-panel-action">{action}</div>}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
export function DetailPanel({
  selectedKey,
  onClose,
  title,
  description,
  action,
  children,
  ...props
}) {
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width:767px)").matches,
  );
  React.useEffect(() => {
    const media = matchMedia("(max-width:767px)");
    const change = () => setMobile(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  if (mobile && selectedKey)
    return (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent className="ct-layer ct-record-sheet">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {description ||
                "Review the selected record and its available actions."}
            </DialogDescription>
          </DialogHeader>
          {action && <div>{action}</div>}
          {children}
        </DialogContent>
      </Dialog>
    );
  return (
    <Panel title={title} description={description} action={action} {...props}>
      {children}
    </Panel>
  );
}
export function Field({ label, children }) {
  const id = React.useId();
  const { busy = false } = useControl() || {};
  return (
    <div className="ct-field">
      <label htmlFor={id}>{label}</label>
      {React.cloneElement(children, {
        id,
        disabled: busy || children.props.disabled,
      })}
    </div>
  );
}
export function SearchBox({ value, onChange, label = "Search records" }) {
  return (
    <label className="ct-search">
      <Search size={17} aria-hidden="true" />
      <Input
        type="search"
        aria-label={label}
        placeholder={`${label}…`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Facts({ items }) {
  return (
    <dl className="ct-facts">
      {items.map(([title, value]) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Empty({
  title = "No matching records",
  children = "Try another search or change the filters.",
  action,
}) {
  return (
    <div className="ct-empty">
      <Inbox size={25} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
export function Avatar({ name = "" }) {
  return (
    <span className="ct-avatar" aria-hidden="true">
      {name
        .split(" ")
        .slice(0, 2)
        .map((x) => x[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
export function Jump({ title, description, tag, onClick }) {
  return (
    <button type="button" className="ct-jump" onClick={onClick}>
      <span>
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      {tag && <Status>{tag}</Status>}
      <ArrowUpRight size={17} aria-hidden="true" />
    </button>
  );
}
export function Metrics({ items }) {
  return (
    <div className="ct-metrics">
      {items.map(([title, value, Icon]) => (
        <Card key={title} className="ct-metric">
          <div>
            {Icon && <Icon size={25} aria-hidden="true" />}
            <span>
              <strong>{value}</strong>
              <small>{title}</small>
            </span>
          </div>
        </Card>
      ))}
    </div>
  );
}
export function RecordList({
  rows,
  columns,
  selected,
  onSelect,
  label = "Records",
  emptyAction,
  tableClassName = "",
  paginate = true,
}) {
  const [page, setPage] = useState(0),
    [sorting, setSorting] = useState([]);
  const size = 6,
    safePage = Math.min(page, Math.max(0, Math.ceil(rows.length / size) - 1));
  const gridColumns = useMemo(
    () =>
      columns.map((c, i) => ({
        id: c.key,
        accessorKey: c.key,
        header: c.title,
        size: c.width || 150,
        meta: c.meta,
        cell: ({ row }) =>
          i === 0 && onSelect ? (
            <button
              type="button"
              className="ct-record-link"
              aria-pressed={selected === row.original.id}
              onClick={() => onSelect(row.original.id)}
            >
              {c.render ? c.render(row.original) : row.original[c.key]}
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          ) : c.render ? (
            c.render(row.original)
          ) : (
            row.original[c.key]
          ),
      })),
    [columns, selected, onSelect],
  );
  const data = paginate
    ? rows.slice(safePage * size, (safePage + 1) * size)
    : rows;
  const table = useTable({
    features: dataGridFeatures,
    columns: gridColumns,
    data,
    getRowId: (r) => r.id,
    state: { sorting },
    onSortingChange: setSorting,
  });
  if (!rows.length) return <Empty action={emptyAction} />;
  return (
    <>
      <div className="ct-desktop-records" role="region" aria-label={label}>
        <DataGrid
          table={table}
          recordCount={data.length}
          tableLayout={{ width: "auto", headerBackground: true }}
          tableClassNames={{ base: tableClassName }}
        >
          <DataGridContainer>
            <DataGridScrollArea>
              <DataGridTable />
            </DataGridScrollArea>
          </DataGridContainer>
        </DataGrid>
      </div>
      <div className="ct-mobile-records" aria-label={`${label} cards`}>
        {data.map((row) => (
          <article
            key={row.id}
            className={selected === row.id ? "selected" : ""}
          >
            <h3>
              {onSelect ? (
                <button
                  type="button"
                  className="ct-record-link"
                  onClick={() => onSelect(row.id)}
                  aria-pressed={selected === row.id}
                >
                  {columns[0].render
                    ? columns[0].render(row)
                    : row[columns[0].key]}
                  <ChevronRight size={16} />
                </button>
              ) : columns[0].render ? (
                columns[0].render(row)
              ) : (
                row[columns[0].key]
              )}
            </h3>
            <Facts
              items={columns
                .slice(1)
                .map((c) => [c.title, c.render ? c.render(row) : row[c.key]])}
            />
          </article>
        ))}
      </div>
      {paginate && (
        <div className="ct-pagination">
          <span>
            {safePage * size + 1}–{Math.min((safePage + 1) * size, rows.length)}{" "}
            of {rows.length}
          </span>
          <div>
            <Button
              type="button"
              variant="outline"
              disabled={!safePage}
              onClick={() => setPage(safePage - 1)}
            >
              Previous
            </Button>
            <span>
              {safePage + 1} / {Math.ceil(rows.length / size)}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={(safePage + 1) * size >= rows.length}
              onClick={() => setPage(safePage + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
export function ActionDialog({
  title,
  description,
  children,
  onClose,
  destructive = false,
}) {
  const { busy, feedback } = useControl();
  const Root = destructive ? AlertDialog : Dialog,
    Content = destructive ? AlertDialogContent : DialogContent,
    Header = destructive ? AlertDialogHeader : DialogHeader,
    Title = destructive ? AlertDialogTitle : DialogTitle,
    Description = destructive ? AlertDialogDescription : DialogDescription;
  return (
    <Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <Content
        className="ct-layer"
        {...(!destructive ? { showCloseButton: !busy } : {})}
      >
        <Header>
          <Title>{title}</Title>
          <Description>
            {description || "Review this action before continuing."}
          </Description>
        </Header>
        {feedback?.error && (
          <p role="alert" className="ct-error">
            {feedback.message}
          </p>
        )}
        {children}
      </Content>
    </Root>
  );
}
export function DialogActions({
  onClose,
  onConfirm,
  confirm = "Confirm change",
  destructive = false,
}) {
  const { busy } = useControl();
  return (
    <div className="ct-actions">
      <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
        Cancel
      </Button>
      <Button
        type="button"
        variant={destructive ? "destructive" : "default"}
        disabled={busy}
        onClick={onConfirm}
      >
        {busy ? "Saving…" : confirm}
      </Button>
    </div>
  );
}
