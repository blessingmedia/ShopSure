import React, { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useRetryAfter } from "./useRetryAfter";

export function SampleStockEditor({ variants, save, read, reconcile }) {
  const [selectedId, setSelectedId] = useState("");
  const variant = variants.find(({ id }) => id === selectedId);
  return (
    <section className="grid gap-3" aria-label="Variant stock">
      <div className="grid gap-2">
        <p className="text-sm font-medium">Adjust variant stock</p>
        <Select
          value={selectedId}
          onValueChange={setSelectedId}
          disabled={variants.length === 0}
        >
          <SelectTrigger size="sm" aria-label="Stock variant">
            <SelectValue placeholder="Select a size" />
          </SelectTrigger>
          <SelectContent>
            {variants.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.size ?? "One size"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {variant && (
        <StockForm
          key={variant.id}
          variant={variant}
          save={save}
          read={read}
          reconcile={reconcile}
        />
      )}
    </section>
  );
}

function StockForm({ variant, save, read, reconcile }) {
  const [quantity, setQuantity] = useState(String(variant.stock));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const [failure, setFailure] = useState(null);
  const [reviewed, setReviewed] = useState(false);
  const lock = useRef(false);
  const coolingDown = useRetryAfter(failure?.retryAt);
  const stock = Number(quantity);
  const validQuantity = /^\d+$/.test(quantity) && stock <= 2147483647;
  const quantityError = useId();
  const invalidQuantity = quantity !== "" && !validQuantity;
  const valid = validQuantity && reason;
  const requiresRead =
    failure?.outcomeUnknown || [401, 409].includes(failure?.status);
  const blocked =
    requiresRead || coolingDown || [403, 404].includes(failure?.status);

  async function submit(event) {
    event.preventDefault();
    if (lock.current || blocked || !valid || stock === variant.stock) return;
    lock.current = true;
    setBusy("Saving stock…");
    setFailure(null);
    try {
      const saved = await save(variant.id, {
        stock,
        expectedVersion: variant.stockVersion,
        reason,
      });
      if (
        saved.id !== variant.id ||
        saved.stock !== stock ||
        !saved.stockVersion
      ) {
        setFailure({
          outcomeUnknown: true,
          message:
            "ShopSure could not confirm the stock adjustment. Check current stock.",
        });
        return;
      }
      reconcile(saved);
      setReviewed(false);
      setReason("");
      toast.success("Variant stock saved.", { id: "stock-" + variant.id });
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
    setBusy("Checking stock…");
    try {
      const current = await read(variant.id);
      if (!current) {
        setFailure({
          message: "This variant is no longer available for editing.",
          status: 404,
        });
        return;
      }
      reconcile(current);
      setFailure(null);
      setReviewed(true);
    } catch (error) {
      setFailure({
        status: error.status,
        outcomeUnknown: true,
        retryAt: error.retryAt,
        message:
          error.status === 401
            ? error.message
            : "ShopSure could not check current stock. Try the check again.",
      });
    } finally {
      lock.current = false;
      setBusy("");
    }
  }

  return (
    <form className="grid gap-3" onSubmit={submit}>
      <p className="text-sm" role="status">
        Current stock <strong className="tabular-nums">{variant.stock}</strong>
        {reviewed &&
          (stock === variant.stock
            ? ". The count matches your draft."
            : ". Review the count before saving your adjustment.")}
      </p>
      <label className="grid gap-2 text-sm">
        New stock count
        <Input
          value={quantity}
          inputMode="numeric"
          pattern="[0-9]+"
          maxLength={10}
          required
          aria-invalid={invalidQuantity ? true : undefined}
          aria-describedby={invalidQuantity ? quantityError : undefined}
          readOnly={Boolean(busy)}
          onChange={(event) => setQuantity(event.target.value)}
        />
      </label>
      {invalidQuantity && (
        <p id={quantityError} className="text-sm text-destructive">
          Enter a whole number from 0 to 2,147,483,647.
        </p>
      )}
      <Select value={reason} onValueChange={setReason} disabled={Boolean(busy)}>
        <SelectTrigger size="sm" aria-label="Adjustment reason">
          <SelectValue placeholder="Select adjustment reason" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="recount">Stock recount</SelectItem>
          <SelectItem value="delivery">New delivery</SelectItem>
          <SelectItem value="damage">Damaged stock</SelectItem>
        </SelectContent>
      </Select>
      {failure && (
        <div className="grid gap-2">
          <p role="alert" className="text-sm">
            {failure.fieldErrors?.stock ?? failure.message}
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
      <span className="sr-only" role="status">
        {busy}
      </span>
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="sm"
          disabled={
            Boolean(busy) || blocked || !valid || stock === variant.stock
          }
        >
          {busy === "Saving stock…"
            ? busy
            : reviewed
              ? "Save reviewed stock"
              : "Save stock"}
        </Button>
        {requiresRead && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={checkCurrent}
            disabled={Boolean(busy) || coolingDown}
          >
            {busy === "Checking stock…" ? busy : "Check current stock"}
          </Button>
        )}
      </div>
    </form>
  );
}
