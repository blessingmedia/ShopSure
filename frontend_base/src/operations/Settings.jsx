import React, { useState } from "react";
import { UserRound, Bell, ShieldCheck, Warehouse } from "lucide-react";
import { useOperations } from "./OperationsContext";
import { Card, Field, Timeline } from "./OperationsUI";
export default function Settings() {
  const { s, user, go, act, busy } = useOperations(),
    [tab, setTab] = useState("Profile"),
    [name, setName] = useState(s.operations?.preferences?.name || user.name),
    [notifications, setNotifications] = useState(
      s.operations?.preferences?.notifications || {},
    ),
    [density, setDensity] = useState(
      s.operations?.preferences?.density || "Comfortable",
    );
  return (
    <div className="op-settings-grid">
      <nav aria-label="Settings sections">
        {[
          ["Profile", UserRound],
          ["Notifications", Bell],
          ["Centres & storage", Warehouse],
          ["Access & audit", ShieldCheck],
        ].map(([t, Icon]) => (
          <button
            className={tab === t ? "active" : ""}
            key={t}
            onClick={() => setTab(t)}
          >
            <Icon size={19} />
            {t}
          </button>
        ))}
      </nav>
      <Card title={tab}>
        {["Profile", "Notifications"].includes(tab) ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(
                "settings",
                { name, notifications, density },
                "Operations preferences saved",
              );
            }}
          >
            {tab === "Profile" ? (
              <>
                <div className="op-profile-mark">
                  {name
                    .split(" ")
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join("")}
                </div>
                <Field label="Display name">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={80}
                    required
                  />
                </Field>
                <div className="op-info-grid">
                  <Field label="Operational corridor">
                    <p>Harare – Gweru</p>
                  </Field>
                  <Field label="Timezone">
                    <p>Africa/Harare (UTC+02:00)</p>
                  </Field>
                  <Field label="Reporting currency">
                    <p>USD</p>
                  </Field>
                  <Field label="Authorized role">
                    <p>Operations Admin</p>
                  </Field>
                </div>
                <Field label="Record spacing">
                  <select
                    value={density}
                    onChange={(e) => setDensity(e.target.value)}
                  >
                    <option>Comfortable</option>
                    <option>Compact</option>
                  </select>
                </Field>
              </>
            ) : (
              <fieldset className="op-checks">
                <legend>Show notifications for</legend>
                {[
                  "Shipment exceptions",
                  "Retailer approvals",
                  "Centre issues",
                  "Staff invitations",
                  "Assigned support cases",
                ].map((n) => (
                  <label key={n}>
                    <input
                      type="checkbox"
                      checked={notifications[n] !== false}
                      onChange={(e) =>
                        setNotifications({
                          ...notifications,
                          [n]: e.target.checked,
                        })
                      }
                    />
                    {n}
                  </label>
                ))}
              </fieldset>
            )}
            <div className="op-actions">
              <button className="op-button primary" disabled={busy}>
                Save preferences
              </button>
            </div>
          </form>
        ) : tab === "Centres & storage" ? (
          <>
            <p>
              Manage zones, shelves, capacity and availability using the same
              configuration as ShopSure Collect.
            </p>
            <button className="op-button primary" onClick={() => go("centres")}>
              Manage collection centres
            </button>
          </>
        ) : (
          <>
            <p>
              Admin can review partners, coordinate pending pickups, configure
              centres, manage scoped invitations and investigate cases.
            </p>
            <p className="op-muted">
              Superadmin provisioning, root permissions, billing policies and
              developer secrets are outside this workspace.
            </p>
            <h3>Operations audit history</h3>
            <Timeline
              events={s.handoffAudit
                .filter((e) => e.type.startsWith("OPS_"))
                .slice()
                .reverse()
                .slice(0, 30)}
            />
            <p className="op-footnote">
              This demo audit is editable browser/server demo state. Production
              requires server authorization and immutable audit storage.
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
