import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import * as Courier from "@shopsure/core/domain/courier.js";
import { shippingConfig } from "@shopsure/core/data/config.js";
import { BrandLogo, Button, Card, Heading, Label, Row, useTokens } from "./ui";

const tabs = [
  { title: "Tasks", icon: "cube-outline" },
  { title: "Route", icon: "git-branch-outline" },
  { title: "History", icon: "time-outline" },
  { title: "Profile", icon: "person-outline" },
] as const;
const statusLabels: Record<string, string> = {
  ASSIGNED: "Awaiting pickup",
  AT_PICKUP: "At pickup",
  CODE_VALIDATED: "Code verified",
  MANIFEST_INSPECTED: "Goods checked",
  COURIER_ACCEPTED: "Retailer confirmation needed",
  IN_TRANSIT: "In transit",
  RECEIVER_PENDING: "Receiving confirmation needed",
  HANDOVER_COMPLETED: "Handover complete",
  CANCELLED: "Cancelled",
};
const typeLabels: Record<string, string> = {
  RETAILER_PICKUP: "Retailer pickup",
  HUB_DROPOFF: "Hub drop-off",
  HUB_COLLECTION: "Hub collection",
  INTER_HUB_TRANSFER: "Hub transfer",
  PICKUP_CENTRE_DELIVERY: "Collection centre delivery",
  CUSTOMER_DELIVERY: "Home delivery",
};
export const courierStatus = (value: string) =>
  statusLabels[value] || "Review assignment";
export const courierType = (value: string) =>
  typeLabels[value] || "Delivery assignment";
export const shortCourierReference = (value: string = "") => {
  const label = value.replace(
    /ORDER-[a-f0-9-]{36}/gi,
    (id) => `Order ${id.slice(-8).toUpperCase()}`,
  );
  return label.length > 48
    ? `Reference ${label.slice(-8).toUpperCase()}`
    : label;
};
export const activeCourierTasks = (assignments: any[]) =>
  assignments.filter(
    (a) => !["CANCELLED", "HANDOVER_COMPLETED"].includes(a.currentStatus),
  );
const dateLabel = (value: any) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
};

function CourierEmpty({
  title,
  action,
  onPress,
}: {
  title: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <Card>
      <Heading>{title}</Heading>
      <View style={{ alignItems: "flex-start" }}>
        <Button title={action} onPress={onPress} />
      </View>
    </Card>
  );
}

export function CourierHeader({ onDuty }: { onDuty: boolean }) {
  const t = useTokens();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 8,
      }}
    >
      <View style={{ flex: 1, alignItems: "flex-start" }}>
        <BrandLogo style={{ width: 164, height: 56 }} />
        <Text
          style={{
            color: t.primary,
            fontSize: 12,
            fontFamily: "Inter-SemiBold",
            marginLeft: 102,
          }}
        >
          Courier
        </Text>
      </View>
      <Label meta>{onDuty ? "On duty" : "Off duty"}</Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Courier account and preferences"
        onPress={() => router.dismissTo("/(tabs)/profile")}
        style={{
          minWidth: 44,
          minHeight: 44,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="person-circle-outline" size={28} color={t.foreground} />
      </Pressable>
    </View>
  );
}

