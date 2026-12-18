import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { chooseImageUpload } from "./customer-photo";
import { useLiveShop } from "./live-shop";
import { ProfileRow } from "./profile-ui";
import {
  Button,
  Card,
  Field,
  Heading,
  Label,
  Notice,
  Screen,
  Skeleton,
  StudioTheme,
  useTokens,
} from "./ui";

type Application = {
  id: string;
  shop_name: string;
  legal_name: string;
  status:
    | "draft"
    | "submitted"
    | "changes_requested"
    | "rejected"
    | "approved"
    | "suspended";
  revision: string;
  has_document: boolean;
  selfie_required?: boolean;
  synthetic_only?: boolean;
  has_selfie?: boolean;
  reason?: string;
};
const labels = {
  draft: "Application draft",
  submitted: "Awaiting review",
  changes_requested: "Changes requested",
  rejected: "Application rejected",
  approved: "Application approved",
  suspended: "Studio access suspended",
};
const path = "/api/retailer/application";
const studioPath = "/api/retailer/studio/access";

export function RetailerProfileEntry() {
  const shop = useLiveShop()!;
  const request = useRef(shop.requestWithSession);
  request.current = shop.requestWithSession;
  const [status, setStatus] = useState<
    "loading" | "application" | "studio" | "error"
  >("loading");
  const [retry, setRetry] = useState(0);
  const [application, setApplication] = useState<Application | null>(null);

  useFocusEffect(
    useCallback(() => {
      let current = true;
      let revision = 0;
      async function refresh() {
        const check = ++revision;
        setStatus("loading");
        try {
          const access = await request.current<{ catalogue?: boolean }>(studioPath).catch(failure => {
            if (failure instanceof ApiFailure && failure.code === "retailer_approval_required") return null;
            throw failure;
          });
          if (!current || check !== revision) return;
          if (access?.catalogue) {
            setStatus("studio");
            return;
          }
          const latest = await request.current<Application | null>(path);
          if (current && check === revision) {
            setApplication(latest);
            setStatus("application");
          }
        } catch {
          if (current && check === revision) setStatus("error");
        }
      }
      void refresh();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") void refresh();
      });
      return () => {
        current = false;
        subscription.remove();
      };
    }, [retry]),
  );

  if (status === "studio") {
    return (
      <StudioTheme>
        <Card spacing="compact">
          <ProfileRow
            title="Retailer Studio"
            icon="storefront-outline"
            onPress={() => router.push("/pilot-studio")}
          />
        </Card>
      </StudioTheme>
    );
  }
  return (
    <Card spacing="compact">
      {status === "loading" && (
        <View accessibilityLiveRegion="polite">
          <Label meta>Checking retailer access…</Label>
        </View>
      )}
      {status === "error" && (
        <View accessibilityLiveRegion="polite">
          <Label meta>Retailer access couldn’t be checked.</Label>
          <ProfileRow
            title="Retry retailer access"
            icon="refresh-outline"
            onPress={() => setRetry((value) => value + 1)}
          />
        </View>
      )}
      {status === "application" && (
        <ProfileRow
          title={application ? "Retailer application" : "Apply to become a retailer"}
          icon="document-text-outline"
          detail={application ? labels[application.status] : undefined}
          onPress={() => router.push("/pilot-retailer")}
        />
      )}
    </Card>
  );
}

function ConsentRow({
  label,
  checked,
  disabled,
  onPress,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const t = useTokens();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 44,
        opacity: disabled ? 0.55 : pressed ? 0.7 : 1,
      })}
    >
      <Ionicons
        name={checked ? "checkbox" : "square-outline"}
        size={22}
        color={checked ? t.primary : t.muted}
        aria-hidden
      />
      <View style={{ flex: 1 }}>
        <Label>{label}</Label>
      </View>
    </Pressable>
  );
}

function ApplicationAction(props: React.ComponentProps<typeof Button>) {
  return (
    <View style={{ alignSelf: "flex-start" }}>
      <Button {...props} shape="pill" />
    </View>
  );
}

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

  async function attach(current: Application, kind: "document" | "selfie" = "document") {
    const upload = kind === "selfie" ? await chooseImageUpload("camera") : await chooseImageUpload();
    if (!upload) return;
    show(
      await shop!.requestWithSession<Application>(
        `${path}/${kind}/${current.revision}`,
        "PUT",
        undefined,
        { upload },
      ),
    );
  }

  if (!enabled)
    return (
      <Screen title="Retailer Application" density="compact">
        <Card spacing="compact">
          <Heading>Retailer applications are unavailable</Heading>
          <ApplicationAction
            title="Go to Shop"
            onPress={() => router.replace("/(tabs)")}
          />
        </Card>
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
    <Screen title="Retailer Application" density="compact">
      {error && <Notice message={error} />}
      {record === undefined && !error && <Skeleton />}
      {record !== undefined && (
        <Card spacing="compact">
          <Heading>{record ? labels[record.status] : "Apply to sell"}</Heading>
          {record?.reason && <Label>{record.reason}</Label>}
          {editable && (
            <>
              <Label>
                {record?.selfie_required
                  ? "ShopSure staff will compare your verification document with a selfie. Only authorized reviewers can view these images."
                  : "Attach a verification image for private review by ShopSure staff."}
              </Label>
              {record?.synthetic_only && <Label meta>Use synthetic images for this test application.</Label>}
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
              <ConsentRow
                label="I am 18 or older"
                checked={adult}
                disabled={busy}
                onPress={() => setAdult(!adult)}
              />
              <ConsentRow
                label="I agree to private staff review"
                checked={consent}
                disabled={busy}
                onPress={() => setConsent(!consent)}
              />
              {changed ? (
                <ApplicationAction
                  title="Save application"
                  icon="checkmark-outline"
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
                    <ProfileRow
                      title={
                        record.has_document
                          ? "Replace verification image"
                          : "Attach verification image"
                      }
                      icon="image-outline"
                      disabled={busy || !adult || !consent}
                      onPress={() => void run(() => attach(record))}
                    />
                    {record.selfie_required && (
                      <ProfileRow
                        title={record.has_selfie ? "Retake verification selfie" : "Take verification selfie"}
                        icon="camera-outline"
                        detail={record.has_selfie ? "Selfie attached" : "Face the camera in good lighting"}
                        disabled={busy || !adult || !consent}
                        onPress={() => void run(() => attach(record, "selfie"))}
                      />
                    )}
                    <ApplicationAction
                      title="Submit for review"
                      icon="arrow-forward"
                      disabled={
                        busy || !record.has_document || (record.selfie_required && !record.has_selfie) || !adult || !consent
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
              <ApplicationAction
                title="Retailer Studio"
                variant="studio"
                icon="storefront-outline"
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    const access = await shop!.requestWithSession<{
                      catalogue?: boolean;
                    }>(studioPath);
                    if (access.catalogue) router.push("/pilot-studio");
                    else setStudio(true);
                  })
                }
              />
            ))}
          {(!editable || error) && (
            <ApplicationAction
              title="Refresh application"
              variant="outline"
              icon="refresh-outline"
              disabled={busy}
              onPress={() => void refresh()}
            />
          )}
        </Card>
      )}
      {record === undefined && !!error && (
        <ApplicationAction
          title="Refresh application"
          variant="outline"
          icon="refresh-outline"
          disabled={busy}
          onPress={() => void refresh()}
        />
      )}
    </Screen>
  );
}
