import React, { useEffect, useId, useRef, useState } from "react";
import { Badge } from "@/components/reui/badge";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { RecordList } from "../control/ControlUI";

const columns = [
  { key: "shop_name", title: "Shop" },
  { key: "legal_name", title: "Applicant" },
];
const reviewPath = "/api/admin/retailer-applications";

export function RetailerApplicationReview({
  rows,
  apiOrigin,
  decide,
  onReviewed,
  refresh,
  accessState,
  label = "Retailer applications",
}) {
  const [selected, setSelected] = useState(null);
  const review = useRef(null);
  const application = rows.find(({ id }) => id === selected);
  useEffect(() => {
    if (selected) review.current?.focus();
  }, [selected]);

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(18rem,1fr)_minmax(0,2fr)]">
      <div className="min-w-0">
        <RecordList
          rows={rows}
          columns={columns}
          selected={selected}
          onSelect={setSelected}
          label={label}
          paginate={false}
        />
      </div>
      <section
        ref={review}
        tabIndex={-1}
        aria-label="Retailer review"
        className="min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {!application ? (
          <Card>
            <CardHeader>
              <CardTitle>Review a retailer</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Select a shop from the queue to open its application.
            </CardContent>
          </Card>
        ) : accessState ? (
          <div className="grid gap-4">
            {application.evidence_available !== undefined && (
              <RetainedEvidence
                key={`${application.id}:${application.revision}`}
                application={application}
                apiOrigin={apiOrigin}
              />
            )}
            {["approved", "suspended"].includes(accessState) && (
              <RetailerAccessDecision
                key={`${application.id}:${application.revision}`}
                application={application}
                suspended={accessState === "suspended"}
                decide={decide}
                onReviewed={onReviewed}
                refresh={refresh}
              />
            )}
          </div>
        ) : (
          <Application
            key={`${application.id}:${application.revision}`}
            application={application}
            apiOrigin={apiOrigin}
            decide={decide}
            onReviewed={onReviewed}
            refresh={refresh}
          />
        )}
      </section>
    </div>
  );
}

