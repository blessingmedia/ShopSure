import React from "react";
import { ChevronRight, X, Headset, RefreshCw, Bell } from "lucide-react";
import { Button, Notice, AssignmentCard, photo, date } from "./CourierUI";
import { useCourier } from "./CourierContext";
export default function CourierSheets() {
  const {
    sheet,
    setSheet,
    message,
    setMessage,
    issue,
    setIssue,
    p,
    act,
    a,
    next,
    busy,
    active,
    notifications,
    setNotifications,
    all,
    open,
    online,
    sync,
    setSync,
    camera,
    setCamera,
    cameras,
    setCameras,
    nav,
    onLogout,
    save,
  } = useCourier();
  return (
    <>
      {sheet && (
        <div className="c-sheet-backdrop" onClick={() => setSheet("")}>
          <section
            className="c-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={sheet}
            onClick={(e) => e.stopPropagation()}
          >
            <header>
              <h2>{sheet}</h2>
              <button
                autoFocus
                aria-label="Close dialog"
                onClick={() => setSheet("")}
              >
                <X />
              </button>
            </header>
            <div className="c-sheet-body">
              {message && <Notice warning>{message}</Notice>}
              {sheet === "Cancel handoff?" && a?.batch && (
                <>
                  <p>
                    Withdraw your confirmation and retry {a.batch.reference}.
                    The order stays assigned. Agree the retry with the retailer.
                  </p>
                  <Button
                    disabled={busy}
                    onClick={async () => {
                      if (await act("withdrawConfirmation", a.assignmentId)) {
                        localStorage.removeItem(
                          "shopsure-courier-inspect-" + a.batch.batchId,
                        );
                        setSheet("");
                        nav({
                          tab: "Tasks",
                          id: a.assignmentId,
                          screen: "scanner",
                        });
                      }
                    }}
                  >
                    Cancel and retry
                  </Button>
                  <Button secondary onClick={() => setSheet("")}>
                    Keep handoff
                  </Button>
                </>
              )}
              {sheet === "Check parcel seal" && (
                <>
                  <Notice>
                    Compare the parcel ID and tamper seal with the assignment
                    before handover.
                  </Notice>
                  <p>
                    {a?.parcelId} ? {a?.sealReference}
                  </p>
                  <Button
                    disabled={busy}
                    onClick={async () => {
                      if (
                        await act("movementAction", a.assignmentId, "ARRIVE", {
                          sealVerified: true,
                        })
                      ) {
                        setSheet("");
                      }
                    }}
                  >
                    Parcel and seal match
                  </Button>
                  <Button secondary onClick={() => setSheet("Report an issue")}>
                    Report seal discrepancy
                  </Button>
                </>
              )}
              {sheet === "Report an issue" && (
                <form
                  className="c-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const id = a?.assignmentId || next?.assignmentId;
                    if (!id) {
                      setMessage(
                        "No assignment to report. Contact Operations through Support.",
                      );
                      return;
                    }
                    if (await act("reportCourierIssue", id, issue)) {
                      setIssue("");
                      save("issue-" + p.id, "");
                      setSheet("");
                      setMessage(
                        "Issue recorded for ShopSure Operations. No external message was sent.",
                      );
                    }
                  }}
                >
                  <label>
                    Problem type
                    <select
                      onChange={(e) => {
                        setIssue(e.target.value);
                        save("issue-" + p.id, e.target.value);
                      }}
                    >
                      <option value="">Choose a problem</option>
                      {[
                        "Retailer unavailable",
                        "Refused collection",
                        "Wrong pickup location",
                        "Hub closed",
                        "Recipient unavailable",
                        "Parcel seal discrepancy",
                        "Other problem",
                      ].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    What happened?
                    <textarea
                      rows="4"
                      required
                      minLength="5"
                      maxLength="1000"
                      value={issue}
                      onChange={(e) => {
                        setIssue(e.target.value);
                        save("issue-" + p.id, e.target.value);
                      }}
                    />
                  </label>
                  <p>
                    Drafts save on this device. Operations requests are demo
                    records.
                  </p>
                  <Button disabled={busy}>Record issue</Button>
                </form>
              )}
              {sheet === "Notifications" && (
                <>
                  <label className="c-check">
                    <input
                      type="checkbox"
                      checked={notifications}
                      onChange={(e) => {
                        setNotifications(e.target.checked);
                        save("notifications", e.target.checked);
                      }}
                    />
                    Task notifications
                  </label>
                  {active.map((a) => (
                    <button
                      className="c-notification"
                      key={a.assignmentId}
                      onClick={() => {
                        setSheet("");
                        open(a.assignmentId);
                      }}
                    >
                      <Bell size={19} />
                      <span>
                        {a.reference}
                        <small>
                          {a.currentStatus === "COURIER_ACCEPTED"
                            ? "Awaiting retailer acknowledgment"
                            : "Assignment needs your attention"}
                        </small>
                      </span>
                      <ChevronRight size={18} />
                    </button>
                  ))}
                  {!active.length && <p>You’re up to date.</p>}
                  <p className="c-caption">
                    In-app demo notifications. Push delivery is not connected.
                  </p>
                </>
              )}
              {["Assigned tasks", "In transit"].includes(sheet) && (
                <>
                  {all
                    .filter((a) =>
                      sheet === "In transit"
                        ? a.currentStatus === "IN_TRANSIT"
                        : !["HANDOVER_COMPLETED", "CANCELLED"].includes(
                            a.currentStatus,
                          ),
                    )
                    .map((a) => (
                      <AssignmentCard
                        key={a.assignmentId}
                        assignment={a}
                        onOpen={(id) => {
                          setSheet("");
                          open(id);
                        }}
                      />
                    ))}
                  {sheet === "In transit" &&
                    !active.some((a) => a.currentStatus === "IN_TRANSIT") && (
                      <p>No goods are currently in transit.</p>
                    )}
                </>
              )}
              {sheet === "Offline sync" && (
                <>
                  <Notice>
                    {online
                      ? "Online · local demo storage available"
                      : "Offline · verification paused"}
                  </Notice>
                  <p>
                    {sync ||
                      "Previously loaded assignments and saved drafts are available on this device. No production server is connected."}
                  </p>
                  <Button
                    secondary
                    onClick={() => {
                      setSync(
                        navigator.onLine
                          ? "Local data available · no pending remote operations"
                          : "Offline · reconnect before verification",
                      );
                      setMessage(
                        navigator.onLine
                          ? "Local storage is ready. Retry the pending assignment action."
                          : "Still offline. Saved drafts are available.",
                      );
                    }}
                  >
                    <RefreshCw size={18} /> Check connection
                  </Button>
                </>
              )}
              {sheet === "Scanner settings" && (
                <div className="c-form">
                  <p>
                    The rear camera is preferred. Camera permission is requested
                    only when you test or scan.
                  </p>
                  <label>
                    Camera
                    <select
                      value={camera}
                      onChange={(e) => {
                        setCamera(e.target.value);
                        save("camera", e.target.value);
                      }}
                    >
                      <option value="environment">Rear camera</option>
                      <option value="user">Front camera</option>
                      {cameras.map((c) => (
                        <option key={c.deviceId} value={c.deviceId}>
                          {c.label || "Camera"}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button
                    secondary
                    onClick={async () => {
                      try {
                        const stream =
                          await navigator.mediaDevices.getUserMedia({
                            video: true,
                          });
                        stream.getTracks().forEach((t) => t.stop());
                        setCameras(
                          (
                            await navigator.mediaDevices.enumerateDevices()
                          ).filter((d) => d.kind === "videoinput"),
                        );
                        setMessage(
                          "Camera access works. Choose a camera above.",
                        );
                      } catch {
                        setMessage(
                          "Camera unavailable or permission denied. Manual code entry remains available.",
                        );
                      }
                    }}
                  >
                    Test camera access
                  </Button>
                </div>
              )}
              {sheet === "Verification help" && (
                <>
                  <img
                    className="c-welcome-photo"
                    src={photo("smarthandoff-help")}
                    alt="Courier checking goods with the retailer"
                  />
                  <ol className="c-help-list">
                    <li>Confirm the retailer and assigned batch.</li>
                    <li>Scan or enter the retailer’s pickup code.</li>
                    <li>Check variants, quantities and condition.</li>
                    <li>Confirm received goods.</li>
                    <li>Wait for retailer acknowledgment and your receipt.</li>
                  </ol>
                  <Notice>
                    Use the app while safely stopped. A scanned code alone never
                    confirms physical contents.
                  </Notice>
                </>
              )}
              {sheet === "Route preferences" && (
                <>
                  <Notice>Assigned corridor: {p.assignedCorridors[0]}</Notice>
                  <p>
                    Dispatch controls the corridor and stop sequence. Contact
                    Operations to request reassignment.
                  </p>
                  <Button
                    secondary
                    onClick={() => {
                      setSheet("");
                      nav({ tab: "Route" });
                    }}
                  >
                    View assigned itinerary
                  </Button>
                </>
              )}
              {sheet === "Support" && (
                <>
                  <Headset size={35} color="#006b3e" />
                  <h3>ShopSure Operations</h3>
                  <p>
                    Report a task problem with its assignment reference. No live
                    phone or support endpoint is configured in this demo.
                  </p>
                  <Button onClick={() => setSheet("Report an issue")}>
                    Report a task problem
                  </Button>
                </>
              )}
              {sheet === "Sign out" && (
                <>
                  <Notice warning>
                    Unresolved goods or handovers remain assigned to you. Your
                    saved progress will be kept. Contact Operations if another
                    courier must take over.
                  </Notice>
                  <Button secondary onClick={() => setSheet("")}>
                    Keep working
                  </Button>
                  <Button onClick={onLogout}>
                    Sign out and keep saved work
                  </Button>
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
