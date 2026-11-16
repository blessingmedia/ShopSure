// Native choices retain Operations-style keyboard/mobile pickers; clocks label real invitation expiry, not invented activity.
import React, { useState, useEffect } from "react";
import {
  Users,
  ShieldCheck,
  Layers,
  Clock,
  UserPlus,
  Check,
  KeyRound,
} from "lucide-react";
import { useControl } from "./ControlContext";
import {
  Panel,
  DetailPanel,
  Button,
  Input,
  Field,
  SearchBox,
  Status,
  Facts,
  RecordList,
  Avatar,
  Empty,
  Metrics,
  ActionDialog,
  DialogActions,
  roleName,
  Jump,
} from "./ControlUI";
const privileged = (p) => ["admin", "superadmin"].includes(p.role);
export function InviteDialog({ onClose }) {
  const { act } = useControl(),
    [name, setName] = useState(""),
    [email, setEmail] = useState("");
  return (
    <ActionDialog
      title="Invite administrator"
      description="Create a reviewed demo invitation. No email will be sent and access stays pending until acceptance."
      onClose={onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await act("invite", {
              name,
              email,
              role: "admin",
              scope: "Operations",
            })
          )
            onClose();
        }}
      >
        <Field label="Full name">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={80}
          />
        </Field>
        <Field label="Work email">
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Facts
          items={[
            ["Proposed role", "Admin"],
            ["Access scope", "Operations"],
            ["Review", "Authorized by current Superadmin"],
          ]}
        />
        <DialogActions
          onClose={onClose}
          onConfirm={async () => {
            if (
              await act("invite", {
                name,
                email,
                role: "admin",
                scope: "Operations",
              })
            )
              onClose();
          }}
          confirm="Create demo invitation"
        />
      </form>
    </ActionDialog>
  );
}
export function Administrators() {
  const { s, people, go, query, date, act, user, feedback } = useControl(),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("All"),
    [selected, setSelected] = useState(query.get("account")),
    [dialog, setDialog] = useState(null),
    [reason, setReason] = useState("");
  const rows = people
    .filter(privileged)
    .filter(
      (a) =>
        (status === "All" || a.status === status) &&
        `${a.name} ${a.email || ""} ${a.id}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    );
  const account = people.find((a) => a.id === selected) || rows[0];
  const invites = (s.operations?.invitations || []).filter(
    (i) => i.role === "admin" && ["Pending", "Expired"].includes(i.status),
  );
  const activity = (s.control?.audit || [])
    .filter(
      (e) =>
        e.actor === account?.id ||
        e.target === account?.id ||
        e.next?.accountId === account?.id,
    )
    .slice(0, 4);
  const open = (value) => {
    setDialog(value);
    setReason("");
    feedback.clear();
  };
  return (
    <>
      <div className="ct-page-action">
        <Button type="button" onClick={() => open("invite")}>
          <UserPlus size={17} />
          Invite administrator
        </Button>
      </div>
      <div className="ct-master-detail">
        <Panel
          title="Trusted people"
          description="Manage platform access with clear role boundaries."
          icon={Users}
        >
          <div className="ct-toolbar">
            <SearchBox
              label="Search administrators"
              value={search}
              onChange={setSearch}
            />
            <Field label="Account status">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {["All", "Active", "Suspended"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
          </div>
          <RecordList
            rows={rows}
            label="Administrators"
            selected={account?.id}
            onSelect={setSelected}
            columns={[
              {
                key: "name",
                title: "Administrator",
                width: 230,
                render: (a) => (
                  <span className="ct-person">
                    <Avatar name={a.name} />
                    <span>
                      <strong>{a.name}</strong>
                      <small>{a.email || "Provisioned demo profile"}</small>
                    </span>
                  </span>
                ),
              },
              {
                key: "role",
                title: "Role",
                render: (a) => <Status>{roleName(a.role)}</Status>,
              },
              { key: "scope", title: "Access scope" },
              {
                key: "status",
                title: "Status",
                render: (a) => <Status>{a.status}</Status>,
              },
            ]}
            emptyAction={
              <Button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatus("All");
                }}
              >
                Clear filters
              </Button>
            }
          />
          <p className="ct-note">
            Privileged access is invite-only. Role changes are reviewed before
            they are applied.
          </p>
        </Panel>
        <div className="ct-stack">
          {account ? (
            <DetailPanel
              selectedKey={selected}
              onClose={() => setSelected(null)}
              title={account.name}
              icon={ShieldCheck}
              action={<Status>{account.status}</Status>}
            >
              <Facts
                items={[
                  ["Role", roleName(account.role)],
                  ["Assigned scope", account.scope],
                  ["Account state", account.status],
                  [
                    "Last privileged activity",
                    activity[0] ? date(activity[0].at) : "No recorded activity",
                  ],
                ]}
              />
              <h3>Recent privileged activity</h3>
              {activity.length ? (
                activity.map((e) => (
                  <Jump
                    key={e.id}
                    title={e.action}
                    description={date(e.at)}
                    onClick={() => go(`audit?event=${e.id}`)}
                  />
                ))
              ) : (
                <p className="ct-muted">
                  No recorded privileged actions for this account.
                </p>
              )}
              <div className="ct-action-stack">
                <Button
                  type="button"
                  onClick={() => go(`roles?account=${account.id}`)}
                >
                  <Layers size={17} />
                  Review permissions
                </Button>
                <div className="ct-actions">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => open("status")}
                    disabled={account.id === user.id}
                  >
                    {account.status === "Active"
                      ? "Suspend access"
                      : "Reactivate access"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => go(`audit?account=${account.id}`)}
                  >
                    View audit history
                  </Button>
                </div>
                {account.id === user.id && (
                  <p className="ct-muted">
                    Your own privileged access is protected.
                  </p>
                )}
              </div>
            </DetailPanel>
          ) : (
            <Empty
              title="No administrators selected"
              action={
                <Button onClick={() => open("invite")}>
                  Invite administrator
                </Button>
              }
            />
          )}
          <Panel
            title={`Pending invitations (${invites.length})`}
            icon={UserPlus}
          >
            {invites.length ? (
              invites.map((i) => (
                <div className="ct-invitation" key={i.id}>
                  <strong>{i.name}</strong>
                  <small>
                    {i.email} ·{" "}
                    {i.expiresAt <= Date.now()
                      ? "Expired"
                      : `Expires ${date(i.expiresAt)}`}
                  </small>
                  <Status>
                    {i.expiresAt <= Date.now() ? "Expired" : i.status}
                  </Status>
                  <div className="ct-actions">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => act("resend-invitation", { id: i.id })}
                    >
                      Resend
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => open({ kind: "accept", id: i.id })}
                    >
                      Demo acceptance
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => open({ kind: "revoke", id: i.id })}
                    >
                      Revoke
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <Empty
                title="No pending invitations"
                children="Invitations appear here until the recipient accepts."
                action={
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => open("invite")}
                  >
                    Invite administrator
                  </Button>
                }
              />
            )}
          </Panel>
        </div>
      </div>
      {dialog === "invite" && <InviteDialog onClose={() => setDialog(null)} />}{" "}
      {dialog === "status" && account && (
        <ActionDialog
          title={
            account.status === "Active"
              ? "Suspend administrator"
              : "Reactivate administrator"
          }
          destructive={account.status === "Active"}
          onClose={() => setDialog(null)}
          description={`This changes ${account.name}’s workspace access. The action will be audited.`}
        >
          <Field label="Reason">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
            />
          </Field>
          <DialogActions
            onClose={() => setDialog(null)}
            destructive={account.status === "Active"}
            onConfirm={async () => {
              if (
                await act("account-status", {
                  id: account.id,
                  status: account.status === "Active" ? "Suspended" : "Active",
                  reason,
                })
              )
                setDialog(null);
            }}
          />
        </ActionDialog>
      )}
      {dialog?.kind && (
        <ActionDialog
          title={
            dialog.kind === "accept"
              ? "Simulate invitation acceptance"
              : "Revoke invitation"
          }
          destructive={dialog.kind === "revoke"}
          onClose={() => setDialog(null)}
          description={
            dialog.kind === "accept"
              ? "Demo-only acceptance activates the reviewed Admin role. The recipient can then be selected in Partner & staff demo. No real identity is authenticated."
              : "The pending invitation will no longer grant access."
          }
        >
          <DialogActions
            onClose={() => setDialog(null)}
            confirm={
              dialog.kind === "accept"
                ? "Accept demo invitation"
                : "Revoke invitation"
            }
            destructive={dialog.kind === "revoke"}
            onConfirm={async () => {
              if (
                await act(
                  dialog.kind === "accept"
                    ? "accept-invitation"
                    : "revoke-invitation",
                  { id: dialog.id },
                )
              )
                setDialog(null);
            }}
          />
        </ActionDialog>
      )}
    </>
  );
}
const capabilityNames = [
  "Browse marketplace",
  "Manage own listings",
  "Handle assigned shipments",
  "Verify collection",
  "Manage operational assignments",
  "Approve retailers",
  "Manage configuration",
  "Review privileged access",
];
const capabilityRoles = {
  customer: [0],
  retailer: [0, 1],
  deliverer: [2],
  pickup: [3],
  admin: [4, 5],
  superadmin: [6, 7],
};
export function Roles() {
  const { s, people, user, query, go, act, date, feedback, busy } =
      useControl(),
    [role, setRole] = useState("customer"),
    [dialog, setDialog] = useState(null),
    [target, setTarget] = useState(
      query.get("account") || people.find((p) => p.role === "admin")?.id || "",
    ),
    [proposed, setProposed] = useState("superadmin"),
    [reason, setReason] = useState("");
  const requests = s.control?.roleRequests || [],
    pending = requests.filter((r) => r.status === "Pending"),
    security = (s.control?.audit || [])
      .filter((e) => /role|review|invitation/.test(e.action))
      .slice(0, 4);
  const matrix = Object.keys(capabilityRoles).map((id) => ({
    id,
    role: roleName(id),
    ...Object.fromEntries(
      capabilityNames.map((_, i) => [
        "cap" + i,
        capabilityRoles[id].includes(i),
      ]),
    ),
  }));
  return (
    <>
      <div className="ct-page-action">
        <Button
          type="button"
          onClick={() => {
            feedback.clear();
            setDialog("request");
          }}
        >
          Request role change
        </Button>
      </div>
      <div className="ct-master-detail">
        <div className="ct-stack">
          <Panel
            title="Permission matrix"
            description="A reference to role boundaries. Existing assignments and ownership still apply."
            icon={Layers}
          >
            <div className="ct-permission-desktop">
              <RecordList
                rows={matrix}
                label="Permission matrix"
                tableClassName="min-w-[1040px]"
                columns={[
                  {
                    key: "role",
                    title: "Role",
                    meta: { cellClassName: "whitespace-nowrap min-w-[140px]" },
                    render: (r) => <strong>{r.role}</strong>,
                  },
                  ...capabilityNames.map((title, i) => ({
                    key: "cap" + i,
                    title,
                    width: 100,
                    render: (r) =>
                      r["cap" + i] ? (
                        <>
                          <Check size={18} aria-hidden="true" />
                          <span className="sr-only">Allowed</span>
                        </>
                      ) : (
                        <span aria-label="Not granted">&#8212;</span>
                      ),
                  })),
                ]}
              />
            </div>
            <div className="ct-permission-mobile">
              <Field label="View role">
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  {Object.keys(capabilityRoles).map((r) => (
                    <option key={r} value={r}>
                      {roleName(r)}
                    </option>
                  ))}
                </select>
              </Field>
              <ul className="ct-capabilities">
                {capabilityNames.map((c, i) => (
                  <li key={c}>
                    <span>{c}</span>
                    <Status>
                      {capabilityRoles[role].includes(i)
                        ? "Allowed"
                        : "Not granted"}
                    </Status>
                  </li>
                ))}
              </ul>
            </div>
            <p className="ct-note">
              Superadmin governs access and configuration. It does not
              automatically gain retailer, courier or collection custody
              permissions. Scoped staff keep their existing assignments.
            </p>
          </Panel>
          <Panel title="Active privileged accounts" icon={Users}>
            <RecordList
              rows={people.filter(privileged)}
              label="Privileged accounts"
              onSelect={(id) => go(`administrators?account=${id}`)}
              columns={[
                { key: "name", title: "Name" },
                {
                  key: "role",
                  title: "Role",
                  render: (a) => <Status>{roleName(a.role)}</Status>,
                },
                {
                  key: "status",
                  title: "Status",
                  render: (a) => <Status>{a.status}</Status>,
                },
              ]}
            />
          </Panel>
        </div>
        <div className="ct-stack">
          <Panel title="Permission change review" icon={ShieldCheck}>
            {pending.length ? (
              pending.map((r) => (
                <div key={r.id} className="ct-review-request">
                  <Status>Pending approval</Status>
                  <Facts
                    items={[
                      [
                        "Account",
                        people.find((p) => p.id === r.accountId)?.name ||
                          r.accountId,
                      ],
                      ["Current role", roleName(r.from)],
                      ["Requested role", roleName(r.to)],
                      ["Scope", r.scope],
                      ["Reason", r.reason],
                    ]}
                  />
                  <Button
                    type="button"
                    onClick={() => {
                      feedback.clear();
                      setDialog(r);
                    }}
                  >
                    Review request
                  </Button>
                </div>
              ))
            ) : (
              <Empty
                title="No pending role changes"
                action={
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDialog("request")}
                  >
                    Request role change
                  </Button>
                }
              />
            )}
          </Panel>
          <Panel title="Recent security events" icon={Clock}>
            {security.length ? (
              security.map((e) => (
                <Jump
                  key={e.id}
                  title={e.action}
                  description={date(e.at)}
                  onClick={() => go(`audit?event=${e.id}`)}
                />
              ))
            ) : (
              <Empty
                title="No recorded security events"
                action={
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => go("audit")}
                  >
                    Open audit logs
                  </Button>
                }
              />
            )}
          </Panel>
        </div>
      </div>
      {dialog === "request" && (
        <ActionDialog
          title="Request privileged role change"
          onClose={() => setDialog(null)}
          description="Select another administrator. This creates a pending request; it does not immediately change access."
        >
          <Field label="Account">
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Choose account</option>
              {people
                .filter(
                  (p) =>
                    privileged(p) && p.id !== user.id && p.status === "Active",
                )
                .map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name} · {roleName(p.role)}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Proposed role">
            <select
              value={proposed}
              onChange={(e) => setProposed(e.target.value)}
            >
              <option value="admin">Admin</option>
              <option value="superadmin">Superadmin</option>
            </select>
          </Field>
          <Field label="Reason">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
            />
          </Field>
          <DialogActions
            confirm="Submit for review"
            onClose={() => setDialog(null)}
            onConfirm={async () => {
              if (
                await act("request-role", {
                  id: target,
                  role: proposed,
                  reason,
                })
              )
                setDialog(null);
            }}
          />
        </ActionDialog>
      )}
      {dialog?.accountId && (
        <ActionDialog
          title="Review role change"
          description="Confirm the target, scope and effect. Approval invalidates sessions using the previous role."
          onClose={() => setDialog(null)}
        >
          <Facts
            items={[
              ["Account", people.find((p) => p.id === dialog.accountId)?.name],
              ["Previous role", roleName(dialog.from)],
              ["Proposed role", roleName(dialog.to)],
              ["Scope", dialog.scope],
              ["Reason", dialog.reason],
            ]}
          />
          <div className="ct-actions">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setDialog(null)}
            >
              Cancel
            </Button>
            {["Declined", "Approved"].map((decision) => (
              <Button
                key={decision}
                type="button"
                disabled={busy || dialog.accountId === user.id}
                variant={decision === "Approved" ? "default" : "outline"}
                onClick={async () => {
                  if (await act("decide-role", { id: dialog.id, decision }))
                    setDialog(null);
                }}
              >
                {decision === "Approved"
                  ? "Approve role change"
                  : "Decline request"}
              </Button>
            ))}
          </div>
        </ActionDialog>
      )}
    </>
  );
}
export function Reviews() {
  const { s, people, act, date, feedback } = useControl(),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("All"),
    [selected, setSelected] = useState(null),
    [notes, setNotes] = useState(""),
    [dialog, setDialog] = useState(null),
    [target, setTarget] = useState(
      people.find((p) => p.role === "admin")?.id || "",
    );
  const reviews = s.control?.reviews || [],
    rows = reviews
      .map((r) => ({
        ...r,
        name: people.find((p) => p.id === r.accountId)?.name || r.accountId,
      }))
      .filter(
        (r) =>
          (filter === "All" || r.status === filter) &&
          `${r.name} ${r.role} ${r.scope}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    review = rows.find((r) => r.id === selected) || rows[0],
    account = people.find((p) => p.id === review?.accountId);
  useEffect(() => setNotes(review?.notes || ""), [review?.id]);
  const choose = (id) => {
    setSelected(id);
    setNotes(reviews.find((r) => r.id === id)?.notes || "");
  };
  return (
    <>
      <div className="ct-page-action">
        <Button
          type="button"
          onClick={() => {
            feedback.clear();
            setDialog("start");
          }}
        >
          Start review
        </Button>
      </div>
      <Metrics
        items={[
          [
            "Reviews awaiting action",
            reviews.filter((r) => r.status === "Pending").length,
            Clock,
          ],
          [
            "Access confirmed",
            reviews.filter((r) => r.status === "Confirmed").length,
            ShieldCheck,
          ],
          [
            "Access changes requested",
            reviews.filter((r) => r.status === "Change requested").length,
            KeyRound,
          ],
        ]}
      />
      <div className="ct-master-detail">
        <Panel
          title="Accounts to review"
          icon={Users}
          description="Review current staff access and document a decision."
        >
          <div className="ct-toolbar">
            <SearchBox
              label="Search access reviews"
              value={search}
              onChange={setSearch}
            />
            <Field label="Review status">
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {[
                  "All",
                  "Pending",
                  "Confirmed",
                  "Change requested",
                  "Resolved",
                  "Access revoked",
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
          </div>
          <RecordList
            rows={rows}
            selected={review?.id}
            onSelect={choose}
            label="Access reviews"
            columns={[
              { key: "name", title: "Account" },
              { key: "role", title: "Role", render: (r) => roleName(r.role) },
              { key: "scope", title: "Scope" },
              {
                key: "status",
                title: "Review status",
                render: (r) => <Status>{r.status}</Status>,
              },
            ]}
            emptyAction={
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setFilter("All");
                }}
              >
                Clear filters
              </Button>
            }
          />
        </Panel>
        {review && account ? (
          <DetailPanel
            selectedKey={selected}
            onClose={() => setSelected(null)}
            title="Review access"
            icon={ShieldCheck}
          >
            <div className="ct-person">
              <Avatar name={account.name} />
              <div>
                <h3>{account.name}</h3>
                <p>
                  {roleName(account.role)} · {account.scope}
                </p>
              </div>
              <Status>{review.status}</Status>
            </div>
            <Facts
              items={[
                ["Current role", roleName(account.role)],
                ["Access scope", account.scope],
                ["Account state", account.status],
                ["Review due", date(review.dueAt)],
                [
                  "Last review",
                  review.reviewedAt
                    ? date(review.reviewedAt)
                    : "Not yet reviewed",
                ],
              ]}
            />
            <Field label="Review notes">
              <textarea
                key={review.id}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
              />
            </Field>
            <p className="ct-note">
              All decisions are recorded in the audit log. Revocation
              immediately restricts this account’s workspace.
            </p>
            {["Pending", "Change requested"].includes(review.status) && (
              <div className="ct-actions">
                {(review.status === "Change requested"
                  ? ["Resolved", "Access revoked"]
                  : ["Confirmed", "Change requested", "Access revoked"]
                ).map((decision) => (
                  <Button
                    key={decision}
                    type="button"
                    variant={
                      decision === "Access revoked"
                        ? "destructive"
                        : decision === "Confirmed"
                          ? "default"
                          : "outline"
                    }
                    onClick={() => {
                      feedback.clear();
                      setDialog({ decision, id: review.id });
                    }}
                  >
                    {decision === "Confirmed"
                      ? "Confirm access"
                      : decision === "Resolved"
                        ? "Resolve change"
                        : decision === "Access revoked"
                          ? "Revoke access"
                          : "Request change"}
                  </Button>
                ))}
              </div>
            )}
            <h3>Review history</h3>
            {review.history?.length ? (
              <ol className="ct-history">
                {review.history.map((e, i) => (
                  <li key={i}>
                    <Status>{e.decision}</Status>
                    <p>
                      {e.notes || "Access confirmed"} · {date(e.at)}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="ct-muted">No decisions recorded.</p>
            )}
          </DetailPanel>
        ) : (
          <Panel title="Review access" icon={ShieldCheck}>
            <Empty
              title="No review selected"
              children="Start a review for a provisioned staff account."
              action={
                <Button type="button" onClick={() => setDialog("start")}>
                  Start review
                </Button>
              }
            />
          </Panel>
        )}
      </div>
      {dialog === "start" && (
        <ActionDialog
          title="Start access review"
          onClose={() => setDialog(null)}
        >
          <Field label="Staff account">
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              {people
                .filter((p) =>
                  ["admin", "superadmin", "deliverer", "pickup"].includes(
                    p.role,
                  ),
                )
                .map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name} · {roleName(p.role)}
                  </option>
                ))}
            </select>
          </Field>
          <DialogActions
            confirm="Create review"
            onClose={() => setDialog(null)}
            onConfirm={async () => {
              if (await act("start-review", { id: target })) {
                setDialog(null);
                setFilter("All");
              }
            }}
          />
        </ActionDialog>
      )}
      {dialog?.decision && (
        <ActionDialog
          title={
            dialog.decision === "Access revoked"
              ? "Revoke staff access"
              : "Confirm review decision"
          }
          destructive={dialog.decision === "Access revoked"}
          onClose={() => setDialog(null)}
          description={`Decision: ${dialog.decision}. ${account?.name || "This account"}’s review history will be updated.`}
        >
          <p>{notes || "No additional notes."}</p>
          <DialogActions
            confirm="Record decision"
            destructive={dialog.decision === "Access revoked"}
            onClose={() => setDialog(null)}
            onConfirm={async () => {
              if (
                await act("review", {
                  id: dialog.id,
                  decision: dialog.decision,
                  notes,
                })
              ) {
                setDialog(null);
              }
            }}
          />
        </ActionDialog>
      )}
    </>
  );
}
