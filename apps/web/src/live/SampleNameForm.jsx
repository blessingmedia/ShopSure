import React, { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const samplePrefix = "Sample | ";

export function SampleNameForm({ product, save, read, reconcile }) {
  const [name, setName] = useState(product.name.replace(/^Sample \| /, ""));
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState("");
  const [review, setReview] = useState(false);
  const [coolingDown, setCoolingDown] = useState(false);
  const lock = useRef(false);
  const form = useRef(null);
  const notice = useRef(null);
  const errorId = useId();
  const draft = samplePrefix + name.trim();
  const requiresRead =
    failure?.outcomeUnknown || [401, 409].includes(failure?.status);

  useEffect(() => {
    if (!failure) return;
    if (failure.fieldErrors?.name)
      form.current?.elements.namedItem("product-name")?.focus();
    else notice.current?.focus();
  }, [failure]);

  useEffect(() => {
    if (!failure?.retryAt) return;
    function tick() {
      const remaining = failure.retryAt - new Date().getTime();
      setCoolingDown(remaining > 0);
      if (remaining > 0) timer = setTimeout(tick, Math.min(remaining, 60000));
    }
    let timer;
    tick();
    return () => clearTimeout(timer);
  }, [failure]);

  async function submit(event) {
    event.preventDefault();
    if (
      lock.current ||
      requiresRead ||
      coolingDown ||
      [403, 404].includes(failure?.status) ||
      !name.trim() ||
      draft === product.name
    )
      return;
    lock.current = true;
    setBusy("Saving…");
    setFailure(null);
    try {
      const result = await save({ name, expectedName: product.name });
      if (result.id !== product.id || result.name !== draft) {
        setFailure({
          outcomeUnknown: true,
          message:
            "ShopSure could not confirm the change. Check the current name.",
        });
        return;
      }
      reconcile(result);
      setReview(false);
      form.current?.elements.namedItem("product-name")?.focus();
      toast.success("Sample product name saved.", {
        id: "sample-name-" + product.id,
      });
    } catch (error) {
      setFailure(error);
      setCoolingDown(Boolean(error.retryAt));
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
          message: "This product is no longer available for editing.",
          status: 404,
        });
        return;
      }
      reconcile(current);
      setFailure(null);
      setReview(true);
      form.current?.elements.namedItem("product-name")?.focus();
    } catch (error) {
      setFailure({
        status: error.status,
        outcomeUnknown: true,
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

  const fieldError = failure?.fieldErrors?.name;
  return (
    <form ref={form} className="grid gap-3" onSubmit={submit}>
      <label className="grid gap-2 text-sm">
        Product name
        <Input
          name="product-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (fieldError) setFailure(null);
          }}
          readOnly={Boolean(busy)}
          maxLength={80}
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
          {draft === product.name ? (
            "The current product name matches your draft."
          ) : (
            <>
              Current saved name is <strong>{product.name}</strong>. Review it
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
            !name.trim() ||
            draft === product.name
          }
        >
          {busy === "Saving…"
            ? busy
            : review
              ? "Save reviewed name"
              : "Save name"}
        </Button>
        {requiresRead && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={Boolean(busy)}
            onClick={checkCurrent}
          >
            {busy === "Checking current name…" ? busy : "Check current name"}
          </Button>
        )}
      </div>
    </form>
  );
}
