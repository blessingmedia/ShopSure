import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import {
  editZimbabweId,
  normalizeDocumentNumber,
} from "@shopsure/core/domain/zimbabwe-id.js";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { chooseImageUpload } from "./customer-photo";
import { chooseBusinessDocument } from "./retailer-business-document";
import { useLiveShop } from "./live-shop";
import {
  RetailerDocumentCamera,
  type IdentityPhoto,
} from "./retailer-document-camera";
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
  business_name?: string;
  has_business_registration?: boolean;
  has_business_operating_document?: boolean;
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
          const access = await request
            .current<{ catalogue?: boolean }>(studioPath)
            .catch((failure) => {
              if (
                failure instanceof ApiFailure &&
                failure.code === "retailer_approval_required"
              )
                return null;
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
          title={
            application ? "Retailer application" : "Apply to become a retailer"
          }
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
  business_documents_required?: boolean;
  identity_details?: boolean;
  email_code_required?: boolean;
  email_updates?: boolean;
  email?: string;
  name?: string;
  contact?: Partial<IdentityDetails> | null;
  draft?: IdentityDetails | null;
};
const blankDetails: IdentityDetails = {
  first_name: "",
  surname: "",
  residential_address: "",
  phone: "",
  document_type: "national_id",
  document_number: "",
};
const stepLabels = ["Your details", "Identity document", "Selfie", "Business documents", "Confirm"] as const;
const businessSlots = [
  { kind: "business-registration", label: "Business registration", saved: "has_business_registration" },
  { kind: "business-operating", label: "Operating document", saved: "has_business_operating_document" },
] as const;
type EvidenceKind = "document" | "selfie" | (typeof businessSlots)[number]["kind"];
const defaultRequirements: Requirements = {
  selfie_required: false,
  synthetic_only: false,
};

function ApplicationProgress({ step, steps }: { step: number; steps: readonly string[] }) {
  const t = useTokens();
  return (
    <View
      accessibilityLabel={`Step ${step + 1} of ${steps.length}: ${steps[step]}`}
      style={{ gap: 8 }}
    >
      <View style={{ flexDirection: "row", gap: 6 }}>
        {steps.map((name, index) => (
          <View
            key={name}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              backgroundColor: index <= step ? t.primary : t.border,
            }}
          />
        ))}
      </View>
      <Label meta>
        {step + 1} of {steps.length} · {steps[step]}
      </Label>
    </View>
  );
}

