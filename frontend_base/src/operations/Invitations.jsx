import React, { useState } from "react";
import { Plus, Copy } from "lucide-react";
import { useOperations } from "./OperationsContext";
import {
  Card,
  Table,
  Badge,
  Modal,
  Field,
  Confirm,
  date,
} from "./OperationsUI";
import { invitationStatus } from "./domain";
import { organizations } from "../domain/courier";
import { initializeCollectStorage } from "../domain/collectStorage";
export default function Invitations() {
  const { s, operations, go, id, query, act, run, busy } = useOperations(),
    [create, setCreate] = useState(query.has("create")),
    [role, setRole] = useState(query.has("centre") ? "pickup" : "deliverer"),
    [revoke, setRevoke] = useState(null);
  const rows = (s.operations?.invitations || [])
      .filter((i) => ["retailer", "deliverer", "pickup"].includes(i.role))
      .map((i) => ({
        ...i,
        status: invitationStatus(i),
      })),
    selected = rows.find((i) => i.id === id),
    centres = initializeCollectStorage(s).collectionCentres;
  const scopeName = (i) =>
    organizations.find((o) => o.organizationId === i.scope)?.organizationName ||
    centres.find((c) => c.centreId === i.scope)?.name ||
    s.stores[i.scope]?.name ||
    i.scope;
  return (
    <>
      <div className="op-page-actions">
        <p className="op-muted">
          Invite staff to a specific approved organization or centre.
        </p>
        <button className="op-button primary" onClick={() => setCreate(true)}>
          <Plus size={17} />
          New invitation
        </button>
      </div>
      <Card title="Staff invitations">
        <Table
          rows={rows}
          initialStatus={query.get("status") || ""}
          columns={[
            {
              key: "name",
              title: "Name / email",
              value: (i) => `${i.name} · ${i.email}`,
            },
            {
              key: "role",
              title: "Role",
              value: (i) =>
                ({
                  deliverer: "Courier staff",
                  pickup: "Centre operator",
                  retailer: "Retailer staff",
                })[i.role],
            },
            { key: "scope", title: "Organization / centre", value: scopeName },
            {
              key: "status",
              title: "Status",
              value: (i) => i.status,
              render: (i) => <Badge>{i.status}</Badge>,
            },
            { key: "date", title: "Created", value: (i) => date(i.createdAt) },
            {
              key: "expires",
              title: "Expires",
              value: (i) => date(i.expiresAt),
            },
          ]}
          onOpen={(i) => go(`invitations/${i.id}`)}
          empty="No staff invitations yet"
        />
      </Card>
      <p className="op-footnote">
        Simulated delivery only. Invitations do not send email or grant access
        until a production identity service accepts the approved assignment.
      </p>
      {(create || selected) && (
        <Modal
          title={selected ? "Invitation details" : "New staff invitation"}
          onClose={() => {
            setCreate(false);
            if (id) go("invitations");
          }}
        >
          {selected ? (
            <>
              <h3>{selected.name}</h3>
              <p>{selected.email}</p>
              <div className="op-detail-summary">
                <Badge>{selected.status}</Badge>
                <span>{scopeName(selected)}</span>
              </div>
              <p>{selected.delivery}</p>
              <p>Expires {date(selected.expiresAt)}</p>
              <div className="op-actions">
                {["Pending", "Expired"].includes(selected.status) && (
                  <>
                    <button
                      className="op-button"
                      disabled={busy}
                      onClick={() =>
                        act(
                          "resend",
                          { id: selected.id },
                          "Demo invitation renewed — no email sent",
                        )
                      }
                    >
                      Renew demo invitation
                    </button>
                    <button
                      className="op-button danger"
                      onClick={() => setRevoke(selected)}
                    >
                      Revoke
                    </button>
                  </>
                )}
                {selected.status === "Pending" && (
                  <button
                    className="op-button"
                    onClick={() =>
                      run(
                        async () =>
                          navigator.clipboard.writeText(
                            `${location.origin}/operations/invitations/${selected.id}`,
                          ),
                        "Demo invitation link copied",
                      )
                    }
                  >
                    <Copy size={15} />
                    Copy demo link
                  </button>
                )}
              </div>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  scope = f.get("scope");
                act(
                  "invite",
                  {
                    name: f.get("name"),
                    email: f.get("email"),
                    role,
                    scope,
                    days: Number(f.get("days")),
                    approved: operations.retailers.some(
                      (r) => r.id === scope && r.status === "Approved",
                    ),
                  },
                  "Demo invitation created — no email sent",
                ).then((ok) => {
                  if (ok) {
                    setCreate(false);
                    go("invitations");
                  }
                });
              }}
            >
              <Field label="Recipient name">
                <input name="name" required maxLength={80} />
              </Field>
              <Field label="Email address">
                <input name="email" type="email" required maxLength={120} />
              </Field>
              <Field label="Staff role">
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="deliverer">Courier staff</option>
                  <option value="pickup">Collection Centre operator</option>
                  <option value="retailer">Retailer staff</option>
                </select>
              </Field>
              <Field
                label={role === "pickup" ? "Assigned centre" : "Organization"}
              >
                <select
                  name="scope"
                  required
                  key={role}
                  defaultValue={query.get("centre") || ""}
                >
                  <option value="">Select scope</option>
                  {role === "deliverer"
                    ? organizations
                        .filter((o) => o.approvalState === "APPROVED")
                        .map((o) => (
                          <option
                            value={o.organizationId}
                            key={o.organizationId}
                          >
                            {o.organizationName}
                          </option>
                        ))
                    : role === "pickup"
                      ? centres
                          .filter((c) => c.operationalStatus === "ACTIVE")
                          .map((c) => (
                            <option value={c.centreId} key={c.centreId}>
                              {c.name}
                            </option>
                          ))
                      : operations.retailers
                          .filter((r) => r.status === "Approved")
                          .map((r) => (
                            <option value={r.id} key={r.id}>
                              {r.name}
                            </option>
                          ))}
                </select>
              </Field>
              <Field label="Invitation expires in">
                <select name="days" defaultValue="7">
                  <option value="1">1 day</option>
                  <option value="3">3 days</option>
                  <option value="7">7 days</option>
                  <option value="14">14 days</option>
                </select>
              </Field>
              <button className="op-button primary" disabled={busy}>
                {busy ? "Creating…" : "Create demo invitation"}
              </button>
            </form>
          )}
        </Modal>
      )}
      {revoke && (
        <Confirm
          title="Revoke invitation?"
          busy={busy}
          onClose={() => setRevoke(null)}
          onConfirm={() =>
            act("revoke", { id: revoke.id }, "Invitation revoked").then(
              (ok) => {
                if (ok) setRevoke(null);
              },
            )
          }
        >
          The pending invitation for {revoke.name} will no longer be valid.
        </Confirm>
      )}
      {id && !selected && !create && (
        <Modal title="Invitation unavailable" onClose={() => go("invitations")}>
          <p>This invitation does not exist.</p>
        </Modal>
      )}
    </>
  );
}
