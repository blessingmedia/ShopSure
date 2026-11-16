import React from "react";
import { CheckCircle2, Download } from "lucide-react";
import { Button, Card, Notice, date } from "./CourierUI";
import { useCourier } from "./CourierContext";
export default function CourierReceipt() {
  const { view, receipt, organization } = useCourier();
  return (
    <>
      {view.screen === "receipt" &&
        (receipt ? (
          <Card className="c-receipt">
            <span className="c-receipt-check">
              <CheckCircle2 size={40} />
            </span>
            <p className="c-eyebrow">Digital custody receipt</p>
            <h2 className="c-receipt-reference">{receipt.reference}</h2>
            <Notice>Demo two-party handover recorded</Notice>
            <dl className="c-details">
              <div>
                <dt>Batch</dt>
                <dd>{receipt.collectionReference}</dd>
              </div>
              <div>
                <dt>From</dt>
                <dd>{receipt.retailerName}</dd>
              </div>
              <div>
                <dt>Courier</dt>
                <dd>{receipt.collectorName}</dd>
              </div>
              {receipt.origin && (
                <div>
                  <dt>Origin</dt>
                  <dd>{receipt.origin}</dd>
                </div>
              )}
              {receipt.destination && (
                <div>
                  <dt>Destination</dt>
                  <dd>{receipt.destination}</dd>
                </div>
              )}
              {receipt.receiverId && (
                <div>
                  <dt>Receiver fixture</dt>
                  <dd>{receipt.receiverId}</dd>
                </div>
              )}
              {receipt.sealReference && (
                <div>
                  <dt>Seal</dt>
                  <dd>{receipt.sealReference}</dd>
                </div>
              )}
              <div>
                <dt>Organization</dt>
                <dd>{organization.organizationName}</dd>
              </div>
              <div>
                <dt>Confirmed</dt>
                <dd>{date(receipt.timestamp)}</dd>
              </div>
            </dl>
            {receipt.acceptedItems.map((i) => (
              <div className="c-receipt-line" key={i.itemId}>
                <strong>{i.name}</strong>
                <p>
                  {i.color} / {i.size} · {i.acceptedQuantity} accepted
                </p>
              </div>
            ))}
            {receipt.exceptions.map((i) => (
              <Notice warning key={i.itemId}>
                {i.exceptionQuantity} outstanding · {i.exceptionReason}
              </Notice>
            ))}
            <p className="c-caption">
              Event {receipt.handoffEventId || receipt.receiptId}. Local demo
              record; no digital signature is claimed.
            </p>
            <Button
              secondary
              onClick={() => {
                const blob = new Blob([JSON.stringify(receipt, null, 2)], {
                    type: "application/json",
                  }),
                  url = URL.createObjectURL(blob),
                  link = document.createElement("a");
                link.href = url;
                link.download =
                  receipt.reference.replaceAll(" ", "-") + ".json";
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
            >
              <Download size={18} /> Export receipt
            </Button>
          </Card>
        ) : (
          <Card>
            <p>Receipt unavailable. Finalize both acknowledgments first.</p>
          </Card>
        ))}
    </>
  );
}
