import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { PageHeading, Panel, PrimaryButton, StudioImage } from "./StudioUI";
import { useCatalog } from "../CatalogProvider";
import { pickupCredential } from "../../domain/smartHandoff";
const date = (t) =>
  new Date(t).toLocaleString("en-GB", { timeZone: "Africa/Harare" });
export const collectionLabel = (b) =>
  ({
    READY: b.assignedCourierId
      ? "Ready for ShopSure collection"
      : "Awaiting ShopSure assignment",
    VERIFICATION_PENDING:
      "ShopSure verified goods / awaiting your confirmation",
    COLLECTED: "Collected by ShopSure",
    PARTIALLY_COLLECTED: "Partial collection / items outstanding",
    CANCELLED: "Cancelled",
    EXCEPTION: "Collection exception",
  })[b.status] || b.status;
export function CollectionsSection({ user, onOpen }) {
  const { pickupBatches } = useCatalog();
  const priority = (b) =>
    b.handoffState === "COURIER_VERIFIED"
      ? 0
      : b.handoffState === "PENDING_COLLECTION"
        ? 1
        : 2;
  const batches = pickupBatches
    .filter((b) => b.retailerId === user.sellerId)
    .sort(
      (a, b) =>
        priority(a) - priority(b) || (b.updatedAt || 0) - (a.updatedAt || 0),
    );
  return (
    <Panel title="ShopSure Collections">
      {!batches.length ? (
        <p className="studio-demo-caption">
          Collection requests appear when you make confirmed goods ready.
        </p>
      ) : (
        batches.map((b) => (
          <button
            className="studio-collection-card"
            key={b.batchId}
            onClick={() => onOpen(b)}
          >
            <strong>Collection {b.reference}</strong>
            <span>
              {b.collectionItems.length} product lines /{" "}
              {b.collectionItems.reduce((n, i) => n + i.expectedQuantity, 0)}{" "}
              units
            </span>
            <span>{collectionLabel(b)}</span>
            <span className="studio-text-link">
              {b.handoffState === "COURIER_VERIFIED"
                ? "Confirm handover"
                : b.handoffState === "COLLECTED"
                  ? "View receipt"
                  : "Show pickup code"}
            </span>
          </button>
        ))
      )}
    </Panel>
  );
}
export default function CollectionDetails({ user, batchId, onBack }) {
  const catalog = useCatalog();
  const {
    pickupBatches,
    custodyReceipts,
    smartAcknowledge,
    stores,
    renewDeliveryDemo,
  } = catalog;
  const b = pickupBatches.find(
    (b) => b.batchId === batchId && b.retailerId === user.sellerId,
  );
  const [qr, setQr] = useState(""),
    [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const isExpired = !!b?.credential && now > b.credential.expiresAt;
  useEffect(() => {
    let alive = true;
    setQr("");
    setCode("");
    setError("");
    if (!b?.assignedCourierId || b.handoffState !== "PENDING_COLLECTION")
      return;
    let credential;
    try {
      credential = pickupCredential(
        catalog.smartState,
        b.batchId,
        user,
        Date.now(),
      );
    } catch (e) {
      setError(e.message);
      return;
    }
    setCode(credential);
    QRCode.toDataURL(credential, {
      width: 300,
      margin: 4,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((src) => {
        if (alive) setQr(src);
      })
      .catch(() => {
        if (alive) setError("QR unavailable. Use the short pickup code.");
      });
    return () => {
      alive = false;
    };
  }, [b?.batchId, b?.credential?.credentialId, b?.handoffState, isExpired]);
  if (!b)
    return (
      <Panel title="Collection unavailable">
        <button className="studio-outline-button" onClick={onBack}>
          All orders
        </button>
      </Panel>
    );
  const receipt = custodyReceipts.find(
    (r) => r.receiptId === b.custodyReceiptId,
  );
  const verified = b.handoffState === "COURIER_VERIFIED";
  const pending = b.handoffState === "PENDING_COLLECTION";
  const demo = ["deliverer-demo", "contract-courier-demo"].includes(
    b.assignedCourierId,
  );
  const units = b.collectionItems.reduce(
    (n, i) =>
      n + (verified || receipt ? i.acceptedQuantity : i.expectedQuantity),
    0,
  );
  return (
    <div className="studio-page studio-handoff-page">
      <button className="studio-back" onClick={onBack}>
        <ArrowLeft size={16} />
        All orders
      </button>
      <PageHeading
        title={`Collection ${b.reference}`}
        description={stores[b.retailerId]?.name}
      />
      <section
        className="studio-handoff-next"
        aria-label="Next collection action"
      >
        <span className="studio-handoff-step">
          {receipt
            ? "3 of 3: Collected"
            : verified
              ? "2 of 3: Your confirmation"
              : "1 of 3: Courier verification"}
        </span>
        <h2>
          {receipt
            ? "Handover complete"
            : verified
              ? "Confirm the handover"
              : "Show the pickup code"}
        </h2>
        <p role="status">
          {receipt
            ? `${units} units collected. Receipt saved.`
            : verified
              ? `${b.verification?.collectorName || "The courier"} checked ${units} units. Confirm they have the goods.`
              : "The courier scans this code and checks the goods first."}
        </p>
        {verified && (
          <PrimaryButton
            icon={CheckCircle2}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await smartAcknowledge(user, b.batchId);
                setMessage("Handover recorded. Your digital receipt is ready.");
              } catch (e) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Confirm handover
          </PrimaryButton>
        )}
      </section>
      {error && (
        <p role="alert" className="studio-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="studio-info">
          {message}
        </p>
      )}
      {pending && b.assignedCourierId && (
        <Panel title={`Pickup QR: ${b.reference}`}>
          {isExpired && demo && (
            <button
              className="studio-outline-button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await renewDeliveryDemo(user, b.batchId);
                  setNow(Date.now());
                  setMessage("New pickup code ready.");
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Renew demo pickup code
            </button>
          )}
          {qr && (
            <img
              className="studio-pickup-qr"
              src={qr}
              alt={`Pickup QR for ${b.reference}`}
              width="300"
              height="300"
            />
          )}
          {!qr && !error && <p role="status">Generating pickup QR</p>}
          {b.credential?.manualCode && (
            <p className="studio-short-code">
              Short pickup code: <strong>{b.credential.manualCode}</strong>
            </p>
          )}
          {b.credential?.manualCode && (
            <button
              className="studio-outline-button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(b.credential.manualCode);
                  setMessage("Pickup code copied.");
                } catch {
                  setMessage("Select the short pickup code above to copy it.");
                }
              }}
            >
              Copy pickup code
            </button>
          )}
          {code && (
            <details className="studio-manual-credential">
              <summary>Manual demo credential</summary>
              <textarea
                aria-label="Demo pickup credential"
                value={code}
                readOnly
                rows="3"
              />
              <button
                className="studio-outline-button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(code);
                    setMessage("Demo pickup credential copied.");
                  } catch {
                    setMessage("Select the credential to copy it.");
                  }
                }}
              >
                Copy demo pickup credential
              </button>
              <p className="studio-demo-caption">
                Demo credential. Scanning alone does not transfer custody.
              </p>
            </details>
          )}
        </Panel>
      )}
      {receipt && (
        <Panel title="Digital handover receipt">
          <strong>{receipt.reference}</strong>
          <p>
            {receipt.collectorName} / {date(receipt.timestamp)}
          </p>
          <p>{units} units accepted by ShopSure.</p>
          {receipt.exceptions.length > 0 && (
            <p className="studio-error">
              {receipt.exceptions.reduce(
                (n, i) => n + i.outstandingQuantity,
                0,
              )}{" "}
              units outstanding.
            </p>
          )}
        </Panel>
      )}
      <details className="studio-handoff-details">
        <summary>Items ({b.collectionItems.length})</summary>
        {b.collectionItems.map((i) => (
          <div className="studio-order-detail-line" key={i.itemId}>
            <StudioImage image={i.image} alt={i.name} />
            <div>
              <strong>{i.name}</strong>
              <p>
                {i.color} / {i.size} / Expected: {i.expectedQuantity}
              </p>
              {b.verification && (
                <p>
                  {receipt ? "Accepted by ShopSure" : "Checked for acceptance"}:{" "}
                  {i.acceptedQuantity}
                </p>
              )}
              {i.outstandingQuantity > 0 && (
                <p className="studio-error">
                  Outstanding: {i.outstandingQuantity} / {i.exceptionReason}
                </p>
              )}
            </div>
          </div>
        ))}
      </details>
      <details className="studio-handoff-details">
        <summary>Collection details</summary>
        <p>Pickup: {b.pickupLocation.origin}</p>
        {b.authorizedWindow && (
          <p>
            Window: {date(b.authorizedWindow.start)} to{" "}
            {date(b.authorizedWindow.end)}
          </p>
        )}
        <p>
          Both parties confirm before custody changes. ShopSure handles onward
          delivery.
        </p>
      </details>
    </div>
  );
}
