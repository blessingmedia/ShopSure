import React, { useEffect, useId, useRef, useState } from "react";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
}) {
  const [selected, setSelected] = useState(null);
  const application = rows.find(({ id }) => id === selected);
  return (
    <div className="grid gap-4">
      <RecordList
        rows={rows}
        columns={columns}
        selected={selected}
        onSelect={setSelected}
        label="Retailer applications"
      />
      {application && (
        <Application
          key={application.revision}
          application={application}
          apiOrigin={apiOrigin}
          decide={decide}
          onReviewed={onReviewed}
          refresh={refresh}
        />
      )}
    </div>
  );
}

function Application({ application, apiOrigin, decide, onReviewed, refresh }) {
  const path = reviewPath + "/" + application.id;
  const reading = useRef(null);
  const writing = useRef(false);
  const reasonId = useId();
  const [document, setDocument] = useState("");
  const [reason, setReason] = useState("");
  const [readError, setReadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [viewing, setViewing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => () => reading.current?.abort(), []);
  useEffect(
    () => () => {
      if (document) URL.revokeObjectURL(document);
    },
    [document],
  );

  async function view() {
    if (reading.current) return;
    setViewing(true);
    setReadError("");
    const controller = new AbortController();
    reading.current = controller;
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(new URL(path + "/document", apiOrigin), {
        credentials: "include",
        cache: "no-store",
        signal: controller.signal,
      });
      if (
        !response.ok ||
        response.headers.get("Content-Type") !== "image/webp"
      ) {
        throw new Error("Verification image is unavailable.");
      }
      const image = await response.blob();
      if (!controller.signal.aborted) setDocument(URL.createObjectURL(image));
    } catch {
      setReadError("The verification image could not be loaded.");
    } finally {
      clearTimeout(timer);
      reading.current = null;
      setViewing(false);
    }
  }

  async function submit(status) {
    if (
      writing.current ||
      !document ||
      (status !== "approved" && !reason.trim())
    )
      return;
    writing.current = true;
    setSaving(true);
    setSaveError("");
    try {
      await decide(path + "/decision", {
        revision: application.revision,
        status,
        ...(status !== "approved" && { reason: reason.trim() }),
      });
      setDocument("");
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
        <CardTitle>{application.shop_name}</CardTitle>
        <div>
          <Badge variant="secondary">Awaiting review</Badge>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        {document ? (
          <img
            src={document}
            alt={"Verification image for " + application.shop_name}
            className="max-h-96 max-w-full object-contain"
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
                disabled={viewing}
                onClick={view}
              >
                {readError ? "Retry image" : "View verification image"}
              </Button>
            </div>
          </div>
        )}
        {document && (
          <div className="grid gap-2">
            <label className="text-sm font-medium" htmlFor={reasonId}>
              Reason for changes or rejection
            </label>
            <Input
              id={reasonId}
              maxLength={400}
              value={reason}
              disabled={saving}
              onChange={(event) => setReason(event.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={saving || !!saveError}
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
      </CardContent>
    </Card>
  );
}
