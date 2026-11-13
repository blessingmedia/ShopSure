import React, { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { CameraOff, Flashlight, KeyRound, ScanLine } from "lucide-react";
import { Button } from "./CollectUI";
import { useCollect } from "./CollectContext";
import CollectDemoTools from "./CollectDemoTools";
export default function ScanCamera({ incoming = false, onVerify, expectedId }) {
  const { busy, parcels, preferences, fieldErrors, clearField, notify } =
    useCollect();
  const host = useRef(null),
    input = useRef(null),
    scanner = useRef(null),
    handler = useRef(onVerify),
    locked = useRef(false);
  const [manual, setManual] = useState(false),
    [code, setCode] = useState(""),
    [codeError, setCodeError] = useState(""),
    [error, setError] = useState(""),
    [live, setLive] = useState(false),
    [starting, setStarting] = useState(true),
    [retry, setRetry] = useState(0),
    [flash, setFlash] = useState(false),
    [hasFlash, setHasFlash] = useState(false),
    [cameras, setCameras] = useState([]),
    [camera, setCamera] = useState(""),
    [paused, setPaused] = useState(false);
  handler.current = onVerify;
  useEffect(() => {
    if (manual) {
      setStarting(false);
      setLive(false);
      return;
    }
    let alive = true;
    locked.current = false;
    setStarting(true);
    setLive(false);
    setPaused(false);
    setError("");
    setFlash(false);
    setHasFlash(false);
    const media = document.createElement("video");
    media.muted = true;
    media.playsInline = true;
    media.setAttribute("aria-label", "Live QR camera preview");
    host.current.appendChild(media);
    const q = new QrScanner(
      media,
      async (result) => {
        if (!alive || locked.current) return;
        locked.current = true;
        q.stop();
        setLive(false);
        setPaused(true);
        await handler.current(result.data);
      },
      {
        preferredCamera: camera || preferences.camera || "environment",
        maxScansPerSecond: 4,
        returnDetailedScanResult: true,
        onDecodeError: () => {},
      },
    );
    scanner.current = q;
    if (!window.isSecureContext) {
      setError("Camera unavailable");
      setStarting(false);
    } else
      q.start()
        .then(async () => {
          if (!alive) {
            q.destroy();
            return;
          }
          setLive(true);
          setStarting(false);
          const [torch, devices] = await Promise.all([
            q.hasFlash().catch(() => false),
            QrScanner.listCameras(false).catch(() => []),
          ]);
          if (alive) {
            setHasFlash(torch);
            setCameras(devices);
          }
        })
        .catch(() => {
          if (alive) {
            setError("Camera unavailable");
            setStarting(false);
            setLive(false);
          }
        });
    return () => {
      alive = false;
      q.destroy();
      media.remove();
      if (scanner.current === q) scanner.current = null;
    };
  }, [manual, retry, camera, preferences.camera]);
  useEffect(() => {
    if (manual)
      requestAnimationFrame(() =>
        input.current?.focus({ preventScroll: true }),
      );
  }, [manual]);
  const demo = parcels.find(
    (p) =>
      (!expectedId || p.parcelId === expectedId) &&
      p.collectStatus === (incoming ? "INCOMING" : "READY"),
  );
  const restart = () => {
    setManual(false);
    setRetry((n) => n + 1);
  };
  const verify = async (value) => {
    scanner.current?.stop();
    setLive(false);
    setPaused(true);
    return onVerify(value);
  };
  return (
    <div className="cl-scanner-task">
      <div className={`cl-camera ${manual || error ? "cl-camera-hidden" : ""}`}>
        <div ref={host} />
        <div className="cl-camera-overlay">
          <div className={`cl-camera-frame ${live ? "cl-camera-ready" : ""}`}>
            <ScanLine size={34} />
          </div>
          <span role="status">
            {starting
              ? "Opening camera..."
              : paused
                ? "Scanning paused"
                : "Hold the code inside the frame"}
          </span>
        </div>
      </div>
      {!manual && error && (
        <div className="cl-camera-unavailable" role="status">
          <CameraOff size={36} />
          <h2>Camera unavailable</h2>
          <p>Enter the collection code instead.</p>
          <button className="cl-text-button" onClick={restart}>
            Retry camera
          </button>
        </div>
      )}
      {!manual && live && (
        <div className="cl-camera-controls">
          {hasFlash && (
            <button
              aria-label="Toggle flashlight"
              aria-pressed={flash}
              onClick={async () => {
                try {
                  await scanner.current.toggleFlash();
                  setFlash(!flash);
                } catch {
                  notify(
                    "Flashlight unavailable",
                    "Continue scanning with more light.",
                  );
                }
              }}
            >
              <Flashlight size={21} />
            </button>
          )}
          {cameras.length > 1 && (
            <label>
              Camera
              <select
                aria-label="Camera"
                value={camera}
                onChange={(e) => setCamera(e.target.value)}
              >
                <option value="">Rear camera</option>
                {cameras.map((c, i) => (
                  <option key={c.id} value={c.id}>
                    {c.label || `Camera ${i + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {!manual && paused && !error && (
        <Button secondary onClick={restart}>
          Scan again
        </Button>
      )}
      {!manual && (
        <Button secondary onClick={() => setManual(true)}>
          <KeyRound size={20} />
          Enter code manually
        </Button>
      )}
      {manual && (
        <form
          className="cl-form cl-manual-form"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            if (!code.trim()) {
              setCodeError("Enter a collection code.");
              input.current?.focus();
              return;
            }
            setCodeError("");
            clearField("code");
            await verify(code);
          }}
        >
          <label className="cl-label">
            {incoming ? "Incoming shipping code" : "Customer collection code"}
            <input
              ref={input}
              data-collect-field="code"
              aria-invalid={!!(codeError || fieldErrors.code)}
              aria-describedby={
                codeError || fieldErrors.code ? "cl-code-error" : undefined
              }
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setCodeError("");
                clearField("code");
              }}
              placeholder="Enter the code"
            />
          </label>
          {(codeError || fieldErrors.code) && (
            <p className="cl-field-error" id="cl-code-error">
              {codeError || fieldErrors.code}
            </p>
          )}
          <Button disabled={busy}>Verify code</Button>
          <button type="button" className="cl-text-button" onClick={restart}>
            Use camera instead
          </button>
        </form>
      )}
      <CollectDemoTools parcel={demo} incoming={incoming} onVerify={verify} />
    </div>
  );
}
