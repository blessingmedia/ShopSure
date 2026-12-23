import React, { useEffect, useRef, useState } from "react";
import { Alert, View } from "react-native";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { chooseImageUpload } from "./customer-photo";
import { apiOrigin, liveAuth } from "./live-api";
import { useLiveShop } from "./live-shop";
import { StudioArtwork } from "./studio-artwork";
import { Button, Card, Label, Notice, Photo, Row, Skeleton, useTokens } from "./ui";

const coverPath = "/api/retailer/studio/store/cover";
type Cover = { revision: string | null };

export function LiveStudioCover() {
  const shop = useLiveShop();
  const request = shop?.requestWithSession;
  const t = useTokens();
  const [cover, setCover] = useState<Cover>();
  const [supported, setSupported] = useState<boolean>();
  const [cookie, setCookie] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const operation = useRef<AbortController | null>(null);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; operation.current?.abort(); };
  }, []);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    setError("");
    void Promise.all([
      request<Cover>(coverPath, "GET", undefined, { signal: controller.signal }),
      liveAuth?.getCookie(),
    ]).then(([data, session]) => {
      if (controller.signal.aborted) return;
      if (!data || (data.revision !== null && typeof data.revision !== "string")) {
        setSupported(false);
        return;
      }
      setCover(data);
      setCookie(session ?? "");
      setSupported(true);
    }).catch((failure) => {
      if (controller.signal.aborted) return;
      if (failure instanceof ApiFailure && failure.status === 404) setSupported(false);
      else setError("The store cover could not be loaded.");
    });
    return () => controller.abort();
  }, [shop?.profile.value?.email, retry]);

  async function change(remove = false) {
    if (!request || !cover || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    setError("");
    try {
      const expected = cover.revision ?? "new";
      const result = remove
        ? await request<Cover>(coverPath + "/" + expected + "/remove", "POST", {}, { signal: controller.signal })
        : await upload(expected, controller.signal);
      if (mounted.current && result) setCover(result);
    } catch (failure) {
      if (!mounted.current) return;
      if (controller.signal.aborted || (failure instanceof ApiFailure && (failure.status === 409 || failure.outcomeUnknown))) {
        setRetry((current) => current + 1);
      } else {
        setError(failure instanceof Error ? failure.message : "The store cover could not be saved.");
      }
    } finally {
      operation.current = null;
      if (mounted.current) setBusy(false);
    }
  }

  async function upload(expected: string, signal: AbortSignal) {
    const photo = await chooseImageUpload("gallery", [14, 5]);
    if (!photo || signal.aborted) return;
    return request!<Cover>(coverPath + "/" + expected, "PUT", undefined, { upload: photo, signal });
  }

  if (supported === false) return null;
  if (!cover) return error
    ? <Notice message={error} retry={() => setRetry((current) => current + 1)} />
    : <Skeleton />;
  return (
    <Card spacing="compact">
      {cover.revision && apiOrigin ? (
        <Photo name={new URL(coverPath + "/" + cover.revision, apiOrigin).href}
          label="Private store cover" headers={cookie ? { Cookie: cookie } : undefined} aspectRatio={2.8} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, backgroundColor: t.accent }}>
          <StudioArtwork name="boutique" style={{ width: "46%", height: 118 }} />
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Button title="Add a store cover" icon="camera-outline" variant="outline" disabled={busy} onPress={() => void change()} />
          </View>
        </View>
      )}
      {!!cover.revision && <Row>
        <Button title="Replace cover" variant="outline" disabled={busy} onPress={() => void change()} />
        <Button title="Remove cover" variant="outline" disabled={busy} onPress={() => Alert.alert(
          "Remove store cover?", "The default cover will appear in Studio.",
          [{ text: "Keep cover", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => void change(true) }],
        )} />
      </Row>}
      {busy && <>
        <Label meta>Updating store cover...</Label>
        <Button title="Cancel cover update" variant="outline" onPress={() => operation.current?.abort()} />
      </>}
      {error && <Notice message={error} retry={() => setRetry((current) => current + 1)} />}
    </Card>
  );
}
