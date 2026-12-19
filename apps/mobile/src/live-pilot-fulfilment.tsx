import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { liveRequest } from "./live-api";
import {
  Button,
  Card,
  Empty,
  Field,
  Heading,
  Label,
  Notice,
  Row,
  Screen,
  Skeleton,
} from "./ui";
import { WorkspaceHeader, WorkspaceMetrics, WorkspaceStatus } from "./workspace-ui";

export type PilotStaffRole = "deliverer" | "pickup_operator";
type StaffAction = "dispatch" | "receive" | "release" | "deliver";
type PilotOrder = {
  id: string;
  status: string;
  method: string;
  centre_id: string | null;
  centre_name?: string;
  destination?: { street: string; area: string; town: string };
  items: {
    name: string;
    quantity: number;
    size?: string | null;
    colour?: string | null;
  }[];
};

export const pilotStatus: Readonly<Record<string, string>> = {
  pilot_confirmed: "Order confirmed",
  pilot_packed: "Packed",
  pilot_assigned: "Courier assigned",
  pilot_in_transit: "In transit",
  pilot_ready_for_pickup: "Ready for pickup",
  pilot_released: "Collected",
  pilot_delivered: "Delivered",
  pilot_canceled: "Cancelled",
};

const completed = new Set(["pilot_released", "pilot_delivered", "pilot_canceled"]);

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
    if (failure instanceof ApiFailure && [401, 403].includes(failure.status)) {
      setOrders(undefined);
      onExpired();
      return true;
    }
    return false;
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
      if (sessionExpired(failure)) return;
      setOrders((current) =>
        current?.map(({ destination: _destination, ...order }) => order),
      );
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
      if (action === "deliver") {
        setOrders((current) =>
          current?.map((order) =>
            order.id === id
              ? { ...order, status: "pilot_delivered", destination: undefined }
              : order,
          ),
        );
      }
      await refresh();
    } catch (failure) {
      sessionExpired(failure);
      throw failure;
    } finally {
      writing.current = false;
      setPendingOrder(undefined);
    }
  }

  const courier = role === "deliverer";
  const title = courier ? "Courier" : "Collect";
  const finished = orders?.filter((order) => completed.has(order.status)) ?? [];
  const open = orders?.filter((order) => !completed.has(order.status)) ?? [];
  const visible = [...open, ...finished];

  return (
    <Screen
      title={title}
      back={false}
      density="compact"
      header={<WorkspaceHeader title={title} action={
        <Button
          title="Sign out"
          variant="outline"
          disabled={Boolean(pendingOrder)}
          onPress={() => void signOut()}
        />
      } />}
    >
      <View style={{ gap: 4 }}>
        <Heading>{courier ? "Assigned deliveries" : "Collection queue"}</Heading>
        <Label meta>{courier ? "Pickups and deliveries assigned to you" : "Parcels assigned to your collection centre"}</Label>
      </View>
      {error && <Notice message={error} retry={() => void refresh()} retryLabel="Refresh orders" />}
      {loading && <View accessibilityLabel="Loading orders" accessibilityLiveRegion="polite" style={{ gap: 16 }}>
        <Card><Skeleton /><Skeleton /></Card>
        <Card><Skeleton /><Skeleton /></Card>
      </View>}
      {!loading && !error && orders?.length === 0 && (
        <Empty
          title={courier ? "No assigned deliveries" : "No parcels at this centre"}
          action="Refresh orders"
          onPress={() => void refresh()}
        />
      )}
      {!loading && !error && !!orders?.length && <WorkspaceMetrics metrics={[
        { label: "Open", value: open.length, icon: "cube-outline" },
        { label: courier ? "On route" : "Awaiting collection",
          value: open.filter((order) => order.status === (courier ? "pilot_in_transit" : "pilot_ready_for_pickup")).length,
          icon: courier ? "navigate-outline" : "scan-outline" },
        { label: "Completed", value: finished.filter((order) => order.status !== "pilot_canceled").length, icon: "checkmark-circle-outline" },
      ]} />}
      {!loading &&
        visible.map((order, index) => (
          <React.Fragment key={order.id}>
            {index === open.length && <Heading>History</Heading>}
            <PilotStaffOrder
              order={order}
              role={role}
              save={save}
              refresh={refresh}
              pending={pendingOrder === order.id}
              disabled={Boolean(pendingOrder || error)}
            />
          </React.Fragment>
        ))}
      {!loading && !error && Boolean(orders?.length) && (
        <Button
          title="Refresh orders"
          variant="secondary"
          disabled={Boolean(pendingOrder)}
          onPress={() => void refresh()}
        />
      )}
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
  const deliveryActions: Record<string, [StaffAction, string]> = {
    pilot_assigned: ["dispatch", "Dispatch delivery"],
    pilot_in_transit: ["deliver", "Confirm delivery"],
  };
  const delivery = order.method === "delivery";
  const available = delivery
    ? role === "deliverer"
      ? deliveryActions[order.status]
      : undefined
    : actions[role][order.status];
  const hasCode = available?.[0] === "release" || available?.[0] === "deliver";
  const codeLabel = delivery ? "Delivery code" : "Pickup code";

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
          ? `Check the ${codeLabel.toLowerCase()} and try again.`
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
      <View style={{ gap: 6 }}>
        <Label meta>{delivery ? "Home delivery" : "Collection centre"}</Label>
        <Row>
          <Label strong>Order {order.id.slice(0, 8).toUpperCase()}</Label>
          <WorkspaceStatus
            label={pilotStatus[order.status] ?? "Check order status"}
            tone={order.status === "pilot_canceled" ? "danger" : available ? "active" : "neutral"}
          />
        </Row>
      </View>
      {order.centre_id && (
        <Label>{order.centre_name ?? "Assigned collection centre"}</Label>
      )}
      {order.destination && (
        <Label>
          {order.destination.street}, {order.destination.area},{" "}
          {order.destination.town}
        </Label>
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
          label={codeLabel}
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
