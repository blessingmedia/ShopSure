import React, { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  listingCategories,
  minimumListingPhotos,
} from "@shopsure/core/studio/domain.js";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const labels = {
  draft: ["Draft", "secondary"],
  pending_review: ["Pending review", "warning-light"],
  changes_requested: ["Changes requested", "warning-light"],
  published: ["Published", "success-light"],
  rejected: ["Rejected", "destructive-light"],
  withdrawn: ["Withdrawn", "secondary"],
};

export function PilotListingStatus({ listing }) {
  const state = listing.blocked
    ? "withdrawn"
    : (listing.review_state ?? (listing.active ? "published" : "draft"));
  const [label, variant] = labels[state] ?? labels.draft;
  return <Badge variant={variant}>{label}</Badge>;
}

function ReviewPhoto({ origin, path, number }) {
  const [attempt, retry] = useState(0);
  const [status, setStatus] = useState("loading");
  const url = new URL(path, origin);
  url.searchParams.set("revision", String(attempt));
  return (
    <figure className="grid gap-2">
      {status === "loading" && <Skeleton className="aspect-square w-full" />}
      {status === "error" ? (
        <div className="grid justify-items-start gap-2">
          <p role="alert">Photo {number} could not be loaded.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setStatus("loading");
              retry(attempt + 1);
            }}
          >
            Retry photo {number}
          </Button>
        </div>
      ) : (
        <img
          key={attempt}
          src={url.href}
          crossOrigin="use-credentials"
          alt={`Submitted product photo ${number}`}
          className={
            status === "loading" ? "sr-only" : "h-auto w-full object-contain"
          }
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("error")}
        />
      )}
      <figcaption className="text-xs text-muted-foreground">
        {number === 1 ? "Cover photo" : `Photo ${number}`}
      </figcaption>
    </figure>
  );
}

