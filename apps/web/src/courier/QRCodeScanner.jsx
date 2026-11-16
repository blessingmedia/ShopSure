import React, { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { Flashlight, Keyboard, ShieldCheck, ScanLine } from "lucide-react";
import { Button, Card, Notice, Tile, photo } from "./CourierUI";

export default function QRCodeScanner({
  assignment: a,
  onVerify,
  busy,
  camera,
}) {
  const video = useRef(null),
    scanner = useRef(null),
    callback = useRef(onVerify),
    locked = useRef(false);
  const [error, setError] = useState(""),
    [torch, setTorch] = useState(false),
    [hasTorch, setHasTorch] = useState(false),
    [manual, setManual] = useState(false),
    [code, setCode] = useState(""),
    [retry, setRetry] = useState(0);
  callback.current = onVerify;
  useEffect(() => {
    let alive = true;
    locked.current = false;
    const q = new QrScanner(
      video.current,
      async (result) => {
        if (locked.current) return;
        locked.current = true;
        q.stop();
        const ok = await callback.current(result.data);
        if (alive && !ok) {
          locked.current = false;
          setError("Code rejected. Check the assignment and try again.");
        }
      },
      {
        preferredCamera: camera || "environment",
        maxScansPerSecond: 5,
        returnDetailedScanResult: true,
        onDecodeError: () => {},
      },
    );
    scanner.current = q;
    if (!window.isSecureContext)
      setError("Camera needs HTTPS or localhost. Enter the pickup code below.");
    else
      q.start()
        .then(async () => {
          if (!alive) {
            q.destroy();
            return;
          }
          setHasTorch(await q.hasFlash());
          setError("");
        })
        .catch((e) => {
          if (alive)
            setError(
              /denied|permission|allowed/i.test(String(e))
                ? "Camera permission denied. Enable access in browser settings or enter the pickup code."
                : "Camera unavailable. Enter the retailer’s code or use the explicit demo action.",
            );
        });
    return () => {
      alive = false;
      q.destroy();
      scanner.current = null;
    };
  }, [retry, camera]);
  return (
    <div className="c-scanner-page">
      <Card>
        <div className="c-row">
          <Tile icon={ScanLine} />
          <div>
            <h2>Batch {a.batch.reference}</h2>
            <h3>{a.retailerName}</h3>
            <p>
              {a.batch.collectionItems.length} line{" "}
              {a.batch.collectionItems.length === 1 ? "item" : "items"} ·{" "}
              {a.origin}
            </p>
          </div>
        </div>
      </Card>
      <div
        className="c-camera"
        style={{
          backgroundImage: `linear-gradient(#0005,#0008),url('${photo("scanner-demo-background")}')`,
        }}
      >
        <video ref={video} muted playsInline />
        <div className="c-camera-content">
          <p>Align the retailer’s QR within the frame.</p>
          <div className="c-scan-frame" />
          <small>
            {error
              ? "Camera unavailable · demo background"
              : "Camera preview · scanning"}
          </small>
          {hasTorch && (
            <button
              className="c-torch"
              aria-pressed={torch}
              onClick={async () => {
                try {
                  await scanner.current.toggleFlash();
                  setTorch(!torch);
                } catch {
                  setError("Flashlight is unavailable on this camera.");
                }
              }}
            >
              <Flashlight /> Toggle flashlight
            </button>
          )}
        </div>
      </div>
      {error && (
        <Notice warning>
          {error}
          <button
            className="c-text-button"
            onClick={() => setRetry((n) => n + 1)}
          >
            Retry camera
          </button>
        </Notice>
      )}
      <Notice>
        <ShieldCheck size={22} /> Confirm the retailer and manifest before
        accepting physical goods.
      </Notice>
      <Card>
        <Button secondary onClick={() => setManual(!manual)}>
          <Keyboard size={20} /> Enter code manually
        </Button>
        {manual && (
          <form
            className="c-form"
            onSubmit={(e) => {
              e.preventDefault();
              onVerify(code);
            }}
          >
            <label>
              Retailer pickup code
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="off"
                required
              />
            </label>
            <Button disabled={busy}>Verify pickup code</Button>
          </form>
        )}
        <details className="c-demo-tools">
          <summary>Demo scan tools</summary>
          <p>
            This uses the generated test credential. No physical scan is
            claimed.
          </p>
          <Button
            secondary
            disabled={busy}
            onClick={() => onVerify(a.batch.credential.value)}
          >
            Use generated demo code
          </Button>
          <label className="c-upload">
            Decode a QR image
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const result = await QrScanner.scanImage(f, {
                    returnDetailedScanResult: true,
                  });
                  await onVerify(result.data);
                } catch {
                  setError(
                    "No readable QR found. Choose the generated retailer QR or enter its code.",
                  );
                }
              }}
            />
          </label>
        </details>
      </Card>
    </div>
  );
}
