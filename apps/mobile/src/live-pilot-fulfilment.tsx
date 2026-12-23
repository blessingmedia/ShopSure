import React, { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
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
import {
  WorkspaceHeader,
  WorkspaceMetrics,
  WorkspaceStatus,
} from "./workspace-ui";

import { CourierNavigation } from "./courier-presentation";
import { CollectNavigation } from "./collect-presentation";
import { Scanner } from "./scanner";

type Shift = {
  name?: string;
  centre?: string | null;
  on_shift: boolean;
  revision: string | null;
  changed_at: string | null;
};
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

const completed = new Set([
  "pilot_released",
  "pilot_delivered",
  "pilot_canceled",
]);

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
  const courier = role === "deliverer";
  const home = courier ? "Tasks" : "Parcels";
  const [tab, setTab] = useState(home);
  const [shift, setShift] = useState<Shift>();
  const [changing, setChanging] = useState(false);
  const [selected, setSelected] = useState("");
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
      const next = await liveRequest<{ orders: PilotOrder[]; shift?: Shift }>(
        "/api/pilot/fulfilment",
      );
      setShift(next.shift);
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
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && !writing.current) void refresh();
    });
    return () => subscription.remove();
  }, []);

  async function changeShift() {
    if (!shift || reading.current || writing.current) return;
    writing.current = true;
    setChanging(true);
    setOrders(undefined);
    try {
      await liveRequest("/api/pilot/shift", "POST", {
        on_shift: !shift.on_shift,
        revision: shift.revision,
      });
      setTab(home);
      setSelected("");
      await refresh();
    } catch (failure) {
      if (!sessionExpired(failure)) {
        setShift(undefined);
        setError(
          failure instanceof ApiFailure && failure.code === "staff_courier_in_use"
            ? "Complete your assigned handoffs before ending your shift."
            : "Refresh to check your current shift before trying again.",
        );
      }
    } finally {
      writing.current = false;
      setChanging(false);
    }
  }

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
      if (action === "deliver" || action === "release") {
        const status =
          action === "deliver" ? "pilot_delivered" : "pilot_released";
        setOrders((current) =>
          current?.map((order) =>
            order.id === id
              ? { ...order, status, destination: undefined }
              : order,
          ),
        );
        setTab("History");
      }
      await refresh();
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.code === "off_shift") {
        setOrders(undefined);
        await refresh();
      } else sessionExpired(failure);
      throw failure;
    } finally {
      writing.current = false;
      setPendingOrder(undefined);
    }
  }

  const title = courier ? "Courier" : "Collect";
  const finished = orders?.filter((order) => completed.has(order.status)) ?? [];
  const open = orders?.filter((order) => !completed.has(order.status)) ?? [];
  const route = open.filter((order) => order.status === "pilot_in_transit");
  const visible =
    tab === "History"
      ? finished
      : tab === "Route"
        ? route
        : tab === "Scan"
          ? open.filter((order) => order.id === selected)
          : open;
  const disabled = Boolean(loading || changing || pendingOrder);
  const Navigation = courier ? CourierNavigation : CollectNavigation;
  const off = shift?.on_shift === false;
  const heading =
    tab === home
      ? courier
        ? "Assigned deliveries"
        : "Collection queue"
      : tab === "Profile"
        ? "My shift"
        : tab === "Route"
          ? "On route"
          : tab;
  return (
    <Screen
      title={title}
      back={false}
      density="compact"
      contentKey={tab}
      header={
        <WorkspaceHeader
          title={title}
          action={
            <Button
              title="Sign out"
              variant="outline"
              disabled={disabled}
              onPress={() => void signOut()}
            />
          }
        />
      }
      footer={
        <Navigation
          tab={tab}
          onSelect={(value) => {
            if (disabled) return;
            setSelected("");
            setTab(value);
          }}
        />
      }
    >
      <Heading>{heading}</Heading>
      {error && (
        <Notice
          message={error}
          retry={() => void refresh()}
          retryLabel="Refresh orders"
        />
      )}
      {(loading || changing) && (
        <View
          accessibilityLabel="Loading orders"
          accessibilityLiveRegion="polite"
          style={{ gap: 16 }}
        >
          <Card>
            <Skeleton />
            <Skeleton />
          </Card>
          <Card>
            <Skeleton />
            <Skeleton />
          </Card>
        </View>
      )}
      {!loading && !changing && !error && (
        <>
          {shift && (off || tab === "Profile") && (
            <Card spacing="compact">
              <WorkspaceStatus
                label={off ? "Off shift" : "On shift"}
                tone={off ? "neutral" : "active"}
              />
              <Label strong>
                {courier ? "Deliverer" : (shift.centre ?? "Collection Centre")}
              </Label>
              {shift.name && <Label>{shift.name}</Label>}
              <Label meta>
                {shift.changed_at
                  ? (off ? "Ended " : "Started ") +
                    new Date(shift.changed_at).toLocaleString()
                  : "Start your shift to see assigned work."}
              </Label>
              <Button
                title={off ? "Start shift" : "End shift"}
                icon={off ? "play-circle-outline" : "stop-circle-outline"}
                disabled={disabled}
                variant={off ? "primary" : "outline"}
                onPress={() => void changeShift()}
              />
            </Card>
          )}
          {shift && !off && tab === home && (
            <Row>
              <WorkspaceStatus label="On shift" tone="active" />
              {!courier && shift.centre && <Label meta>{shift.centre}</Label>}
            </Row>
          )}
          {tab === "Profile" && (
            <Card>
              <Label strong>
                {courier ? "Deliverer access" : "Collection Centre access"}
              </Label>
              <Label>
                {courier
                  ? "Dispatch assigned orders and confirm home deliveries with the recipient’s code."
                  : "Receive incoming parcels and check the customer’s code before release."}
              </Label>
              <Button
                title="Back to queue"
                variant="secondary"
                onPress={() => setTab(home)}
              />
            </Card>
          )}
          {!off && tab === home && !!orders?.length && (
            <WorkspaceMetrics
              metrics={[
                { label: "Open", value: open.length, icon: "cube-outline" },
                {
                  label: courier ? "On route" : "Awaiting collection",
                  value: courier
                    ? route.length
                    : open.filter(
                        (order) => order.status === "pilot_ready_for_pickup",
                      ).length,
                  icon: courier ? "navigate-outline" : "scan-outline",
                },
                {
                  label: "Completed",
                  value: finished.filter(
                    (order) => order.status !== "pilot_canceled",
                  ).length,
                  icon: "checkmark-circle-outline",
                },
              ]}
            />
          )}
          {!off && tab === "Scan" && (
            <Card>
              <Label>
                Scan an order reference or enter the first eight characters.
                Check the parcel before confirming.
              </Label>
              <Scanner
                purpose="Scan order reference"
                manualLabel="Order reference"
                onCode={async (raw) => {
                  const ref = raw.trim().toLowerCase();
                  const matches = open.filter(
                    (order) => order.id === ref || order.id.slice(0, 8) === ref,
                  );
                  if (matches.length !== 1) {
                    setSelected("");
                    throw new Error(
                      "No unique open parcel found. Check the reference or refresh orders.",
                    );
                  }
                  setSelected(matches[0].id);
                }}
              />
            </Card>
          )}
          {!off && tab !== "Profile" && !visible.length && tab !== "Scan" && (
            <Empty
              title={
                tab === "History"
                  ? "No completed orders"
                  : tab === "Route"
                    ? "No deliveries in transit"
                    : courier
                      ? "No assigned deliveries"
                      : "No parcels at this centre"
              }
              action={tab === home ? "Refresh orders" : "Back to queue"}
              onPress={() => (tab === home ? void refresh() : setTab(home))}
            />
          )}
        </>
      )}
      {!loading &&
        !changing &&
        !off &&
        tab !== "Profile" &&
        visible.map((order) => (
          <PilotStaffOrder
            key={order.id}
            order={order}
            role={role}
            save={save}
            refresh={refresh}
            pending={pendingOrder === order.id}
            disabled={disabled || Boolean(error)}
          />
        ))}
      {!loading &&
        !changing &&
        !error &&
        (off || tab !== home || !!visible.length) && (
          <Button
            title="Refresh orders"
            variant="secondary"
            disabled={disabled}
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
            tone={
              order.status === "pilot_canceled"
                ? "danger"
                : available
                  ? "active"
                  : "neutral"
            }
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
