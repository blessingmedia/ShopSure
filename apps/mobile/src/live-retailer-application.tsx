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

type IdentityDetails = {
  first_name: string;
  surname: string;
  residential_address: string;
  phone: string;
  document_type: "national_id" | "passport";
  document_number: string;
};
type Requirements = {
  selfie_required: boolean;
  synthetic_only: boolean;
  identity_details?: boolean;
  email_code_required?: boolean;
  email_updates?: boolean;
  email?: string;
  name?: string;
  contact?: Partial<IdentityDetails> | null;
  draft?: IdentityDetails | null;
};
const blankDetails: IdentityDetails = {
  first_name: "", surname: "", residential_address: "", phone: "",
  document_type: "national_id", document_number: "",
};
const steps = ["Your details", "Identity document", "Selfie", "Confirm"];
const defaultRequirements: Requirements = { selfie_required: false, synthetic_only: false };

function ApplicationProgress({ step }: { step: number }) {
  const t = useTokens();
  return <View accessibilityLabel={`Step ${step + 1} of ${steps.length}: ${steps[step]}`} style={{ gap: 8 }}>
    <View style={{ flexDirection: "row", gap: 6 }}>
      {steps.map((name, index) => <View key={name} style={{
        flex: 1, height: 4, borderRadius: 2,
        backgroundColor: index <= step ? t.primary : t.border,
      }} />)}
    </View>
    <Label meta>{step + 1} of {steps.length} · {steps[step]}</Label>
  </View>;
}

