import React, { useState } from "react";
import { Plus, Warehouse } from "lucide-react";
import { useOperations } from "./OperationsContext";
import {
  Card,
  Table,
  Badge,
  Modal,
  Field,
  Timeline,
  Empty,
} from "./OperationsUI";
import {
  initializeCollectStorage,
  packageTypes,
} from "../domain/collectStorage";
import { collectStaff } from "../domain/collect";
import { towns } from "../data/config";
export default function Centres() {
  const { s, go, id, act, busy } = useOperations(),
    [tab, setTab] = useState("Overview"),
    [create, setCreate] = useState(false),
    [edit, setEdit] = useState(null),
    [newLocation, setNewLocation] = useState(false);
  const data = initializeCollectStorage(s),
    centre = data.collectionCentres.find((c) => c.centreId === id),
    locations = data.storageLocations.filter((l) => l.centreId === id);
  const parcels = s.parcels.filter((p) => p.centreId === id),
    exceptions = s.exceptions.filter(
      (e) =>
        e.centreId === id || parcels.some((p) => p.parcelId === e.parcelId),
    );
  const occupancy = (c) => {
    const ls = data.storageLocations.filter((l) => l.centreId === c.centreId);
    return `${ls.reduce((a, l) => a + l.occupiedCapacity, 0)} / ${ls.reduce((a, l) => a + l.capacity, 0)} slots`;
  };
  return (
    <>
      <div className="op-page-actions">
        <p className="op-muted">
          Shared centre and storage configuration for ShopSure Collect.
        </p>
        <button className="op-button primary" onClick={() => setCreate(true)}>
          <Plus size={17} />
          Add centre
        </button>
      </div>
      <Card title="Collection centres">
        <Table
          rows={data.collectionCentres}
          keyOf={(c) => c.centreId}
          statusOf={(c) => c.operationalStatus}
          columns={[
            { key: "name", title: "Centre", value: (c) => c.name },
            { key: "town", title: "Town", value: (c) => c.town },
            {
              key: "staff",
              title: "Assigned staff",
              value: (c) =>
                collectStaff.filter((p) => p.centreId === c.centreId).length,
            },
            {
              key: "incoming",
              title: "Incoming parcels",
              value: (c) =>
                s.parcels.filter(
                  (p) =>
                    p.centreId === c.centreId && p.collectStatus === "INCOMING",
                ).length,
            },
            {
              key: "ready",
              title: "Ready",
              value: (c) =>
                s.parcels.filter(
                  (p) =>
                    p.centreId === c.centreId && p.collectStatus === "READY",
                ).length,
            },
            { key: "capacity", title: "Storage", value: occupancy },
            {
              key: "status",
              title: "Status",
              value: (c) => c.operationalStatus,
              render: (c) => <Badge>{c.operationalStatus}</Badge>,
            },
          ]}
          onOpen={(c) => {
            setTab("Overview");
            go(`centres/${c.centreId}`);
          }}
        />
      </Card>
      {id && (
        <Modal
          title={centre?.name || "Centre not found"}
          wide
          onClose={() => go("centres")}
        >
          {centre ? (
            <>
              <div className="op-detail-summary">
                <Warehouse size={28} />
                <span>{centre.town}</span>
                <Badge>{centre.operationalStatus}</Badge>
              </div>
              <div className="op-tabs">
                {[
                  "Overview",
                  "Storage",
                  "Staff",
                  "Operating hours",
                  "Exceptions",
                ].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    aria-pressed={tab === t}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {tab === "Overview" && (
                <>
                  <div className="op-info-grid">
                    <Field label="Storage occupancy">
                      <p>{occupancy(centre)}</p>
                    </Field>
                    <Field label="Location">
                      <p>{centre.address || "Demo location — not verified"}</p>
                    </Field>
                    <Field label="Parcels">
                      <p>{parcels.length} recorded parcels</p>
                    </Field>
                    <Field label="Centre status">
                      <p>
                        {centre.operationalStatus === "SETUP"
                          ? "Setup — verification required before activation"
                          : "Configured demo centre"}
                      </p>
                    </Field>
                  </div>
                  {centre.operationalStatus === "ACTIVE" && (
                    <button
                      className="op-button danger"
                      onClick={() =>
                        setEdit({ centre: true, status: "UNAVAILABLE" })
                      }
                    >
                      Deactivate centre
                    </button>
                  )}
                  {centre.operationalStatus === "UNAVAILABLE" && (
                    <button
                      className="op-button"
                      onClick={() =>
                        setEdit({ centre: true, status: "ACTIVE" })
                      }
                    >
                      Reactivate centre
                    </button>
                  )}
                  <h3>Configuration history</h3>
                  <Timeline
                    events={s.handoffAudit.filter(
                      (e) =>
                        e.entityId === id ||
                        locations.some((l) => l.locationId === e.entityId),
                    )}
                  />
                </>
              )}
              {tab === "Storage" && (
                <>
                  <div className="op-page-actions">
                    <p className="op-muted">
                      One slot holds one parcel. Occupied shelves retain their
                      history.
                    </p>
                    <button
                      className="op-button"
                      onClick={() => setNewLocation(true)}
                    >
                      <Plus size={15} />
                      Add shelf / position
                    </button>
                  </div>
                  <Table
                    search={false}
                    rows={locations}
                    keyOf={(l) => l.locationId}
                    columns={[
                      {
                        key: "code",
                        title: "Shelf / position",
                        value: (l) => l.displayCode,
                      },
                      {
                        key: "zone",
                        title: "Zone",
                        value: (l) =>
                          data.storageZones.find((z) => z.zoneId === l.zoneId)
                            ?.zoneName,
                      },
                      {
                        key: "capacity",
                        title: "Occupied / capacity",
                        value: (l) => `${l.occupiedCapacity} / ${l.capacity}`,
                      },
                      {
                        key: "types",
                        title: "Package types",
                        value: (l) => l.acceptedPackageTypes.join(", "),
                      },
                      {
                        key: "status",
                        title: "Status",
                        value: (l) => l.status,
                        render: (l) => <Badge>{l.status}</Badge>,
                      },
                    ]}
                    onOpen={(l) => setEdit({ ...l })}
                  />
                </>
              )}
              {tab === "Staff" && (
                <>
                  {collectStaff
                    .filter((p) => p.centreId === id)
                    .map((p) => (
                      <div className="op-inset" key={p.id}>
                        <strong>{p.name}</strong>
                        <p>
                          {p.staffReference} · {p.accountStatus}
                        </p>
                      </div>
                    ))}
                  <button
                    className="op-button"
                    onClick={() => go(`invitations?centre=${id}&create=1`)}
                  >
                    Invite centre operator
                  </button>
                </>
              )}
              {tab === "Operating hours" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    act(
                      "centreUpdate",
                      {
                        id,
                        status: centre.operationalStatus,
                        hours: f.get("hours"),
                      },
                      "Operating hours saved",
                    );
                  }}
                >
                  <Field label="Operating hours">
                    <input
                      name="hours"
                      required
                      maxLength={100}
                      defaultValue={
                        centre.hours || "Mon–Fri 08:00–17:00 (demo)"
                      }
                    />
                  </Field>
                  <button className="op-button primary" disabled={busy}>
                    Save hours
                  </button>
                </form>
              )}
              {tab === "Exceptions" &&
                (exceptions.length ? (
                  exceptions.map((e, i) => (
                    <button
                      key={e.exceptionId || i}
                      className="op-record-link"
                      onClick={() => go(`support/${e.exceptionId || e.id}`)}
                    >
                      {e.reason || e.type}
                    </button>
                  ))
                ) : (
                  <Empty title="No centre exceptions recorded" />
                ))}
            </>
          ) : (
            <Empty title="Centre unavailable" />
          )}
        </Modal>
      )}
      {create && (
        <Modal
          title="Propose a collection centre"
          onClose={() => setCreate(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              act(
                "centre",
                Object.fromEntries(f),
                "Centre saved in setup status",
              ).then((ok) => {
                if (ok) setCreate(false);
              });
            }}
          >
            <Field label="Centre name">
              <input name="name" required maxLength={80} />
            </Field>
            <Field label="Town">
              <select name="town">
                {towns.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Location details">
              <textarea name="address" required maxLength={250} />
            </Field>
            <p className="op-footnote">
              A saved proposal is not operational. Staff, storage and site
              verification are required before activation.
            </p>
            <button className="op-button primary" disabled={busy}>
              Save proposal
            </button>
          </form>
        </Modal>
      )}
      {edit && (
        <Modal
          title={
            edit.centre
              ? "Confirm centre status change"
              : `Configure ${edit.displayCode}`
          }
          onClose={() => setEdit(null)}
        >
          {edit.centre ? (
            <>
              <p>
                Change {centre?.name} to {edit.status.toLowerCase()}? Stored
                parcels must be safely relocated first.
              </p>
              <button
                className="op-button primary"
                disabled={busy}
                onClick={() =>
                  act(
                    "centreUpdate",
                    { id, status: edit.status },
                    "Centre status updated",
                  ).then((ok) => {
                    if (ok) setEdit(null);
                  })
                }
              >
                Confirm change
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act(
                  "storage",
                  {
                    locationId: edit.locationId,
                    capacity: Number(edit.capacity),
                    acceptedPackageTypes: edit.acceptedPackageTypes,
                    status: edit.status,
                  },
                  "Storage configuration saved",
                ).then((ok) => {
                  if (ok) setEdit(null);
                });
              }}
            >
              <Field label="Capacity (parcel slots)">
                <input
                  type="number"
                  min={Math.max(1, edit.occupiedCapacity)}
                  max="1000"
                  value={edit.capacity}
                  onChange={(e) =>
                    setEdit({ ...edit, capacity: e.target.value })
                  }
                  required
                />
              </Field>
              <Field label="Availability">
                <select
                  value={edit.status}
                  onChange={(e) => setEdit({ ...edit, status: e.target.value })}
                >
                  <option>ACTIVE</option>
                  <option>UNAVAILABLE</option>
                </select>
              </Field>
              <TypeChecks
                value={edit.acceptedPackageTypes}
                onChange={(types) =>
                  setEdit({ ...edit, acceptedPackageTypes: types })
                }
              />
              <p className="op-footnote">
                Occupied: {edit.occupiedCapacity}. Incompatible parcels must be
                relocated by authorized Collect staff.
              </p>
              <button className="op-button primary" disabled={busy}>
                Save configuration
              </button>
            </form>
          )}
        </Modal>
      )}
      {newLocation && (
        <LocationForm centreId={id} onClose={() => setNewLocation(false)} />
      )}
    </>
  );
}
function TypeChecks({ value, onChange }) {
  return (
    <fieldset className="op-checks">
      <legend>Supported package types</legend>
      {packageTypes.map((t) => (
        <label key={t}>
          <input
            type="checkbox"
            checked={value.includes(t)}
            onChange={(e) =>
              onChange(
                e.target.checked ? [...value, t] : value.filter((v) => v !== t),
              )
            }
          />
          {t}
        </label>
      ))}
    </fieldset>
  );
}
function LocationForm({ centreId, onClose }) {
  const { act, busy } = useOperations(),
    [types, setTypes] = useState(["SMALL", "STANDARD"]);
  return (
    <Modal title="Add storage position" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          act(
            "location",
            {
              centreId,
              zone: f.get("zone"),
              code: f.get("code"),
              capacity: Number(f.get("capacity")),
              types,
            },
            "Storage position added",
          ).then((ok) => {
            if (ok) onClose();
          });
        }}
      >
        <Field label="Zone name">
          <input name="zone" required maxLength={30} />
        </Field>
        <Field label="Shelf / position code">
          <input name="code" required maxLength={20} placeholder="A-05" />
        </Field>
        <Field label="Capacity (parcel slots)">
          <input
            name="capacity"
            type="number"
            min="1"
            max="1000"
            defaultValue="1"
            required
          />
        </Field>
        <TypeChecks value={types} onChange={setTypes} />
        <button className="op-button primary" disabled={busy}>
          Add position
        </button>
      </form>
    </Modal>
  );
}
