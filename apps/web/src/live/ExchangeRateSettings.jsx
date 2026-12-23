import React, { useEffect, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import {
  automaticRate,
  convertMinor,
} from "@shopsure/core/domain/exchange-rate.js";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Panel, RecordList } from "../control/ControlUI";

const path = "/api/admin/exchange-rates";
const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Harare",
});
const timestamp = (value) => (value ? dateTime.format(new Date(value)) : "—");
const quoteText = (rate) => (rate ? rate + " ZiG per USD" : "Unavailable");
const example = (minor) => "USD 1.00 = ZiG " + (minor / 100).toFixed(2);
const columns = [
  {
    key: "effective_at",
    title: "Effective time (Harare)",
    render: (row) => timestamp(row.effective_at),
  },
  { key: "effective_rate", title: "ZiG per USD" },
  { key: "mode", title: "Mode" },
  {
    key: "publication_date",
    title: "RBZ publication",
    render: (row) => row.publication_date ?? "—",
  },
  {
    key: "override_reason",
    title: "Override reason",
    render: (row) => row.override_reason ?? "—",
  },
];
const health = {
  never: ["outline", "Awaiting first sync"],
  fetching: ["info-light", "Synchronizing"],
  ok: ["success-light", "Source verified"],
  error: ["destructive-light", "Synchronization failed"],
  review: ["warning-light", "Anomaly under review"],
};

function draftFrom(settings) {
  return {
    mode: settings.mode,
    premiumPercent: settings.premium_percent,
    freshnessDays: settings.freshness_days,
    anomalyPercent: settings.anomaly_percent,
    manualRate: settings.manual_rate ?? "",
    overrideReason: settings.override_reason ?? "",
  };
}

function requestMessage(error) {
  if ([401, 403].includes(error.status))
    return "Your session cannot access exchange-rate settings.";
  if (error.code === "exchange_revision_changed")
    return "The exchange-rate settings changed. Reload the current values before editing.";
  if (error.code === "exchange_source_unavailable")
    return "Refresh the RBZ source before using automatic mode.";
  if (error.code === "exchange_publication_stale")
    return "This RBZ publication is too old to approve. Refresh for the latest publication.";
  if (error.status === 429)
    return "Another refresh was recently started. Try again in one minute.";
  if (error.code === "invalid_input")
    return "Check the policy fields. Rates must be positive decimal values, and manual mode requires a reason.";
  return "ShopSure could not complete the request.";
}

function Field({ label, value, onChange, ...props }) {
  return (
    <label className="grid gap-1 text-sm font-medium">
      {label}
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </label>
  );
}

