import CollectDemoTools from "./CollectDemoTools";
import React, { useState } from "react";
import {
  CircleCheck,
  Package,
  Info,
  ScanLine,
  ReceiptText,
  TriangleAlert,
} from "lucide-react";
import { useCollect } from "./CollectContext";
import {
  Button,
  TaskActions,
  Card,
  Notice,
  CheckList,
  ParcelSummary,
  Fields,
  stamp,
  Badge,
} from "./CollectUI";
import { issueReasons } from "../domain/collect";
import { readImageFiles } from "../studio/persistence";
export function Verification({ parcel: p }) {
  const {
    act,
    nav,
    busy,
    verification,
    fieldErrors,
    clearField,
    draft,
    setDraft,
  } = useCollect();
  const checks =
    draft.release?.parcelId === p.parcelId &&
    draft.release?.verifiedAt === verification?.at
      ? draft.release.checks
      : {};
  const setChecks = (checks) =>
    setDraft((d) => ({
      ...d,
      release: { parcelId: p.parcelId, verifiedAt: verification.at, checks },
    }));
  const [holderAnswer, setHolderAnswer] = useState("");
  const valid =
    verification?.parcelId === p.parcelId &&
    verification.expiresAt > Date.now() &&
    p.collectStatus === "READY";
  if (!valid)
    return (
      <>
        <Notice warning>
          Verification expired or unavailable. The parcel has not been released.
        </Notice>
        <Button
          onClick={() =>
            nav({ tab: "Scan", screen: "scanner", parcelId: p.parcelId })
          }
        >
          Scan collection code again
        </Button>
      </>
    );
  return (
    <>
      <div className="cl-verified-badge">
        <CircleCheck size={19} />
        Code verified
      </div>
      <section className="cl-release-parcel">
        <div>
          <span>{p.orderId}</span>
          <h2>{p.parcelId}</h2>
        </div>
        <dl>
          <div>
            <dt>Location</dt>
            <dd>Shelf {p.shelf}</dd>
          </div>
          <div>
            <dt>Packages</dt>
            <dd>
              {p.packageIndex || 1} of {p.packageTotal || 1}
            </dd>
          </div>
        </dl>
      </section>
      <h2>Confirm release checks</h2>
      <div className="cl-release-checks">
        <CheckList
          labels={[
            ["parcel", "Confirm parcel ID"],
            ["condition", "Confirm package condition"],
            ["recipient", "Confirm collector authorization"],
          ]}
          values={checks}
          onChange={setChecks}
        />
      </div>
      <label className="cl-label">
        Collector PIN
        <input
          type="password"
          inputMode="numeric"
          maxLength={6}
          autoComplete="off"
          data-collect-field="holderAnswer"
          aria-invalid={!!fieldErrors.holderAnswer}
          aria-describedby={
            fieldErrors.holderAnswer ? "cl-holder-error" : undefined
          }
          value={holderAnswer}
          onChange={(e) => {
            setHolderAnswer(e.target.value.replace(/\D/g, ""));
            clearField("holderAnswer");
          }}
          placeholder="Ask the collector for their PIN"
        />
      </label>
      {fieldErrors.holderAnswer && (
        <p className="cl-field-error" id="cl-holder-error">
          {fieldErrors.holderAnswer}
        </p>
      )}
      <details className="cl-policy">
        <summary>Collection policy</summary>
        <p>
          Match the parcel label and condition. Confirm the collector is
          authorized and ask for their PIN. Release only after every check
          passes.
        </p>
      </details>
      <button
        className="cl-text-button"
        disabled={busy}
        onClick={() =>
          nav({ tab: "Scan", screen: "exception", parcelId: p.parcelId })
        }
      >
        Report an issue
      </button>
      <button
        className="cl-text-button"
        disabled={busy}
        onClick={async () => {
          if (await act("clearCollectValidation")) nav({ tab: "Scan" });
        }}
      >
        Cancel verification
      </button>
      <CollectDemoTools parcel={p} />
      <TaskActions>
        <Button
          disabled={
            busy ||
            !checks.parcel ||
            !checks.condition ||
            !checks.recipient ||
            holderAnswer.length !== 6
          }
          onClick={async () => {
            const next = await act("releaseParcel", p.parcelId, {
              ...checks,
              holderAnswer,
              operationId: `RELEASE-${p.parcelId}`,
            });
            if (next)
              nav({
                tab: "Scan",
                screen: "released",
                parcelId: p.parcelId,
                receiptId: next.parcels.find((x) => x.parcelId === p.parcelId)
                  .releaseReceiptId,
              });
          }}
        >
          Confirm handover
        </Button>
      </TaskActions>
    </>
  );
}