export function LiveRetailerApplication() {
  const shop = useLiveShop();
  const enabled = shop?.pilotRetailer;
  const [requirements, setRequirements] = useState(defaultRequirements);
  const [record, setRecord] = useState<Application | null>();
  const [details, setDetails] = useState<IdentityDetails>(blankDetails);
  const [shopName, setShopName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [adult, setAdult] = useState(false);
  const [consent, setConsent] = useState(false);
  const [step, setStep] = useState(0);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof ApiFailure && failure.outcomeUnknown
        ? "The change could not be confirmed. Refresh the application before retrying."
        : failure instanceof ApiFailure && failure.code === "email_code_invalid"
          ? "That code is invalid or has expired. Check the six digits or request a new code."
          : (failure as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const refresh = () => run(async () => {
    const [latest, policy] = await Promise.all([
      shop!.requestWithSession<Application | null>(path),
      shop!.requestWithSession<Requirements>(path + "/requirements").catch((failure) => {
        if (failure instanceof ApiFailure && failure.status === 404) return defaultRequirements;
        throw failure;
      }),
    ]);
    const effective = {
      ...policy,
      selfie_required: policy.selfie_required || Boolean(latest?.selfie_required),
      synthetic_only: policy.synthetic_only || Boolean(latest?.synthetic_only),
    };
    const [first = "", ...surname] = (latest?.legal_name || policy.name || "").split(/\s+/);
    setRequirements(effective);
    setRecord(latest);
    setShopName(latest?.shop_name ?? "");
    setLegalName(latest?.legal_name ?? policy.name ?? "");
    setDetails({ ...blankDetails, first_name: first, surname: surname.join(" "), ...policy.contact, ...policy.draft });
    setAdult(Boolean(latest));
    setConsent(Boolean(latest));
    setSent(false);
    setCode("");
    setStep(!latest || (policy.identity_details && !policy.draft) ? 0 :
      !latest.has_document ? 1 : effective.selfie_required && !latest.has_selfie ? 2 : 3);
  });

  useEffect(() => {
    if (enabled) void refresh();
  }, [enabled]);

  function updateField<K extends keyof IdentityDetails>(field: K, value: IdentityDetails[K]) {
    setDetails((current) => ({ ...current, [field]: value }));
  }

  async function attach(kind: "document" | "selfie") {
    if (!record) return;
    const upload = await chooseImageUpload(kind === "selfie" ? "camera" : "gallery");
    if (!upload) return;
    setRecord(await shop!.requestWithSession<Application>(`${path}/${kind}/${record.revision}`, "PUT", undefined, { upload }));
    setSent(false);
    setCode("");
  }

  const editable = record === null || record?.status === "draft" || record?.status === "changes_requested";
  const preferredName = requirements.identity_details
    ? [details.first_name.trim(), details.surname.trim()].join(" ").trim()
    : legalName.trim();
  const validDetails = !requirements.identity_details || (
    details.first_name.trim() && details.surname.trim() && details.residential_address.trim() &&
    /^[0-9]{7,15}$/.test(details.phone.replace(/\D/g, "")) &&
    /^[A-Za-z0-9 -]{4,40}$/.test(details.document_number.trim())
  );
  const changed = shopName.trim() !== record?.shop_name || preferredName !== record?.legal_name ||
    (requirements.identity_details && JSON.stringify(details) !== JSON.stringify(requirements.draft));

  async function advance() {
    if (step === 0) {
      if (changed) {
        setRecord(await shop!.requestWithSession<Application>(path, "PUT", {
          shop_name: shopName.trim(),
          legal_name: preferredName,
          adult,
          consent,
          ...(requirements.identity_details && { details }),
          ...(record && { revision: record.revision }),
        }));
        setRequirements((current) => ({ ...current, draft: details }));
        setCode("");
        setSent(false);
      }
      setStep(1);
    } else {
      setStep(step === 1 && !requirements.selfie_required ? 3 : step + 1);
    }
  }

  async function requestCode() {
    if (!record) return;
    await shop!.requestWithSession(path + "/email-code", "POST", { revision: record.revision });
    setCode("");
    setSent(true);
  }

  async function submit() {
    if (!record) return;
    setRecord(await shop!.requestWithSession<Application>(path + "/submit", "POST", {
      revision: record.revision,
      ...(requirements.email_code_required && { code }),
    }));
    setCode("");
    setSent(false);
    setDetails(blankDetails);
  }

  if (!enabled) return <Screen title="Retailer application" density="compact">
    <Card><Heading>Retailer applications are unavailable</Heading>
      <ApplicationAction title="Go to Shop" onPress={() => router.replace("/(tabs)")} />
    </Card>
  </Screen>;

  return <StudioTheme><Screen title="Become a retailer" density="compact">
    {record === undefined && !error && <Skeleton />}
    {error && <Notice message={error} retry={record === undefined ? () => void refresh() : undefined} retryLabel="Refresh application" />}
    {record?.reason && <Card><Label strong>Message from ShopSure</Label><Label>{record.reason}</Label></Card>}
    {editable && <>
      <ApplicationProgress step={step} />
      {requirements.synthetic_only && <Label meta>QA only. Use fictional details and synthetic images.</Label>}
      {step === 0 && <Card>
        <Heading>Tell us about yourself</Heading>
        <Label>ShopSure handles customer communication and fulfilment. Your personal details are used for verification.</Label>
        <Field label="Shop name" value={shopName} onChangeText={setShopName} editable={!busy} maxLength={100} />
        {requirements.identity_details ? <>
          {!!requirements.email && <Field label="Account email" value={requirements.email} editable={false} />}
          <Field label="First name" autoComplete="given-name" value={details.first_name} onChangeText={(value) => updateField("first_name", value)} editable={!busy} maxLength={48} />
          <Field label="Surname" autoComplete="family-name" value={details.surname} onChangeText={(value) => updateField("surname", value)} editable={!busy} maxLength={48} />
          <Field label="Residential address" autoComplete="street-address" value={details.residential_address} onChangeText={(value) => updateField("residential_address", value)} editable={!busy} maxLength={240} multiline />
          <Field label="Phone number" autoComplete="tel" keyboardType="phone-pad" value={details.phone} onChangeText={(value) => updateField("phone", value)} editable={!busy} maxLength={30} />
          <Label strong>Verification document</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button title="National ID" variant={details.document_type === "national_id" ? "secondary" : "outline"} selected={details.document_type === "national_id"} disabled={busy} onPress={() => updateField("document_type", "national_id")} />
            <Button title="Passport" variant={details.document_type === "passport" ? "secondary" : "outline"} selected={details.document_type === "passport"} disabled={busy} onPress={() => updateField("document_type", "passport")} />
          </View>
          <Field label={details.document_type === "passport" ? "Passport number" : "National ID number"} value={details.document_number} onChangeText={(value) => updateField("document_number", value)} editable={!busy} maxLength={40} autoCapitalize="characters" autoCorrect={false} />
        </> : <Field label="Legal name" value={legalName} onChangeText={setLegalName} editable={!busy} maxLength={100} />}
        <ConsentRow label="I am 18 or older" checked={adult} disabled={busy} onPress={() => setAdult(!adult)} />
        <ConsentRow label="I agree to private staff review" checked={consent} disabled={busy} onPress={() => setConsent(!consent)} />
      </Card>}
      {step === 1 && <Card>
        <Heading>Upload your ID photo</Heading>
        <Label>Use a clear photo of your {requirements.identity_details && details.document_type === "passport" ? "passport details page" : "identity document"}. Make sure the whole document is visible.</Label>
        <ProfileRow title={record?.has_document ? "Replace ID photo" : "Choose ID photo"} icon="document-text-outline" detail={record?.has_document ? "ID photo attached" : "JPEG, PNG or WebP up to 5 MB"} disabled={busy} onPress={() => void run(() => attach("document"))} />
      </Card>}
      {step === 2 && <Card>
        <Heading>Take a verification selfie</Heading>
        <Label>Face the front camera in good light. A ShopSure reviewer compares this photo with your ID.</Label>
        <ProfileRow title={record?.has_selfie ? "Retake selfie" : "Open front camera"} icon="camera-outline" detail={record?.has_selfie ? "Selfie attached" : "Keep your face inside the frame"} disabled={busy} onPress={() => void run(() => attach("selfie"))} />
      </Card>}
      {step === 3 && <Card>
        <Heading>{requirements.email_code_required ? "Verify your email" : "Review and submit"}</Heading>
        <Label strong>{record?.shop_name}</Label>
        <Label>{record?.legal_name}</Label>
        <Label meta>{requirements.selfie_required ? "ID photo and selfie attached" : "ID photo attached"}</Label>
        {requirements.email_code_required && <>
          <Label>We’ll send a six-digit code to {requirements.email}.</Label>
          {sent && <Field label="Six-digit code" value={code} onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} editable={!busy} />}
          <Button title={sent ? "Resend code" : "Send code"} variant="secondary" disabled={busy} onPress={() => void run(requestCode)} />
        </>}
      </Card>}
      {step < 3 ? <Button title={busy ? "Please wait" : "Continue"} disabled={Boolean(busy ||
        (step === 0 && (!shopName.trim() || !preferredName || !adult || !consent || !validDetails)) ||
        (step === 1 && !record?.has_document) ||
        (step === 2 && !record?.has_selfie))} onPress={() => void run(advance)} /> :
        <Button title={busy ? "Submitting…" : "Submit application"} disabled={busy || !record?.has_document ||
          (requirements.selfie_required && !record?.has_selfie) ||
          Boolean(requirements.email_code_required && (!sent || !/^\d{6}$/.test(code)))} onPress={() => void run(submit)} />}
      {step > 0 && <Button title="Back" variant="outline" disabled={busy}
        onPress={() => { setError(""); setStep(step === 3 && !requirements.selfie_required ? 1 : step - 1); }} />}
    </>}
    {record && !editable && <Card>
      <Heading>{record.status === "submitted" ? "Application submitted successfully" : labels[record.status]}</Heading>
      {record.status === "submitted" && <Label>{requirements.email_updates
        ? "We aim to review your application within 24–48 hours. Check your email for the decision."
        : "We aim to review your application within 24–48 hours. Check your status here."}</Label>}
      {record.status === "approved" && <ApplicationAction title="Open Retailer Studio" icon="storefront-outline" onPress={() => router.replace("/pilot-studio")} />}
      <ApplicationAction title="Refresh application" variant="outline" icon="refresh-outline" disabled={busy} onPress={() => void refresh()} />
    </Card>}
  </Screen></StudioTheme>;
}
