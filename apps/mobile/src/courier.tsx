import React, { useCallback, useRef, useState } from "react";
import { Alert, BackHandler, View } from "react-native";
import { useFocusEffect } from "expo-router";
import * as Courier from "@shopsure/core/domain/courier.js";
import { useDemo, context } from "./state";
import {
  Screen,
  Card,
  Heading,
  Label,
  Button,
  Field,
  Notice,
  Empty,
} from "./ui";
import { Scanner } from "./scanner";
import { CredentialQR } from "./qr";
import {
  CourierHeader,
  CourierNavigation,
  CourierProfile,
  CourierTasks,
  CourierRoute,
  CourierHistory,
  CourierTaskSummary,
  CourierTaskFacts,
} from "./courier-presentation";
function CourierAction(props: React.ComponentProps<typeof Button>) {
  return (
    <View style={{ alignItems: "flex-start" }}>
      <Button {...props} />
    </View>
  );
}
export function CourierWorkspace() {
  const { state, mutate, busy, reload } = useDemo(),
    [tab, setTab] = useState("Tasks"),
    [selected, setSelected] = useState<string | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [reason, setReason] = useState(""),
    [checks, setChecks] = useState<Record<string, boolean>>({}),
    [counts, setCounts] = useState<Record<string, string>>({});
  const pending = useRef(false);
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (!selected) return false;
          setSelected(null);
          setChecks({});
          setCounts({});
          setReason("");
          setError("");
          setNotice("");
          return true;
        },
      );
      return () => subscription.remove();
    }, [selected]),
  );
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
    if (pending.current) return state;
    pending.current = true;
    try {
      const next = await mutate(fn);
      setError("");
      return next;
    } catch (e) {
      setError((e as Error).message);
      throw e;
    } finally {
      pending.current = false;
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
    <CourierAction
      key={key}
      title={`${checks[key] ? "✓ " : ""}${label}`}
      variant={checks[key] ? "primary" : "secondary"}
      onPress={() => setChecks((s) => ({ ...s, [key]: !s[key] }))}
    />
  );
  const selectTab = (value: string) => {
    setTab(value);
    setSelected(null);
    setChecks({});
    setCounts({});
    setReason("");
    setError("");
    setNotice("");
  };
  const openTask = (id: string) => {
    if (!assignments.some((assignment) => assignment.assignmentId === id)) {
      setError("This assignment is no longer available. Refresh your tasks.");
      return;
    }
    setTab("Tasks");
    setSelected(id);
    setChecks({});
    setCounts({});
    setReason("");
    setError("");
    setNotice("");
  };
  return (
    <Screen
      title="Courier"
      density="compact"
      contentKey={`${tab}-${selected || "list"}`}
      header={<CourierHeader onDuty={onDuty} />}
      footerVariant="navigation"
      footer={<CourierNavigation tab={tab} onSelect={selectTab} />}
    >
      {!!error && (
        <Notice
          message={error}
          retry={() => {
            setError("");
            void reload();
          }}
        />
      )}
      {tab === "Profile" ? (
        <CourierProfile
          user={user}
          onDuty={onDuty}
          busy={busy}
          onDutyChange={() =>
            run((s: any) => Courier.setDuty(s, user, !onDuty))
          }
        />
      ) : tab === "History" ? (
        <CourierHistory
          state={state}
          user={user}
          onOpen={openTask}
          onTasks={() => selectTab("Tasks")}
        />
      ) : tab === "Route" ? (
        <CourierRoute
          assignments={assignments}
          user={user}
          onOpen={openTask}
          onTasks={() => selectTab("Tasks")}
        />
      ) : !task ? (
        <CourierTasks
          assignments={assignments}
          user={user}
          onOpen={openTask}
          onRoute={() => selectTab("Route")}
          onHistory={() => selectTab("History")}
        />
      ) : (
        <>
          <View style={{ alignItems: "flex-start" }}>
            <CourierAction
              title="All tasks"
              icon="arrow-back-outline"
              variant="outline"
              onPress={() => setSelected(null)}
            />
          </View>
          <CourierTaskSummary task={task} />
          {task.assignmentType === "RETAILER_PICKUP" ? (
            <>
              {task.currentStatus === "ASSIGNED" && (
                <CourierAction
                  title="Confirm arrival at retailer"
                  disabled={busy || !onDuty}
                  onPress={() =>
                    run((s: any) => Courier.arrival(s, user, task.assignmentId))
                  }
                />
              )}
              {["AT_PICKUP", "CODE_VALIDATED", "MANIFEST_INSPECTED"].includes(
                task.currentStatus,
              ) && (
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
                    <View key={i.itemId} style={{ gap: 12 }}>
                      <Label>
                        {i.name} · {i.color} / {i.size}
                      </Label>
                      <Label>Expected {i.expectedQuantity} units</Label>
                      <Field
                        label={`Accepted quantity for ${i.name}`}
                        keyboardType="number-pad"
                        value={counts[i.itemId] ?? String(i.expectedQuantity)}
                        onChangeText={(v) =>
                          setCounts((s) => ({ ...s, [i.itemId]: v }))
                        }
                      />
                      {check(i.itemId, "Correct goods in good condition")}
                    </View>
                  ))}
                  <Field
                    label="Missing or damaged goods exception"
                    value={reason}
                    onChangeText={setReason}
                    multiline
                  />
                  <CourierAction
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
                            condition: checks[i.itemId] ? "Good" : "Damaged",
                            exceptionReason: reason,
                          })),
                          context(),
                        );
                      })
                    }
                  />
                  {task.currentStatus === "MANIFEST_INSPECTED" && (
                    <CourierAction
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
                  authorized Retailer demo account to complete their independent
                  confirmation.
                </Label>
              )}
              {task.currentStatus === "HANDOVER_COMPLETED" && (
                <CourierAction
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
                  {!!task.parcelId &&
                    check("seal", "Parcel identifier and seal match")}
                  {check(
                    "count",
                    task.parcelId
                      ? "Physical package count matches"
                      : "Accepted merchandise and quantities match",
                  )}
                  <CourierAction
                    title="Arrived · request receiving handover"
                    disabled={busy || !onDuty}
                    onPress={() =>
                      run((s: any) => {
                        if (!checks.count || (task.parcelId && !checks.seal))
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
                      Assigned Collection Centre staff must receive, inspect and
                      store this parcel. Open their Collect workspace to
                      continue.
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
                        Development-only hub receiver simulation. This records
                        an explicit demo receiver acknowledgment.
                      </Label>
                      <CourierAction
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
                  <CourierAction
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
          <CourierTaskFacts task={task} />
          <Card>
            <Heading>Report an issue</Heading>
            <Label meta>
              Describe the problem. It is saved locally for this assignment; no
              support message is sent.
            </Label>
            {!!notice && (
              <View accessibilityLiveRegion="polite">
                <Label strong>{notice}</Label>
              </View>
            )}
            <Field
              label="Describe the issue"
              value={reason}
              onChangeText={(value) => {
                setReason(value);
                setNotice("");
              }}
              multiline
            />
            <CourierAction
              title="Save issue"
              variant="secondary"
              disabled={busy || !reason.trim()}
              onPress={() => {
                void act((s: any) =>
                  Courier.reportCourierIssue(
                    s,
                    user,
                    task.assignmentId,
                    reason,
                    context(),
                  ),
                )
                  .then(() => {
                    setReason("");
                    setNotice("Issue saved. View it in History.");
                  })
                  .catch(() => {});
              }}
            />
          </Card>
        </>
      )}
    </Screen>
  );
}
