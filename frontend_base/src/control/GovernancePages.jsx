// Native choices preserve browser keyboard/mobile pickers; date windows filter actual shared demo events.
import React, { useEffect, useState } from "react";
import {
  Users,
  Handshake,
  ShieldCheck,
  TriangleAlert,
  Layers,
  KeyRound,
  FileText,
  Calendar,
  Settings2,
  Activity,
  Plug,
  RefreshCw,
  UserRound,
  Sun,
  Moon,
  Monitor,
  SlidersHorizontal,
  Download,
  Check,
} from "lucide-react";
import { useControl } from "./ControlContext";
import { configuration, configurationDefaults, auditEvents } from "./domain";
import { useTheme } from "../theme/ThemeProvider";
import {
  Panel,
  DetailPanel,
  Button,
  Input,
  Field,
  Status,
  Facts,
  SearchBox,
  RecordList,
  Metrics,
  Jump,
  Empty,
  Avatar,
  ActionDialog,
  DialogActions,
  roleName,
} from "./ControlUI";
const safeMetadata = (value) =>
  JSON.stringify(
    value,
    (_key, v) =>
      typeof v === "string"
        ? v.replace(/([\w.+-])[^\s@]*@([^\s]+\.[^\s]+)/g, "$1.***@$2")
        : v,
    2,
  );
