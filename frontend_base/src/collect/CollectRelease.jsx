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
      <Card className="cl-verified">
        <div className="cl-verified-title">
          <CircleCheck size={49} />
          <div>
            <h2>Code verified</h2>
            <p>This order is ready for collection at your centre.</p>
          </div>
        </div>
        <Card>
          <div className="cl-verification-parcel">
            <img
              src="/assets/courier/shopsure-sealed-parcel.webp"
              alt="Sealed ShopSure parcel"
            />
            <div>
              <h3>Order {p.orderId}</h3>
              <p>
                <span>Parcel ID:</span> {p.parcelId}
              </p>
              <p>
                <span>Storage location:</span> Shelf {p.shelf}
              </p>
              <p>
                <span>Packages:</span> {p.packageIndex || 1} of{" "}
                {p.packageTotal || 1}
              </p>
              <Badge status="READY">Ready for collection</Badge>
            </div>
          </div>
        </Card>
      </Card>
      <Notice icon={Package}>
        <strong>NOT YET RELEASED</strong>
        <p>The parcel has been verified but is still with you.</p>
      </Notice>
      <h2>Release safety checks</h2>
      <Card>
        <CheckList
          labels={[
            ["parcel", "Confirm parcel ID"],
            ["condition", "Confirm package condition"],
            [
              "recipient",
              "Verify recipient or authorized collector according to policy",
            ],
          ]}
          values={checks}
          onChange={setChecks}
        />
      </Card>
      <label className="cl-label">
        Separate collector PIN
        <input
          data-collect-field="holderAnswer"
          aria-invalid={!!fieldErrors.holderAnswer}
          aria-describedby={
            fieldErrors.holderAnswer ? "cl-holder-error" : undefined
          }
          inputMode="numeric"
          autoComplete="off"
          value={holderAnswer}
          onChange={(e) => {
            setHolderAnswer(e.target.value);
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
      <details className="cl-demo">
        <summary>Demo authorization policy</summary>
        <p>
          Use the order's numeric reference as the separate test PIN (for
          SS-1028: 1028). Staff must compare the physical parcel and condition,
          and ask the collector for the PIN. This simulates an independent
          check; it is not production identity verification.
        </p>
      </details>
      <Notice icon={Info}>
        A verified code does not complete handover. Confirm the checks before
        releasing the parcel.
      </Notice>
      <Button
        disabled={
          busy ||
          !checks.parcel ||
          !checks.condition ||
          !checks.recipient ||
          !holderAnswer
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
        Confirm parcel released
      </Button>
      <Button
        secondary
        onClick={() =>
          nav({ tab: "Scan", screen: "exception", parcelId: p.parcelId })
        }
      >
        Cancel / Report issue
      </Button>
      <button
        className="cl-text-button"
        disabled={busy}
        onClick={async () => {
          if (await act("clearCollectValidation")) nav({ tab: "Scan" });
        }}
      >
        Cancel verification without releasing
      </button>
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
        No confirmed custody receipt exists for this action.
      </Notice>
    );
  const release = receipt.type === "RELEASED";
  return (
    <>
      <div className="cl-success">
        <CircleCheck size={58} />
        <h1>{release ? "Parcel released" : "Parcel received & stored"}</h1>
        <p>
          {release
            ? "The verified parcel was handed to the authorized collector and marked as collected."
            : "The inspected parcel was accepted into centre custody."}
        </p>
      </div>
      <Card>
        <small>{release ? "COLLECTION" : "INWARD"} RECEIPT</small>
        <h2 className="cl-receipt-id">{receipt.reference}</h2>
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
        <Badge>
          {receipt.seeded
            ? "Seeded demo history"
            : "Recorded demo custody event"}
        </Badge>
      </Card>
      <Notice>
        {release
          ? "Release recorded. The collection credential cannot be reused."
          : "Receipt and storage recorded. Customer tracking and Courier acknowledgment updated."}
      </Notice>
      {!receiptOnly && (
        <>
          <Card>
            <h2>What happens next?</h2>
            <p>
              Customer tracking reflects the confirmed parcel status. Other
              packages retain their own status.
            </p>
          </Card>
          <Button onClick={() => nav({ tab: "Scan", screen: "scanner" })}>
            <ScanLine size={22} />
            Scan next collection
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
            <ReceiptText size={22} />
            View collection receipt
          </Button>
        </>
      )}
      <p className="cl-muted">
        Demo custody receipt · no production identity validation or external
        notification is claimed.
      </p>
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
          No support action has been completed. Only an authorized Operations
          service may resolve this block.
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
          The report is saved to the shared demo Operations queue. No live
          support notification is sent.
        </p>
      </Notice>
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
