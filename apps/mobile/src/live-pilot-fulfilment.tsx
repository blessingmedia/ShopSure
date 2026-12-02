import React, { useEffect, useRef, useState } from "react";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { liveRequest } from "./live-api";
import {
  Button,
  Card,
  Empty,
  Field,
  Label,
  Notice,
  Screen,
  Skeleton,
} from "./ui";

export type PilotStaffRole = "deliverer" | "pickup_operator";
type StaffAction = "dispatch" | "receive" | "release";
type PilotOrder = {
  id: string;
  status: string;
  method: string;
  centre_id: string | null;
  centre_name?: string;
  items: {
    name: string;
    quantity: number;
    size?: string | null;
    colour?: string | null;
  }[];
};

export const pilotStatus: Readonly<Record<string, string>> = {
  pilot_confirmed: "Pilot order confirmed",
  pilot_packed: "Packed",
  pilot_assigned: "Courier assigned",
  pilot_in_transit: "In transit to pickup centre",
  pilot_ready_for_pickup: "Ready for pickup",
  pilot_released: "Collected",
  pilot_canceled: "Pilot order canceled",
};

const actions: Record<PilotStaffRole, Record<string, [StaffAction, string]>> = {
  deliverer: { pilot_assigned: ["dispatch", "Dispatch to centre"] },
  pickup_operator: {
    pilot_in_transit: ["receive", "Receive at centre"],
    pilot_ready_for_pickup: ["release", "Release pickup"],
  },
};

export function LivePilotStaffWorkspace({
  role,
  signOut,
  onExpired,
}: {
  role: PilotStaffRole;
  signOut: () => Promise<void>;
  onExpired: () => void;
}) {
  const [orders, setOrders] = useState<PilotOrder[]>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingOrder, setPendingOrder] = useState<string>();
  const reading = useRef(false);
  const writing = useRef(false);

  function sessionExpired(failure: unknown) {
    if (failure instanceof ApiFailure && failure.status === 401) onExpired();
  }

  async function refresh() {
    if (reading.current) return;
    reading.current = true;
    setLoading(true);
    setError("");
    try {
      const next = await liveRequest<{ orders: PilotOrder[] }>(
        "/api/pilot/fulfilment",
      );
      setOrders(next.orders);
    } catch (failure) {
      sessionExpired(failure);
      setError((failure as Error).message);
    } finally {
      reading.current = false;
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function save(id: string, action: StaffAction, code?: string) {
    if (reading.current || writing.current) return;
    writing.current = true;
    setPendingOrder(id);
    try {
      await liveRequest(
        `/api/pilot/fulfilment/${encodeURIComponent(id)}`,
        "POST",
        {
          action,
          ...(code && { code }),
        },
      );
      await refresh();
    } catch (failure) {
      sessionExpired(failure);
      throw failure;
    } finally {
      writing.current = false;
      setPendingOrder(undefined);
    }
  }

  return (
    <Screen
      title={role === "deliverer" ? "ShopSure Courier" : "ShopSure Collect"}
      back={false}
    >
      {error && <Notice message={error} retry={() => void refresh()} />}
      {loading && !orders && <Skeleton label="Loading fulfilment orders" />}
      {!loading && !error && orders?.length === 0 && (
        <Empty
          title="No pilot orders in your queue"
          action="Refresh orders"
          onPress={() => void refresh()}
        />
      )}
      {!loading &&
        !error &&
        orders?.map((order) => (
          <PilotStaffOrder
            key={order.id}
            order={order}
            role={role}
            save={save}
            refresh={refresh}
            pending={pendingOrder === order.id}
            disabled={Boolean(pendingOrder)}
          />
        ))}
      {!loading && !error && Boolean(orders?.length) && (
        <Button
          title="Refresh orders"
          variant="secondary"
          disabled={Boolean(pendingOrder)}
          onPress={() => void refresh()}
        />
      )}
      <Button
        title="Sign out"
        variant="secondary"
        disabled={Boolean(pendingOrder)}
        onPress={() => void signOut()}
      />
    </Screen>
  );
}

function PilotStaffOrder({
  order,
  role,
  save,
  refresh,
  pending,
  disabled,
}: {
  order: PilotOrder;
  role: PilotStaffRole;
  save: (id: string, action: StaffAction, code?: string) => Promise<void>;
  refresh: () => Promise<void>;
  pending: boolean;
  disabled: boolean;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const available =
    order.method === "pickup" ? actions[role][order.status] : undefined;
  const hasCode = available?.[0] === "release";

  async function submit(action: StaffAction) {
    setError("");
    try {
      await save(
        order.id,
        action,
        hasCode ? code.trim().toUpperCase() : undefined,
      );
    } catch (failure) {
      const invalidCode =
        failure instanceof ApiFailure && failure.code === "invalid_pickup_code";
      setError(
        invalidCode
          ? "Check the pickup code and try again."
          : (failure as Error).message,
      );
      setNeedsRefresh(
        !invalidCode &&
          failure instanceof ApiFailure &&
          (failure.outcomeUnknown || failure.status === 409),
      );
    }
  }

  return (
    <Card>
      <Label strong>Order {order.id.slice(0, 8)}</Label>
      <Label>{pilotStatus[order.status] ?? order.status}</Label>
      {order.centre_id && (
        <Label meta>Pickup centre {order.centre_name ?? order.centre_id}</Label>
      )}
      {order.items.map((item, index) => (
        <Label key={index}>
          {item.quantity} × {item.name}
          {item.size ? ` · Size ${item.size}` : ""}
          {item.colour ? ` · Colour ${item.colour}` : ""}
        </Label>
      ))}
      {hasCode && (
        <Field
          label="Pickup code"
          maxLength={16}
          value={code}
          editable={!disabled && !needsRefresh}
          autoCapitalize="characters"
          autoCorrect={false}
          onChangeText={setCode}
        />
      )}
      {available && (
        <Button
          title={pending ? "Saving..." : available[1]}
          disabled={
            disabled ||
            needsRefresh ||
            (hasCode && !/^[a-f0-9]{16}$/i.test(code.trim()))
          }
          onPress={() => void submit(available[0])}
        />
      )}
      {error && (
        <Notice
          message={error}
          retry={needsRefresh ? () => void refresh() : undefined}
          retryLabel="Refresh orders"
        />
      )}
    </Card>
  );
}
