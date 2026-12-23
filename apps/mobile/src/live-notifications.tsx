import React, { useCallback, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { useLiveShop } from "./live-shop";
import {
  Button,
  Card,
  Empty,
  Heading,
  Label,
  Notice,
  Row,
  Screen,
  Skeleton,
} from "./ui";

const titles: Record<string, string> = {
  pilot_order_confirmed: "Pilot order confirmed",
  pilot_order_ready_for_pickup: "Order ready for collection",
  pilot_order_released: "Order collected",
  pilot_order_delivered: "Order delivered",
  pilot_order_canceled: "Pilot order canceled",
  retailer_application_submitted: "Retailer application submitted",
  retailer_application_changes_requested:
    "Changes requested on your retailer application",
  retailer_application_approved: "Retailer application approved",
  retailer_application_rejected: "Retailer application rejected",
  retailer_application_suspended: "Retailer access suspended",
  retailer_application_reinstated: "Retailer access restored",
};
type Entry = {
  id: string;
  action: string;
  subject_id: string;
  occurred_at: string;
  read: boolean;
};
const path = "/api/account/notifications";

export function useUnreadNotifications() {
  const shop=useLiveShop();
  const [count,setCount]=useState(0);
  const request=useRef(shop?.requestWithSession);
  request.current=shop?.requestWithSession;
  useFocusEffect(useCallback(()=>{
    if(!shop?.notificationsEnabled||shop.guest){setCount(0);return;}
    const controller=new AbortController();
    void request.current?.<Entry[]>(path,"GET",undefined,{signal:controller.signal})
      .then(rows=>{if(!controller.signal.aborted && Array.isArray(rows))setCount(rows.filter(r=>!r.read&&titles[r.action]).length)})
      .catch(()=>{});
    return ()=>controller.abort();
  },[shop?.notificationsEnabled,shop?.guest,shop?.profile.value?.id]));
  return count;
}

export function LiveNotifications() {
  const shop = useLiveShop()!;
  const request = useRef(shop.requestWithSession);
  request.current = shop.requestWithSession;
  const [records, setRecords] = useState<Entry[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const writing = useRef(false);
  const reading = useRef(false);
  const refresh = useCallback(async () => {
    if (reading.current) return;
    reading.current = true;
    setBusy(true);
    setError("");
    try {
      setRecords(await request.current<Entry[]>(path));
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      reading.current = false;
      setBusy(false);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      if (shop.notificationsEnabled && !writing.current) void refresh();
    }, [shop.notificationsEnabled, refresh]),
  );

  async function markRead(id: string) {
    if (writing.current || reading.current) return;
    writing.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await request.current<{ read: boolean }>(
        `${path}/${id}/read`,
        "PUT",
        {},
      );
      if (result.read !== true)
        throw new Error("Read status could not be confirmed.");
      setRecords((current) =>
        current?.map((record) =>
          record.id === id ? { ...record, read: true } : record,
        ),
      );
    } catch {
      setError(
        "Read status could not be confirmed. Refresh notifications before trying again.",
      );
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  if (!shop.notificationsEnabled)
    return (
      <Screen title="Notifications">
        <Empty title="Notifications are currently unavailable" />
      </Screen>
    );
  return (
    <Screen title="Notifications" onReload={refresh}>
      {!!error && (
        <Notice
          message={error}
          retry={() => void refresh()}
          retryLabel="Refresh notifications"
        />
      )}
      {!records && !error && <Skeleton />}
      {records?.length === 0 && <Empty title="No notifications yet" action="Refresh notifications" onPress={()=>void refresh()} />}
      {records
        ?.filter(({ action }) => titles[action])
        .map((record) => (
          <Card key={record.id} spacing="compact">
            {!record.read&&<Label strong>● Unread</Label>}
            <Heading>{titles[record.action]}</Heading>
            <Label meta>
              {new Date(record.occurred_at).toLocaleString()}
            </Label>
            <Row>
              <Button
                title={
                  record.action.startsWith("pilot_order_")
                    ? "View order"
                    : "View application"
                }
                variant="secondary"
                onPress={() =>
                  router.push(
                    record.action.startsWith("pilot_order_")
                      ? `/order/${record.subject_id}`
                      : "/pilot-retailer",
                  )
                }
              />
              {!record.read && (
                <Button
                  title="Mark as read"
                  variant="outline"
                  disabled={busy || !!error}
                  onPress={() => void markRead(record.id)}
                />
              )}
            </Row>
          </Card>
        ))}
      {!error && !!records?.length && (
        <Button
          title="Refresh notifications"
          variant="secondary"
          disabled={busy}
          onPress={() => void refresh()}
        />
      )}
    </Screen>
  );
}
