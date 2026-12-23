import React, { useRef, useState } from "react";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Empty } from "../control/ControlUI";

const statuses = {
  pilot_confirmed: "Confirmed",
  pilot_packed: "Packed",
  pilot_assigned: "Courier assigned",
  pilot_in_transit: "In transit",
  pilot_ready_for_pickup: "Ready for pickup",
  pilot_released: "Collected",
  pilot_delivered: "Delivered",
  pilot_canceled: "Canceled",
};

export function PilotFulfilmentFilters({
  reference,
  setReference,
  status,
  setStatus,
  onSearch,
}) {
  return (
    <form onSubmit={onSearch} className="mb-3 flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-xs">
        Order reference
        <Input
          value={reference}
          maxLength={36}
          pattern="[A-Fa-f0-9]{8}(?:\x2d[A-Fa-f0-9]{4}\x2d[A-Fa-f0-9]{4}\x2d[A-Fa-f0-9]{4}\x2d[A-Fa-f0-9]{12})?"
          title="Enter the eight-character order reference or the full order ID"
          onChange={(event) => setReference(event.target.value)}
        />
      </label>
      <div className="grid gap-1 text-xs">
        Status
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger size="sm" aria-label="Order status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {Object.entries(statuses).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" size="sm">
        Search orders
      </Button>
    </form>
  );
}

