import React, { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useRetryAfter } from "./useRetryAfter";

const samplePrefix = "Sample | ";

export function SampleNameForm({
  record,
  subject = "product",
  save,
  read,
  reconcile,
  onCancel,
}) {
  const retailer = subject === "retailer";
  const maxLength = retailer ? 72 : 80;
  const [name, setName] = useState(record.name.replace(/^Sample \| /, ""));
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState("");
  const [review, setReview] = useState(false);
  const coolingDown = useRetryAfter(failure?.retryAt);
  const lock = useRef(false);
  const form = useRef(null);
  const notice = useRef(null);
  const errorId = useId();
  const draft = samplePrefix + name.trim();
  const valid = Boolean(name.trim()) && (!retailer || !name.includes("|"));
  const requiresRead =
    failure?.outcomeUnknown || [401, 409].includes(failure?.status);

  useEffect(() => {
    if (!failure) return;
    if (failure.fieldErrors?.name)
      form.current?.elements.namedItem("sample-record-name")?.focus();
    else notice.current?.focus();
  }, [failure]);

  async function submit(event) {
    event.preventDefault();
    if (
      lock.current ||
      requiresRead ||
      coolingDown ||
      [403, 404].includes(failure?.status) ||
      !valid ||
      draft === record.name
    )
      return;
    lock.current = true;
    setBusy("Saving…");
    setFailure(null);
    try {
      const result = await save({ name, expectedName: record.name });
      if (result.id !== record.id || result.name !== draft) {
        setFailure({
          outcomeUnknown: true,
          message:
            "ShopSure could not confirm the change. Check the current name.",
        });
        return;
      }
      reconcile(result);
      setReview(false);
      form.current?.elements.namedItem("sample-record-name")?.focus();
      toast.success(
        retailer
          ? "Retailer name saved: " + result.name
          : "Sample product name saved.",
        {
          id: "sample-" + subject + "-name-" + record.id,
        },
      );
    } catch (error) {
      setFailure(error);
    } finally {
      lock.current = false;
      setBusy("");
    }
  }

  async function checkCurrent() {
    if (lock.current) return;
    lock.current = true;
    setBusy("Checking current name…");
    try {
      const current = await read();
      if (!current) {
        setFailure({
          message: "This " + subject + " is no longer available for editing.",
          status: 404,
        });
        return;
      }
      reconcile(current);
      setFailure(null);
      setReview(true);
      form.current?.elements.namedItem("sample-record-name")?.focus();
    } catch (error) {
      setFailure({
        status: error.status,
        outcomeUnknown: true,
        retryAt: error.retryAt,
        message:
          error.status === 401
            ? error.message
            : "ShopSure could not check the current name. Try the check again.",
      });
    } finally {
      lock.current = false;
      setBusy("");
    }
  }

  const fieldError =
    failure?.fieldErrors?.name ??
    (retailer && name.includes("|")
      ? "Remove vertical bars from the retailer name."
      : undefined);
  return (
    <form ref={form} className="grid gap-3" onSubmit={submit}>
      <label className="grid gap-2 text-sm">
        {retailer ? "Sample retailer name" : "Product name"}
        <Input
          name="sample-record-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (fieldError) setFailure(null);
          }}
          readOnly={Boolean(busy)}
          maxLength={maxLength}
          required
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? errorId : undefined}
        />
      </label>
      {fieldError && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {fieldError}
        </p>
      )}
      {failure && !fieldError && (
        <div className="grid gap-2">
          <p ref={notice} tabIndex={-1} role="alert" className="text-sm">
            {failure.message}
          </p>
          {failure.requestId && (
            <p className="text-xs text-muted-foreground">
              Request ID {failure.requestId}
            </p>
          )}
          {failure.status === 401 && (
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm underline"
            >
              Sign in in a new tab
            </a>
          )}
        </div>
      )}
      {review && (
        <p className="text-sm" role="status">
          {draft === record.name ? (
            "The current " + subject + " name matches your draft."
          ) : (
            <>
              Current saved name is <strong>{record.name}</strong>. Review it
              before saving your draft.
            </>
          )}
        </p>
      )}
      <span role="status" className="sr-only">
        {busy}
      </span>
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="sm"
          disabled={
            Boolean(busy) ||
            requiresRead ||
            coolingDown ||
            failure?.status === 403 ||
            failure?.status === 404 ||
            !valid ||
            draft === record.name
          }
        >
          {busy === "Saving…"
            ? busy
            : review
              ? "Save reviewed name"
              : "Save name"}
        </Button>
        {onCancel && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={Boolean(busy)}
            onClick={onCancel}
          >
            Cancel
          </Button>
        )}
        {requiresRead && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={Boolean(busy) || coolingDown}
            onClick={checkCurrent}
          >
            {busy === "Checking current name…" ? busy : "Check current name"}
          </Button>
        )}
      </div>
    </form>
  );
}
