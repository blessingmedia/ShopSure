import React, { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { Flashlight, ScanLine, KeyRound } from "lucide-react";
import { Button, Notice, Card } from "./CollectUI";
import { useCollect } from "./CollectContext";
export default function ScanCamera({ incoming = false, onVerify, expectedId }) {
  const {
    busy,
    parcels,
    preferences,
    notify,
    fieldErrors,
    clearField,
    setCondition,
  } = useCollect();
  const videoHost = useRef(null),
    codeInput = useRef(null),
    scanner = useRef(null),
    handler = useRef(onVerify),
    locked = useRef(false);
  const [error, setError] = useState(""),
    [live, setLive] = useState(false),
    [starting, setStarting] = useState(true),
    [retry, setRetry] = useState(0),
    [manual, setManual] = useState(false),
    [code, setCode] = useState(""),
    [codeError, setCodeError] = useState(""),
    [flash, setFlash] = useState(false),
    [hasFlash, setHasFlash] = useState(false);
  handler.current = onVerify;
  useEffect(() => {
    let alive = true;
    locked.current = false;
    setStarting(true);
    setFlash(false);
    setHasFlash(false);
    // Each effect owns a video node: qr-scanner's delayed stop must not clear
    // a newer stream during Strict Mode cleanup, retries or camera changes.
    const media = document.createElement("video");
    media.muted = true;
    media.playsInline = true;
    media.setAttribute("aria-label", "Live QR camera preview");
    videoHost.current.appendChild(media);
    const q = new QrScanner(
      media,
      async (result) => {
        if (!alive || locked.current) return;
        locked.current = true;
        q.stop();
        setLive(false);
        try {
          await handler.current(result.data);
        } finally {
          if (alive) locked.current = false;
        }
      },
      {
        preferredCamera: preferences.camera || "environment",
        maxScansPerSecond: 4,
        returnDetailedScanResult: true,
        onDecodeError: () => {},
      },
    );
    scanner.current = q;
    if (!window.isSecureContext)
      setError("Camera requires HTTPS or localhost. Use manual entry.");
    else
      q.start()
        .then(async () => {
          if (!alive) {
            q.destroy();
            return;
          }
          setStarting(false);
          setLive(true);
          setError("");
          const available = await q.hasFlash();
          if (alive) setHasFlash(available);
        })
        .catch(async (e) => {
          // qr-scanner can collapse device errors into "Camera not found".
          // Preserve a specific denied state when the browser exposes it.
          const permission = await navigator.permissions
            ?.query({ name: "camera" })
            .catch(() => null);
          if (alive) {
            setStarting(false);
            setLive(false);
            setError(
              permission?.state === "denied" ||
                /denied|permission|allowed/i.test(String(e))
                ? "Camera permission denied. Allow access in browser settings or enter the code manually."
                : "Camera unavailable. Enter a code or decode a QR image.",
            );
          }
        });
    return () => {
      alive = false;
      q.destroy();
      media.remove();
      scanner.current = null;
    };
  }, [retry, preferences.camera]);
  useEffect(() => {
    if (error) {
      notify(
        /permission/i.test(error)
          ? "Camera permission disabled"
          : "Scanner needs attention",
        /camera|permission|HTTPS|flashlight/i.test(error)
          ? "Manual entry is available. Check browser camera settings to scan."
          : error,
      );
      setCondition(
        /camera|permission|HTTPS|flashlight/i.test(error) ? error : "",
      );
    }
    return () => setCondition("");
  }, [error]);
  useEffect(() => {
    if (manual)
      requestAnimationFrame(() => {
        codeInput.current?.focus({ preventScroll: true });
        codeInput.current?.scrollIntoView({ block: "nearest" });
      });
  }, [manual]);
  const demo = parcels.find(
    (p) =>
      (!expectedId || p.parcelId === expectedId) &&
      p.collectStatus === (incoming ? "INCOMING" : "READY"),
  );
  return (
    <>
      <Notice>
        {incoming
          ? "Identify the incoming shipping credential. A customer collection code cannot be used for receiving."
          : "Verify the customer code before checking the parcel and releasing it."}
      </Notice>
      <div className={`cl-camera ${manual ? "cl-camera-manual" : ""}`}>
        <div ref={videoHost} />
        <div className="cl-camera-overlay">
          <strong>Align the QR code within the frame</strong>
          <div className={`cl-camera-frame ${live ? "cl-camera-ready" : ""}`}>
            {!live && <ScanLine size={38} />}
          </div>
          <span role="status">
            {live
              ? "Camera preview · Scan ready"
              : "Camera not active · manual fallback available"}
          </span>
          {hasFlash && (
            <button
              aria-pressed={flash}
              onClick={async () => {
                try {
                  await scanner.current.toggleFlash();
                  setFlash(!flash);
                } catch {
                  setError("Flashlight unavailable.");
                }
              }}
            >
              <Flashlight size={20} /> Toggle flashlight
            </button>
          )}
        </div>
      </div>
      <h2>Scan to verify</h2>
      <p className="cl-muted">
        Only valid, unused {incoming ? "shipping" : "collection"} credentials
        for this centre can proceed.
      </p>
      {!live && !starting && (
        <Button
          secondary
          onClick={() => {
            setError("");
            setStarting(true);
            setManual(false);
            setRetry((n) => n + 1);
          }}
        >
          Retry camera
        </Button>
      )}
      <Button
        secondary
        onClick={() => {
          if (!manual) {
            scanner.current?.stop();
            setLive(false);
          }
          setManual(!manual);
        }}
      >
        <KeyRound size={20} />
        Enter code manually
      </Button>
      {manual && (
        <form
          className="cl-form"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            if (!code.trim()) {
              setCodeError("Enter a collection code.");
              codeInput.current?.focus();
              return;
            }
            setCodeError("");
            clearField("code");
            scanner.current?.stop();
            setLive(false);
            await onVerify(code);
          }}
        >
          <label>
            {incoming ? "Incoming shipping code" : "Customer collection code"}
            <input
              ref={codeInput}
              data-collect-field="code"
              aria-invalid={!!(codeError || fieldErrors.code)}
              aria-describedby={
                codeError || fieldErrors.code ? "cl-code-error" : undefined
              }
              autoComplete="off"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setCodeError("");
                clearField("code");
              }}
            />
          </label>
          {(codeError || fieldErrors.code) && (
            <p className="cl-field-error" id="cl-code-error">
              {codeError || fieldErrors.code}
            </p>
          )}
          <Button disabled={busy}>Verify code</Button>
        </form>
      )}
      <Card>
        <details className="cl-demo">
          <summary>Demo scan tools</summary>
          <p>Uses an explicit test credential. No physical scan is claimed.</p>
          {demo && (
            <>
              <code>
                {incoming
                  ? demo.incomingCode
                  : demo.collectionCredential?.value}
              </code>
              <Button
                secondary
                disabled={busy}
                onClick={() =>
                  onVerify(
                    incoming
                      ? demo.incomingCode
                      : demo.collectionCredential.value,
                  )
                }
              >
                Use generated demo code
              </Button>
            </>
          )}
          <label>
            Decode a QR image
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const result = await QrScanner.scanImage(f, {
                    returnDetailedScanResult: true,
                  });
                  scanner.current?.stop();
                  setLive(false);
                  await onVerify(result.data);
                } catch {
                  setError(
                    "No readable QR found. Try another image or enter the code.",
                  );
                }
              }}
            />
          </label>
          <p>Negative tests: COLLECT-EXPIRED · COLLECT-FOREIGN-A</p>
        </details>
      </Card>
    </>
  );
}