function PilotOrder({ order, couriers, role, save, refresh }) {
  const [courierId, setCourierId] = useState("");
  const [code, setCode] = useState("");
  const [failure, setFailure] = useState("");
  const [pending, setPending] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const lock = useRef(false);
  const actionByStatus = ["admin", "superadmin"].includes(role)
    ? {
        pilot_confirmed: ["pack", "Mark packed"],
        pilot_packed: ["assign", "Assign courier"],
      }
    : {
        pilot_in_transit: ["receive", "Receive at centre"],
        pilot_ready_for_pickup: ["release", "Release pickup"],
      };
  const [action, label] = actionByStatus[order.status] || [];
  const awaitingStudio = action === "pack" && order.retailer_ready === false;
  const available = couriers.filter((row) => row.on_shift !== false);
  const courier = couriers.find(({ id }) => id === order.courier_id);

  async function submit(event) {
    event.preventDefault();
    if (!action || awaitingStudio || lock.current || needsRefresh) return;
    lock.current = true;
    setPending(true);
    setFailure("");
    try {
      await save(`/api/pilot/fulfilment/${encodeURIComponent(order.id)}`, {
        action,
        ...(action === "assign" && { courier_id: courierId }),
        ...(action === "release" && { code: code.trim().toUpperCase() }),
      });
      refresh();
    } catch (error) {
      setFailure(
        error.code === "off_shift"
          ? "Your shift ended. Refresh to check your status."
          : error.code === "pilot_courier_unavailable"
            ? "This courier is unavailable. Refresh to choose someone on shift."
            : error.message,
      );
      setNeedsRefresh(error.outcomeUnknown || error.status === 409);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <li className="flex flex-col gap-2 border-b pb-3 text-sm last:border-b-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{order.id.slice(0, 8)}</span>
        <Badge
          variant={
            [
              "pilot_ready_for_pickup",
              "pilot_released",
              "pilot_delivered",
            ].includes(order.status)
              ? "success-light"
              : order.status === "pilot_canceled"
                ? "destructive-light"
                : "outline"
          }
        >
          {statuses[order.status] ?? order.status}
        </Badge>
        <span className="text-xs text-muted-foreground">
          {order.method === "pickup" ? "Pickup" : "Delivery"}
        </span>
      </div>
      {order.priority_delivery && (
        <div>
          <Badge variant="secondary">Priority delivery</Badge>
        </div>
      )}
      {action === "pack" && order.retailer_ready === true && (
        <div>
          <Badge variant="success-light">Ready in Studio</Badge>
        </div>
      )}
      {awaitingStudio && (
        <p className="text-xs text-muted-foreground">
          Waiting for {order.studio_name || "the retailer"} to mark the order
          ready.
        </p>
      )}
      {(order.centre_name || courier) && (
        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          {order.centre_name && <span>{order.centre_name}</span>}
          {courier && <span>Courier {courier.name}</span>}
        </div>
      )}
      <ul className="flex flex-col gap-1 text-muted-foreground">
        {order.items?.map((item, index) => (
          <li key={index}>
            {item.quantity} × {item.name}
            {item.size ? ` · Size ${item.size}` : ""}
            {item.colour ? ` · Colour ${item.colour}` : ""}
          </li>
        ))}
      </ul>
      {action && (
        <form onSubmit={submit} className="staff-order-actions">
          {action === "assign" && (
            <Select
              value={courierId}
              onValueChange={setCourierId}
              disabled={pending}
            >
              <SelectTrigger size="sm" aria-label="Courier">
                <SelectValue placeholder="Choose courier" />
              </SelectTrigger>
              <SelectContent>
                {available.map(({ id, name }) => (
                  <SelectItem key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {action === "release" && (
            <label className="flex flex-col gap-1 text-xs">
              Pickup code
              <Input
                required
                pattern="[A-Fa-f0-9]{16}"
                maxLength={16}
                value={code}
                disabled={pending}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
          )}
          <Button
            type="submit"
            size="sm"
            disabled={
              pending ||
              needsRefresh ||
              awaitingStudio ||
              (action === "assign" &&
                !available.some((row) => row.id === courierId))
            }
          >
            {pending ? "Saving…" : label}
          </Button>
        </form>
      )}
      {action === "assign" && !available.length && (
        <p className="text-xs text-muted-foreground">
          No couriers are available for assignment.
        </p>
      )}
      {failure && (
        <p role="status" className="text-destructive">
          {failure}
        </p>
      )}
      {needsRefresh && (
        <div>
          <Button type="button" size="sm" variant="outline" onClick={refresh}>
            Refresh orders
          </Button>
        </div>
      )}
    </li>
  );
}

function ShiftPanel({ shift, team, save, refresh }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  async function change() {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    try {
      await save("/api/pilot/shift", {
        on_shift: !shift.on_shift,
        revision: shift.revision,
      });
      refresh();
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <section aria-label="Shifts" className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">
          {shift ? "My shift" : "Staff shifts"}
        </h3>
        {shift && (
          <>
            <Badge variant={shift.on_shift ? "success-light" : "outline"}>
              {shift.on_shift ? "On shift" : "Off shift"}
            </Badge>
            <Button
              type="button"
              size="sm"
              disabled={pending || failed}
              onClick={change}
            >
              {pending
                ? "Saving…"
                : shift.on_shift
                  ? "End shift"
                  : "Start shift"}
            </Button>
          </>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={refresh}
        >
          Refresh shifts
        </Button>
      </div>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          Refresh shifts to check whether your change went through.
        </p>
      )}
      {team &&
        (team.length ? (
          <details>
            <summary className="cursor-pointer text-sm">
              {team.filter((person) => person.on_shift).length} of {team.length}{" "}
              on shift
            </summary>
            <ul className="grid gap-2">
              {team.map((person) => (
                <li
                  key={person.id}
                  className="flex flex-wrap items-center gap-2 text-sm"
                >
                  <span className="break-words">
                    {person.name} ·{" "}
                    {person.role === "deliverer"
                      ? "Deliverer"
                      : (person.centre ?? "Collection Centre")}
                  </span>
                  <Badge
                    variant={person.on_shift ? "success-light" : "outline"}
                  >
                    {person.on_shift ? "On shift" : "Off shift"}
                  </Badge>
                  {person.changed_at && (
                    <time
                      dateTime={person.changed_at}
                      className="text-xs text-muted-foreground"
                    >
                      {new Date(person.changed_at).toLocaleString()}
                    </time>
                  )}
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <p className="text-sm">
            Invite your first team member from Pickup Centres.
          </p>
        ))}
    </section>
  );
}

export function PilotFulfilment({ shift, team, ...props }) {
  return (
    <div className="grid gap-4">
      {(shift || team) && (
        <ShiftPanel
          shift={shift}
          team={team}
          save={props.save}
          refresh={props.refresh}
        />
      )}
      {shift?.on_shift !== false && <FulfilmentOrders {...props} />}
    </div>
  );
}

function FulfilmentOrders({
  orders,
  couriers,
  role,
  save,
  refresh,
  clearFilters,
}) {
  if (!orders.length)
    return (
      <div className="staff-record-message">
        <Empty
          title={
            clearFilters
              ? "No matching pilot orders"
              : "No pilot orders to display"
          }
          action={
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={clearFilters ?? refresh}
            >
              {clearFilters ? "Clear filters" : "Refresh"}
            </Button>
          }
        >
          {clearFilters
            ? "Check the reference or try another status."
            : "Pilot orders visible to your role will appear here."}
        </Empty>
      </div>
    );
  return (
    <ul className="flex flex-col gap-3">
      {orders.map((order) => (
        <PilotOrder
          key={order.id}
          order={order}
          couriers={couriers}
          role={role}
          save={save}
          refresh={refresh}
        />
      ))}
    </ul>
  );
}