export function CourierNavigation({
  tab,
  onSelect,
}: {
  tab: string;
  onSelect: (value: string) => void;
}) {
  const t = useTokens();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Courier navigation"
      style={{ flexDirection: "row", gap: 4 }}
    >
      {tabs.map((item) => (
        <Pressable
          key={item.title}
          accessibilityRole="tab"
          accessibilityLabel={item.title}
          accessibilityState={{ selected: tab === item.title }}
          onPress={() => onSelect(item.title)}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 54,
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            borderRadius: 10,
            backgroundColor: tab === item.title ? t.accent : t.card,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons
            name={item.icon}
            size={23}
            color={tab === item.title ? t.primary : t.muted}
          />
          <Text
            style={{
              fontSize: 12,
              fontFamily:
                tab === item.title ? "Inter-SemiBold" : "Inter-Regular",
              color: tab === item.title ? t.primary : t.muted,
            }}
          >
            {item.title}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function CourierStage({ task }: { task: any }) {
  const t = useTokens();
  const hints: Record<string, string> = {
    ASSIGNED: "Go to the pickup, then verify the retailer's code.",
    AT_PICKUP: "Ask the retailer for the pickup code or scan their QR.",
    CODE_VALIDATED: "Check each item and quantity before accepting goods.",
    MANIFEST_INSPECTED: "Confirm receipt only for the goods you have checked.",
    COURIER_ACCEPTED: "The retailer must confirm their side of this handover.",
    IN_TRANSIT:
      "Check the goods at your destination before requesting receipt.",
    RECEIVER_PENDING: "The receiving person must acknowledge the handover.",
    HANDOVER_COMPLETED:
      "This handover is recorded. Review the receipt in History.",
  };
  return (
    <View
      style={{
        backgroundColor: t.accent,
        borderRadius: 12,
        padding: 16,
        gap: 8,
      }}
    >
      <Label strong>{courierStatus(task.currentStatus)}</Label>
      <Label meta>
        {hints[task.currentStatus] ||
          "Review the assignment before continuing."}
      </Label>
    </View>
  );
}

function Metrics({ assignments }: { assignments: any[] }) {
  const active = activeCourierTasks(assignments);
  return (
    <Row>
      <Card fill>
        <Heading>{active.length}</Heading>
        <Label>Assigned tasks</Label>
      </Card>
      <Card fill>
        <Heading>
          {active.filter((a) => a.currentStatus === "IN_TRANSIT").length}
        </Heading>
        <Label>In transit</Label>
      </Card>
    </Row>
  );
}

function AssignmentCard({
  task,
  onOpen,
  next = false,
}: {
  task: any;
  onOpen: (id: string) => void;
  next?: boolean;
}) {
  const t = useTokens();
  return (
    <Card>
      {next && <Label meta>Next assignment</Label>}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Ionicons name="cube-outline" size={28} color={t.primary} />
        <View style={{ flex: 1, gap: 4 }}>
          <Heading>
            {shortCourierReference(task.reference || task.assignmentId)}
          </Heading>
          <Label meta>
            {task.origin} → {task.destination}
          </Label>
        </View>
      </View>
      <Label>{courierStatus(task.currentStatus)}</Label>
      <Label meta>
        {courierType(task.assignmentType)}
        {task.batch
          ? ` · ${task.batch.collectionItems.reduce((sum: number, item: any) => sum + item.expectedQuantity, 0)} goods to collect`
          : ""}
      </Label>
      <View style={{ alignItems: "flex-start" }}>
        <Button
          title="View assignment"
          icon="arrow-forward-outline"
          onPress={() => onOpen(task.assignmentId)}
        />
      </View>
    </Card>
  );
}

function RouteOverview({ user }: { user: any }) {
  const t = useTokens(),
    profile = Courier.profileFor(user);
  const org = Courier.organizations.find(
    (o: any) => o.organizationId === profile.organizationId,
  );
  const towns = Object.keys(shippingConfig.routeKm).filter((town) =>
    org?.supportedServiceAreas.includes(town),
  );
  return (
    <Card>
      <Row>
        <Ionicons name="location-outline" size={23} color={t.primary} />
        <Label strong>Planned route</Label>
      </Row>
      <Label>{profile.assignedCorridors.join(" · ")}</Label>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {towns.map((town) => (
          <View key={town} style={{ flex: 1, alignItems: "center", gap: 6 }}>
            <Ionicons name="location-outline" size={21} color={t.muted} />
            <Text
              style={{
                fontSize: 12,
                fontFamily: "Inter-Regular",
                color: t.muted,
                textAlign: "center",
              }}
            >
              {town}
            </Text>
          </View>
        ))}
      </View>
      <Label meta>
        No live location or estimated arrival time. Stops below come from your
        assigned tasks.
      </Label>
    </Card>
  );
}

export function CourierTasks({
  assignments,
  user,
  onOpen,
  onRoute,
  onHistory,
}: any) {
  const active = activeCourierTasks(assignments);
  return (
    <>
      <Heading>Hello, {user.name.split(" ")[0]}</Heading>
      <Label meta>Your pickups and deliveries, one step at a time.</Label>
      <Metrics assignments={assignments} />
      {active.length ? (
        active.map((task, index) => (
          <AssignmentCard
            key={task.assignmentId}
            task={task}
            next={index === 0}
            onOpen={onOpen}
          />
        ))
      ) : (
        <CourierEmpty
          title="You're up to date"
          action="View history"
          onPress={onHistory}
        />
      )}
      <RouteOverview user={user} />
      <View style={{ alignItems: "flex-start" }}>
        <Button
          title="View planned route"
          variant="outline"
          onPress={onRoute}
        />
      </View>
    </>
  );
}

export function CourierRoute({ assignments, user, onOpen, onTasks }: any) {
  const active = activeCourierTasks(assignments);
  return (
    <>
      <Heading>Today's route</Heading>
      <RouteOverview user={user} />
      <Metrics assignments={assignments} />
      <Heading>Route schedule ({active.length})</Heading>
      <Label meta>
        Assigned stops, shown in assignment order. This is not turn-by-turn
        navigation.
      </Label>
      {active.length ? (
        active.map((task) => (
          <AssignmentCard key={task.assignmentId} task={task} onOpen={onOpen} />
        ))
      ) : (
        <CourierEmpty
          title="No stops assigned"
          action="View tasks"
          onPress={onTasks}
        />
      )}
    </>
  );
}

export function CourierHistory({ state, user, onOpen, onTasks }: any) {
  const [filter, setFilter] = useState("All"),
    [expanded, setExpanded] = useState<string | null>(null);
  const receipts = (state.custodyReceipts || []).filter(
    (r: any) => r.collectorId === user.id,
  );
  const issues = (state.exceptions || []).filter(
    (e: any) => e.courierId === user.id,
  );
  const records = [
    ...receipts.map((receipt: any) => ({
      id: receipt.receiptId,
      at: receipt.timestamp,
      receipt,
    })),
    ...issues.map((issue: any) => ({
      id: issue.exceptionId,
      at: issue.at,
      issue,
    })),
  ]
    .filter(
      (record) =>
        filter === "All" ||
        (filter === "Handoffs" ? record.receipt : record.issue),
    )
    .sort((a, b) => b.at - a.at);
  return (
    <>
      <Heading>History</Heading>
      <Label meta>Your recorded handovers and reported issues.</Label>
      <Row>
        <Card fill>
          <Heading>{receipts.length}</Heading>
          <Label>Handoffs completed</Label>
        </Card>
        <Card fill>
          <Heading>{issues.length}</Heading>
          <Label>Issues recorded</Label>
        </Card>
      </Row>
      <Row>
        {["All", "Handoffs", "Issues"].map((value) => (
          <Button
            key={value}
            title={value}
            shape="pill"
            selected={filter === value}
            variant={filter === value ? "primary" : "secondary"}
            onPress={() => setFilter(value)}
          />
        ))}
      </Row>
      <Heading>Recent activity</Heading>
      {!records.length && (
        <CourierEmpty
          title="No activity yet"
          action="View tasks"
          onPress={onTasks}
        />
      )}
      {records.map((record) => (
        <Card key={record.id}>
          <Label strong>
            {record.receipt
              ? shortCourierReference(
                  record.receipt.collectionReference ||
                    record.receipt.reference ||
                    "Handover receipt",
                )
              : "Issue recorded"}
          </Label>
          <Label meta>{dateLabel(record.at)}</Label>
          {record.receipt ? (
            <Label>
              {record.receipt.origin} → {record.receipt.destination}
            </Label>
          ) : (
            <Label>{record.issue.reason}</Label>
          )}
          <View style={{ alignItems: "flex-start" }}>
            <Button
              title={expanded === record.id ? "Hide details" : "View details"}
              variant="outline"
              onPress={() =>
                setExpanded(expanded === record.id ? null : record.id)
              }
            />
          </View>
          {expanded === record.id && (
            <>
              <Label meta>
                {record.receipt
                  ? `Receipt: ${record.id}`
                  : `Issue reference: ${record.id}`}
              </Label>
              {record.receipt?.acceptedItems?.map(
                (item: any, index: number) => (
                  <Label key={item.itemId || index}>
                    {item.name || item.sku} · {item.acceptedQuantity} accepted
                  </Label>
                ),
              )}
              {record.issue && (
                <Label meta>
                  {record.issue.status === "OPEN"
                    ? "Open · saved on this phone; no support message has been sent."
                    : record.issue.status}
                </Label>
              )}
              {(record.receipt?.assignmentId ||
                record.receipt?.batchId ||
                record.issue?.assignmentId) && (
                <View style={{ alignItems: "flex-start" }}>
                  <Button
                    title="Open assignment"
                    variant="outline"
                    onPress={() =>
                      onOpen(
                        record.receipt?.assignmentId ||
                          record.receipt?.batchId ||
                          record.issue.assignmentId,
                      )
                    }
                  />
                </View>
              )}
            </>
          )}
        </Card>
      ))}
    </>
  );
}

export function CourierProfile({ user, onDuty, busy, onDutyChange }: any) {
  const profile = Courier.profileFor(user),
    org = Courier.organizations.find(
      (o: any) => o.organizationId === profile.organizationId,
    );
  return (
    <>
      <Heading>Profile</Heading>
      <Card>
        <Heading>{user.name}</Heading>
        <Label>{org?.organizationName}</Label>
        <Label meta>Invitation-only courier access</Label>
        <View style={{ alignItems: "flex-start" }}>
          <Button
            title={onDuty ? "Go off duty" : "Go on duty"}
            variant="outline"
            disabled={busy}
            onPress={onDutyChange}
          />
        </View>
        <Label meta>Assigned corridor</Label>
        <Label>{profile.assignedCorridors.join(" · ")}</Label>
        <Label meta>Staff ID</Label>
        <Label>{profile.staffReference}</Label>
        <Label meta>Complete active handovers before going off duty.</Label>
      </Card>
      <Card>
        <Label strong>Phone demo</Label>
        <Label meta>
          Changes are saved locally. Camera access is requested when you open a
          scanner. Production dispatch sync is not connected.
        </Label>
        <View style={{ alignItems: "flex-start" }}>
          <Button
            title="Account and preferences"
            variant="outline"
            onPress={() => router.dismissTo("/(tabs)/profile")}
          />
        </View>
      </Card>
    </>
  );
}

export function CourierTaskSummary({ task }: { task: any }) {
  return (
    <>
      <CourierStage task={task} />
      <Heading>Next action</Heading>
      <Label strong>
        {task.retailerName || courierType(task.assignmentType)}
      </Label>
      <Label meta>
        {task.batch?.reference || shortCourierReference(task.assignmentId)}
      </Label>
    </>
  );
}

export function CourierTaskFacts({ task }: { task: any }) {
  return (
    <>
      <Card>
        <Heading>
          {shortCourierReference(task.reference || task.assignmentId)}
        </Heading>
        <Label meta>{courierType(task.assignmentType)}</Label>
        <Label meta>Pickup</Label>
        <Label>{task.origin}</Label>
        <Label meta>Destination</Label>
        <Label>{task.destination}</Label>
        {task.authorizedWindow && (
          <>
            <Label meta>Authorized window</Label>
            <Label>
              {dateLabel(task.authorizedWindow.start)} →{" "}
              {dateLabel(task.authorizedWindow.end)}
            </Label>
          </>
        )}
        {task.parcelId && (
          <>
            <Label>Parcel: {task.parcelId}</Label>
            <Label>Seal: {task.sealReference || "Not recorded"}</Label>
            <Label>Package count: {task.packageCount}</Label>
          </>
        )}
      </Card>
      {task.batch && (
        <Card>
          <Heading>Item manifest ({task.batch.collectionItems.length})</Heading>
          {task.batch.collectionItems.map((item: any) => (
            <View key={item.itemId} style={{ gap: 4 }}>
              <Label strong>{item.name}</Label>
              <Label meta>
                {item.color} / {item.size} · {item.expectedQuantity} expected
              </Label>
            </View>
          ))}
        </Card>
      )}
    </>
  );
}
