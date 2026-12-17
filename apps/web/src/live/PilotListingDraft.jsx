import React, { useEffect, useId, useRef, useState } from "react";
import { listingCategories } from "@shopsure/core/studio/domain.js";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const catalogue = "/api/admin/pilot-products";

export function PilotListingDraft({ listing, close, request, refresh }) {
  const [data, setData] = useState();
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const path = listing ? catalogue + "/" + listing.id + "/draft" : catalogue;
  useEffect(() => {
    let current = true;
    const resource = listing ? path : catalogue + "/draft-retailers";
    request(resource).then(
      (value) => {
        if (current) setData(value);
      },
      () => {
        if (current) setLoadError(true);
      },
    );
    return () => {
      current = false;
    };
  }, [listing, path, request, attempt]);

  function reload() {
    setData(undefined);
    setLoadError(false);
    setAttempt((count) => count + 1);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) close();
      }}
    >
      <DialogContent showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>
            {listing ? "Edit listing" : "Create listing"}
          </DialogTitle>
          <DialogDescription>
            Draft listings go through Studio submission and staff approval
            before publication.
          </DialogDescription>
        </DialogHeader>
        {loadError ? (
          <div className="grid justify-items-start gap-2">
            <p role="alert">Couldn't load the listing form.</p>
            <Button type="button" size="sm" variant="outline" onClick={reload}>
              Retry
            </Button>
          </div>
        ) : !data ? (
          <div
            role="status"
            aria-label="Loading listing form"
            className="grid gap-2"
          >
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : !listing && !data.length ? (
          <div className="grid justify-items-start gap-2">
            <p>No approved retailers are available.</p>
            <Button type="button" size="sm" variant="outline" onClick={reload}>
              Refresh retailers
            </Button>
          </div>
        ) : (
          <DraftFields
            listing={listing}
            data={data}
            path={path}
            request={request}
            reload={reload}
            saving={saving}
            setSaving={setSaving}
            close={close}
            refresh={refresh}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function DraftFields({
  listing,
  data,
  path,
  request,
  reload,
  saving,
  setSaving,
  close,
  refresh,
}) {
  const id = useId();
  const draftKey = useRef();
  const lock = useRef(false);
  const [retailer, setRetailer] = useState("");
  const [category, setCategory] = useState(
    listing ? (data.category ?? "") : "",
  );
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  async function save(event) {
    event.preventDefault();
    if (lock.current || stale) return;
    const fields = new FormData(event.currentTarget);
    const price = String(fields.get("price")).trim();
    if (
      !/^\d{1,5}(?:\.\d{1,2})?$/.test(price) ||
      Number(price) <= 0 ||
      Number(price) > 10000 ||
      !category ||
      (!listing && !retailer)
    ) {
      setError(
        "Select the required options and enter a USD amount from 0.01 to 10,000.",
      );
      return;
    }
    const [whole, cents = ""] = price.split(".");
    const common = {
      name: String(fields.get("name")).trim(),
      category,
      description: String(fields.get("description")).trim(),
      base_minor: Number(whole) * 100 + Number(cents.padEnd(2, "0")),
    };
    if (!common.name || !common.description) {
      setError("Enter a product name and description.");
      return;
    }
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      draftKey.current ??= crypto.randomUUID();
      const body = listing
        ? { ...common, expected_revision: data.details_revision }
        : {
            ...common,
            retailer_id: retailer,
            draft_id: draftKey.current,
            variants: [
              {
                size: String(fields.get("size")).trim() || null,
                colour: String(fields.get("colour")).trim() || null,
                stock: Number(fields.get("stock")),
              },
            ],
          };
      await request(path, body);
      toast.success(listing ? "Listing changes saved." : "Draft created.");
      refresh();
      close();
    } catch (failure) {
      setError(failure.message || "Couldn't confirm the save.");
      setStale(
        Boolean(listing && (failure.status === 409 || failure.outcomeUnknown)),
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  return (
    <form onSubmit={save} className="grid gap-3 text-sm">
      {!listing && (
        <div className="grid gap-1">
          <label htmlFor={id + "-retailer"}>Retailer</label>
          <Select
            value={retailer}
            onValueChange={setRetailer}
            disabled={saving}
          >
            <SelectTrigger id={id + "-retailer"} size="sm">
              <SelectValue placeholder="Choose retailer" />
            </SelectTrigger>
            <SelectContent>
              {data.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.display_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <label className="grid gap-1">
        Product name
        <Input
          name="name"
          required
          maxLength={120}
          disabled={saving}
          defaultValue={listing ? data.name : ""}
        />
      </label>
      <div className="grid gap-1">
        <label htmlFor={id + "-category"}>Category</label>
        <Select value={category} onValueChange={setCategory} disabled={saving}>
          <SelectTrigger id={id + "-category"} size="sm">
            <SelectValue placeholder="Choose category" />
          </SelectTrigger>
          <SelectContent>
            {listingCategories.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label className="grid gap-1">
        Description
        <textarea
          name="description"
          required
          maxLength={1000}
          disabled={saving}
          defaultValue={listing ? (data.description ?? "") : ""}
          className="min-h-20 border border-input bg-transparent p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      <label className="grid gap-1">
        Base price (USD)
        <Input
          name="price"
          inputMode="decimal"
          required
          disabled={saving}
          defaultValue={listing ? (data.base_minor / 100).toFixed(2) : ""}
        />
      </label>
      {!listing && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="grid gap-1">
            Size
            <Input name="size" maxLength={40} disabled={saving} />
          </label>
          <label className="grid gap-1">
            Colour
            <Input name="colour" maxLength={40} disabled={saving} />
          </label>
          <label className="grid gap-1">
            Stock
            <Input
              name="stock"
              type="number"
              required
              min={0}
              max={100000}
              step={1}
              defaultValue={0}
              disabled={saving}
            />
          </label>
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={saving}
          onClick={close}
        >
          Cancel
        </Button>
        {stale ? (
          <Button type="button" size="sm" onClick={reload}>
            Reload listing
          </Button>
        ) : (
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? "Saving…" : listing ? "Save changes" : "Create draft"}
          </Button>
        )}
      </div>
    </form>
  );
}