export function Overview() {
  const { s, people, go, date, monitor } = useControl(),
    events = auditEvents(s).slice(0, 5),
    reviews = s.control?.reviews || [],
    pending = (s.operations?.invitations || []).filter(
      (i) => i.role === "admin" && i.status === "Pending",
    ),
    requests = (s.control?.roleRequests || []).filter(
      (r) => r.status === "Pending",
    );
  return (
    <>
      <Metrics
        items={[
          [
            "Active administrators",
            people.filter(
              (p) =>
                ["admin", "superadmin"].includes(p.role) &&
                p.status === "Active",
            ).length,
            Users,
          ],
          [
            "Provisioned partners",
            people.filter(
              (p) =>
                ["retailer", "deliverer", "pickup"].includes(p.role) &&
                p.status === "Active",
            ).length,
            Handshake,
          ],
          [
            "Pending access reviews",
            reviews.filter((r) => r.status === "Pending").length,
            ShieldCheck,
          ],
          [
            "Critical incidents",
            monitor.incidents.filter(
              (i) => i.severity === "Critical" && i.status !== "Resolved",
            ).length,
            TriangleAlert,
          ],
        ]}
      />
      <div className="ct-overview-grid">
        <Panel
          title="Platform services"
          icon={Layers}
          action={
            <Status>
              {monitor.fixture ? "Demo fixture" : "Monitoring not connected"}
            </Status>
          }
        >
          {monitor.services.map((service) => (
            <Jump
              key={service.id}
              title={service.name}
              description={service.description}
              tag={service.status}
              onClick={() => go(`health?service=${service.id}`)}
            />
          ))}
        </Panel>
        <Panel title="Security & access" icon={ShieldCheck}>
          <Jump
            title="Review privileged access"
            description="Confirm appropriate access for provisioned staff."
            tag={`${reviews.filter((r) => r.status === "Pending").length} pending`}
            onClick={() => go("reviews")}
          />
          <Jump
            title="Manage administrator invitations"
            description="Invite, resend or revoke reviewed access."
            tag={`${pending.length} pending`}
            onClick={() => go("administrators")}
          />
          <Jump
            title="View recent role changes"
            description="Review requests and authorization boundaries."
            tag={`${requests.length} pending`}
            onClick={() => go("roles")}
          />
          <Jump
            title="Review platform configuration"
            description={`Current saved version: v${s.control?.configuration?.version || 1}`}
            onClick={() => go("configuration")}
          />
        </Panel>
        <Panel
          title="Recent audit activity"
          icon={FileText}
          action={
            <Button type="button" variant="link" onClick={() => go("audit")}>
              View all logs
            </Button>
          }
        >
          <RecordList
            rows={events}
            label="Recent audit activity"
            onSelect={(id) => go(`audit?event=${id}`)}
            columns={[
              { key: "action", title: "Event", width: 230 },
              { key: "at", title: "Timestamp", render: (e) => date(e.at) },
              {
                key: "actorRole",
                title: "Actor role",
                render: (e) => roleName(e.actorRole),
              },
              {
                key: "result",
                title: "Result",
                render: (e) => <Status>{e.result}</Status>,
              },
            ]}
            emptyAction={
              <Button
                type="button"
                variant="outline"
                onClick={() => go("administrators")}
              >
                Manage administrators
              </Button>
            }
          />
        </Panel>
        <Panel title="Governance reminders" icon={Calendar}>
          {reviews
            .filter((r) => ["Pending", "Change requested"].includes(r.status))
            .slice(0, 3)
            .map((r) => (
              <Jump
                key={r.id}
                title={`Access review · ${people.find((p) => p.id === r.accountId)?.name || r.accountId}`}
                description={`Due ${date(r.dueAt)}`}
                tag={r.status}
                onClick={() => go("reviews")}
              />
            ))}
          {requests.length > 0 && (
            <Jump
              title="Privileged role requests"
              description={`${requests.length} awaiting a decision`}
              tag="Pending"
              onClick={() => go("roles")}
            />
          )}{" "}
          {!reviews.some((r) =>
            ["Pending", "Change requested"].includes(r.status),
          ) &&
            !requests.length && (
              <Empty
                title="No open governance tasks"
                children="Start an access review when your team needs one."
                action={
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => go("reviews")}
                  >
                    Open access reviews
                  </Button>
                }
              />
            )}
        </Panel>
      </div>
    </>
  );
}
const configSections = [
  "Marketplace",
  "Retailer onboarding",
  "Fulfillment",
  "Access policies",
  "Notifications",
  "Integrations",
];
export function Configuration() {
  const readDraft = () => {
    try {
      const value = JSON.parse(
        sessionStorage.getItem("shopsure-control-config-draft") || "null",
      );
      return value?.values &&
        Array.isArray(value.values.categories) &&
        Number.isInteger(value.version)
        ? value
        : null;
    } catch {
      return null;
    }
  };
  const { s, act, date, feedback } = useControl(),
    [section, setSection] = useState("Marketplace"),
    [draft, setDraft] = useState(() => readDraft()?.values || configuration(s)),
    [base, setBase] = useState(
      () => readDraft()?.version || s.control?.configuration?.version || 1,
    ),
    [review, setReview] = useState(false);
  const current = configuration(s),
    dirty = JSON.stringify(draft) !== JSON.stringify(current);
  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const changes = Object.keys(configurationDefaults).filter(
    (k) => JSON.stringify(current[k]) !== JSON.stringify(draft[k]),
  );
  useEffect(() => {
    try {
      if (dirty)
        sessionStorage.setItem(
          "shopsure-control-config-draft",
          JSON.stringify({ values: draft, version: base }),
        );
      else sessionStorage.removeItem("shopsure-control-config-draft");
    } catch {}
  }, [draft, base, dirty]);
  const discard = () => {
    setDraft(current);
    setBase(s.control?.configuration?.version || 1);
    feedback.clear();
  };
  useEffect(() => {
    const leave = (e) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  return (
    <div className="ct-settings-layout">
      <nav className="ct-section-rail" aria-label="Configuration categories">
        {configSections.map((name) => (
          <button
            type="button"
            aria-current={section === name ? "location" : undefined}
            className={section === name ? "active" : ""}
            key={name}
            onClick={() => setSection(name)}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="ct-stack">
        <div className="ct-config-columns">
          <Panel
            title={`${section} settings`}
            icon={Settings2}
            description="Supported policies are applied through the shared platform store."
          >
            {section === "Marketplace" && (
              <>
                <Field label="Marketplace status">
                  <select
                    value={draft.marketplaceStatus}
                    onChange={(e) => set("marketplaceStatus", e.target.value)}
                  >
                    <option>Active</option>
                    <option>Paused</option>
                  </select>
                </Field>
                <p className="ct-muted">
                  Pausing prevents new checkout and reservations. Existing
                  fulfillment remains available.
                </p>
                <Field label="Pilot service corridor">
                  <select
                    value={draft.corridor}
                    onChange={(e) => set("corridor", e.target.value)}
                  >
                    <option>Harare–Gweru</option>
                  </select>
                </Field>
                <Field label="Default display currency">
                  <select
                    value={draft.currency}
                    onChange={(e) => set("currency", e.target.value)}
                  >
                    {["USD", "ZWG", "ZAR"].map((v) => (
                      <option key={v} value={v}>
                        {v === "ZWG" ? "ZiG" : v}
                      </option>
                    ))}
                  </select>
                </Field>
                <p className="ct-muted">
                  Default for shoppers without a personal currency preference.
                  Existing illustrative conversion rules and USD order
                  accounting stay in place.
                </p>
                <fieldset className="ct-category-options">
                  <legend>Supported product categories</legend>
                  {[
                    "Women",
                    "Men",
                    "Jewelry",
                    "Bags",
                    "Shoes",
                    "Accessories",
                    "Vintage",
                  ].map((category) => (
                    <label key={category}>
                      <input
                        type="checkbox"
                        checked={draft.categories.includes(category)}
                        onChange={(e) =>
                          set(
                            "categories",
                            e.target.checked
                              ? [...draft.categories, category]
                              : draft.categories.filter((c) => c !== category),
                          )
                        }
                      />
                      {category}
                    </label>
                  ))}
                </fieldset>
              </>
            )}
            {section === "Retailer onboarding" && (
              <>
                <Field label="Review target (hours)">
                  <Input
                    type="number"
                    min={1}
                    max={168}
                    value={draft.reviewHours}
                    onChange={(e) => set("reviewHours", Number(e.target.value))}
                  />
                </Field>
                <Field label="Minimum retailer age">
                  <Input
                    type="number"
                    min={18}
                    max={100}
                    value={draft.minimumAge}
                    onChange={(e) => set("minimumAge", Number(e.target.value))}
                  />
                </Field>
                <Field label="Approval before selling">
                  <Input value="Required — protected policy" readOnly />
                </Field>
                <p className="ct-note">
                  The minimum age is checked during retailer application. Review
                  target appears in Operations approvals. Required approval
                  cannot be switched off.
                </p>
              </>
            )}
            {section === "Fulfillment" && (
              <>
                <Facts
                  items={[
                    ["Pilot corridor", draft.corridor],
                    ["Custody verification", "Required"],
                    ["Delivery assignments", "Existing approved organizations"],
                    ["Collection assignments", "Existing active centres"],
                  ]}
                />
                <p className="ct-note">
                  Two-party custody checks remain mandatory. Centre storage and
                  courier assignments are managed through Operations.
                </p>
              </>
            )}
            {section === "Access policies" && (
              <>
                <Field label="Invitation expiry (days)">
                  <select
                    value={draft.invitationDays}
                    onChange={(e) =>
                      set("invitationDays", Number(e.target.value))
                    }
                  >
                    {[1, 3, 7, 14].map((d) => (
                      <option value={d} key={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </Field>
                <Facts
                  items={[
                    ["Privileged registration", "Invitation only"],
                    [
                      "Staff scope",
                      "Assigned organization or collection centre",
                    ],
                    ["Self privilege escalation", "Blocked"],
                    ["Final active owner", "Protected"],
                  ]}
                />
              </>
            )}
            {section === "Notifications" && (
              <>
                <label className="ct-check">
                  <input
                    type="checkbox"
                    checked={draft.platformUpdates}
                    onChange={(e) => set("platformUpdates", e.target.checked)}
                  />
                  Show platform configuration updates in Control notifications
                </label>
                <p className="ct-muted">
                  In-app governance notices only. Email and SMS delivery are not
                  connected.
                </p>
              </>
            )}
            {section === "Integrations" && (
              <>
                <Facts
                  items={[
                    [
                      "Authentication",
                      "Browser demo — identity backend pending",
                    ],
                    ["Payments", "Not connected"],
                    ["Monitoring", "Not connected"],
                    ["Google sign-in", "Prepared; credentials not connected"],
                  ]}
                />
                <p className="ct-note">
                  Server credentials and secrets are configured outside this
                  dashboard. No live connection can be enabled by changing a
                  label.
                </p>
              </>
            )}
          </Panel>
          <Panel title="Review summary" icon={ShieldCheck}>
            <p>
              Changes are validated before they are saved. Consequential changes
              require explicit confirmation.
            </p>
            <ul className="ct-review-points">
              <li>Only supported policy fields can change.</li>
              <li>
                Active product categories cannot be removed without migration.
              </li>
              <li>Approval and custody verification stay mandatory.</li>
              <li>Saved changes are versioned and audited.</li>
            </ul>
          </Panel>
        </div>
        <Panel title="Change controls" icon={Layers}>
          <Facts
            items={[
              [
                "Current configuration version",
                `v${s.control?.configuration?.version || 1}`,
              ],
              [
                "Last modified",
                s.control?.configuration?.updatedAt
                  ? date(s.control.configuration.updatedAt)
                  : "No saved changes",
              ],
              [
                "Draft",
                <Status>{dirty ? "Unsaved changes" : "Up to date"}</Status>,
              ],
            ]}
          />
          <div className="ct-actions">
            <Button
              type="button"
              variant="outline"
              disabled={!dirty}
              onClick={discard}
            >
              Discard
            </Button>
            <Button
              type="button"
              disabled={!dirty}
              onClick={() => {
                feedback.clear();
                setReview(true);
              }}
            >
              Review changes
            </Button>
          </div>
        </Panel>
      </div>
      {review && (
        <ActionDialog
          title="Review configuration changes"
          description="Inspect the differences. Confirming applies these policies to the shared platform."
          onClose={() => setReview(false)}
        >
          <div className="ct-diff">
            {changes.map((k) => (
              <div key={k}>
                <strong>{k}</strong>
                <p>Before: {JSON.stringify(current[k])}</p>
                <p>After: {JSON.stringify(draft[k])}</p>
              </div>
            ))}
          </div>
          <DialogActions
            confirm="Save configuration"
            onClose={() => setReview(false)}
            onConfirm={async () => {
              if (
                await act("configuration", { values: draft, version: base })
              ) {
                setBase(base + 1);
                setReview(false);
              }
            }}
          />
        </ActionDialog>
      )}
    </div>
  );
}
export function AuditLogs() {
  const { s, query, date, download, go } = useControl(),
    [search, setSearch] = useState(query.get("q") || ""),
    [actor, setActor] = useState("All"),
    [type, setType] = useState("All"),
    [result, setResult] = useState("All"),
    [days, setDays] = useState("30"),
    [selected, setSelected] = useState(query.get("event"));
  const all = auditEvents(s),
    rows = all.filter(
      (e) =>
        (!query.get("account") ||
          e.actor === query.get("account") ||
          e.target === query.get("account") ||
          e.next?.accountId === query.get("account")) &&
        (actor === "All" || e.actor === actor) &&
        (type === "All" || e.action === type) &&
        (result === "All" || e.result === result) &&
        (days === "All" || e.at >= Date.now() - Number(days) * 86400000) &&
        `${e.action} ${e.target} ${e.actorName || e.actor}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    ),
    event = rows.find((e) => e.id === selected) || rows[0];
  return (
    <>
      <div className="ct-page-action">
        <Button
          type="button"
          onClick={() =>
            download(
              "shopsure-control-audit.csv",
              rows.map((e) => ({
                id: e.id,
                timestamp: new Date(e.at).toISOString(),
                actor: e.actorName || e.actor,
                role: e.actorRole,
                action: e.action,
                target: e.target,
                result: e.result,
              })),
            )
          }
          disabled={!rows.length}
        >
          <Download size={17} />
          Export logs
        </Button>
      </div>
      <div className="ct-toolbar ct-audit-filters">
        <SearchBox
          label="Search audit logs"
          value={search}
          onChange={setSearch}
        />
        <Field label="Date range">
          <select value={days} onChange={(e) => setDays(e.target.value)}>
            {["7", "30", "90", "All"].map((v) => (
              <option key={v} value={v}>
                {v === "All" ? "All dates" : `Last ${v} days`}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Actor">
          <select value={actor} onChange={(e) => setActor(e.target.value)}>
            <option>All</option>
            {[...new Set(all.map((e) => e.actor))].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Event type">
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option>All</option>
            {[...new Set(all.map((e) => e.action))].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Result">
          <select value={result} onChange={(e) => setResult(e.target.value)}>
            <option>All</option>
            {[...new Set(all.map((e) => e.result))].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="ct-master-detail">
        <Panel
          title="Audit records"
          icon={FileText}
          description={`${rows.length} matching records`}
        >
          <RecordList
            rows={rows}
            label="Audit records"
            selected={event?.id}
            onSelect={setSelected}
            columns={[
              { key: "action", title: "Action", width: 220 },
              { key: "at", title: "Timestamp", render: (e) => date(e.at) },
              {
                key: "actorRole",
                title: "Actor",
                render: (e) => roleName(e.actorRole),
              },
              { key: "target", title: "Resource" },
              {
                key: "result",
                title: "Result",
                render: (e) => <Status>{e.result}</Status>,
              },
            ]}
            emptyAction={
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setActor("All");
                  setType("All");
                  setResult("All");
                  setDays("All");
                }}
              >
                Clear filters
              </Button>
            }
          />
        </Panel>
        <DetailPanel
          selectedKey={selected}
          onClose={() => setSelected(null)}
          title="Event details"
          icon={FileText}
        >
          {event ? (
            <>
              <h3>{event.action}</h3>
              <Facts
                items={[
                  ["Event reference", event.id],
                  ["Actor", event.actorName || event.actor],
                  ["Timestamp", date(event.at)],
                  ["Affected resource", event.target],
                  ["Result", <Status>{event.result}</Status>],
                ]}
              />
              {event.previous && (
                <details>
                  <summary>Previous state</summary>
                  <pre>{safeMetadata(event.previous)}</pre>
                </details>
              )}
              {event.next && (
                <details>
                  <summary>New state</summary>
                  <pre>{safeMetadata(event.next)}</pre>
                </details>
              )}
              <p className="ct-note">
                Records cannot be edited or deleted here. Browser demo storage
                is not a production append-only audit system.
              </p>
              <Button
                type="button"
                onClick={() =>
                  go(
                    event.action === "configuration"
                      ? "configuration"
                      : event.action.includes("role")
                        ? "roles"
                        : event.action.includes("review")
                          ? "reviews"
                          : `administrators?account=${event.next?.accountId || event.target}`,
                  )
                }
              >
                Open related record
              </Button>
            </>
          ) : (
            <Empty
              title="No event selected"
              action={
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => go("administrators")}
                >
                  Manage administrators
                </Button>
              }
            />
          )}
        </DetailPanel>
      </div>
    </>
  );
}
export function Health() {
  const { monitor, refreshMonitor, date, query } = useControl(),
    [service, setService] = useState(query.get("service")),
    [incident, setIncident] = useState(null),
    [allIncidents, setAllIncidents] = useState(false),
    [refreshing, setRefreshing] = useState(false);
  const current = monitor.services.find((s) => s.id === service);
  return (
    <>
      <div className="ct-health-actions">
        <span className="ct-muted">
          {monitor.checkedAt
            ? `Last attempted: ${date(monitor.checkedAt)}`
            : "Monitoring has not been checked"}
        </span>
        <label className="ct-check">
          <input
            type="checkbox"
            checked={monitor.fixture}
            onChange={(e) => refreshMonitor(e.target.checked)}
          />
          Demo fixture mode
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={refreshing}
          onClick={async () => {
            setRefreshing(true);
            await refreshMonitor(monitor.fixture);
            setRefreshing(false);
          }}
        >
          <RefreshCw size={16} />
          {refreshing ? "Refreshing…" : "Refresh monitoring"}
        </Button>
      </div>
      {monitor.fixture && (
        <p className="ct-note" role="status">
          Demo fixture mode: all statuses and incidents below are illustrative,
          not production telemetry.
        </p>
      )}
      {monitor.error && (
        <div className="ct-error" role="alert">
          {monitor.error}
          <Button type="button" onClick={() => refreshMonitor(false)}>
            Retry monitoring
          </Button>
        </div>
      )}
      <Metrics
        items={[
          ["Services listed", monitor.services.length, Layers],
          [
            "Operational",
            monitor.services.filter((s) => s.status === "Operational").length,
            ShieldCheck,
          ],
          [
            "Degraded",
            monitor.services.filter((s) => s.status === "Degraded").length,
            TriangleAlert,
          ],
          [
            "Unknown / not connected",
            monitor.services.filter((s) =>
              /unknown|not connected/i.test(s.status),
            ).length,
            Activity,
          ],
        ]}
      />
      <div className="ct-master-detail">
        <Panel
          title="Platform services"
          icon={Layers}
          description={
            monitor.fixture
              ? "Illustrative demo service signals"
              : "External service monitoring is not connected."
          }
        >
          <RecordList
            rows={monitor.services}
            label="Platform services"
            onSelect={setService}
            columns={[
              { key: "name", title: "Service", width: 190 },
              { key: "description", title: "Description", width: 240 },
              {
                key: "status",
                title: "Status",
                render: (s) => <Status>{s.status}</Status>,
              },
              {
                key: "checkedAt",
                title: "Last signal",
                render: (s) => (s.checkedAt ? date(s.checkedAt) : "No signal"),
              },
            ]}
          />
        </Panel>
        <div className="ct-stack">
          <Panel title="Current attention" icon={TriangleAlert}>
            {monitor.incidents.filter((i) => i.status !== "Resolved").length ? (
              monitor.incidents
                .filter((i) => i.status !== "Resolved")
                .map((i) => (
                  <Jump
                    key={i.id}
                    title={i.title}
                    tag={i.severity}
                    description={
                      monitor.fixture
                        ? "Demonstration incident"
                        : "Provider-reported incident"
                    }
                    onClick={() => setIncident(i)}
                  />
                ))
            ) : (
              <p className="ct-muted">
                No incident feed is connected. This does not establish that
                services are healthy.
              </p>
            )}
          </Panel>
          <Panel title="Monitoring connections" icon={Plug}>
            <Facts
              items={monitor.connections.map((c) => [
                c.name,
                <Status>{c.status}</Status>,
              ])}
            />
          </Panel>
        </div>
      </div>
      <Panel
        title="Recent incidents"
        icon={ClockIcon}
        action={
          <Button
            type="button"
            variant="outline"
            onClick={() => setAllIncidents((v) => !v)}
          >
            {allIncidents ? "Show recent" : "View all incidents"}
          </Button>
        }
      >
        <RecordList
          rows={
            allIncidents ? monitor.incidents : monitor.incidents.slice(0, 6)
          }
          label="Incident history"
          onSelect={(id) =>
            setIncident(monitor.incidents.find((i) => i.id === id))
          }
          columns={[
            { key: "title", title: "Issue" },
            { key: "service", title: "Service" },
            {
              key: "severity",
              title: "Severity",
              render: (i) => <Status>{i.severity}</Status>,
            },
            {
              key: "status",
              title: "Status",
              render: (i) => <Status>{i.status}</Status>,
            },
            {
              key: "startedAt",
              title: "Started",
              render: (i) => date(i.startedAt),
            },
          ]}
          emptyAction={
            <Button
              type="button"
              variant="outline"
              onClick={() => refreshMonitor(true)}
            >
              Preview demo incident
            </Button>
          }
        />
      </Panel>
      {current && (
        <ActionDialog
          title={`${current.name} details`}
          onClose={() => setService(null)}
          description={
            monitor.fixture
              ? "Illustrative demo signal"
              : "Monitoring connection details"
          }
        >
          <Facts
            items={[
              ["Status", <Status>{current.status}</Status>],
              [
                "Last signal",
                current.checkedAt
                  ? date(current.checkedAt)
                  : "No external signal",
              ],
              [
                "Source",
                monitor.fixture
                  ? "Demo fixture"
                  : "No monitoring provider configured",
              ],
            ]}
          />
          <p className="ct-muted">
            Production status requires a trusted server-side monitoring adapter.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setService(null)}
          >
            Close details
          </Button>
        </ActionDialog>
      )}
      {incident && (
        <ActionDialog
          title={incident.title}
          onClose={() => setIncident(null)}
          description={
            monitor.fixture
              ? "Demonstration incident only"
              : "Monitoring incident"
          }
        >
          <Facts
            items={[
              ["Service", incident.service],
              ["Severity", incident.severity],
              ["Status", incident.status],
              ["Started", date(incident.startedAt)],
              [
                "Resolved",
                incident.resolvedAt
                  ? date(incident.resolvedAt)
                  : "Not resolved",
              ],
            ]}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => setIncident(null)}
          >
            Close incident
          </Button>
        </ActionDialog>
      )}
    </>
  );
}
function ClockIcon(props) {
  return <Activity {...props} />;
}
export function Settings() {
  const { s, user, act, onLogout, busy } = useControl(),
    theme = useTheme(),
    saved = s.control?.preferences?.[user.id],
    defaults = {
      name: user.name,
      appearance: theme.theme,
      timezone: "Africa/Harare",
      dateFormat: "medium",
      securityAlerts: true,
      adminActivity: true,
      platformUpdates: false,
    },
    [draft, setDraft] = useState({ ...defaults, ...saved }),
    [section, setSection] = useState("My profile");
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  return (
    <div className="ct-settings-layout">
      <nav className="ct-section-rail" aria-label="Personal settings sections">
        {["My profile", "Appearance", "Notifications", "Security"].map(
          (item) => (
            <button
              type="button"
              key={item}
              className={section === item ? "active" : ""}
              aria-current={section === item ? "location" : undefined}
              onClick={() => {
                setSection(item);
                document
                  .getElementById(`ct-setting-${item.replaceAll(" ", "-")}`)
                  ?.scrollIntoView({ block: "start", behavior: "instant" });
              }}
            >
              {item}
            </button>
          ),
        )}
      </nav>
      <div className="ct-stack">
        <Panel title="Profile overview" icon={UserRound}>
          <div
            id="ct-setting-My-profile"
            className="ct-person ct-profile-overview"
          >
            <Avatar name={draft.name} />
            <div>
              <h3>{saved?.name || user.name}</h3>
              <p>{user.email || "Provisioned demo account"}</p>
              <div className="ct-actions">
                <Status>Superadmin</Status>
                <Status>Active</Status>
              </div>
            </div>
          </div>
          <Facts
            items={[
              ["Account ID", user.id],
              ["Identity", "Browser demo — production identity not connected"],
            ]}
          />
        </Panel>
        <Panel
          title="Edit profile"
          icon={UserRound}
          description="Personal details only; role and access state are protected."
        >
          <div className="ct-form-grid">
            <Field label="Display name">
              <Input
                value={draft.name}
                maxLength={80}
                onChange={(e) => set("name", e.target.value)}
              />
            </Field>
            <Field label="Work email">
              <Input
                readOnly
                value={user.email || "Not connected to an identity provider"}
              />
            </Field>
            <Field label="Role">
              <Input readOnly value="Superadmin" />
            </Field>
            <Field label="Account status">
              <Input readOnly value="Active" />
            </Field>
          </div>
        </Panel>
        <Panel
          title="Appearance"
          icon={Monitor}
          description="Choose the shared ShopSure light, dark or device theme."
        >
          <div id="ct-setting-Appearance" className="ct-theme-options">
            {[
              ["light", "Light", Sun],
              ["dark", "Dark", Moon],
              ["system", "System", Monitor],
            ].map(([value, label, Icon]) => (
              <button
                type="button"
                key={value}
                disabled={busy}
                aria-pressed={draft.appearance === value}
                onClick={() => {
                  set("appearance", value);
                  theme.setTheme(value);
                }}
              >
                <span>
                  <Icon size={22} />
                  {label}
                  {draft.appearance === value && <Check size={18} />}
                </span>
                <div className={`ct-theme-preview ${value}`} aria-hidden="true">
                  <i />
                  <span>
                    <i />
                    <i />
                    <i />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </Panel>
        <Panel title="Preferences" icon={SlidersHorizontal}>
          <div id="ct-setting-Notifications" className="ct-form-grid">
            <fieldset className="ct-notification-options" disabled={busy}>
              <legend>Notifications</legend>
              {[
                ["securityAlerts", "Security alerts"],
                ["adminActivity", "Administrator activity"],
                ["platformUpdates", "Platform updates"],
              ].map(([key, label]) => (
                <label key={key}>
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={draft[key]}
                    onChange={(e) => set(key, e.target.checked)}
                  />
                </label>
              ))}
              <p className="ct-muted">
                In-app preferences. External delivery is not connected.
              </p>
            </fieldset>
            <div>
              <Field label="Timezone">
                <select
                  value={draft.timezone}
                  onChange={(e) => set("timezone", e.target.value)}
                >
                  <option>Africa/Harare</option>
                  <option>UTC</option>
                </select>
              </Field>
              <Field label="Date format">
                <select
                  value={draft.dateFormat}
                  onChange={(e) => set("dateFormat", e.target.value)}
                >
                  <option value="medium">15 Nov 2026</option>
                  <option value="iso">2026-11-15</option>
                </select>
              </Field>
            </div>
          </div>
        </Panel>
        <Panel title="Security" icon={ShieldCheck}>
          <div id="ct-setting-Security">
            <p>
              Production password, MFA and active-session controls require the
              identity backend. This prototype stores no password.
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onLogout}
            >
              Sign out of demo
            </Button>
          </div>
        </Panel>
        <div className="ct-save-bar">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              const restore = { ...defaults, ...saved };
              setDraft(restore);
              theme.setTheme(restore.appearance);
            }}
          >
            Cancel changes
          </Button>
          <Button
            type="button"
            disabled={busy}
            onClick={async () => {
              await act("preferences", draft);
            }}
          >
            Save preferences
          </Button>
        </div>
      </div>
    </div>
  );
}