export function ExchangeRateSettings({ api }) {
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState("load");
  const [error, setError] = useState(null);
  const [needsReload, setNeedsReload] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [reload, setReload] = useState(0);

  function receive(result) {
    setData(result);
    setDraft(draftFrom(result.settings));
  }

  useEffect(() => {
    let mounted = true;
    api(path)
      .then(
        (result) => {
          if (!mounted) return;
          receive(result);
          setNeedsReload(false);
        },
        (failure) => {
          if (mounted) setError(requestMessage(failure));
        },
      )
      .finally(() => {
        if (mounted) setBusy(null);
      });
    return () => {
      mounted = false;
    };
  }, [api, reload]);

  function load() {
    setBusy("load");
    setError(null);
    setReload((value) => value + 1);
  }

  function change(name, value) {
    setDraft((current) => ({ ...current, [name]: value }));
    setNotice("");
  }

  function failed(failure, mutation) {
    const uncertain = mutation && (!failure.status || failure.status >= 500);
    if (
      uncertain ||
      (failure.status === 409 &&
        failure.code !== "exchange_publication_stale") ||
      [401, 403].includes(failure.status)
    )
      setNeedsReload(true);
    setError(
      uncertain
        ? "The request outcome is unknown. Reload the current values before retrying."
        : requestMessage(failure),
    );
  }

  async function act(kind, work, mutation = false) {
    if (busy) return;
    setBusy(kind);
    setError(null);
    setNotice("");
    try {
      await work();
    } catch (failure) {
      if (mutation) setConfirm(null);
      failed(failure, mutation);
    } finally {
      setBusy(null);
    }
  }

  const refresh = () =>
    act(
      "refresh",
      async () => {
        const current = await api(path + "/refresh", {});
        receive(current);
        setNotice(
          current.settings.sync_status === "error"
            ? "RBZ refresh failed. The last validated rate is retained."
            : "RBZ refresh finished.",
        );
      },
      true,
    );

  const { settings, rate, history } = data ?? {};
  const [variant, label] = health[settings?.sync_status] ?? health.never;
  const manual = draft?.mode === "manual";
  const disabled = Boolean(busy || needsReload);
  const fields = (name) => ({
    value: draft[name],
    onChange: (value) => change(name, value),
    disabled,
  });
  const refreshButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={refresh}
    >
      Refresh now
    </Button>
  );
  const initial = settings && draftFrom(settings);
  const dirty = Boolean(
    initial && JSON.stringify(draft) !== JSON.stringify(initial),
  );

  function preview(event) {
    event.preventDefault();
    const { manualRate, overrideReason, ...policy } = draft;
    const input = {
      ...policy,
      expectedRevision: settings.revision,
      ...(manual && { manualRate, overrideReason }),
    };
    void act("preview", async () => {
      const result = await api(path + "/preview", input);
      setConfirm({ kind: "save", input, result });
    });
  }

  function review() {
    const effectiveRate =
      settings.mode === "automatic"
        ? automaticRate(settings.pending_mid, settings.premium_percent)
        : rate.effectiveRate;
    setConfirm({
      kind: "review",
      input: { expectedRevision: settings.revision },
      result: {
        effectiveRate,
        exampleZwgMinor: convertMinor(100, effectiveRate),
      },
    });
  }

  const save = () =>
    act(
      "save",
      async () => {
        const result = await api(
          path + (confirm.kind === "review" ? "/review" : ""),
          confirm.input,
        );
        receive(result);
        setConfirm(null);
        setNotice("Exchange-rate settings updated.");
      },
      true,
    );

  return (
    <section className="col-span-full grid gap-6" aria-label="Exchange rates">
      <Panel
        title="Exchange rates"
        icon={ArrowLeftRight}
        description="Commercial USD to ZiG pricing. ZiG payments are unavailable."
      >
        <div className="grid gap-4 text-sm">
          {busy === "load" && (
            <div role="status" className="grid gap-2">
              <span className="sr-only">Loading exchange rates</span>
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          )}
          {error && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert">{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={Boolean(busy)}
                onClick={load}
              >
                {data ? "Reload current values" : "Retry"}
              </Button>
            </div>
          )}
          {notice && <p role="status">{notice}</p>}
          {data && (
            <>
              <dl className="staff-settings-facts sm:grid-cols-2">
                <div>
                  <dt>Effective ShopSure rate</dt>
                  <dd className="tabular-nums">
                    {quoteText(rate.effectiveRate)}
                  </dd>
                </div>
                <div>
                  <dt>Latest validated RBZ mid-rate</dt>
                  <dd className="tabular-nums">
                    {quoteText(settings.rbz_mid)}
                  </dd>
                </div>
                <div>
                  <dt>Official publication date</dt>
                  <dd>
                    {settings.source_url ? (
                      <a className="underline" href={settings.source_url}>
                        {settings.publication_date}
                      </a>
                    ) : (
                      "Awaiting publication"
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Source health</dt>
                  <dd>
                    <Badge variant={variant}>{label}</Badge>
                  </dd>
                </div>
                <div>
                  <dt>Last successful sync (Harare)</dt>
                  <dd>{timestamp(settings.last_success_at)}</dd>
                </div>
                <div>
                  <dt>Last attempt (Harare)</dt>
                  <dd>{timestamp(settings.last_attempt_at)}</dd>
                </div>
              </dl>
              {rate.availability === "stale" && (
                <p role="status">
                  <Badge variant="warning-light">Stale source</Badge> New ZiG
                  checkout quotes are paused.
                </p>
              )}
              <div>{refreshButton}</div>
              {rate.availability === "unavailable" && (
                <p>Refresh now to check for the first validated RBZ rate.</p>
              )}
              {rate.effectiveRate && (
                <p className="tabular-nums">
                  {example(convertMinor(100, rate.effectiveRate))}
                </p>
              )}
              {settings.pending_mid && (
                <div className="flex flex-wrap items-center gap-2">
                  <p>
                    Pending RBZ mid-rate for {settings.pending_date} ·{" "}
                    {quoteText(settings.pending_mid)}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={disabled}
                    onClick={review}
                  >
                    Review publication
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </Panel>
      {data && (
        <Panel title="Rate policy">
          <form className="grid gap-4" onSubmit={preview}>
            <label className="flex items-center gap-2 text-sm font-medium">
              <Checkbox
                role="switch"
                checked={!manual}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  change("mode", checked ? "automatic" : "manual")
                }
              />
              Set exchange rate automatically
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Commercial premium (%)"
                inputMode="decimal"
                required
                maxLength={6}
                {...fields("premiumPercent")}
              />
              <Field
                label="Maximum missed publication days"
                type="number"
                min="0"
                max="5"
                required
                value={draft.freshnessDays}
                disabled={disabled}
                onChange={(value) =>
                  change("freshnessDays", value === "" ? "" : Number(value))
                }
              />
              <Field
                label="Anomaly threshold (%)"
                inputMode="decimal"
                required
                maxLength={6}
                {...fields("anomalyPercent")}
              />
              {manual && (
                <>
                  <Field
                    label="Manual ZiG per USD"
                    inputMode="decimal"
                    required
                    maxLength={16}
                    {...fields("manualRate")}
                  />
                  <Field
                    label="Override reason"
                    required
                    maxLength={500}
                    {...fields("overrideReason")}
                  />
                </>
              )}
            </div>
            <div>
              <Button type="submit" size="sm" disabled={disabled || !dirty}>
                Save changes
              </Button>
            </div>
          </form>
        </Panel>
      )}
      {data && (
        <Panel
          title="Exchange-rate history"
          description="The 30 most recent activations."
        >
          <RecordList
            rows={history}
            columns={columns}
            label="Exchange-rate history"
            emptyAction={refreshButton}
          />
        </Panel>
      )}
      <AlertDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirm(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "review"
                ? "Approve this RBZ publication?"
                : "Apply exchange-rate policy?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm && (
                <>
                  Resulting commercial rate{" "}
                  {quoteText(confirm.result.effectiveRate)}.{" "}
                  {example(confirm.result.exampleZwgMinor)}.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={Boolean(busy)}>
              Cancel
            </AlertDialogCancel>
            <Button type="button" disabled={Boolean(busy)} onClick={save}>
              {busy ? "Saving…" : "Confirm changes"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