function RetailerAccessDecision({
  application,
  suspended,
  decide,
  onReviewed,
  refresh,
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const reasonId = useId();
  const writing = useRef(false);
  const action = suspended ? "reinstate" : "suspend";
  const label = suspended ? "Reinstate access" : "Suspend access";

  function changeOpen(next) {
    if (writing.current) return;
    setOpen(next);
    if (!next) {
      setError("");
      setReason("");
    }
  }

  async function submit() {
    if (writing.current || error || (!suspended && !reason.trim())) return;
    writing.current = true;
    setSaving(true);
    try {
      await decide(
        `${reviewPath}/${encodeURIComponent(application.id)}/access`,
        {
          action,
          revision: application.revision,
          ...(!suspended && { reason: reason.trim() }),
        },
      );
      setOpen(false);
      onReviewed();
    } catch (failure) {
      setError(
        failure.outcomeUnknown || failure.status === 409
          ? "Refresh to check this retailer’s current access."
          : failure.message,
      );
    } finally {
      setSaving(false);
      writing.current = false;
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      <p className="text-sm font-medium">{application.shop_name}</p>
      {suspended && application.reason && (
        <p className="text-sm text-muted-foreground">{application.reason}</p>
      )}
      <AlertDialog open={open} onOpenChange={changeOpen}>
        <AlertDialogTrigger asChild>
          <Button type="button" size="sm" variant="outline">
            {label}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {label} for {application.shop_name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {suspended
                ? "This restores Studio access. Listings stay as drafts until the retailer publishes them."
                : "This removes Studio access and unpublishes the retailer’s listings."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {!suspended && (
            <div className="grid gap-2">
              <label className="text-sm font-medium" htmlFor={reasonId}>
                Reason for suspension
              </label>
              <Input
                id={reasonId}
                value={reason}
                maxLength={400}
                disabled={saving || !!error}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
          )}
          {error && (
            <p role="status" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel type="button" size="sm" disabled={saving}>
              Cancel
            </AlertDialogCancel>
            {error ? (
              <Button type="button" size="sm" onClick={refresh}>
                Refresh retailer access
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant={suspended ? "default" : "destructive"}
                disabled={saving || (!suspended && !reason.trim())}
                onClick={() => void submit()}
              >
                {saving ? "Saving…" : label}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PickupCentreChoice({ read, value, onChange, disabled }) {
  const [result, setResult] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  const labelId = useId();

  useEffect(() => {
    let current = true;
    void read("/api/admin/pickup-sites").then(
      (centres) => {
        if (current) setResult({ centres });
      },
      () => {
        if (current) setResult({ error: true });
      },
    );
    return () => {
      current = false;
    };
  }, [read, attempt]);

  function refresh() {
    setResult({ loading: true });
    setAttempt((value) => value + 1);
  }

  return (
    <div className="grid justify-items-start gap-2">
      <span id={labelId} className="text-sm font-medium">
        Pickup centre
      </span>
      {result.loading && (
        <div role="status">
          <span className="sr-only">Loading pickup centres</span>
          <Skeleton className="h-7 w-32" />
        </div>
      )}
      {(result.error || result.centres?.length === 0) && (
        <>
          <p
            role="status"
            className={
              result.error
                ? "text-sm text-destructive"
                : "text-sm text-muted-foreground"
            }
          >
            {result.error
              ? "Pickup centres could not be loaded."
              : "No pickup centres are available."}
          </p>
          <Button type="button" size="sm" variant="outline" onClick={refresh}>
            {result.error ? "Retry pickup centres" : "Refresh pickup centres"}
          </Button>
        </>
      )}
      {!!result.centres?.length && (
        <Select value={value} onValueChange={onChange} disabled={disabled}>
          <SelectTrigger aria-labelledby={labelId} size="sm">
            <SelectValue placeholder="Choose pickup centre" />
          </SelectTrigger>
          <SelectContent>
            {result.centres.map(({ id, name }) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

function PrivateIdentityDetails({ path, read }) {
  const [state, setState] = useState({});

  async function reveal() {
    setState({ loading: true });
    try {
      setState({ details: await read(path + "/identity") });
    } catch {
      setState({ error: true });
    }
  }

  if (!state.details) {
    return (
      <div className="grid justify-items-start gap-2">
        {state.error && (
          <p role="alert" className="text-sm text-destructive">
            Identity details could not be loaded.
          </p>
        )}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={state.loading}
          onClick={() => void reveal()}
        >
          {state.loading
            ? "Loading identity details"
            : "View private identity details"}
        </Button>
      </div>
    );
  }

  const details = state.details;
  const entries = [
    ["Name", details.first_name + " " + details.surname],
    ["Residential address", details.residential_address],
    ["Phone", details.phone],
    [
      details.document_type === "passport"
        ? "Passport number"
        : "National ID number",
      details.document_number,
    ],
  ];
  return (
    <section className="grid justify-items-start gap-3">
      <h3 className="font-medium">Private identity details</h3>
      <dl className="grid w-full gap-2 sm:grid-cols-2">
        {entries.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="break-words text-sm">{value}</dd>
          </div>
        ))}
      </dl>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setState({})}
      >
        Hide identity details
      </Button>
    </section>
  );
}

async function fetchVerificationImage(
  apiOrigin,
  path,
  signal,
  allowPdf = false,
) {
  const response = await fetch(new URL(path, apiOrigin), {
    credentials: "include",
    cache: "no-store",
    signal,
  });
  const mime = response.headers.get("Content-Type");
  if (
    !response.ok ||
    (mime !== "image/webp" && !(allowPdf && mime === "application/pdf"))
  )
    throw new Error("Verification document is unavailable.");
  return response.blob();
}

const businessEvidence = [
  {
    kind: "business-registration",
    label: "registration certificate",
    available: "has_business_registration",
  },
  {
    kind: "business-operating",
    label: "operating document",
    available: "has_business_operating_document",
  },
];

function EvidencePreview({ label, path, apiOrigin, onRead }) {
  const [document, setDocument] = useState(null);
  const [state, setState] = useState("ready");
  const request = useRef(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(
    () => () => {
      if (document) URL.revokeObjectURL(document.url);
    },
    [document],
  );

  async function open() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    setState("loading");
    try {
      const data = await fetchVerificationImage(
        apiOrigin,
        path,
        controller.signal,
        true,
      );
      if (!controller.signal.aborted)
        setDocument({ url: URL.createObjectURL(data), type: data.type });
      else setState("failed");
    } catch {
      setState("failed");
    } finally {
      clearTimeout(timeout);
      request.current = null;
    }
  }

  if (document?.type === "application/pdf") {
    return (
      <Button asChild size="sm" variant="outline">
        <a
          href={document.url}
          download={`${label.replaceAll(" ", "-")}.pdf`}
          onClick={onRead}
        >
          {`Download ${label} (PDF)`}
        </a>
      </Button>
    );
  }

  return document ? (
    <div className="grid justify-items-start gap-2">
      <img
        src={document.url}
        alt={label}
        className="aspect-[4/3] w-full object-contain"
        onLoad={onRead}
        onError={() => {
          setDocument(null);
          setState("failed");
        }}
      />
      <Dialog>
        <DialogTrigger
          type="button"
          className={buttonVariants({ size: "sm", variant: "outline" })}
        >
          {`Enlarge ${label}`}
        </DialogTrigger>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Verification document</DialogTitle>
            <DialogDescription>{label}</DialogDescription>
          </DialogHeader>
          <img
            src={document.url}
            alt={label}
            className="max-h-[72dvh] w-full object-contain"
          />
        </DialogContent>
      </Dialog>
    </div>
  ) : (
    <div className="grid justify-items-start gap-2">
      {state === "loading" && (
        <div role="status" className="w-full">
          <span className="sr-only">{`Loading ${label}`}</span>
          <Skeleton className="aspect-[4/3] w-full" />
        </div>
      )}
      {state === "failed" && (
        <p
          role="status"
          className="text-sm text-destructive"
        >{`Could not load the ${label}.`}</p>
      )}
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={state === "loading"}
        onClick={() => void open()}
      >
        {`${state === "failed" ? "Retry" : "View"} ${label}`}
      </Button>
    </div>
  );
}

function RetainedEvidence({ application, apiOrigin }) {
  const files = [
    { kind: "document", label: "identity document", available: "has_document" },
    { kind: "selfie", label: "verification selfie", available: "has_selfie" },
    ...businessEvidence,
  ].filter(
    ({ available }) => application.evidence_available && application[available],
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>{application.shop_name}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {application.business_name ?? application.legal_name}
        </p>
      </CardHeader>
      <CardContent className="grid gap-3">
        {files.length ? (
          files.map(({ kind, label }) => (
            <EvidencePreview
              key={kind}
              label={label}
              apiOrigin={apiOrigin}
              path={`${reviewPath}/${encodeURIComponent(application.id)}/${kind}`}
            />
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            {application.evidence_available
              ? "This application has no retained documents."
              : "The retention period for these documents has ended."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Application({ application, apiOrigin, decide, onReviewed, refresh }) {
  const path = reviewPath + "/" + application.id;
  const reading = useRef(null);
  const writing = useRef(false);
  const reasonId = useId();
  const faceReviewId = useId();
  const [document, setDocument] = useState("");
  const [selfie, setSelfie] = useState("");
  const [faceReviewed, setFaceReviewed] = useState(false);
  const [openedBusinessFiles, setOpenedBusinessFiles] = useState({});
  const [businessNameReviewed, setBusinessNameReviewed] = useState(false);
  const businessReviewId = useId();
  const canApprove =
    (!application.selfie_required || (selfie && faceReviewed)) &&
    (!application.business_documents_required || businessNameReviewed);
  const [reason, setReason] = useState("");
  const [pickupSiteId, setPickupSiteId] = useState("");
  const [readError, setReadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [viewing, setViewing] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => () => reading.current?.abort(), []);
  useEffect(
    () => () => {
      if (document) URL.revokeObjectURL(document);
    },
    [document],
  );

  useEffect(
    () => () => {
      if (selfie) URL.revokeObjectURL(selfie);
    },
    [selfie],
  );

  async function view(kind) {
    if (reading.current) return;
    const isSelfie = kind === "selfie";
    setViewing(kind);
    setReadError("");
    const controller = new AbortController();
    reading.current = controller;
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const image = await fetchVerificationImage(
        apiOrigin,
        `${path}/${kind}`,
        controller.signal,
      );
      if (!controller.signal.aborted) {
        const url = URL.createObjectURL(image);
        if (isSelfie) setSelfie(url);
        else setDocument(url);
      }
    } catch {
      setReadError(
        isSelfie
          ? "The verification selfie could not be loaded."
          : "The verification image could not be loaded.",
      );
    } finally {
      clearTimeout(timer);
      reading.current = null;
      setViewing("");
    }
  }

  async function submit(status) {
    if (
      writing.current ||
      !document ||
      (status === "approved" ? !pickupSiteId || !canApprove : !reason.trim())
    )
      return;
    writing.current = true;
    setSaving(true);
    setSaveError("");
    try {
      await decide(path + "/decision", {
        revision: application.revision,
        status,
        ...(status === "approved"
          ? {
              pickup_site_id: pickupSiteId,
              ...(application.selfie_required && { face_reviewed: true }),
              ...(application.business_documents_required && {
                business_name_reviewed: true,
              }),
            }
          : { reason: reason.trim() }),
      });
      setDocument("");
      setSelfie("");
      onReviewed();
    } catch (error) {
      setSaveError(
        error.outcomeUnknown || error.status === 409
          ? "Refresh the queue to confirm the latest application status."
          : "The review could not be saved. Refresh and try again.",
      );
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="break-words">{application.shop_name}</CardTitle>
          <Badge variant="secondary">Awaiting review</Badge>
        </div>
        <dl className="grid gap-0.5">
          <dt className="text-xs text-muted-foreground">Applicant</dt>
          <dd className="break-words text-sm">{application.legal_name}</dd>
        </dl>
      </CardHeader>
      <CardContent className="grid gap-6">
        <Separator />
        <div className="grid items-start gap-6 xl:grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]">
          <section
            className="grid min-w-0 gap-3"
            aria-label="Verification evidence"
          >
            <h3 className="text-sm font-semibold tracking-tight">
              Identity and supporting files
            </h3>
            {application.has_identity_details && (
              <PrivateIdentityDetails path={path} read={decide} />
            )}
            {document ? (
              <img
                src={document}
                alt={"Verification image for " + application.shop_name}
                className="aspect-[4/3] w-full object-contain"
              />
            ) : (
              <div className="grid gap-2">
                {viewing && (
                  <div role="status">
                    <span className="sr-only">Loading verification image</span>
                    <Skeleton className="h-24 w-full" />
                  </div>
                )}
                {readError && (
                  <p role="alert" className="text-sm text-destructive">
                    {readError}
                  </p>
                )}
                <div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!!viewing}
                    onClick={() => void view("document")}
                  >
                    {readError ? "Retry image" : "View verification image"}
                  </Button>
                </div>
              </div>
            )}
            {document && application.selfie_required && (
              <div className="grid gap-3">
                {selfie ? (
                  <>
                    <img
                      src={selfie}
                      alt={`Verification selfie for ${application.shop_name}`}
                      className="aspect-[4/3] w-full object-contain"
                    />
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={faceReviewId}
                        checked={faceReviewed}
                        disabled={saving}
                        onCheckedChange={(value) =>
                          setFaceReviewed(value === true)
                        }
                      />
                      <label className="text-sm" htmlFor={faceReviewId}>
                        I compared the selfie with the verification document
                      </label>
                    </div>
                  </>
                ) : application.has_selfie ? (
                  <div>
                    {viewing === "selfie" && (
                      <Skeleton className="h-24 w-full" />
                    )}
                    {readError && (
                      <p role="alert" className="text-sm text-destructive">
                        {readError}
                      </p>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!!viewing}
                      onClick={() => void view("selfie")}
                    >
                      {readError ? "Retry selfie" : "View verification selfie"}
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Request a selfie before approving this application.
                  </p>
                )}
              </div>
            )}
            {(application.business_documents_required ||
              businessEvidence.some(
                ({ available }) => application[available],
              )) && (
              <div className="grid gap-3">
                <Separator />
                <div className="grid gap-0.5">
                  <h4 className="text-sm font-semibold tracking-tight">
                    Business documents
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    Registered business name{" "}
                    {application.business_name ?? "missing"}
                  </p>
                </div>
                {businessEvidence.map(({ kind, label, available }) =>
                  application[available] ? (
                    <EvidencePreview
                      key={kind}
                      label={label}
                      path={`${path}/${kind}`}
                      apiOrigin={apiOrigin}
                      onRead={() =>
                        setOpenedBusinessFiles((current) => ({
                          ...current,
                          [kind]: true,
                        }))
                      }
                    />
                  ) : application.business_documents_required ? (
                    <p key={kind} className="text-sm text-muted-foreground">
                      {`Missing ${label}. Request this document from the applicant.`}
                    </p>
                  ) : null,
                )}
                {application.business_documents_required &&
                  businessEvidence.every(
                    ({ kind }) => openedBusinessFiles[kind],
                  ) && (
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id={businessReviewId}
                        checked={businessNameReviewed}
                        disabled={saving}
                        onCheckedChange={(value) =>
                          setBusinessNameReviewed(value === true)
                        }
                      />
                      <label htmlFor={businessReviewId} className="text-sm">
                        I verified the business name on both documents and
                        checked that the operating document is current.
                      </label>
                    </div>
                  )}
              </div>
            )}
          </section>
          <section className="grid min-w-0 gap-3" aria-label="Decision">
            <h3 className="text-sm font-semibold tracking-tight">Decision</h3>
            {!document && (
              <p className="text-sm text-muted-foreground">
                Open the verification image to review this application.
              </p>
            )}
            {document && (
              <div className="grid gap-3">
                <PickupCentreChoice
                  read={decide}
                  value={pickupSiteId}
                  onChange={setPickupSiteId}
                  disabled={saving || !!saveError}
                />
                <div className="grid gap-2">
                  <label className="text-sm font-medium" htmlFor={reasonId}>
                    Reason shown to the applicant
                  </label>
                  <p
                    id={reasonId + "-help"}
                    className="text-sm text-muted-foreground"
                  >
                    Explain the decision in plain language. Keep internal notes
                    and identity numbers out of this message.
                  </p>
                  <Input
                    id={reasonId}
                    aria-describedby={reasonId + "-help"}
                    maxLength={400}
                    value={reason}
                    disabled={saving}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={
                      saving || !!saveError || !pickupSiteId || !canApprove
                    }
                    onClick={() => void submit("approved")}
                  >
                    Approve
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saving || !!saveError || !reason.trim()}
                    onClick={() => void submit("changes_requested")}
                  >
                    Request changes
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saving || !!saveError || !reason.trim()}
                    onClick={() => void submit("rejected")}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            )}
            {saveError && (
              <div className="grid gap-2">
                <p role="alert" className="text-sm text-destructive">
                  {saveError}
                </p>
                <div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={refresh}
                  >
                    Refresh queue
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      </CardContent>
    </Card>
  );
}
