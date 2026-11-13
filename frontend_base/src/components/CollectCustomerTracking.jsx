import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
export default function CollectCustomerTracking({ state, order }) {
  const parcels = (state.parcels || []).filter(
    (p) => p.orderId === order.id && p.collectStatus,
  );
  const [images, setImages] = useState({});
  const signature = parcels
    .filter((p) => p.collectStatus === "READY")
    .map((p) => p.collectionCredential?.value)
    .join("|");
  useEffect(() => {
    let active = true;
    Promise.all(
      parcels
        .filter((p) => p.collectStatus === "READY" && p.collectionCredential)
        .map(async (p) => [
          p.parcelId,
          await QRCode.toDataURL(p.collectionCredential.value, {
            width: 220,
            margin: 2,
          }),
        ]),
    )
      .then((rows) => {
        if (active) setImages(Object.fromEntries(rows));
      })
      .catch(() => {
        if (active) setImages({});
      });
    return () => {
      active = false;
    };
  }, [signature]);
  if (!parcels.length) return null;
  return (
    <section className="panel">
      <h2>Collection Centre parcels</h2>
      {parcels.map((p) => (
        <section className="panel" key={p.parcelId}>
          <h3>{p.parcelId}</h3>
          <p>
            {p.collectStatus === "READY"
              ? "Ready for collection"
              : p.collectStatus === "COLLECTED"
                ? "Collected by authorized collector"
                : p.collectStatus === "EXCEPTION"
                  ? "On hold — contact ShopSure support"
                  : "Incoming to collection centre"}
          </p>
          {p.collectStatus === "READY" && p.collectionCredential && (
            <>
              {images[p.parcelId] && (
                <img
                  src={images[p.parcelId]}
                  width="220"
                  height="220"
                  alt={`Collection QR for ${p.parcelId}`}
                />
              )}
              <p>Manual demo code: {p.collectionCredential.value}</p>
              <p>
                Separate demo collector PIN:{" "}
                {p.collectionCredential.holderAnswer}
              </p>
              <p>
                Expires{" "}
                {new Date(p.collectionCredential.expiresAt).toLocaleString(
                  "en-GB",
                  { timeZone: "Africa/Harare" },
                )}
                . Code verification does not complete handover.
              </p>
            </>
          )}
          {p.releaseReceiptId && (
            <p>Collection receipt: {p.releaseReceiptId}</p>
          )}
        </section>
      ))}
    </section>
  );
}