export function LiveRetailerApplication() {
  const shop = useLiveShop();
  const enabled = shop?.pilotRetailer;
  const [requirements, setRequirements] = useState(defaultRequirements);
  const [record, setRecord] = useState<Application | null>();
  const [details, setDetails] = useState<IdentityDetails>(blankDetails);
  const [shopName, setShopName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [adult, setAdult] = useState(false);
  const [consent, setConsent] = useState(false);
  const [step, setStep] = useState(0);
  const steps = [0, 1, ...(requirements.selfie_required ? [2] : []), ...(requirements.business_documents_required ? [3] : []), 4];
  const stepIndex = steps.indexOf(step);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [selection, setSelection] = useState<{ start: number; end: number }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);

  useEffect(() => {
    if (!selection) return;
    const frame = requestAnimationFrame(() => setSelection(undefined));
    return () => cancelAnimationFrame(frame);
  }, [selection]);

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNeedsRefresh(false);
    try {
      await action();
    } catch (failure) {
      const api = failure instanceof ApiFailure ? failure : null;
      if (api?.status === 409 || api?.outcomeUnknown) setNeedsRefresh(true);
      setError(
        api?.status === 409
          ? "The application changed. Refresh to see the latest version."
          : api?.outcomeUnknown
            ? "ShopSure could not confirm the save. Check your connection and try again."
            : api?.code === "email_code_invalid"
              ? "That code is invalid or has expired. Check the six digits or request a new code."
              : api?.status === 413
                ? "Choose a file of 5 MB or less."
                : api?.code === "unsupported_business_document"
                  ? "ShopSure could not read this PDF. Choose another copy and try again."
                : api?.status === 415 || api?.code === "unsupported_image"
                  ? "ShopSure could not read this photo. Retake it and try again."
                  : failure instanceof Error
                    ? failure.message
                    : "Could not save this step. Please try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const readApplication = () =>
    Promise.all([
      shop!.requestWithSession<Application | null>(path),
      shop!
        .requestWithSession<Requirements>(path + "/requirements")
        .catch((failure) => {
          if (failure instanceof ApiFailure && failure.status === 404)
            return defaultRequirements;
          throw failure;
        }),
    ]);
  const refresh = () =>
    run(async () => {
      const [latest, policy] = await readApplication();
      const effective = {
        ...policy,
        selfie_required:
          policy.selfie_required || Boolean(latest?.selfie_required),
        synthetic_only:
          policy.synthetic_only || Boolean(latest?.synthetic_only),
      };
      const [first = "", ...surname] = (
        latest?.legal_name ||
        policy.name ||
        ""
      ).split(/\s+/);
      setRequirements(effective);
      setRecord(latest);
      if (
        record !== undefined &&
        step === 0 &&
        latest?.id === record?.id &&
        latest?.revision === record?.revision
      )
        return;
      setShopName(latest?.shop_name ?? "");
      setBusinessName(latest?.business_name ?? "");
      setLegalName(latest?.legal_name ?? policy.name ?? "");
      setDetails({
        ...blankDetails,
        first_name: first,
        surname: surname.join(" "),
        ...policy.contact,
        ...policy.draft,
      });
      setAdult(Boolean(latest));
      setConsent(Boolean(latest));
      setSent(false);
      setCode("");
      setStep(
        !latest || (policy.identity_details && !policy.draft) ||
        (policy.business_documents_required && !latest.business_name)
          ? 0
          : !latest.has_document
            ? 1
            : effective.selfie_required && !latest.has_selfie
              ? 2
              : policy.business_documents_required &&
                (!latest.has_business_registration || !latest.has_business_operating_document)
                ? 3
                : 4,
      );
    });

  useEffect(() => {
    if (enabled) void refresh();
  }, [enabled]);

  // Refresh status without replacing unfinished form edits on foreground.
  const refreshStatus = useRef(refresh);
  refreshStatus.current=refresh;
  useEffect(()=>{
    if(!enabled||!record||!["submitted","approved","suspended","rejected"].includes(record.status))return;
    const subscription=AppState.addEventListener("change",state=>{
      if(state==="active")void refreshStatus.current()
    });
    return ()=>subscription.remove()
  },[enabled,record?.status]);

  function updateField<K extends keyof IdentityDetails>(
    field: K,
    value: IdentityDetails[K],
  ) {
    setDetails((current) => ({ ...current, [field]: value }));
  }

  async function attach(kind: EvidenceKind, photo?: IdentityPhoto) {
    if (!record) return;
    const upload = photo ?? (
      kind === "document" || kind === "selfie"
        ? await chooseImageUpload(kind === "selfie" ? "camera" : "gallery")
        : await chooseBusinessDocument()
    );
    if (!upload) return;
    setRecord(
      await shop!.requestWithSession<Application>(
        `${path}/${kind}/${record.revision}`,
        "PUT",
        undefined,
        { upload, timeoutMs: 35000 },
      ),
    );
    if (kind === "document") setCameraOpen(false);
    setSent(false);
    setCode("");
  }

  function editDocument(value: string) {
    if (details.document_type === "passport") {
      if (/^[A-Za-z0-9 -]*$/.test(value))
        updateField("document_number", value.toUpperCase());
      return;
    }
    const edit = editZimbabweId(details.document_number, value);
    if (!edit) return;
    updateField("document_number", edit.value);
    if (edit.reformatted) setSelection({ start: edit.caret, end: edit.caret });
  }

  const editable =
    record === null ||
    record?.status === "draft" ||
    record?.status === "changes_requested";
  const preferredName = requirements.identity_details
    ? [details.first_name.trim(), details.surname.trim()].join(" ").trim()
    : legalName.trim();
  const documentNumber = normalizeDocumentNumber(
    details.document_type,
    details.document_number,
  );
  const validDetails =
    !requirements.identity_details ||
    (details.first_name.trim() &&
      details.surname.trim() &&
      details.residential_address.trim() &&
      /^\+?[0-9 ()-]+$/.test(details.phone.trim()) &&
      /^[0-9]{7,15}$/.test(details.phone.replace(/\D/g, "")) &&
      documentNumber);
  const changed =
    shopName.trim() !== record?.shop_name ||
    preferredName !== record?.legal_name ||
    (requirements.business_documents_required && businessName.trim() !== record?.business_name) ||
    (requirements.identity_details &&
      JSON.stringify(details) !== JSON.stringify(requirements.draft));

  async function advance() {
    if (step === 0) {
      if (changed) {
        const savedDetails = {
          ...details,
          first_name: details.first_name.trim(),
          surname: details.surname.trim(),
          residential_address: details.residential_address.trim(),
          phone: details.phone.trim(),
          document_number: documentNumber ?? "",
        };
        let saved: Application;
        try {
          saved = await shop!.requestWithSession<Application>(path, "PUT", {
            shop_name: shopName.trim(),
            legal_name: preferredName,
            ...(requirements.business_documents_required && { business_name: businessName.trim() }),
            adult,
            consent,
            ...(requirements.identity_details && { details: savedDetails }),
            ...(record && { revision: record.revision }),
          });
        } catch (failure) {
          if (!(failure instanceof ApiFailure && failure.outcomeUnknown))
            throw failure;
          const [latest, policy] = await readApplication().catch(() => {
            throw failure;
          });
          const belongsToSave =
            latest &&
            ["draft", "changes_requested"].includes(latest.status) &&
            latest.shop_name === shopName.trim() &&
            latest.legal_name === preferredName &&
            (!requirements.business_documents_required || latest.business_name === businessName.trim()) &&
            (!requirements.identity_details ||
              (policy.draft &&
                Object.keys(savedDetails).every(
                  (key) =>
                    savedDetails[key as keyof IdentityDetails] ===
                    policy.draft?.[key as keyof IdentityDetails],
                )));
          if (!belongsToSave || !latest) throw failure;
          saved = latest;
        }
        setRecord(saved);
        if (requirements.identity_details) {
          setDetails(savedDetails);
          setRequirements((current) => ({ ...current, draft: savedDetails }));
        }
        setCode("");
        setSent(false);
      }
      setStep(1);
    } else {
      setStep(steps[stepIndex + 1]);
    }
  }

  async function requestCode() {
    if (!record) return;
    await shop!.requestWithSession(path + "/email-code", "POST", {
      revision: record.revision,
    });
    setCode("");
    setSent(true);
  }

  async function submit() {
    if (!record) return;
    try {
      setRecord(
        await shop!.requestWithSession<Application>(path + "/submit", "POST", {
          revision: record.revision,
          ...(requirements.email_code_required && { code }),
        }),
      );
    } catch (failure) {
      if (!(
        failure instanceof ApiFailure &&
        (failure.outcomeUnknown || failure.status === 409)
      ))
        throw failure;
      const latest = await shop!
        .requestWithSession<Application | null>(path)
        .catch(() => {
          throw failure;
        });
      if (
        latest?.id !== record.id ||
        !["submitted", "approved", "rejected"].includes(latest.status)
      )
        throw failure;
      setRecord(latest);
    }
    setCode("");
    setSent(false);
    setDetails(blankDetails);
  }

  if (!enabled)
    return (
      <Screen title="Retailer application" density="compact">
        <Card>
          <Heading>Retailer applications are unavailable</Heading>
          <ApplicationAction
            title="Go to Shop"
            onPress={() => router.replace("/(tabs)")}
          />
        </Card>
      </Screen>
    );

  return (
    <StudioTheme>
      <Screen title="Become a retailer" density="compact">
        {record === undefined && !error && <Skeleton />}
        {error && !cameraOpen && (
          <Notice
            message={error}
            retry={
              record === undefined || needsRefresh
                ? () => void refresh()
                : undefined
            }
            retryLabel="Refresh application"
          />
        )}
        {cameraOpen && (
          <RetailerDocumentCamera
            passport={details.document_type === "passport"}
            uploading={busy}
            notice={error}
            onClose={() => setCameraOpen(false)}
            onConfirm={(photo) => run(() => attach("document", photo))}
          />
        )}
        {record?.reason && (
          <Card>
            <Label strong>Message from ShopSure</Label>
            <Label>{record.reason}</Label>
          </Card>
        )}
        {editable && (
          <>
            <ApplicationProgress step={stepIndex} steps={steps.map((value) => stepLabels[value])} />
            {step === 0 && (
              <Card>
                <Heading>Tell us about yourself</Heading>
                <Label>
                  ShopSure handles customer communication and fulfilment. Your
                  personal details are used for verification.
                </Label>
                {requirements.business_documents_required && (
                  <Field
                    label="Registered business name"
                    value={businessName}
                    maxLength={160}
                    onChangeText={setBusinessName}
                    editable={!busy}
                  />
                )}
                <Field
                  label="Shop name"
                  value={shopName}
                  onChangeText={setShopName}
                  editable={!busy}
                  maxLength={100}
                />
                {requirements.identity_details ? (
                  <>
                    {!!requirements.email && (
                      <Field
                        label="Account email"
                        value={requirements.email}
                        editable={false}
                      />
                    )}
                    <Field
                      label="First name"
                      autoComplete="given-name"
                      value={details.first_name}
                      onChangeText={(value) => updateField("first_name", value)}
                      editable={!busy}
                      maxLength={48}
                    />
                    <Field
                      label="Surname"
                      autoComplete="family-name"
                      value={details.surname}
                      onChangeText={(value) => updateField("surname", value)}
                      editable={!busy}
                      maxLength={48}
                    />
                    <Field
                      label="Residential address"
                      autoComplete="street-address"
                      value={details.residential_address}
                      onChangeText={(value) =>
                        updateField("residential_address", value)
                      }
                      editable={!busy}
                      maxLength={240}
                      multiline
                    />
                    <Field
                      label="Phone number"
                      autoComplete="tel"
                      keyboardType="phone-pad"
                      value={details.phone}
                      onChangeText={(value) => updateField("phone", value)}
                      editable={!busy}
                      maxLength={30}
                    />
                    <Label strong>Verification document</Label>
                    <View
                      style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                    >
                      <Button
                        title="National ID"
                        variant={
                          details.document_type === "national_id"
                            ? "secondary"
                            : "outline"
                        }
                        selected={details.document_type === "national_id"}
                        disabled={busy}
                        onPress={() => {
                          if (details.document_type !== "national_id")
                            setDetails({
                              ...details,
                              document_type: "national_id",
                              document_number: "",
                            });
                        }}
                      />
                      <Button
                        title="Passport"
                        variant={
                          details.document_type === "passport"
                            ? "secondary"
                            : "outline"
                        }
                        selected={details.document_type === "passport"}
                        disabled={busy}
                        onPress={() => {
                          if (details.document_type !== "passport")
                            setDetails({
                              ...details,
                              document_type: "passport",
                              document_number: "",
                            });
                        }}
                      />
                    </View>
                    <Field
                      label={
                        details.document_type === "passport"
                          ? "Passport number"
                          : "National ID number"
                      }
                      placeholder={
                        details.document_type === "national_id"
                          ? "12-345678A90"
                          : undefined
                      }
                      accessibilityHint={
                        details.document_type === "national_id"
                          ? "Enter the number shown on your national ID, including the letter."
                          : "Enter the number on your passport details page."
                      }
                      value={details.document_number}
                      onChangeText={editDocument}
                      selection={selection}
                      editable={!busy}
                      maxLength={40}
                      autoCapitalize="characters"
                      autoCorrect={false}
                    />
                    {!!details.document_number && !documentNumber && (
                      <Label meta>
                        {details.document_type === "national_id"
                          ? "Enter the full ID, including the letter and final two digits."
                          : "Enter the passport number as printed."}
                      </Label>
                    )}
                  </>
                ) : (
                  <Field
                    label="Legal name"
                    value={legalName}
                    onChangeText={setLegalName}
                    editable={!busy}
                    maxLength={100}
                  />
                )}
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
              </Card>
            )}
            {step === 1 && (
              <Card>
                <Heading>Photograph your document</Heading>
                <Label>
                  Take a clear photo of the{" "}
                  {details.document_type === "passport"
                    ? "passport details page"
                    : "front of your identity document"}
                  .
                </Label>
                <ProfileRow
                  title={
                    record?.has_document
                      ? "Retake document photo"
                      : "Open document camera"
                  }
                  icon="camera-outline"
                  detail={
                    record?.has_document
                      ? "Photo attached"
                      : "Keep all four corners visible"
                  }
                  disabled={busy}
                  onPress={() => {
                    setError("");
                    setCameraOpen(true);
                  }}
                />
              </Card>
            )}
            {step === 2 && (
              <Card>
                <Heading>Take a verification selfie</Heading>
                <Label>
                  Face the front camera in good light. A ShopSure reviewer
                  compares this photo with your ID.
                </Label>
                <ProfileRow
                  title={
                    record?.has_selfie ? "Retake selfie" : "Open front camera"
                  }
                  icon="camera-outline"
                  detail={
                    record?.has_selfie
                      ? "Selfie attached"
                      : "Keep your face inside the frame"
                  }
                  disabled={busy}
                  onPress={() => void run(() => attach("selfie"))}
                />
              </Card>
            )}
            {step === 3 && (
              <Card>
                <Heading>Business documents</Heading>
                <Label strong>{record?.business_name}</Label>
                <Label>
                  Upload your registration certificate and current operating evidence. Use a business licence if your activity requires one, or current tax clearance otherwise. Both documents must show the registered business name above.
                </Label>
                <Label meta>PDF, JPEG, PNG or WebP. Up to 5 MB each.</Label>
                {businessSlots.map(({ kind, label, saved }) => (
                  <View key={kind} style={{ gap: 8 }}>
                    <Label strong>{label}</Label>
                    <Label meta>{record?.[saved] ? "Uploaded" : "JPEG, PNG or WebP, up to 5 MB"}</Label>
                    <Button
                      title={record?.[saved] ? `Replace ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
                      variant="outline"
                      disabled={busy || needsRefresh}
                      onPress={() => void run(() => attach(kind))}
                    />
                  </View>
                ))}
              </Card>
            )}
            {step === 4 && (
              <Card>
                <Heading>
                  {requirements.email_code_required
                    ? "Verify your email"
                    : "Review and submit"}
                </Heading>
                <View style={{ gap: 4 }}>
                  <Label meta>Shop name</Label>
                  <Label strong>{record?.shop_name}</Label>
                </View>
                <View style={{ gap: 4 }}>
                  <Label meta>Applicant name</Label>
                  <Label>{record?.legal_name}</Label>
                </View>
                <Label meta>
                  {requirements.selfie_required
                    ? "ID photo and selfie attached"
                    : "ID photo attached"}
                </Label>
                {requirements.business_documents_required && (
                  <View style={{ gap: 4 }}>
                    <Label meta>Registered business name</Label>
                    <Label strong>{record?.business_name}</Label>
                    {record?.has_business_registration && record.has_business_operating_document && (
                      <Label meta>Business registration and operating document attached</Label>
                    )}
                  </View>
                )}
                {requirements.email_code_required && (
                  <>
                    <Label>
                      We’ll send a six-digit code to {requirements.email}.
                    </Label>
                    {sent && (
                      <Field
                        label="Six-digit code"
                        value={code}
                        onChangeText={(value) =>
                          setCode(value.replace(/\D/g, "").slice(0, 6))
                        }
                        keyboardType="number-pad"
                        autoComplete="one-time-code"
                        maxLength={6}
                        editable={!busy}
                      />
                    )}
                    <Button
                      title={sent ? "Resend code" : "Send code"}
                      variant="secondary"
                      disabled={busy}
                      onPress={() => void run(requestCode)}
                    />
                  </>
                )}
              </Card>
            )}
            {step < 4 ? (
              <Button
                title={busy ? "Please wait" : "Continue"}
                disabled={Boolean(
                  busy ||
                  (step === 0 &&
                    ((requirements.business_documents_required && !businessName.trim()) ||
                    !shopName.trim() ||
                      !preferredName ||
                      !adult ||
                      !consent ||
                      !validDetails)) ||
                  (step === 1 && !record?.has_document) ||
                  (step === 2 && !record?.has_selfie) ||
                  (step === 3 && (!record?.has_business_registration || !record?.has_business_operating_document)),
                )}
                onPress={() => void run(advance)}
              />
            ) : (
              <Button
                title={busy ? "Submitting…" : "Submit application"}
                disabled={
                  busy ||
                  !record?.has_document ||
                  (requirements.business_documents_required &&
                    (!record.has_business_registration || !record.has_business_operating_document)) ||
                  (requirements.selfie_required && !record?.has_selfie) ||
                  Boolean(
                    requirements.email_code_required &&
                    (!sent || !/^\d{6}$/.test(code)),
                  )
                }
                onPress={() => void run(submit)}
              />
            )}
            {step > 0 && (
              <Button
                title="Back"
                variant="outline"
                disabled={busy}
                onPress={() => {
                  setError("");
                  setStep(
                    steps[stepIndex - 1],
                  );
                }}
              />
            )}
          </>
        )}
        {record && !editable && (
          <Card>
            <Heading>
              {record.status === "submitted"
                ? "Application submitted"
                : labels[record.status]}
            </Heading>
            <Label meta>Reference {record.id.slice(0, 8).toUpperCase()}</Label>
            {record.status === "submitted" && (
              <Label>
                {requirements.email_updates
                  ? "We aim to review your application within 24–48 hours. Check your email for the decision."
                  : "We aim to review your application within 24–48 hours. Check your status here."}
              </Label>
            )}
            {record.status === "approved" && (
              <ApplicationAction
                title="Open Retailer Studio"
                icon="storefront-outline"
                onPress={() => router.replace("/pilot-studio")}
              />
            )}
            <ApplicationAction
              title="Refresh application"
              variant="outline"
              icon="refresh-outline"
              disabled={busy}
              onPress={() => void refresh()}
            />
          </Card>
        )}
      </Screen>
    </StudioTheme>
  );
}
