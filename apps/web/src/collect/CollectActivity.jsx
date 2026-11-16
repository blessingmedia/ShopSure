import { EmployeeAvatar } from "./CollectEmployeeProfile";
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
  Fields,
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
  const custody = state.custodyEvents.filter(
    (e) => e.centreId === user.centreId,
  );
  const stored = (state.parcelStorageAssignments || [])
    .filter((a) => a.centreId === user.centreId)
    .map((a) => ({
      type: "STORED",
      parcelId: a.parcelId,
      orderId: parcels.find((p) => p.parcelId === a.parcelId)?.orderId,
      at: a.assignedAt,
      handoffEventId: a.assignmentId,
      shelf: state.storageLocations.find(
        (l) => l.locationId === a.storageLocationId,
      )?.displayCode,
    }));
  const records = [...custody, ...stored]
    .filter(
      (e) =>
        (days === "all" || e.at >= Date.now() - Number(days) * 86400000) &&
        (filter === "ALL" || e.type === filter) &&
        `${e.orderId} ${e.parcelId} ${e.handoffEventId}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => b.at - a.at);
  const titles = {
    RELEASED: "Collected",
    RECEIVED: "Received",
    STORED: "Stored",
    STORAGE_RELOCATED: "Relocated",
    EXCEPTION: "Exception reported",
  };
  let previousDay = "";
  return (
    <>
      <h1>Collection history</h1>
      <label className="cl-label cl-history-range">
        Date range
        <select
          value={days}
          onChange={(e) =>
            setHistoryState((s) => ({ ...s, days: e.target.value }))
          }
        >
          <option value="1">Last 24 hours</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="all">All dates</option>
        </select>
      </label>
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
          ["RELEASED", "Collected"],
          ["RECEIVED", "Received"],
          ["STORED", "Stored"],
          ["STORAGE_RELOCATED", "Relocated"],
          ["EXCEPTION", "Issues"],
        ]}
      />
      <div className="cl-activity-feed">
        {records.map((e) => {
          const date = new Date(e.at).toLocaleDateString("en-GB", {
              timeZone: "Africa/Harare",
              day: "numeric",
              month: "long",
            }),
            showDay = date !== previousDay;
          previousDay = date;
          return (
            <React.Fragment key={e.handoffEventId}>
              {showDay && <h2 className="cl-activity-date">{date}</h2>}
              <button
                className="cl-history-row"
                onClick={() => {
                  const p = parcels.find((p) => p.parcelId === e.parcelId);
                  if (p)
                    nav({
                      tab: "History",
                      screen:
                        e.type === "EXCEPTION"
                          ? "exception"
                          : ["STORED", "STORAGE_RELOCATED"].includes(e.type)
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
                  <strong>{e.parcelId}</strong>
                  <small>
                    {titles[e.type]}
                    {e.shelf
                      ? ` \u00b7 Shelf ${e.shelf}`
                      : e.type === "STORAGE_RELOCATED"
                        ? ` \u00b7 ${e.fromShelf} to ${e.toShelf}`
                        : ""}
                  </small>
                  <time dateTime={new Date(e.at).toISOString()}>
                    {stamp(e.at)}
                  </time>
                </span>
                <ChevronRight size={18} />
              </button>
            </React.Fragment>
          );
        })}
        {!records.length && (
          <p className="cl-empty" role="status">
            No activity matches these filters.
          </p>
        )}
      </div>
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
    [Bell, "Notifications", "Expected arrivals"],
    [ScanLine, "Scanner & camera", "Camera preference"],
    [ShieldCheck, "Security & verification", "Collection policy"],
    [MapPin, "Centre information", "Your centre and storage"],
    [HelpCircle, "Support & guidance", "Help with a parcel"],
  ];
  return (
    <>
      <h1>My profile</h1>

      <Card>
        <div className="cl-profile-identity">
          <span className="cl-avatar cl-avatar-large" aria-hidden="true">
            <EmployeeAvatar employee={user} />
          </span>
          <div>
            <h2>{user.fullName || "Your employee profile"}</h2>
            <p>Collection Centre operator</p>
            <small>{user.staffReference}</small>
          </div>
        </div>
        <button
          className="cl-text-button cl-edit-profile"
          onClick={() => nav({ tab: "Profile", screen: "employee" })}
        >
          Edit profile
        </button>
        <div className="cl-profile-centre">
          <MapPin size={23} />
          <strong>{name}</strong>
        </div>
      </Card>
      {(user.email || user.phone) && (
        <Fields
          rows={[
            ["Email", user.email || "Not added"],
            ["Phone", user.phone || "Not added"],
          ]}
        />
      )}
      <h2>My shift</h2>
      <Card>
        <div className="cl-shift">
          <div>
            <h3>{duty ? "On duty" : "Off duty"}</h3>
            <p>
              {duty
                ? "Available for parcel handovers."
                : "You are not available for handovers."}
            </p>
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
                    Show expected-arrival alerts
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
                    Match parcel ID and condition. Ask for the collector PIN and
                    confirm recipient authorization. QR verification alone never
                    releases goods. Only Operations can resolve a blocking
                    issue.
                  </p>
                ) : title === "Centre information" ? (
                  <p>
                    {name} · Your assigned collection centre. Contact your
                    supervisor for opening hours or storage changes.
                  </p>
                ) : (
                  <p>
                    Secure the parcel and report an issue from its details.
                    Share the report reference with your supervisor.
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
    </>
  );
}
