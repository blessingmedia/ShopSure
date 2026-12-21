import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export function PilotOperatingPolicy({ policy, save, refresh }) {
  const [country, setCountry] = useState(policy.signup_country);
  const [cities, setCities] = useState(policy.signup_cities.join("\n"));
  const [review, setReview] = useState(policy.manual_product_review);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (pending || failure?.status === 409) return;
    setPending(true);
    setFailure(null);
    try {
      await save({
        revision: policy.revision,
        signup_country: country.trim().toUpperCase(),
        signup_cities: cities
          .split("\n")
          .map((city) => city.trim())
          .filter(Boolean),
        manual_product_review: review,
      });
      toast.success("Pilot settings saved.");
      refresh();
    } catch (error) {
      setFailure(error);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="grid max-w-xl gap-4 text-sm" onSubmit={submit}>
      <label className="grid gap-1">
        Allowed signup country
        <Input
          value={country}
          onChange={(event) => setCountry(event.target.value)}
          required
          maxLength={2}
          pattern="[A-Za-z]{2}"
          aria-describedby="pilot-country-format"
          disabled={pending}
        />
      </label>
      <p className="text-xs text-muted-foreground" id="pilot-country-format">
        Use the two-letter country code, such as ZW for Zimbabwe.
      </p>
      <label className="grid gap-1">
        Allowed cities, one per line
        <textarea
          className="border border-input bg-transparent p-2 focus-visible:ring-2 focus-visible:ring-ring"
          rows={6}
          value={cities}
          onChange={(event) => setCities(event.target.value)}
          required
          disabled={pending}
        />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={review}
          onChange={(event) => setReview(event.target.checked)}
          disabled={pending}
        />
        Review new listings before they go live
      </label>
      {failure && (
        <div className="grid justify-items-start gap-2">
          <p role="alert" className="text-destructive">
            {failure.status === 409
              ? "These settings changed. Reload them before saving again."
              : failure.message}
          </p>
          <Button type="button" size="sm" variant="outline" onClick={refresh}>
            Reload settings
          </Button>
        </div>
      )}
      <div>
        <Button
          type="submit"
          size="sm"
          disabled={pending || failure?.status === 409}
        >
          {pending ? "Saving…" : "Save pilot settings"}
        </Button>
      </div>
    </form>
  );
}
