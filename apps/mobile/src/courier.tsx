import React, { useState } from "react";
import { Alert } from "react-native";
import * as Courier from "@shopsure/core/domain/courier.js";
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
} from "./ui";
import { Scanner } from "./scanner";
import { CredentialQR } from "./qr";
export function CourierWorkspace() {
  const { state, mutate, busy } = useDemo(),
    [tab, setTab] = useState("Tasks"),
    [selected, setSelected] = useState<string | null>(null),
    [error, setError] = useState(""),
    [reason, setReason] = useState(""),
    [checks, setChecks] = useState<Record<string, boolean>>({}),
    [counts, setCounts] = useState<Record<string, string>>({});
  if (!state) return null;
  const user = state.session;
  if (user?.role !== "deliverer")
    return (
      <Screen title="ShopSure Courier">
        <Empty title="Invited courier access required" />
      </Screen>
    );
  let assignments: any[] = [];
  try {
    assignments = Courier.assignmentsFor(state, user);
  } catch (e) {
    return (
      <Screen title="ShopSure Courier">
        <Notice message={(e as Error).message} />
      </Screen>
    );
  }
  const task = assignments.find((a) => a.assignmentId === selected),
    onDuty = state.courierAvailability?.[user.id] !== false;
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
  const openNextTask = (fn: any) => {
    void act(fn)
      .then((next) => {
        const nextTask = Courier.assignmentsFor(next, user).find(
          (a: any) =>
            a.pickupBatchId === task.pickupBatchId &&
            a.assignmentType !== "RETAILER_PICKUP" &&
            a.currentStatus === "IN_TRANSIT",
        );
        if (nextTask) {
          setSelected(nextTask.assignmentId);
          setChecks({});
          setCounts({});
        }
      })
      .catch(() => {});
  };
  const check = (key: string, label: string) => (
    <Button
      key={key}
      title={`${checks[key] ? "✓ " : ""}${label}`}
      variant={checks[key] ? "primary" : "secondary"}
      onPress={() => setChecks((s) => ({ ...s, [key]: !s[key] }))}
    />
  );
  return (
    <Screen title="ShopSure Courier">
      <Row>
        {["Tasks", "Route", "History", "Profile"].map((v) => (
          <Button
            key={v}
            title={v}
            variant={tab === v ? "primary" : "secondary"}
            onPress={() => {
              setTab(v);
              setSelected(null);
              setChecks({});
            }}
          />
        ))}
      </Row>
      {error && <Notice message={error} />}
      {tab === "Profile" ? (
        <Card>
          <Heading>{user.name}</Heading>
          <Label>{user.id} · Provisioned courier</Label>
          <Label>{onDuty ? "On duty" : "Off duty"}</Label>
          <Button
            title={onDuty ? "Go off duty" : "Go on duty"}
            disabled={busy}
            onPress={() => run((s: any) => Courier.setDuty(s, user, !onDuty))}
          />
          <Label meta>
            Active goods or handovers must be resolved before going off duty.
          </Label>
        </Card>
      ) : (
        <>
          {tab === "History" ? (
            <>
              {state.custodyReceipts
                .filter((r: any) => r.collectorId === user.id)
                .map((r: any) => (
                  <Card key={r.receiptId}>
                    <Label strong>{r.reference || r.receiptId}</Label>
                    <Label>
                      {r.origin} → {r.destination}
                    </Label>
                    <Label meta>
                      {r.verificationResult || "Verified custody receipt"}
                    </Label>
                  </Card>
                ))}
              {!state.custodyReceipts.some(
                (r: any) => r.collectorId === user.id,
              ) && (
                <Empty
                  title="No completed handoffs"
                  action="View tasks"
                  onPress={() => setTab("Tasks")}
                />
              )}
            </>
          ) : (
            <>
              {!assignments.length && (
                <Empty
                  title="No assigned tasks"
                  action="Refresh assignments"
                  onPress={() => setSelected(null)}
                />
              )}
              {!task ? (
                assignments
                  .filter((a) => a.currentStatus !== "CANCELLED")
                  .map((a) => (
                    <Card key={a.assignmentId}>
                      <Label strong>{a.retailerName || a.reference}</Label>
                      <Label>
                        {a.assignmentType.replaceAll("_", " ")} ·
                        {a.currentStatus.replaceAll("_", " ")}
                      </Label>
                      <Label>
                        {a.origin} → {a.destination}
                      </Label>
                      <Button
                        title="Open assignment"
                        onPress={() => {
                          setSelected(a.assignmentId);
                          setChecks({});
                          setCounts({});
                          setReason("");
                        }}
                      />
                    </Card>
                  ))
              ) : (
                <>
                  <Button
                    title="All tasks"
                    variant="secondary"
                    onPress={() => setSelected(null)}
                  />
                  <Card>
                    <Heading>{task.reference}</Heading>
                    <Label>
                      {task.origin} → {task.destination}
                    </Label>
                    <Label>{task.currentStatus.replaceAll("_", " ")}</Label>
                    {task.parcelId && (
                      <>
                        <Label>Parcel: {task.parcelId}</Label>
                        <Label>Seal: {task.sealReference}</Label>
                        <Label>Package count: {task.packageCount}</Label>
                      </>
                    )}
                  </Card>
                  {task.assignmentType === "RETAILER_PICKUP" ? (
                    <>
                      {task.currentStatus === "ASSIGNED" && (
                        <Button
                          title="Confirm arrival at retailer"
                          disabled={busy || !onDuty}
                          onPress={() =>
                            run((s: any) =>
                              Courier.arrival(s, user, task.assignmentId),
                            )
                          }
                        />
                      )}
                      {[
                        "AT_PICKUP",
                        "CODE_VALIDATED",
                        "MANIFEST_INSPECTED",
                      ].includes(task.currentStatus) && (
                        <Scanner
                          purpose="Retailer pickup credential"
                          manualLabel="Retailer pickup code"
                          onCode={async (code) => {
                            await act((s: any) =>
                              Courier.validateCode(
                                s,
                                user,
                                task.assignmentId,
                                code,
                                context(),
                              ),
                            );
                          }}
                        />
                      )}
                      {["CODE_VALIDATED", "MANIFEST_INSPECTED"].includes(
                        task.currentStatus,
                      ) && (
                        <Card>
                          <Heading>Inspect merchandise</Heading>
                          {task.batch.collectionItems.map((i: any) => (
                            <Card key={i.itemId}>
                              <Label>
                                {i.name} · {i.color} / {i.size}
                              </Label>
                              <Label>Expected {i.expectedQuantity} units</Label>
                              <Field
                                label={`Accepted quantity for ${i.name}`}
                                keyboardType="number-pad"
                                value={
                                  counts[i.itemId] ?? String(i.expectedQuantity)
                                }
                                onChangeText={(v) =>
                                  setCounts((s) => ({ ...s, [i.itemId]: v }))
                                }
                              />
                              {check(
                                i.itemId,
                                "Correct goods in good condition",
                              )}
                            </Card>
                          ))}
                          <Field
                            label="Missing or damaged goods exception"
                            value={reason}
                            onChangeText={setReason}
                            multiline
                          />
                          <Button
                            title="Save goods inspection"
                            disabled={busy || !onDuty}
                            onPress={() =>
                              run((s: any) => {
                                if (
                                  !task.batch.collectionItems.every(
                                    (i: any) =>
                                      checks[i.itemId] ||
                                      Number(counts[i.itemId]) === 0,
                                  )
                                )
                                  throw Error(
                                    "Check each accepted item against the physical goods.",
                                  );
                                return Courier.inspectGoods(
                                  s,
                                  user,
                                  task.assignmentId,
                                  task.batch.collectionItems.map((i: any) => ({
                                    itemId: i.itemId,
                                    acceptedQuantity: Number(
                                      counts[i.itemId] ?? i.expectedQuantity,
                                    ),
                                    condition: checks[i.itemId]
                                      ? "Good"
                                      : "Damaged",
                                    exceptionReason: reason,
                                  })),
                                  context(),
                                );
                              })
                            }
                          />
                          {task.currentStatus === "MANIFEST_INSPECTED" && (
                            <Button
                              title="Confirm courier receipt"
                              disabled={busy || !onDuty}
                              onPress={() =>
                                Alert.alert(
                                  "Confirm physical receipt?",
                                  "Accept only the quantities you have inspected. The retailer must then acknowledge the handoff.",
                                  [
                                    { text: "Cancel", style: "cancel" },
                                    {
                                      text: "Confirm",
                                      onPress: () =>
                                        run((s: any) =>
                                          Courier.acceptGoods(
                                            s,
                                            user,
                                            task.assignmentId,
                                            context(),
                                          ),
                                        ),
                                    },
                                  ],
                                )
                              }
                            />
                          )}
                        </Card>
                      )}
                      {task.currentStatus === "COURIER_ACCEPTED" && (
                        <Label>
                          Awaiting the retailer’s acknowledgment. Switch to the
                          authorized Retailer demo account to complete their
                          independent confirmation.
                        </Label>
                      )}
                      {task.currentStatus === "HANDOVER_COMPLETED" && (
                        <Button
                          title="Open hub drop-off task"
                          onPress={() =>
                            openNextTask((s: any) =>
                              Courier.createHubTask(s, user, task.assignmentId),
                            )
                          }
                        />
                      )}
                    </>
                  ) : (
                    <>
                      {task.currentStatus === "IN_TRANSIT" && (
                        <Card>
                          {task.parcelId &&
                            check("seal", "Parcel identifier and seal match")}
                          {check(
                            "count",
                            task.parcelId
                              ? "Physical package count matches"
                              : "Accepted merchandise and quantities match",
                          )}
                          <Button
                            title="Arrived · request receiving handover"
                            disabled={busy || !onDuty}
                            onPress={() =>
                              run((s: any) => {
                                if (
                                  !checks.count ||
                                  (task.parcelId && !checks.seal)
                                )
                                  throw Error(
                                    "Check the parcel, seal and package count.",
                                  );
                                return Courier.movementAction(
                                  s,
                                  user,
                                  task.assignmentId,
                                  "ARRIVE",
                                  { ...context(), sealVerified: !!checks.seal },
                                );
                              })
                            }
                          />
                        </Card>
                      )}
                      {task.currentStatus === "RECEIVER_PENDING" &&
                        (task.assignmentType === "PICKUP_CENTRE_DELIVERY" ? (
                          <>
                            <Label>
                              Assigned Collection Centre staff must receive,
                              inspect and store this parcel. Open their Collect
                              workspace to continue.
                            </Label>
                            {state.parcels.find(
                              (p: any) => p.parcelId === task.parcelId,
                            )?.incomingCode && (
                              <CredentialQR
                                value={
                                  state.parcels.find(
                                    (p: any) => p.parcelId === task.parcelId,
                                  ).incomingCode
                                }
                                label="Incoming parcel QR for centre receiving"
                              />
                            )}
                          </>
                        ) : (
                          __DEV__ && (
                            <Card>
                              <Label>
                                Development-only hub receiver simulation. This
                                records an explicit demo receiver
                                acknowledgment.
                              </Label>
                              <Button
                                title={
                                  task.assignmentType === "CUSTOMER_DELIVERY"
                                    ? "Record demo recipient acknowledgment"
                                    : "Record demo hub acknowledgment"
                                }
                                disabled={busy}
                                onPress={() =>
                                  run((s: any) =>
                                    Courier.movementAction(
                                      s,
                                      user,
                                      task.assignmentId,
                                      "ACKNOWLEDGE_DEMO",
                                      context(),
                                    ),
                                  )
                                }
                              />
                            </Card>
                          )
                        ))}
                      {task.currentStatus === "HANDOVER_COMPLETED" &&
                        task.assignmentType !== "PICKUP_CENTRE_DELIVERY" &&
                        __DEV__ && (
                          <Button
                            title="Prepare next demo movement"
                            disabled={busy}
                            onPress={() =>
                              openNextTask((s: any) =>
                                Courier.prepareNextMovement(
                                  s,
                                  user,
                                  task.assignmentId,
                                  context(),
                                ),
                              )
                            }
                          />
                        )}
                    </>
                  )}
                  <Card>
                    <Heading>Report an exception</Heading>
                    <Field
                      label="Describe the issue"
                      value={reason}
                      onChangeText={setReason}
                      multiline
                    />
                    <Button
                      title="Save exception"
                      variant="secondary"
                      disabled={busy}
                      onPress={() =>
                        run((s: any) =>
                          Courier.reportCourierIssue(
                            s,
                            user,
                            task.assignmentId,
                            reason,
                            context(),
                          ),
                        )
                      }
                    />
                  </Card>
                </>
              )}
            </>
          )}
        </>
      )}
    </Screen>
  );
}