function PublishedListingForm({ details, disabled, save }) {
  const [category, setCategory] = useState(details.category ?? "");
  const [error, setError] = useState("");
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const price = /^(\d{1,5})(?:\.(\d{1,2}))?$/.exec(
      String(form.get("base-price")).trim(),
    );
    const baseMinor = price
      ? Number(price[1]) * 100 + Number((price[2] ?? "").padEnd(2, "0"))
      : 0;
    if (baseMinor < 1 || baseMinor > 1000000 || !category) {
      setError(
        "Choose a category and enter a base price from US$0.01 to US$10,000.00.",
      );
      return;
    }
    setError("");
    void save({
      name: String(form.get("name")).trim(),
      description: String(form.get("description")).trim(),
      category,
      base_minor: baseMinor,
      expected_revision: details.details_revision,
    });
  }
  return (
    <form className="grid gap-3 text-sm" onSubmit={submit}>
      <label className="grid gap-1">
        Product name
        <Input
          name="name"
          defaultValue={details.name}
          maxLength={120}
          required
          disabled={disabled}
        />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="grid gap-1">
          <span>Category</span>
          <Select
            value={category}
            onValueChange={setCategory}
            disabled={disabled}
          >
            <SelectTrigger aria-label="Category">
              <SelectValue placeholder="Choose category" />
            </SelectTrigger>
            <SelectContent>
              {listingCategories.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <label className="grid gap-1">
          Base price in USD
          <Input
            name="base-price"
            inputMode="decimal"
            defaultValue={(details.base_minor / 100).toFixed(2)}
            required
            disabled={disabled}
          />
        </label>
      </div>
      <label className="grid gap-1">
        Description
        <textarea
          className="border border-input bg-transparent p-2 focus-visible:ring-2 focus-visible:ring-ring"
          name="description"
          defaultValue={details.description}
          maxLength={1000}
          rows={4}
          required
          disabled={disabled}
        />
      </label>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <div>
        <Button type="submit" size="sm" disabled={disabled}>
          {disabled ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

export function PilotProductReview({
  listing,
  request,
  origin,
  close,
  refresh,
}) {
  const [attempt, retry] = useState(0);
  const [details, setDetails] = useState();
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState("");
  const [needsReload, setNeedsReload] = useState(false);
  const [reason, setReason] = useState("");
  const [reject, confirmReject] = useState(false);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const path = `/api/admin/pilot-products/${listing.id}`;
  const canEdit = listing.active && listing.review_required === false;
  useEffect(() => {
    let current = true;
    request(`${path}/review`).then(
      (value) => {
        if (current) setDetails(value);
      },
      () => {
        if (current) setLoadError(true);
      },
    );
    return () => {
      current = false;
    };
  }, [request, path, attempt]);

  async function decide(action) {
    if (lock.current || !details) return;
    lock.current = true;
    setSaving(true);
    setActionError("");
    try {
      await request(`${path}/review`, {
        action,
        expected_revision: details.review_revision,
        ...(action !== "approve" && { reason: reason.trim() }),
      });
      toast.success(
        action === "approve"
          ? "Listing approved and published."
          : action === "reject"
            ? "Listing rejected."
            : "Changes requested.",
      );
      refresh();
      close();
    } catch (error) {
      setActionError(error.message);
      confirmReject(false);
    } finally {
      setSaving(false);
      lock.current = false;
    }
  }

  async function saveDetails(input) {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setActionError("");
    try {
      await request(`${path}/details`, input);
      toast.success("Published listing updated.");
      refresh();
      close();
    } catch (error) {
      const changed =
        error.code === "product_details_changed" || error.outcomeUnknown;
      setNeedsReload(Boolean(changed));
      setActionError(
        changed
          ? "Reload the latest listing before saving again."
          : error.message,
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  function reload() {
    setDetails(undefined);
    setLoadError(false);
    setActionError("");
    setNeedsReload(false);
    retry(attempt + 1);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) close();
      }}
    >
      <DialogContent className="sm:max-w-2xl" showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>{listing.name}</DialogTitle>
          <DialogDescription>{listing.retailer}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 gap-4 overflow-y-auto [max-block-size:calc(100dvh-8rem)]">
          {loadError ? (
            <div className="grid justify-items-start gap-2">
              <p role="alert">This listing could not be loaded.</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={reload}
              >
                Retry
              </Button>
            </div>
          ) : !details ? (
            <div
              role="status"
              aria-label="Loading product details"
              className="grid gap-2"
            >
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="aspect-video w-full" />
            </div>
          ) : (
            <>
              <div className="grid justify-items-start gap-2">
                <PilotListingStatus listing={details} />
                {!canEdit && (
                  <>
                    <p>
                      {details.category}
                      {details.subcategory && " / " + details.subcategory} � USD
                      base price {dollars.format(details.base_minor / 100)}
                    </p>
                    <p className="whitespace-pre-wrap break-words">
                      {details.description}
                    </p>
                  </>
                )}
              </div>
              {canEdit && (
                <PublishedListingForm
                  details={details}
                  disabled={saving || needsReload}
                  save={saveDetails}
                />
              )}
              {canEdit && actionError && (
                <div className="grid justify-items-start gap-2">
                  <p role="alert" className="text-sm text-destructive">
                    {actionError}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={reload}
                  >
                    Reload listing
                  </Button>
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                {details.photo_keys.length} photos
                {canEdit
                  ? "."
                  : `. Review at least ${minimumListingPhotos} distinct views for clarity and accuracy.`}
              </p>
              <div className="grid items-start gap-3 sm:grid-cols-2">
                {details.photo_keys.map((key, index) => (
                  <ReviewPhoto
                    key={key}
                    origin={origin}
                    path={`${path}/photo/${key}`}
                    number={index + 1}
                  />
                ))}
              </div>
              <div className="grid gap-2">
                <h3 className="font-medium">Variants and stock</h3>
                <ul className="grid gap-1">
                  {details.variants.map((variant) => (
                    <li key={variant.id} className="flex justify-between gap-2">
                      <span>
                        {[variant.colour, variant.size]
                          .filter(Boolean)
                          .join(" � ") || "Standard"}
                      </span>
                      <span className="tabular-nums">
                        {variant.stock} in stock
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              {!canEdit && details.review_state === "pending_review" && (
                <div className="grid gap-3">
                  <label className="grid gap-1">
                    Reason for requesting changes or rejecting
                    <Input
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      maxLength={500}
                      disabled={saving}
                    />
                  </label>
                  {actionError && (
                    <div className="grid justify-items-start gap-2">
                      <p role="alert" className="text-destructive">
                        {actionError}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={reload}
                      >
                        Reload listing
                      </Button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        saving ||
                        details.photo_keys.length < minimumListingPhotos
                      }
                      onClick={() => decide("approve")}
                    >
                      {saving ? "Saving." : "Approve and publish"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={saving || !reason.trim()}
                      onClick={() => decide("request_changes")}
                    >
                      Request changes
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={saving || !reason.trim()}
                      onClick={() => confirmReject(true)}
                    >
                      Reject listing
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
      <AlertDialog
        open={reject}
        onOpenChange={(open) => {
          if (!saving) confirmReject(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject this listing?</AlertDialogTitle>
            <AlertDialogDescription>
              The retailer will see your reason. The listing will stay private.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={() => decide("reject")}
            >
              {saving ? "Rejecting." : "Confirm rejection"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