export function ReleaseConfirmed({ parcel: p, receiptOnly = false }) {
  const { state, route, nav } = useCollect();
  const receipt = state.custodyReceipts.find(
    (r) => r.receiptId === (route.receiptId || p.releaseReceiptId),
  );
  if (!receipt || receipt.centreId !== p.centreId)
    return (
      <Notice warning>
        Receipt unavailable. Return to the parcel and try again.
      </Notice>
    );
  const release = receipt.type === "RELEASED";
  return (
    <>
      {!receiptOnly && (
        <div className="cl-success cl-completion">
          <CircleCheck size={60} />
          <h2>{release ? "Parcel released" : "Parcel received & stored"}</h2>
        </div>
      )}
      <section className="cl-receipt-summary">
        <span>{receipt.orderId}</span>
        <h2>{receipt.parcelId}</h2>
        <div className="cl-receipt-reference">
          <ReceiptText size={21} />
          <strong>{receipt.reference}</strong>
        </div>
        <p>{stamp(receipt.at)}</p>
      </section>
      {receiptOnly && (
        <Fields
          rows={[
            ["Order", receipt.orderId],
            ["Parcel ID", receipt.parcelId],
            ["Storage location", `Shelf ${receipt.shelf}`],
            [release ? "Released at" : "Received at", stamp(receipt.at)],
            ["Packages", `${receipt.packageIndex} of ${receipt.packageTotal}`],
            ["Verified by", receipt.actorName],
          ]}
        />
      )}
      {!receiptOnly && (
        <TaskActions>
          <Button onClick={() => nav({ tab: "Scan", screen: "scanner" })}>
            <ScanLine size={22} />
            Scan next parcel
          </Button>
          <Button
            secondary
            onClick={() =>
              nav({
                tab: "History",
                screen: "receipt",
                parcelId: p.parcelId,
                receiptId: receipt.receiptId,
              })
            }
          >
            <ReceiptText size={21} />
            View receipt
          </Button>
        </TaskActions>
      )}
    </>
  );
}

export function ExceptionForm({ parcel: p }) {
  const { state, act, nav, busy, draft, setDraft } = useCollect();
  const existing = state.exceptions.find(
    (e) => e.parcelId === p.parcelId && e.blocking && e.status === "OPEN",
  );
  const report =
    draft.exception?.parcelId === p.parcelId
      ? draft.exception
      : {
          parcelId: p.parcelId,
          reason: issueReasons[0],
          notes: "",
          evidence: [],
        };
  const update = (changes) =>
    setDraft((d) => ({ ...d, exception: { ...report, ...changes } }));
  const [evidenceError, setEvidenceError] = useState("");
  if (existing)
    return (
      <>
        <Notice warning>Release blocked · {existing.reference}</Notice>
        <Card>
          <ParcelSummary parcel={p} />
          <h2>{existing.reason}</h2>
          <p>{existing.notes || "No additional notes."}</p>
          <p>{stamp(existing.at)} · Operations review pending</p>
          {existing.evidence?.map((src, i) => (
            <img
              key={i}
              className="cl-evidence"
              src={src}
              alt={`Parcel evidence ${i + 1}`}
            />
          ))}
        </Card>
        <Notice>
          Keep the parcel secured. Contact your supervisor with this report
          reference.
        </Notice>
        <Button
          secondary
          onClick={() =>
            nav({ tab: "Parcels", screen: "detail", parcelId: p.parcelId })
          }
        >
          Return to parcel
        </Button>
      </>
    );
  return (
    <>
      <Notice warning icon={TriangleAlert}>
        No handover is confirmed. Keep the parcel secured while reporting the
        issue.
      </Notice>
      <Card>
        <ParcelSummary parcel={p} />
      </Card>
      <h2>What went wrong?</h2>
      <fieldset className="cl-card cl-radios">
        <legend className="sr-only">Issue reason</legend>
        {issueReasons.map((reason) => (
          <label key={reason}>
            <input
              type="radio"
              name="reason"
              checked={report.reason === reason}
              onChange={() => update({ reason })}
            />
            <span>{reason}</span>
          </label>
        ))}
      </fieldset>
      <label className="cl-label">
        Additional details (optional)
        <textarea
          maxLength={1000}
          placeholder="Describe the issue for ShopSure Operations…"
          value={report.notes}
          onChange={(e) => update({ notes: e.target.value })}
        />
      </label>
      <label className="cl-label">
        Photo evidence (optional, parcel only)
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={async (e) => {
            try {
              const evidence = await readImageFiles(
                [...e.target.files].slice(0, 1),
              );
              update({ evidence });
              setEvidenceError("");
            } catch (err) {
              setEvidenceError(err.message);
            }
          }}
        />
      </label>
      {report.evidence?.length > 0 && (
        <>
          <img
            className="cl-evidence"
            src={report.evidence[0]}
            alt="Parcel issue evidence"
          />
          <button
            className="cl-text-button"
            onClick={() => update({ evidence: [] })}
          >
            Remove evidence
          </button>
        </>
      )}
      {evidenceError && <p role="alert">{evidenceError}</p>}
      <Notice warning>
        <strong>Release blocked when reported</strong>
        <p>
          Keep the parcel secured and share the report reference with your
          supervisor.
        </p>
      </Notice>
      <TaskActions>
        <Button
          disabled={busy}
          onClick={async () => {
            if (await act("reportCollectIssue", p.parcelId, report)) {
              setDraft((d) => ({ ...d, exception: undefined }));
            }
          }}
        >
          Submit issue to ShopSure
        </Button>
      </TaskActions>
      <Button
        secondary
        onClick={async () => {
          if (await act("clearCollectValidation"))
            nav({ tab: "Parcels", screen: "detail", parcelId: p.parcelId });
        }}
      >
        Go back without releasing
      </Button>
    </>
  );
}
