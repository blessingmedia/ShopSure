import React, { useCallback, useRef, useState } from "react";
import { Alert, BackHandler, View } from "react-native";
import { useFocusEffect } from "expo-router";
import * as Collect from "@shopsure/core/domain/collect.js";
import { packageTypes } from "@shopsure/core/domain/collectStorage.js";
import { useDemo, context } from "./state";
import {
  Screen,
  Card,
  Heading,
  Label,
  Field,
  Row,
  Notice,
  Empty,
  CopyCode,
} from "./ui";
import { Scanner } from "./scanner";
import { CollectEmployeePanel } from "./collect-profile";
import { CollectRelocation } from "./collect-storage";
import {
  CollectAction,
  CollectHeader,
  CollectNavigation,
  CollectCentre,
  CollectScanHome,
  CollectParcelList,
  CollectHistory,
  CollectParcelSummary,
  CollectSettings,
  CollectIdentity,
  CollectEmpty,
  parcelReference,
} from "./collect-presentation";
export function CollectWorkspace() {
  const { state, mutate, busy, reload } = useDemo(),
    [tab, setTab] = useState("Scan"),
    [scanMode, setScanMode] = useState<"incoming" | "collection" | null>(null),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("ALL"),
    [profilePanel, setProfilePanel] = useState<"edit" | "notifications" | null>(
      null,
    ),
    [selected, setSelected] = useState<string | null>(null),
    [moving, setMoving] = useState(false),
    [checks, setChecks] = useState<Record<string, boolean>>({}),
    [shelf, setShelf] = useState(""),
    [packageType, setPackageType] = useState("STANDARD"),
    [count, setCount] = useState(""),
    [pin, setPin] = useState(""),
    [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [errorSlot, setErrorSlot] = useState("page"),
    [notice, setNotice] = useState("");
  const pending = useRef(false);
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener("hardwareBackPress", () => {
        if (moving) {
          setMoving(false);
          return true;
        }
        if (selected) {
          setSelected(null);
          setChecks({});
          setPin("");
          setError("");
          return true;
        }
        if (scanMode) {
          setScanMode(null);
          setError("");
          return true;
        }
        if (profilePanel) {
          setProfilePanel(null);
          return true;
        }
        return false;
      });
      return () => listener.remove();
    }, [selected, scanMode, profilePanel, moving]),
  );
  if (!state) return null;
  const user = state.session;
  if (user?.role !== "pickup")
    return (
      <Screen title="ShopSure Collect">
        <Empty title="Assigned collection staff access required" />
      </Screen>
    );
  let parcels: any[] = [];
  try {
    parcels = Collect.localParcels(state, user);
  } catch (e) {
    return (
      <Screen title="ShopSure Collect">
        <Notice message={(e as Error).message} />
      </Screen>
    );
  }
  const p = parcels.find((p) => p.parcelId === selected),
    onShift = state.collectShifts?.[user.id] !== false;
  const act = async (fn: any, reportError = true) => {
    if (pending.current) throw Error("A handover action is already saving.");
    pending.current = true;
    setError("");
    try {
      const next = await mutate(fn);
      setError("");
      return next;
    } catch (e) {
      if (reportError) setError((e as Error).message);
      throw e;
    } finally {
      pending.current = false;
    }
  };
  const localAct = (fn: any) => act(fn, false);
  const run = (fn: any, success?: string, slot = "page") => {
    setErrorSlot(slot);
    void act(fn)
      .then(() => {
        if (success) setNotice(success);
      })
      .catch(() => {});
  };
  const check = (key: string, label: string) => (
    <CollectAction
      key={key}
      title={`${checks[key] ? "✓ " : ""}${label}`}
      variant={checks[key] ? "primary" : "secondary"}
      onPress={() => setChecks((s) => ({ ...s, [key]: !s[key] }))}
    />
  );
  const open = (id: string) => {
    setMoving(false);
    setNotice("");
    setSelected(id);
    setChecks({});
    setShelf("");
    setPackageType(
      state.parcels.find((p: any) => p.parcelId === id)?.packageType ||
        "STANDARD",
    );
    setPin("");
    setCount("");
    setReason("");
    setError("");
  };
  const selectTab = (value: string) => {
    setMoving(false);
    setNotice("");
    setTab(value);
    setSelected(null);
    setScanMode(null);
    setProfilePanel(null);
    setChecks({});
    setPin("");
    setError("");
  };
  const openScan = (mode: "incoming" | "collection") => {
    setTab("Scan");
    setSelected(null);
    setScanMode(mode);
    setError("");
  };
  return (
    <Screen
      title="Collect"
      density="compact"
      contentKey={`${tab}-${selected || scanMode || profilePanel || "home"}-${moving ? "move" : "view"}`}
      header={
        <CollectHeader
          onProfile={() => selectTab("Profile")}
          onNotifications={() => {
            selectTab("Profile");
            setProfilePanel("notifications");
          }}
        />
      }
      footerVariant="navigation"
      footer={
        <CollectNavigation
          tab={tab === "Exceptions" ? "History" : tab}
          onSelect={selectTab}
        />
      }
    >
      {((tab !== "Scan" && tab !== "Profile") || selected || scanMode) && (
        <CollectCentre user={user} onShift={onShift} />
      )}
      {!!error && errorSlot === "page" && (
        <Notice
          message={error}
          retry={() => {
            setError("");
            void reload();
          }}
        />
      )}
      {!!notice && (
        <View accessibilityLiveRegion="polite">
          <Label strong>{notice}</Label>
        </View>
      )}
      {tab === "Profile" ? (
        <>
          <Heading>My profile</Heading>
          {profilePanel ? (
            <>
              <CollectAction
                title="Back to profile"
                variant="outline"
                onPress={() => setProfilePanel(null)}
              />
              <CollectEmployeePanel
                section={profilePanel}
                onParcel={(id) => {
                  setTab("Parcels");
                  setProfilePanel(null);
                  if (id) open(id);
                  else setSelected(null);
                }}
              />
            </>
          ) : (
            <>
              <Card>
                <CollectIdentity state={state} user={user} />
                <CollectAction
                  title="Edit profile"
                  variant="outline"
                  onPress={() => setProfilePanel("edit")}
                />
                <Label>{Collect.centreName(user.centreId)}</Label>
              </Card>
              <Heading>My shift</Heading>
              <Card>
                <Label strong>{onShift ? "On duty" : "Off duty"}</Label>
                <Label meta>
                  {onShift
                    ? "Available for parcel handovers."
                    : "You are not available for handovers."}
                </Label>
                <CollectAction
                  title={onShift ? "End shift" : "Begin shift"}
                  disabled={busy}
                  variant="outline"
                  onPress={() =>
                    run((s: any) =>
                      Collect.setCollectShift(s, user, !onShift, context()),
                    )
                  }
                />
              </Card>
              <CollectSettings
                state={state}
                user={user}
                onNotifications={() => setProfilePanel("notifications")}
                onIssues={() => selectTab("Exceptions")}
              />
            </>
          )}
        </>
      ) : tab === "History" ? (
        <CollectHistory
          state={state}
          user={user}
          parcels={parcels}
          onOpen={(id: string) => {
            setTab("Parcels");
            open(id);
          }}
        />
      ) : tab === "Exceptions" ? (
        <>
          <Heading>Parcel issues</Heading>
          {state.exceptions
            .filter((e: any) => parcels.some((p) => p.parcelId === e.parcelId))
            .map((e: any) => (
              <Card key={e.exceptionId || e.id}>
                <Label strong>{parcelReference(e.parcelId)}</Label>
                <Label>{e.reason || "Parcel issue"}</Label>
                <Label>{e.notes || e.description}</Label>
                <Label>
                  {e.status === "OPEN"
                    ? "Open · keep this parcel secure"
                    : e.status}
                </Label>
                <CollectAction
                  title="View parcel"
                  variant="outline"
                  onPress={() => {
                    setTab("Parcels");
                    open(e.parcelId);
                  }}
                />
              </Card>
            ))}
          {!state.exceptions.some((e: any) =>
            parcels.some((p) => p.parcelId === e.parcelId),
          ) && (
            <CollectEmpty
              title="No parcel issues"
              action="View parcels"
              onPress={() => {
                selectTab("Parcels");
                setFilter("ALL");
              }}
            />
          )}
        </>
      ) : (
        <>
          {!p ? (
            <>
              {tab === "Scan" && !scanMode && (
                <CollectScanHome
                  state={state}
                  user={user}
                  parcels={parcels}
                  onShift={onShift}
                  onScan={openScan}
                  onOpen={open}
                  onReady={() => {
                    selectTab("Parcels");
                    setFilter("READY");
                  }}
                  onHistory={() => selectTab("History")}
                />
              )}
              {tab === "Scan" && scanMode && (
                <CollectAction
                  title="Back to Scan"
                  variant="outline"
                  onPress={() => setScanMode(null)}
                />
              )}
              {tab === "Scan" && scanMode === "incoming" && (
                <>
                  <Heading>Receive incoming parcel</Heading>
                  <Scanner
                    purpose="Incoming parcel credential (not a customer collection code)"
                    manualLabel="Incoming parcel code"
                    onCode={async (code) => {
                      const next = await localAct((s: any) =>
                        Collect.identifyIncoming(s, user, code, context()),
                      );
                      open(next.collectReceiving[user.id].parcelId);
                    }}
                  />
                </>
              )}
              {tab === "Scan" && scanMode === "collection" && (
                <>
                  <Heading>Verify customer collection</Heading>
                  <Scanner
                    purpose="Customer collection credential (not an incoming code)"
                    manualLabel="Customer collection code"
                    onCode={async (code) => {
                      const next = await localAct((s: any) =>
                        Collect.verifyCollection(
                          s,
                          user,
                          code,
                          undefined,
                          context(),
                        ),
                      );
                      open(next.collectVerifications[user.id].parcelId);
                    }}
                  />
                </>
              )}
              {tab === "Parcels" && (
                <CollectParcelList
                  parcels={parcels}
                  search={search}
                  filter={filter}
                  onSearch={setSearch}
                  onFilter={setFilter}
                  onOpen={open}
                  onReceive={() => openScan("incoming")}
                />
              )}
            </>
          ) : (
            <>
              {!moving && (
                <>
                  <CollectAction
                    title="Back to parcels"
                    variant="secondary"
                    onPress={() => {
                      setTab("Parcels");
                      setSelected(null);
                    }}
                  />
                  <CollectParcelSummary parcel={p} state={state} />
                  <Card>
                    {p.collectStatus === "INCOMING" && (
                      <>
                        <Label meta>Incoming credential</Label>
                        <CopyCode
                          value={p.incomingCode}
                          title="Copy incoming code"
                        />
                      </>
                    )}
                    {!!p.inwardReceiptId && (
                      <>
                        <Label strong>Receiving receipt</Label>
                        <CopyCode
                          value={p.inwardReceiptId}
                          title="Copy receiving receipt"
                          hint="Recorded centre receiving"
                        />
                      </>
                    )}
                    {!!p.releaseReceiptId && (
                      <>
                        <Label strong>Collection receipt</Label>
                        <CopyCode
                          value={p.releaseReceiptId}
                          title="Copy collection receipt"
                          hint="Authorized parcel release recorded"
                        />
                      </>
                    )}
                  </Card>
                  {p.collectStatus === "INCOMING" && (
                    <>
                      {state.collectReceiving[user.id]?.parcelId !==
                      p.parcelId ? (
                        <Scanner
                          purpose="Incoming parcel credential"
                          manualLabel="Incoming parcel code"
                          onCode={async (code) => {
                            await localAct((s: any) =>
                              Collect.identifyIncoming(
                                s,
                                user,
                                code,
                                context(),
                              ),
                            );
                          }}
                        />
                      ) : (
                        <Card>
                          <Heading>Physical receiving inspection</Heading>
                          {check("parcel", "Parcel identifier matches")}
                          {check("seal", "Seal matches and is intact")}
                          {check("undamaged", "Parcel is undamaged")}
                          {check("courier", "Authorized courier verified")}
                          <Field
                            label="Physical package count"
                            value={count}
                            onChangeText={setCount}
                            keyboardType="number-pad"
                          />
                          <Label strong>Configured storage</Label>
                          <Label>Package size</Label>
                          <Row>
                            {packageTypes.map((type) => (
                              <CollectAction
                                key={type}
                                title={type[0] + type.slice(1).toLowerCase()}
                                variant={
                                  packageType === type ? "primary" : "secondary"
                                }
                                onPress={() => {
                                  setPackageType(type);
                                  setShelf("");
                                }}
                              />
                            ))}
                          </Row>
                          {Collect.shelfAvailability(
                            state,
                            user,
                            packageType,
                          ).map((l: any) => (
                            <CollectAction
                              key={l.locationId}
                              title={`${l.displayCode} · ${l.occupied}/${l.capacity} · ${l.reason}`}
                              disabled={!l.available}
                              variant={
                                shelf === l.locationId ? "primary" : "secondary"
                              }
                              onPress={() => setShelf(l.locationId)}
                            />
                          ))}
                          {check(
                            "stored",
                            "Physically placed in the selected storage location",
                          )}
                          {!!error && errorSlot === "receiving" && (
                            <Notice message={error} />
                          )}
                          <CollectAction
                            title="Confirm receipt and storage"
                            disabled={busy || !onShift}
                            onPress={() =>
                              run(
                                (s: any) =>
                                  Collect.receiveAndStore(
                                    s,
                                    user,
                                    p.parcelId,
                                    {
                                      ...checks,
                                      count: Number(count),
                                      shelf,
                                      packageType,
                                    },
                                    context(),
                                  ),
                                "Received and stored. Ready for collection.",
                                "receiving",
                              )
                            }
                          />
                        </Card>
                      )}
                    </>
                  )}
                  {p.collectStatus === "READY" && (
                    <>
                      {state.collectVerifications[user.id]?.parcelId !==
                        p.parcelId ||
                      state.collectVerifications[user.id]?.expiresAt <=
                        context().now ? (
                        <Scanner
                          purpose="Customer collection credential"
                          manualLabel="Customer collection code"
                          onCode={async (code) => {
                            await localAct((s: any) =>
                              Collect.verifyCollection(
                                s,
                                user,
                                code,
                                p.parcelId,
                                context(),
                              ),
                            );
                            setChecks({});
                            setPin("");
                          }}
                        />
                      ) : (
                        <Card>
                          <Heading>Confirm physical release</Heading>
                          <Label>
                            Credential verified. The parcel has not been
                            released.
                          </Label>
                          {check("parcel", "Correct physical parcel selected")}
                          {check(
                            "condition",
                            "Seal and parcel condition checked",
                          )}
                          {check("recipient", "Collector identity checked")}
                          <Field
                            label="Collector PIN provided by the customer"
                            value={pin}
                            onChangeText={setPin}
                            secureTextEntry
                            keyboardType="number-pad"
                          />
                          {!!error && errorSlot === "release" && (
                            <Notice message={error} />
                          )}
                          <CollectAction
                            title="Confirm parcel release"
                            disabled={busy || !onShift}
                            onPress={() =>
                              Alert.alert(
                                "Release this parcel?",
                                "Confirm the verified collector is receiving this physical parcel. This records custody transfer.",
                                [
                                  { text: "Cancel", style: "cancel" },
                                  {
                                    text: "Release",
                                    onPress: () =>
                                      run(
                                        (s: any) =>
                                          Collect.releaseParcel(
                                            s,
                                            user,
                                            p.parcelId,
                                            { ...checks, holderAnswer: pin },
                                            context(),
                                          ),
                                        undefined,
                                        "release",
                                      ),
                                  },
                                ],
                              )
                            }
                          />
                        </Card>
                      )}
                    </>
                  )}
                </>
              )}
              <CollectRelocation
                open={moving}
                onOpenChange={setMoving}
                state={state}
                user={user}
                parcel={p}
                busy={busy}
                onMove={async (input: any) => {
                  const next = await localAct((s: any) =>
                    Collect.relocateCollectParcel(
                      s,
                      user,
                      p.parcelId,
                      input,
                      context(),
                    ),
                  );
                  setChecks({});
                  setPin("");
                  setNotice(
                    `Parcel moved to Shelf ${next.parcels.find((item: any) => item.parcelId === p.parcelId).shelf}.`,
                  );
                }}
              />
              {!moving && p.collectStatus !== "COLLECTED" && (
                <Card>
                  <Heading>Parcel exception</Heading>
                  <Field
                    label="Describe the problem"
                    value={reason}
                    onChangeText={setReason}
                    multiline
                  />
                  {!!error && errorSlot === "issue" && <Notice message={error} />}
                  <CollectAction
                    title="Report issue and hold parcel"
                    variant="secondary"
                    disabled={busy}
                    onPress={() =>
                      run(
                        (s: any) =>
                          Collect.reportCollectIssue(
                            s,
                            user,
                            p.parcelId,
                            { reason: "Other issue", notes: reason },
                            context(),
                          ),
                        undefined,
                        "issue",
                      )
                    }
                  />
                </Card>
              )}
            </>
          )}
        </>
      )}
    </Screen>
  );
}
