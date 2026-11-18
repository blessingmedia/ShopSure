import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { context } from "./state";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import * as Collect from "@shopsure/core/domain/collect.js";
import {
  BrandLogo,
  Button,
  Card,
  Field,
  Heading,
  Label,
  Row,
  Photo,
  useTokens,
} from "./ui";

const tabs = [
  { title: "Scan", icon: "scan-outline" },
  { title: "Parcels", icon: "cube-outline" },
  { title: "History", icon: "time-outline" },
  { title: "Profile", icon: "person-outline" },
] as const;
export const collectStatus = (status: string) =>
  ({
    INCOMING: "Incoming",
    READY: "Ready for collection",
    COLLECTED: "Collected",
    EXCEPTION: "On hold",
  })[status] || "Review parcel";
export const parcelReference = (id: string = "") =>
  id.length > 32 ? `Parcel ${id.slice(-8).toUpperCase()}` : id;
const stamp = (value: number) =>
  new Date(value).toLocaleString("en-GB", {
    timeZone: "Africa/Harare",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export function CollectAction(props: React.ComponentProps<typeof Button>) {
  return (
    <View style={{ alignItems: "flex-start" }}>
      <Button {...props} />
    </View>
  );
}
export function CollectEmpty({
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
      <Label strong>{title}</Label>
      <CollectAction title={action} variant="outline" onPress={onPress} />
    </Card>
  );
}
export function CollectHeader({
  onProfile,
  onNotifications,
}: {
  onProfile: () => void;
  onNotifications: () => void;
}) {
  const t = useTokens();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderColor: t.border,
      }}
    >
      <BrandLogo style={{ width: 104, height: 42 }} />
      <View style={{ height: 24, width: 1, backgroundColor: t.border }} />
      <View style={{ flex: 1 }}>
        <Label strong>Collect</Label>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Staff notifications"
        onPress={onNotifications}
        style={{
          minWidth: 44,
          minHeight: 44,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="notifications-outline" size={23} color={t.foreground} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Collect profile"
        onPress={onProfile}
        style={{
          minWidth: 44,
          minHeight: 44,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="person-outline" size={23} color={t.primary} />
      </Pressable>
    </View>
  );
}
export function CollectNavigation({
  tab,
  onSelect,
}: {
  tab: string;
  onSelect: (tab: string) => void;
}) {
  const t = useTokens();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Collect navigation"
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
            size={22}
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
export function CollectCentre({
  user,
  onShift,
}: {
  user: any;
  onShift: boolean;
}) {
  const t = useTokens();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Ionicons name="location-outline" size={18} color={t.primary} />
      <View style={{ flex: 1 }}>
        <Label meta>{Collect.centreName(user.centreId)}</Label>
      </View>
      <Label meta>{onShift ? "Active shift" : "Off duty"}</Label>
    </View>
  );
}
export function CollectParcelCard({
  parcel,
  onOpen,
  grouped = false,
}: {
  parcel: any;
  onOpen: (id: string) => void;
  grouped?: boolean;
}) {
  const t = useTokens();
  const row = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Parcel details"
      accessibilityHint={`${parcelReference(parcel.parcelId)}. ${collectStatus(parcel.collectStatus)}. ${parcel.shelf || "Not stored"}`}
      onPress={() => onOpen(parcel.parcelId)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 64,
        paddingHorizontal: 8,
      }}
    >
      <Ionicons
        name={
          parcel.collectStatus === "COLLECTED"
            ? "checkmark-circle-outline"
            : "cube-outline"
        }
        size={25}
        color={t.primary}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <Label strong>{parcelReference(parcel.parcelId)}</Label>
        <Label meta>
          {collectStatus(parcel.collectStatus)}
          {parcel.shelf ? ` · ${parcel.shelf}` : ""}
        </Label>
      </View>
      <Ionicons name="chevron-forward" size={18} color={t.muted} />
    </Pressable>
  );
  return grouped ? row : <Card spacing="compact">{row}</Card>;
}
export function CollectScanHome({
  state,
  user,
  parcels,
  onShift,
  onScan,
  onOpen,
  onReady,
  onHistory,
}: any) {
  const t = useTokens(),
    ready = parcels.filter((p: any) => p.collectStatus === "READY");
  // Read the real local demo clock once on entry; no synthetic collection counts.
  const [today] = useState(() =>
    new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Harare" }),
  );
  const collected = parcels.filter(
    (p: any) =>
      p.collectStatus === "COLLECTED" &&
      p.releasedAt &&
      new Date(p.releasedAt).toLocaleDateString("en-CA", {
        timeZone: "Africa/Harare",
      }) === today,
  );
  const receiving = state.collectReceiving?.[user.id],
    verification = state.collectVerifications?.[user.id];
  return (
    <>
      <Heading>Collections</Heading>
      <CollectCentre user={user} onShift={onShift} />
      {receiving && (
        <CollectAction
          title="Resume saved receiving"
          variant="outline"
          onPress={() => onOpen(receiving.parcelId)}
        />
      )}
      {verification && (
        <CollectAction
          title="Resume safety checks"
          variant="outline"
          onPress={() => onOpen(verification.parcelId)}
        />
      )}
      <Card>
        <View style={{ alignItems: "center", gap: 16, paddingVertical: 8 }}>
          <Ionicons name="scan-outline" size={64} color={t.primary} />
          <Heading>Verify collection</Heading>
          <Label meta>Scan a customer's collection code.</Label>
          <CollectAction
            title="Open scanner"
            icon="scan-outline"
            disabled={!onShift}
            onPress={() => onScan("collection")}
          />
        </View>
      </Card>
      <Row>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${ready.length} ready for collection`}
          onPress={onReady}
          style={{ flex: 1 }}
        >
          <Card fill>
            <Heading>{ready.length}</Heading>
            <Label>Ready for collection</Label>
          </Card>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${collected.length} collected today`}
          onPress={onHistory}
          style={{ flex: 1 }}
        >
          <Card fill>
            <Heading>{collected.length}</Heading>
            <Label>Collected today</Label>
          </Card>
        </Pressable>
      </Row>
      <Heading>Parcels awaiting collection</Heading>
      {ready.length ? (
        ready
          .slice(0, 2)
          .map((p: any) => (
            <CollectParcelCard key={p.parcelId} parcel={p} onOpen={onOpen} />
          ))
      ) : (
        <Label meta>All collections are up to date.</Label>
      )}
      <CollectAction
        title="Receive incoming parcel"
        icon="add-circle-outline"
        variant="outline"
        disabled={!onShift}
        onPress={() => onScan("incoming")}
      />
    </>
  );
}
export function CollectParcelList({
  parcels,
  search,
  filter,
  onSearch,
  onFilter,
  onOpen,
  onReceive,
}: any) {
  const options = [
    ["ALL", "All"],
    ["READY", "Ready"],
    ["INCOMING", "Incoming"],
    ["COLLECTED", "Collected"],
    ["EXCEPTION", "Issues"],
  ];
  const shown = parcels.filter(
    (p: any) =>
      (filter === "ALL" || p.collectStatus === filter) &&
      `${p.parcelId} ${p.orderId}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <Heading>Parcels</Heading>
      <Label meta>Search, locate and manage parcels at your centre.</Label>
      <Field
        label="Search order or parcel"
        hideLabel
        placeholder="Search order or parcel ID"
        value={search}
        onChangeText={onSearch}
        autoCapitalize="none"
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {options.map(([value, title]) => (
          <Button
            key={value}
            title={`${title} (${parcels.filter((p: any) => value === "ALL" || p.collectStatus === value).length})`}
            shape="pill"
            selected={filter === value}
            variant={filter === value ? "primary" : "outline"}
            onPress={() => onFilter(value)}
          />
        ))}
      </ScrollView>
      {shown.length ? (
        <Card spacing="compact">
          {shown.map((p: any, index: number) => (
            <View key={p.parcelId}>
              {index > 0 && <ParcelSeparator />}
              <CollectParcelCard grouped parcel={p} onOpen={onOpen} />
            </View>
          ))}
        </Card>
      ) : (
        <CollectEmpty
          title="No matching parcels"
          action="Clear search and filters"
          onPress={() => {
            onSearch("");
            onFilter("ALL");
          }}
        />
      )}
      <CollectAction
        title="Receive incoming parcel"
        icon="add-circle-outline"
        onPress={onReceive}
      />
    </>
  );
}
export function CollectHistory({ state, user, parcels, onOpen }: any) {
  const t = useTokens(),
    [filter, setFilter] = useState("ALL"),
    [search, setSearch] = useState(""),
    [period, setPeriod] = useState("Last 7 days"),
    [rangeOpen, setRangeOpen] = useState(false);
  // Real/injected clock at entry and range selection; records keep their actual timestamps.
  const [cutoff, setCutoff] = useState(() => context().now - 7 * 86400000);
  const scoped = (id: string) => parcels.some((p: any) => p.parcelId === id);
  const records: any[] = [
    ...(state.custodyEvents || [])
      .filter((e: any) => e.centreId === user.centreId && scoped(e.parcelId))
      .map((e: any) => ({
        ...e,
        key: e.handoffEventId,
        title:
          (
            {
              RELEASED: "Collected",
              RECEIVED: "Received",
              STORAGE_RELOCATED: "Moved",
              EXCEPTION: "Issue reported",
            } as any
          )[e.type] || "Parcel update",
      })),
    ...(state.parcelStorageAssignments || [])
      .filter((a: any) => a.centreId === user.centreId && scoped(a.parcelId))
      .map((a: any) => ({
        ...a,
        key: a.assignmentId,
        type: "STORED",
        at: a.assignedAt,
        title: "Stored",
      })),
  ]
    .filter(
      (record: any) =>
        record.at >= cutoff &&
        (filter === "ALL" || record.type === filter) &&
        `${record.parcelId} ${record.orderId} ${record.key}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => b.at - a.at);
  return (
    <>
      <Heading>Collection history</Heading>
      <View style={{ alignItems: "flex-end" }}>
        <CollectAction
          title={period}
          icon="calendar-outline"
          variant="outline"
          onPress={() => setRangeOpen(!rangeOpen)}
        />
      </View>
      {rangeOpen && (
        <Card>
          <Label strong>Date range</Label>
          <Row>
            {[
              ["Last 24 hours", 1],
              ["Last 7 days", 7],
              ["Last 30 days", 30],
              ["All dates", 0],
            ].map(([label, days]) => (
              <Button
                key={String(label)}
                title={String(label)}
                selected={period === label}
                variant={period === label ? "primary" : "secondary"}
                onPress={() => {
                  setPeriod(String(label));
                  setCutoff(days ? context().now - Number(days) * 86400000 : 0);
                  setRangeOpen(false);
                }}
              />
            ))}
          </Row>
        </Card>
      )}
      <Field
        label="Search order, parcel or receipt"
        hideLabel
        placeholder="Search order, parcel or receipt"
        value={search}
        onChangeText={setSearch}
        autoCapitalize="none"
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {[
          ["ALL", "All"],
          ["RELEASED", "Collected"],
          ["RECEIVED", "Received"],
          ["STORED", "Stored"],
          ["EXCEPTION", "Issues"],
        ].map(([value, title]) => (
          <Button
            key={value}
            title={title}
            shape="pill"
            selected={filter === value}
            variant={filter === value ? "primary" : "outline"}
            onPress={() => setFilter(value)}
          />
        ))}
      </ScrollView>
      {!!records.length && (
        <Card spacing="compact">
          {records.map((record: any, index: number) => (
            <View key={record.key}>
              {index > 0 && <ParcelSeparator />}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View parcel and receipts"
                accessibilityHint={`${parcelReference(record.parcelId)}. ${record.title}. ${stamp(record.at)}`}
                onPress={() => onOpen(record.parcelId)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  minHeight: 72,
                  paddingHorizontal: 8,
                }}
              >
                <Ionicons
                  name={
                    record.type === "RELEASED"
                      ? "checkmark-circle-outline"
                      : record.type === "STORED"
                        ? "file-tray-outline"
                        : "time-outline"
                  }
                  size={23}
                  color={t.primary}
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Label strong>{parcelReference(record.parcelId)}</Label>
                  <Label meta>
                    {record.title} · {stamp(record.at)}
                  </Label>
                </View>
                <Ionicons name="chevron-forward" size={18} color={t.muted} />
              </Pressable>
            </View>
          ))}
        </Card>
      )}
      {!records.length && (
        <CollectEmpty
          title="No activity matches these filters"
          action="Show all activity"
          onPress={() => {
            setSearch("");
            setFilter("ALL");
            setPeriod("All dates");
            setCutoff(0);
          }}
        />
      )}
    </>
  );
}
function ParcelSeparator() {
  const t = useTokens();
  return <View style={{ borderTopWidth: 1, borderColor: t.border }} />;
}
function ParcelFact({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
      <View style={{ flex: 1 }}>
        <Label meta>{label}</Label>
      </View>
      <View style={{ flex: 1, alignItems: "flex-end" }}>
        <Label>{value}</Label>
      </View>
    </View>
  );
}
export function CollectParcelSummary({
  parcel,
  state,
}: {
  parcel: any;
  state: any;
}) {
  const t = useTokens(),
    [identifiers, setIdentifiers] = useState(false);
  const storage = (state.parcelStorageAssignments || [])
    .filter((entry: any) => entry.parcelId === parcel.parcelId)
    .sort((a: any, b: any) => b.assignedAt - a.assignedAt)[0];
  const events = [
    ...(parcel.receivedAt
      ? [{ title: "Received at centre", at: parcel.receivedAt }]
      : []),
    ...(parcel.shelf && (storage?.assignedAt || parcel.receivedAt)
      ? [
          {
            title: `Stored on Shelf ${parcel.shelf}`,
            at: storage?.assignedAt || parcel.receivedAt,
          },
        ]
      : []),
    ...(parcel.releaseReceiptId && parcel.releasedAt
      ? [{ title: "Collected", at: parcel.releasedAt }]
      : []),
  ];
  return (
    <>
      <Card>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <View style={{ width: 72, overflow: "hidden", borderRadius: 10 }}>
            <Photo
              name="shopsure-sealed-parcel.webp"
              label="Illustrative sealed parcel"
              height={80}
            />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Label meta>
              Order{" "}
              {parcel.orderId?.startsWith("ORDER-")
                ? parcel.orderId.slice(-8).toUpperCase()
                : parcel.orderId}
            </Label>
            <Heading>{parcelReference(parcel.parcelId)}</Heading>
            <Label meta>{collectStatus(parcel.collectStatus)}</Label>
          </View>
        </View>
        <ParcelFact
          label={
            parcel.collectStatus === "COLLECTED"
              ? "Last storage"
              : "Storage location"
          }
          value={parcel.shelf ? `Shelf ${parcel.shelf}` : "Not stored"}
        />
        <ParcelFact label="Packages" value={String(parcel.packageCount)} />
        {parcel.receivedAt && (
          <ParcelFact label="Received at" value={stamp(parcel.receivedAt)} />
        )}
        <ParcelFact
          label="Collection centre"
          value={Collect.centreName(parcel.centreId)}
        />
        <CollectAction
          title={
            identifiers ? "Hide parcel identifiers" : "Show parcel identifiers"
          }
          variant="outline"
          onPress={() => setIdentifiers(!identifiers)}
        />
        {identifiers && (
          <>
            <Label meta>Parcel ID</Label>
            <Label>{parcel.parcelId}</Label>
            <Label meta>Expected seal</Label>
            <Label>{parcel.expectedSeal || "Not recorded"}</Label>
          </>
        )}
      </Card>
      <Card>
        <Heading>Parcel journey</Heading>
        {events.map((event, index) => (
          <View
            key={`${event.title}-${index}`}
            style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={22}
              color={t.primary}
            />
            <View style={{ flex: 1, gap: 4 }}>
              <Label strong>{event.title}</Label>
              <Label meta>{stamp(event.at)}</Label>
            </View>
          </View>
        ))}
        {!events.length && (
          <Label meta>Awaiting receiving at this centre.</Label>
        )}
        {parcel.collectStatus === "READY" && (
          <Label meta>
            Awaiting customer collection. Verify the code, identity and PIN
            before release.
          </Label>
        )}
        {parcel.collectStatus === "EXCEPTION" && (
          <Label meta>
            On hold. Operations must resolve the issue before release.
          </Label>
        )}
        {parcel.collectStatus === "INCOMING" && (
          <Label meta>
            Verify the incoming code and inspect the parcel before assigning
            storage.
          </Label>
        )}
      </Card>
    </>
  );
}
export function CollectAccountLink() {
  return (
    <CollectAction
      title="Account and appearance"
      variant="outline"
      onPress={() => router.dismissTo("/(tabs)/profile")}
    />
  );
}

