import { StorageLayout } from "./CollectStorage";
import React, { useState } from "react";
import {
  Bell,
  ScanLine,
  ShieldCheck,
  MapPin,
  HelpCircle,
  CircleCheck,
  TriangleAlert,
  ChevronRight,
  LogOut,
} from "lucide-react";
import { useCollect } from "./CollectContext";
import {
  Card,
  Button,
  Notice,
  Tile,
  Badge,
  Search,
  Filters,
  stamp,
  dayKey,
} from "./CollectUI";
export function History() {
  const { state, user, parcels, nav, historyState, setHistoryState } =
    useCollect();
  const { search, filter, days } = historyState;
  const all = state.custodyEvents.filter((e) => e.centreId === user.centreId);
  const records = all
    .filter(
      (e) =>
        (days === "all" || e.at >= Date.now() - Number(days) * 86400000) &&
        (filter === "ALL" || e.type === filter) &&
        `${e.orderId} ${e.parcelId} ${e.handoffEventId}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => b.at - a.at);
  return (
    <>
      <h1>Collection history</h1>
      <p className="cl-muted">Verified centre activity and custody records.</p>
      <label className="cl-label">
        Date range
        <select
          value={days}
          onChange={(e) =>
            setHistoryState((s) => ({ ...s, days: e.target.value }))
          }
        >
          <option value="1">Today / last 24 hours</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="all">All dates</option>
        </select>
      </label>
      <div className="cl-metrics">
        <div>
          <Tile icon={CircleCheck} />
          <span>
            <strong>
              {
                all.filter(
                  (e) =>
                    e.type === "RELEASED" &&
                    dayKey(e.at) === dayKey(Date.now()),
                ).length
              }
            </strong>
            Collected today
          </span>
        </div>
        <div>
          <Tile icon={TriangleAlert} />
          <span>
            <strong>{all.filter((e) => e.type === "EXCEPTION").length}</strong>
            Issues reported
          </span>
        </div>
      </div>
      <Search
        value={search}
        setValue={(search) => setHistoryState((s) => ({ ...s, search }))}
        placeholder="Search order, parcel or receipt"
      />
      <Filters
        value={filter}
        onChange={(filter) => setHistoryState((s) => ({ ...s, filter }))}
        options={[
          ["ALL", "All"],
          ["RELEASED", "Collections"],
          ["RECEIVED", "Received"],
          ["EXCEPTION", "Issues"],
        ]}
      />
      <Card className="cl-list">
        {records.map((e) => (
          <button
            key={e.handoffEventId}
            className="cl-history-row"
            onClick={() => {
              const p = parcels.find((p) => p.parcelId === e.parcelId);
              if (p)
                nav({
                  tab: "History",
                  screen:
                    e.type === "EXCEPTION"
                      ? "exception"
                      : e.type === "STORAGE_RELOCATED"
                        ? "detail"
                        : "receipt",
                  parcelId: p.parcelId,
                  receiptId: e.handoffEventId,
                });
            }}
          >
            <Tile
              icon={
                e.type === "EXCEPTION"
                  ? TriangleAlert
                  : e.type === "RELEASED"
                    ? CircleCheck
                    : undefined
              }
            />
            <span>
              <strong>{e.orderId}</strong>
              <small>
                {e.type === "RELEASED"
                  ? "Parcel released"
                  : e.type === "RECEIVED"
                    ? "Parcel received"
                    : e.type === "STORAGE_RELOCATED"
                      ? "Storage moved"
                      : "Issue reported"}{" "}
                · {e.handoffEventId}
              </small>
              <small>
                {stamp(e.at)} · {e.seeded ? "Seeded" : "Recorded"}
              </small>
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
        {!records.length && (
          <p className="cl-empty" role="status">
            No activity matches these filters.
          </p>
        )}
      </Card>
    </>
  );
}
export function Profile() {
  const {
    user,
    name,
    duty,
    act,
    busy,
    preferences,
    onLogout,
    receiving,
    showDialog,
    verification,
    nav,
    state,
  } = useCollect();
  const [panel, setPanel] = useState("");
  const settings = [
    [Bell, "Notifications", "Assignment and collection alerts"],
    [ScanLine, "Scanner & camera", "Permissions and manual-code fallback"],
    [ShieldCheck, "Security & verification", "Authorized release procedures"],
    [MapPin, "Centre information", "Centre assignment and storage"],
    [HelpCircle, "Support & guidance", "Resolve problems safely"],
  ];
  return (
    <>
      <h1>My profile</h1>
      <p className="cl-muted">
        Your verified staff workspace and shift settings.
      </p>
      <Card>
        <div className="cl-profile-identity">
          <span className="cl-avatar cl-avatar-large" aria-hidden="true">
            <img src="/assets/avatar.webp" alt="" />
          </span>
          <div>
            <h2>{user.name}</h2>
            <p>Staff ID · {user.staffReference}</p>
            <Badge>Verified demo staff</Badge>
          </div>
        </div>
        <div className="cl-profile-centre">
          <MapPin size={23} />
          <strong>{name}</strong>
          <Badge>{duty ? "Active shift" : "Off duty"}</Badge>
        </div>
      </Card>
      <h2>My shift</h2>
      <Card>
        <div className="cl-shift">
          <div>
            <h3>{duty ? "On duty" : "Off duty"}</h3>
            <p>Receive parcels and verify collections.</p>
          </div>
          <button
            role="switch"
            aria-label="On duty"
            aria-checked={duty}
            className={`cl-switch ${duty ? "cl-on" : ""}`}
            disabled={busy}
            onClick={() => act("setCollectShift", !duty)}
          >
            <span />
          </button>
        </div>
      </Card>
      {(receiving || verification) && (
        <Notice>
          Unfinished work is retained. Complete it or report an issue before
          ending your shift.
          <button
            className="cl-text-button"
            onClick={() =>
              nav(
                receiving
                  ? {
                      tab: "Parcels",
                      screen: "receive",
                      parcelId: receiving.parcelId,
                    }
                  : {
                      tab: "Scan",
                      screen: "verify",
                      parcelId: verification.parcelId,
                    },
              )
            }
          >
            Resume unfinished work
          </button>
        </Notice>
      )}
      <details className="cl-storage-profile">
        <summary>Centre storage layout</summary>
        <StorageLayout />
      </details>
      <h2>Workspace settings</h2>
      <Card className="cl-list">
        {settings.map(([Icon, title, subtitle]) => (
          <React.Fragment key={title}>
            <button
              className="cl-setting-row"
              aria-expanded={panel === title}
              onClick={() => setPanel(panel === title ? "" : title)}
            >
              <Tile icon={Icon} />
              <span>
                <strong>{title}</strong>
                <small>{subtitle}</small>
              </span>
              <ChevronRight size={18} />
            </button>
            {panel === title && (
              <div className="cl-setting-panel">
                {title === "Notifications" ? (
                  <label className="cl-checkbox">
                    <input
                      type="checkbox"
                      checked={preferences.notifications !== false}
                      onChange={(e) =>
                        act("saveCollectPreferences", {
                          ...preferences,
                          notifications: e.target.checked,
                        })
                      }
                    />
                    Show in-app expected-arrival alerts (no push service)
                  </label>
                ) : title === "Scanner & camera" ? (
                  <label className="cl-label">
                    Preferred camera
                    <select
                      value={preferences.camera || "environment"}
                      onChange={(e) =>
                        act("saveCollectPreferences", {
                          ...preferences,
                          camera: e.target.value,
                        })
                      }
                    >
                      <option value="environment">Rear camera</option>
                      <option value="user">Front camera</option>
                    </select>
                    Camera permission is controlled by your browser. Manual
                    entry always remains available.
                  </label>
                ) : title === "Security & verification" ? (
                  <p>
                    Match parcel ID and condition. Ask for the independent demo
                    PIN and confirm recipient authorization. QR verification
                    alone never releases goods. Only Operations can resolve a
                    blocking issue.
                  </p>
                ) : title === "Centre information" ? (
                  <p>
                    {name} · Invitation-only pickup staff. Shelf capacity is one
                    parcel per configured slot. Address and operating hours are
                    not verified in this demo.
                  </p>
                ) : (
                  <p>
                    Secure the parcel and report an issue from its details.
                    Reference the saved EX report when contacting your
                    supervisor. This demo queues reports; it does not contact a
                    live support team.
                  </p>
                )}
              </div>
            )}
          </React.Fragment>
        ))}
      </Card>
      <Button
        secondary
        onClick={() => {
          if (receiving || verification)
            showDialog({
              title: "Unfinished work is saved",
              body: "Signing out keeps receiving drafts and parcel records. Active collection verification will be cancelled without releasing the parcel.",
              actionLabel: "Sign out and keep saved work",
              onAction: async () => {
                if (await act("clearCollectValidation")) onLogout();
              },
            });
          else onLogout();
        }}
      >
        <LogOut size={20} />
        Sign out
      </Button>
      <p className="cl-muted">
        Role: Collection Centre operator · Demo access controls. Shared records
        are retained when signing out.
      </p>
    </>
  );
}
