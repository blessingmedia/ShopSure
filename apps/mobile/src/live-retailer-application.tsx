import React, { useEffect, useRef, useState } from "react";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { discardCustomerPhoto } from "./customer-photo";
import { useLiveShop } from "./live-shop";
import {
  Button,
  Card,
  Empty,
  Field,
  Heading,
  Label,
  Notice,
  Screen,
  Skeleton,
} from "./ui";

type Application = {
  id: string;
  shop_name: string;
  legal_name: string;
  status: "draft" | "submitted" | "changes_requested" | "rejected" | "approved";
  revision: string;
  has_document: boolean;
  reason?: string;
};
const labels = {
  draft: "Application draft",
  submitted: "Awaiting review",
  changes_requested: "Changes requested",
  rejected: "Application rejected",
  approved: "Application approved",
};
const path = "/api/retailer/application";

export function LiveRetailerApplication() {
  const shop = useLiveShop();
  const enabled = shop?.pilotRetailer;
  const [record, setRecord] = useState<Application | null>();
  const [shopName, setShopName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [adult, setAdult] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [studio, setStudio] = useState(false);
  const lock = useRef(false);

  function show(next: Application | null) {
    setRecord(next);
    setShopName(next?.shop_name ?? "");
    setLegalName(next?.legal_name ?? "");
    setAdult(Boolean(next));
    setConsent(Boolean(next));
  }
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      const message =
        failure instanceof ApiFailure && failure.outcomeUnknown
          ? "The change could not be confirmed. Refresh the application before retrying."
          : (failure as Error).message;
      setError(message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const refresh = () =>
    run(async () =>
      show(await shop!.requestWithSession<Application | null>(path)),
    );
  useEffect(() => {
    if (enabled) void refresh();
  }, [enabled]);

  async function attach(current: Application) {
    const choice = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: false,
    });
    if (choice.canceled) return;
    const asset = choice.assets[0];
    try {
      const file = new File(asset.uri);
      const mime = asset.mimeType || file.type;
      if (!["image/jpeg", "image/png", "image/webp"].includes(mime))
        throw new Error("Choose a JPEG, PNG or WebP image.");
      if (file.size > 5 * 1024 * 1024)
        throw new Error("Choose an image under 5 MB.");
      show(
        await shop!.requestWithSession<Application>(
          path + "/document/" + current.revision,
          "PUT",
          undefined,
          { upload: { mime, bytes: await file.arrayBuffer() } },
        ),
      );
    } finally {
      try {
        discardCustomerPhoto(asset.uri);
      } catch {
        /* The picker owns its cache. */
      }
    }
  }

  if (!enabled)
    return (
      <Screen title="Retailer application">
        <Empty
          title="Retailer applications are unavailable"
          action="Go to Shop"
          onPress={() => router.replace("/(tabs)")}
        />
      </Screen>
    );

  const editable =
    record === null ||
    record?.status === "draft" ||
    record?.status === "changes_requested";
  const changed =
    shopName.trim() !== record?.shop_name ||
    legalName.trim() !== record?.legal_name;
  return (
    <Screen title="Retailer application">
      {error && (
        <Notice
          message={error}
          retry={() => void refresh()}
          retryLabel="Refresh application"
        />
      )}
      {(busy || (record === undefined && !error)) && <Skeleton />}
      {record !== undefined && (
        <Card>
          <Heading>{record ? labels[record.status] : "Apply to sell"}</Heading>
          {record?.reason && <Label>{record.reason}</Label>}
          {editable && (
            <>
              <Label>
                Use a synthetic verification image for this isolated pilot. The
                image is available to authorized ShopSure reviewers.
              </Label>
              <Field
                label="Shop name"
                value={shopName}
                onChangeText={setShopName}
                editable={!busy}
                maxLength={100}
              />
              <Field
                label="Legal name"
                value={legalName}
                onChangeText={setLegalName}
                editable={!busy}
                maxLength={100}
              />
              <Button
                title="I am 18 or older"
                selected={adult}
                variant={adult ? "primary" : "secondary"}
                disabled={busy}
                onPress={() => setAdult(!adult)}
              />
              <Button
                title="I agree to private staff review"
                selected={consent}
                variant={consent ? "primary" : "secondary"}
                disabled={busy}
                onPress={() => setConsent(!consent)}
              />
              {changed ? (
                <Button
                  title="Save application"
                  disabled={
                    busy ||
                    !shopName.trim() ||
                    !legalName.trim() ||
                    !adult ||
                    !consent
                  }
                  onPress={() =>
                    void run(async () =>
                      show(
                        await shop!.requestWithSession<Application>(
                          path,
                          "PUT",
                          {
                            shop_name: shopName,
                            legal_name: legalName,
                            adult,
                            consent,
                            ...(record && { revision: record.revision }),
                          },
                        ),
                      ),
                    )
                  }
                />
              ) : (
                record && (
                  <>
                    {record.has_document && (
                      <Label>Verification image attached</Label>
                    )}
                    <Button
                      title={
                        record.has_document
                          ? "Replace verification image"
                          : "Attach verification image"
                      }
                      variant="secondary"
                      disabled={busy || !adult || !consent}
                      onPress={() => void run(() => attach(record))}
                    />
                    <Button
                      title="Submit for review"
                      disabled={
                        busy || !record.has_document || !adult || !consent
                      }
                      onPress={() =>
                        void run(async () =>
                          show(
                            await shop!.requestWithSession<Application>(
                              path + "/submit",
                              "POST",
                              { revision: record.revision },
                            ),
                          ),
                        )
                      }
                    />
                  </>
                )
              )}
            </>
          )}
          {record?.status === "approved" &&
            (studio ? (
              <Label>Studio access confirmed.</Label>
            ) : (
              <Button
                title="Check Studio access"
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    await shop!.requestWithSession(
                      "/api/retailer/studio/access",
                    );
                    setStudio(true);
                  })
                }
              />
            ))}
          {!editable && !error && (
            <Button
              title="Refresh application"
              variant="secondary"
              disabled={busy}
              onPress={() => void refresh()}
            />
          )}
        </Card>
      )}
    </Screen>
  );
}