export function CollectIdentity({ state, user }: any) {
  const t = useTokens(),
    profile = Collect.employeeProfile(state, user);
  const name = profile.fullName || user.name;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View
        style={{
          width: 60,
          height: 60,
          borderRadius: 30,
          overflow: "hidden",
          backgroundColor: t.accent,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {profile.avatarUrl ? (
          <View style={{ width: "100%" }}>
            <Photo
              name={profile.avatarUrl}
              label="Your staff profile photo"
              height={60}
            />
          </View>
        ) : (
          <Ionicons name="person-outline" size={28} color={t.primary} />
        )}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Heading>{name}</Heading>
        <Label meta>Collection Centre operator</Label>
        <Label meta>{profile.staffReference}</Label>
      </View>
    </View>
  );
}

export function CollectSettings({
  state,
  user,
  onNotifications,
  onIssues,
}: any) {
  const t = useTokens(),
    [panel, setPanel] = useState("");
  const items = [
    {
      id: "notifications",
      title: "Notifications",
      caption: "Expected arrivals",
      icon: "notifications-outline",
    },
    {
      id: "camera",
      title: "Scanner & camera",
      caption: "Camera permission",
      icon: "scan-outline",
    },
    {
      id: "security",
      title: "Security & verification",
      caption: "Collection policy",
      icon: "shield-checkmark-outline",
    },
    {
      id: "centre",
      title: "Centre information",
      caption: "Your centre and storage",
      icon: "location-outline",
    },
    {
      id: "support",
      title: "Support & guidance",
      caption: "Help with a parcel",
      icon: "help-circle-outline",
    },
  ] as const;
  return (
    <>
      <Card>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Centre storage layout"
          accessibilityState={{ expanded: panel === "storage" }}
          onPress={() => setPanel(panel === "storage" ? "" : "storage")}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            minHeight: 44,
          }}
        >
          <Ionicons
            name={panel === "storage" ? "chevron-down" : "chevron-forward"}
            size={18}
            color={t.muted}
          />
          <Label strong>Centre storage layout</Label>
        </Pressable>
        {panel === "storage" &&
          Collect.shelfAvailability(state, user, "STANDARD").map(
            (location: any) => (
              <View key={location.locationId} style={{ gap: 4 }}>
                <Label strong>{location.displayCode}</Label>
                <Label meta>
                  {location.occupied} / {location.capacity} occupied ·{" "}
                  {location.reason}
                </Label>
              </View>
            ),
          )}
      </Card>
      <Heading>Workspace settings</Heading>
      <Card>
        {items.map((item) => (
          <View key={item.id} style={{ gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.title}
              accessibilityState={{ expanded: panel === item.id }}
              onPress={() =>
                item.id === "notifications"
                  ? onNotifications()
                  : setPanel(panel === item.id ? "" : item.id)
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 64,
              }}
            >
              <Ionicons name={item.icon} size={22} color={t.primary} />
              <View style={{ flex: 1, gap: 4 }}>
                <Label strong>{item.title}</Label>
                <Label meta>{item.caption}</Label>
              </View>
              <Ionicons name="chevron-forward" size={18} color={t.muted} />
            </Pressable>
            {panel === item.id &&
              (item.id === "camera" ? (
                <Label meta>
                  The rear camera opens only when you choose Scan QR with
                  camera. Android controls permission. Manual code entry stays
                  available.
                </Label>
              ) : item.id === "security" ? (
                <Label meta>
                  Match the parcel, condition, collector identity and PIN. A
                  scanned code alone never releases goods. Operations must
                  resolve a blocking issue.
                </Label>
              ) : item.id === "centre" ? (
                <Label meta>
                  {Collect.centreName(user.centreId)} · Ask your supervisor
                  about opening hours or storage changes.
                </Label>
              ) : (
                <>
                  <Label meta>
                    Secure the parcel and report an issue from its details.
                    Share the recorded reference with your supervisor.
                  </Label>
                  <CollectAction
                    title="Parcel issues"
                    variant="outline"
                    onPress={onIssues}
                  />
                </>
              ))}
          </View>
        ))}
      </Card>
      <CollectAccountLink />
    </>
  );
}
