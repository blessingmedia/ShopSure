import React from "react";
import QrScanner from "qr-scanner";
import { collectDemoEnabled } from "./collectDemo";
import { Button } from "./CollectUI";
import { useCollect } from "./CollectContext";
export default function CollectDemoTools({
  parcel,
  onVerify,
  incoming = false,
}) {
  const { busy, notify } = useCollect();
  if (!collectDemoEnabled()) return null;
  return (
    <details className="cl-dev-drawer">
      <summary>Demo scan tools</summary>
      {parcel && (
        <>
          <p>
            Fixture code:{" "}
            <code>
              {incoming
                ? parcel.incomingCode
                : parcel.collectionCredential?.value}
            </code>
          </p>
          <p>
            Fixture collector PIN:{" "}
            <code>{parcel.collectionCredential?.holderAnswer}</code>
          </p>
          {onVerify && (
            <Button
              secondary
              disabled={busy}
              onClick={() =>
                onVerify(
                  incoming
                    ? parcel.incomingCode
                    : parcel.collectionCredential.value,
                )
              }
            >
              Use generated demo code
            </Button>
          )}
        </>
      )}
      {onVerify && (
        <label className="cl-label">
          Decode a QR image
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const result = await QrScanner.scanImage(file, {
                  returnDetailedScanResult: true,
                });
                await onVerify(result.data);
              } catch {
                notify(
                  "Code could not be read",
                  "Try another image or enter the code.",
                );
              }
            }}
          />
        </label>
      )}
    </details>
  );
}
