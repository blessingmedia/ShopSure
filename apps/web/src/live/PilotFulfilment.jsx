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
  const courier = couriers.find(({ id }) => id === order.courier_id);

  async function submit(event) {
    event.preventDefault();
    if (!action || lock.current || needsRefresh) return;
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
      setFailure(error.message);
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
                {couriers.map(({ id, name }) => (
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
              pending || needsRefresh || (action === "assign" && !courierId)
            }
          >
            {pending ? "Saving…" : label}
          </Button>
        </form>
      )}
      {action === "assign" && !couriers.length && (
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

export function PilotFulfilment({ orders, couriers, role, save, refresh }) {
  if (!orders.length)
    return (
      <div className="staff-record-message">
        <Empty
          title="No pilot orders to display"
          action={
            <Button type="button" size="sm" variant="outline" onClick={refresh}>
              Refresh
            </Button>
          }
        >
          Pilot orders visible to your role will appear here.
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
