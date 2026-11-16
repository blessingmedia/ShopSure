import React, { useState } from "react";
import { Alert } from "react-native";
import * as Collect from "@shopsure/core/domain/collect.js";
import { packageTypes } from "@shopsure/core/domain/collectStorage.js";
import { useDemo, context } from "./state";
import {
  Screen,
  Card,
  Heading,
  Label,
  Button,
  Field,
  Row,
  Notice,
  Empty,
  CopyCode,
} from "./ui";
import { Scanner } from "./scanner";
import { CollectEmployeePanel } from "./collect-profile";
export function CollectWorkspace() {
  const { state, mutate, busy } = useDemo(),
    [tab, setTab] = useState("Scan"),
    [selected, setSelected] = useState<string | null>(null),
    [checks, setChecks] = useState<Record<string, boolean>>({}),
    [shelf, setShelf] = useState(""),
    [packageType, setPackageType] = useState("STANDARD"),
    [count, setCount] = useState(""),
    [pin, setPin] = useState(""),
    [reason, setReason] = useState(""),
    [error, setError] = useState("");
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
  const act = async (fn: any) => {
    try {
      const next = await mutate(fn);
      setError("");
      return next;
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  };
  const run = (fn: any) => {
    void act(fn).catch(() => {});
  };
  const check = (key: string, label: string) => (
    <Button
      key={key}
      title={`${checks[key] ? "✓ " : ""}${label}`}
      variant={checks[key] ? "primary" : "secondary"}
      onPress={() => setChecks((s) => ({ ...s, [key]: !s[key] }))}
    />
  );
  const open = (id: string) => {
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
  return (
    <Screen title="ShopSure Collect">
      <Label meta>{Collect.centreName(user.centreId)}</Label>
      <Row>
        {["Scan", "Parcels", "History", "Exceptions", "Profile"].map((v) => (
          <Button
            key={v}
            title={v}
            variant={v === tab ? "primary" : "secondary"}
            onPress={() => {
              setTab(v);
              setSelected(null);
            }}
          />
        ))}
      </Row>
      {error && <Notice message={error} />}
      {tab === "Profile" ? (
        <>
          <Card>
            <Heading>{user.name}</Heading>
            <Label>Assigned centre: {user.centreId}</Label>
            <Label>{onShift ? "On shift" : "Off shift"}</Label>
            <Button
              title={onShift ? "End shift" : "Begin shift"}
              onPress={() =>
                run((s: any) =>
                  Collect.setCollectShift(s, user, !onShift, context()),
                )
              }
            />
          </Card>
          <CollectEmployeePanel
            onParcel={(id) => {
              setTab("Parcels");
              if (id) open(id);
              else setSelected(null);
            }}
          />
        </>
      ) : tab === "History" ? (
        <>
          {state.custodyReceipts
            .filter(
              (r: any) =>
                r.receiverId === user.id ||
                r.actorId === user.id ||
                r.centreId === user.centreId,
            )
            .map((r: any) => (
              <Card key={r.receiptId}>
                <Label strong>{r.reference || r.receiptId}</Label>
                <Label>{r.parcelId}</Label>
                <Label meta>{r.verificationResult || r.type}</Label>
              </Card>
            ))}
          {!parcels.some((p) => p.inwardReceiptId) && (
            <Empty
              title="No receiving receipts"
              action="View parcels"
              onPress={() => setTab("Parcels")}
            />
          )}
        </>
      ) : tab === "Exceptions" ? (
        <>
          {state.exceptions
            .filter((e: any) => parcels.some((p) => p.parcelId === e.parcelId))
            .map((e: any) => (
              <Card key={e.exceptionId || e.id}>
                <Label strong>{e.reason || e.type}</Label>
                <Label>{e.notes || e.description}</Label>
                <Label>
                  {e.status} · {e.parcelId}
                </Label>
              </Card>
            ))}
          {!state.exceptions.some((e: any) =>
            parcels.some((p) => p.parcelId === e.parcelId),
          ) && (
            <Empty
              title="No parcel exceptions"
              action="View parcels"
              onPress={() => setTab("Parcels")}
            />
          )}
        </>
      ) : (
        <>
          {!p ? (
            <>
              {tab === "Scan" && (
                <>
                  <Heading>Receive incoming parcel</Heading>
                  <Scanner
                    purpose="Incoming parcel credential (not a customer collection code)"
                    manualLabel="Incoming parcel code"
                    onCode={async (code) => {
                      const next = await act((s: any) =>
                        Collect.identifyIncoming(s, user, code, context()),
                      );
                      open(next.collectReceiving[user.id].parcelId);
                    }}
                  />
                  <Heading>Verify customer collection</Heading>
                  <Scanner
                    purpose="Customer collection credential (not an incoming code)"
                    manualLabel="Customer collection code"
                    onCode={async (code) => {
                      const next = await act((s: any) =>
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
              {!parcels.length ? (
                <Empty
                  title="No parcels assigned to this centre"
                  action="Refresh parcels"
                  onPress={() => setTab("Parcels")}
                />
              ) : (
                parcels.map((p) => (
                  <Card key={p.parcelId}>
                    <Label strong>{p.parcelId}</Label>
                    <Label>
                      {p.collectStatus || p.status} · {p.shelf || "Not stored"}
                    </Label>
                    <Button
                      title="Parcel details"
                      onPress={() => open(p.parcelId)}
                    />
                  </Card>
                ))
              )}
            </>
          ) : (
            <>
              <Button
                title="Back to parcels"
                variant="secondary"
                onPress={() => setSelected(null)}
              />
              <Card>
                <Heading>{p.parcelId}</Heading>
                <Label>
                  {p.collectStatus} · Custody: {p.custody}
                </Label>
                <Label>Order: {p.orderId}</Label>
                <Label>Packages: {p.packageCount}</Label>
                <Label>Expected seal: {p.expectedSeal}</Label>
                {p.collectStatus === "INCOMING" && (
                  <>
                    <Label>Incoming credential: {p.incomingCode}</Label>
                    <CopyCode value={p.incomingCode} />
                  </>
                )}
                {p.shelf && (
                  <Label>
                    {p.collectStatus === "COLLECTED"
                      ? "Last storage"
                      : "Stored at"}{" "}
                    {p.shelf}
                  </Label>
                )}
                {p.inwardReceiptId && (
                  <Label>Receiving receipt: {p.inwardReceiptId}</Label>
                )}
                {p.releaseReceiptId && (
                  <Label>Release receipt: {p.releaseReceiptId}</Label>
                )}
              </Card>
              {p.collectStatus === "INCOMING" && (
                <>
                  {state.collectReceiving[user.id]?.parcelId !== p.parcelId ? (
                    <Scanner
                      purpose="Incoming parcel credential"
                      manualLabel="Incoming parcel code"
                      onCode={async (code) => {
                        await act((s: any) =>
                          Collect.identifyIncoming(s, user, code, context()),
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
                      <Label>Physical package class</Label>
                      <Row>
                        {packageTypes.map((type) => (
                          <Button
                            key={type}
                            title={type}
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
                      {Collect.shelfAvailability(state, user, packageType).map(
                        (l: any) => (
                          <Button
                            key={l.locationId}
                            title={`${l.displayCode} · ${l.occupied}/${l.capacity} · ${l.reason}`}
                            disabled={!l.available}
                            variant={
                              shelf === l.locationId ? "primary" : "secondary"
                            }
                            onPress={() => setShelf(l.locationId)}
                          />
                        ),
                      )}
                      {check(
                        "stored",
                        "Physically placed in the selected storage location",
                      )}
                      {error && <Notice message={error} />}
                      <Button
                        title="Confirm receipt and storage"
                        disabled={busy || !onShift}
                        onPress={() =>
                          run((s: any) =>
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
                        await act((s: any) =>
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
                        Credential verified. The parcel has not been released.
                      </Label>
                      {check("parcel", "Correct physical parcel selected")}
                      {check("condition", "Seal and parcel condition checked")}
                      {check("recipient", "Collector identity checked")}
                      <Field
                        label="Collector PIN provided by the customer"
                        value={pin}
                        onChangeText={setPin}
                        secureTextEntry
                        keyboardType="number-pad"
                      />
                      {error && <Notice message={error} />}
                      <Button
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
                                  run((s: any) =>
                                    Collect.releaseParcel(
                                      s,
                                      user,
                                      p.parcelId,
                                      { ...checks, holderAnswer: pin },
                                      context(),
                                    ),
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
              {p.collectStatus !== "COLLECTED" && (
                <Card>
                  <Heading>Parcel exception</Heading>
                  <Field
                    label="Describe the problem"
                    value={reason}
                    onChangeText={setReason}
                    multiline
                  />
                  <Button
                    title="Report issue and hold parcel"
                    variant="secondary"
                    disabled={busy}
                    onPress={() =>
                      run((s: any) =>
                        Collect.reportCollectIssue(
                          s,
                          user,
                          p.parcelId,
                          { reason: "Other issue", notes: reason },
                          context(),
                        ),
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
