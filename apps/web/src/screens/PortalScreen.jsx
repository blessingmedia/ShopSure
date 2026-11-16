// Existing native HTML selects preserve approved operational input contracts; they are not reused in React Native.
// Legacy operational native controls remain intact; Control entry uses canonical shared identities.
import {accounts as controlAccounts} from '../control/domain';
import {useCatalog} from '../studio/CatalogProvider';
import { fulfillmentStatus } from "../studio/domain";
import StudioModeration from "../studio/StudioModeration";
import React, { useRef, useState, useEffect } from "react";
import { products, cents } from "../data/catalog";
import { profiles } from "../data/config";
export function DemoAccess({ onProfile, onBack, onApply, onSmartHandoff }) {
  const identities=controlAccounts(useCatalog().smartState);
  return (
    <div className="workflow">
      <header>
        <button onClick={onBack}>← Back</button>
        <h1>Developer tools ? Demo accounts</h1>
      </header>
      <div className="workflow-body">
        <p className="demo-note">
          DEMO seed profiles only. These buttons simulate provisioned sessions;
          they do not create accounts or enforce real security.
        </p>
        {onSmartHandoff && (
          <button className="secondary" onClick={onSmartHandoff}>
            SmartHandoff development test harness
          </button>
        )}
        {identities.map((p) => (
          <button
            key={p.id}
            className="panel w-full text-left"
            onClick={() => onProfile(p)}
          >
            <strong>{p.name}</strong>
            <p>
              {p.role.toUpperCase()} ·{" "}
              {p.role === "retailer"
                ? "Approved demo retailer"
                : p.role === "customer"
                  ? "Demo customer"
                  : "Provisioned / invited fixture"}
            </p>
          </button>
        ))}
        <button className="secondary" onClick={onApply}>
          Apply as a retailer
        </button>
        <p className="text-xs">
          Customer signup never grants partner or staff privileges.
        </p>
      </div>
    </div>
  );
}
function Scanner({ onCode, onError }) {
  const video = useRef(null);
  useEffect(() => {
    let stream,
      alive = true,
      timer;
    async function start() {
      try {
        if (!("BarcodeDetector" in window))
          throw Error(
            "QR scanning is unavailable in this browser. Use manual code entry.",
          );
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (!alive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();
        const scan = async () => {
          if (!alive) return;
          try {
            const codes = await detector.detect(video.current);
            if (codes.length) {
              onCode(codes[0].rawValue);
              return;
            }
          } catch {}
          timer = setTimeout(scan, 350);
        };
        scan();
      } catch (e) {
        onError(e.message);
      }
    }
    start();
    return () => {
      alive = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return <video ref={video} muted playsInline className="w-full rounded-xl" />;
}
export default function PortalScreen({
  user,
  orders,
  operations,
  onOperations,
  onReviewApplication,
  onOrderStatus,
  onVerify,
  onBack,
  onLogout,
}) {
  const [tab, setTab] = useState("Overview"),
    [code, setCode] = useState(""),
    [result, setResult] = useState(""),
    [scan, setScan] = useState(false),
    [town, setTown] = useState(""),
    [distance, setDistance] = useState(""),
    [inviteRole, setInviteRole] = useState("deliverer"),
    [inviteName, setInviteName] = useState(""),
    [exception, setException] = useState("");
  const [collectionMode, setCollectionMode] = useState("Store collection");
  const [newCentre, setNewCentre] = useState({
    name: "",
    town: "Harare",
    address: "",
    roadKm: "",
  });
  const role = user?.role;
  if (!["deliverer", "pickup", "admin", "superadmin"].includes(role))
    return (
      <div className="workflow">
        <button onClick={onBack}>Back</button>
        <p>Access denied. Use an assigned demo profile.</p>
      </div>
    );
  const tabs =
    role === "retailer"
      ? ["Overview", "Products", "Orders"]
      : role === "deliverer"
        ? ["Overview", "Tasks"]
        : role === "pickup"
          ? ["Overview", "Incoming", "Ready", "Verify", "Completed"]
          : role === "admin"
            ? [
                "Overview",
                "Retailers",
                "Listings",
                "Invitations",
                "Centres",
                "Corridor",
                "Shipments",
                "Exceptions",
              ]
            : ["Overview", "Admins", "Permissions", "Audit", "Settings"];
  const assigned = orders.filter((o) =>
    role === "retailer"
      ? o.lines.some((l) => l.sellerId === user.sellerId)
      : role === "pickup"
        ? o.centreId === user.centreId
        : role === "deliverer"
          ? o.delivererId === user.delivererId
          : true,
  );
  const update = (patch, event) =>
    onOperations({ ...operations, ...patch }, event);
  const verify = () => {
    const response = onVerify(code, user.centreId);
    setResult(response);
    setScan(false);
  };
  return (
    <div className="workflow">
      <header>
        <button onClick={onBack}>← Shop</button>
        <h1>{role === "pickup" ? "Pickup centre" : role} portal</h1>
        <button onClick={onLogout}>Exit</button>
      </header>
      <div className="workflow-body">
        <p className="demo-note">
          DEMO · {user.name}
          {user.centreId ? ` · ${user.centreId}` : ""}. Permissions are
          simulated.
        </p>
        <div className="portal-tabs">
          {tabs.map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        {tab === "Overview" && (
          <>
            <div className="panel">
              <h2>{assigned.length} assigned orders</h2>
              <p>
                {
                  assigned.filter((o) =>
                    ["Collected", "Delivered"].includes(o.status),
                  ).length
                }{" "}
                completed
              </p>
              {role === "retailer" && (
                <p>
                  Item sales{" "}
                  {cents(
                    assigned.reduce(
                      (s, o) =>
                        s +
                        o.lines
                          .filter((l) => l.sellerId === user.sellerId)
                          .reduce((a, l) => a + l.priceCents * l.qty, 0),
                      0,
                    ),
                  )}{" "}
                  · demo, unpaid
                </p>
              )}
            </div>
            <p>Choose a workspace above to manage assigned tasks.</p>
          </>
        )}
        {role === "admin" && tab === "Listings" && (
          <StudioModeration user={user} />
        )}
        {[
          "Orders",
          "Tasks",
          "Incoming",
          "Ready",
          "Completed",
          "Shipments",
          "Exceptions",
        ].includes(tab) && (
          <>
            {!assigned.length && (
              <p className="empty">
                No assigned demo orders yet. Place an order in the customer
                shop.
              </p>
            )}
            {assigned
              .filter((o) =>
                tab === "Ready"
                  ? o.status === "Ready for Pickup"
                  : tab === "Completed"
                    ? o.status === "Collected"
                    : true,
              )
              .map((o) => (
                <section className="panel" key={o.id}>
                  <h2>
                    {o.id} · {o.status}
                  </h2>
                  <p>
                    {o.quote.groups
                      .filter(
                        (g) =>
                          role !== "retailer" || g.sellerId === user.sellerId,
                      )
                      .map((g) => g.origin)
                      .join(", ")}{" "}
                    ? {o.town}
                  </p>
                  {o.lines
                    .filter(
                      (l) =>
                        role !== "retailer" || l.sellerId === user.sellerId,
                    )
                    .map((l) => (
                      <p key={l.sku}>
                        {l.name} · {l.color}/{l.size} × {l.qty}
                      </p>
                    ))}
                  {role === "retailer" && (
                    <p>
                      Use Studio to confirm availability and request ShopSure
                      collection. ShopSure handles customer communication and
                      delivery.
                    </p>
                  )}
                  {role === "deliverer" && (
                    <>
                      <p>
                        Pickup: assigned dispatch origins above.{" "}
                        {o.method === "home"
                          ? `Destination: ${o.address?.street}, ${o.town}`
                          : `Destination: ${o.centreName}`}
                      </p>
                      {o.smartHandoff ? (
                        <p className="demo-note">
                          SmartHandoff collection uses assigned-batch
                          verification and retailer acknowledgment. This legacy
                          portal cannot transfer its custody or dispatch its
                          goods.
                        </p>
                      ) : (
                        (() => {
                          const sellers = [
                            ...new Set(o.lines.map((l) => l.sellerId)),
                          ];
                          const ready =
                            !["Cancelled", "Delivered", "Collected"].includes(
                              o.status,
                            ) &&
                            sellers.every(
                              (id) =>
                                fulfillmentStatus(o, id) ===
                                "Ready for ShopSure collection",
                            );
                          const target = ready
                            ? "Collected by ShopSure"
                            : {
                                "Collected by ShopSure": "Packaged and labeled",
                                "Packaged and labeled": "In Transit",
                                "In Transit":
                                  o.method === "pickup"
                                    ? "Ready for Pickup"
                                    : "Out for Delivery",
                                "Out for Delivery": "Delivered",
                              }[o.shipment?.status];
                          return (
                            <>
                              {ready && !o.shipment?.status && (
                                <>
                                  <label className="field">
                                    Collection arrangement
                                    <select
                                      value={collectionMode}
                                      onChange={(e) =>
                                        setCollectionMode(e.target.value)
                                      }
                                    >
                                      <option>Store collection</option>
                                      <option>
                                        Agreed ShopSure collection point
                                      </option>
                                    </select>
                                  </label>
                                  <button
                                    className="secondary"
                                    onClick={() =>
                                      onOrderStatus(
                                        o.id,
                                        "Collection scheduled",
                                        collectionMode,
                                      )
                                    }
                                  >
                                    Schedule collection (demo)
                                  </button>
                                </>
                              )}
                              <p>{o.shipment?.collectionNote}</p>
                              <p>
                                ShopSure custody:{" "}
                                {o.shipment?.status ||
                                  "Awaiting retailer availability / collection readiness"}
                              </p>
                              <p className="text-xs">
                                Simulated operations. Packaging is performed by
                                authorized ShopSure fulfillment staff or
                                couriers under the collection procedure. No live
                                courier GPS is connected.
                              </p>
                              {target && (
                                <button
                                  className="secondary"
                                  onClick={() => onOrderStatus(o.id, target)}
                                >
                                  {
                                    {
                                      "Collected by ShopSure":
                                        "Confirm physical pickup (demo)",
                                      "Packaged and labeled":
                                        "Record packaging and labeling (demo)",
                                      "In Transit": "Dispatch (demo)",
                                      "Ready for Pickup":
                                        "Arrived at centre (demo)",
                                      "Out for Delivery":
                                        "Out for delivery (demo)",
                                      Delivered:
                                        "Confirm authorized handover (demo)",
                                    }[target]
                                  }
                                </button>
                              )}
                            </>
                          );
                        })()
                      )}
                    </>
                  )}
                  {role === "admin" && tab === "Exceptions" && (
                    <>
                      <label className="field">
                        ShopSure resolution note
                        <input
                          value={exception}
                          onChange={(e) => setException(e.target.value)}
                        />
                      </label>
                      <button
                        className="secondary"
                        disabled={!exception.trim()}
                        onClick={() => {
                          update(
                            {},
                            `Exception noted for ${o.id}: ${exception}`,
                          );
                          setException("");
                        }}
                      >
                        Record exception
                      </button>
                    </>
                  )}
                </section>
              ))}
          </>
        )}
        {tab === "Verify" && (
          <section className="panel">
            <h2>Verify collection</h2>
            <p>
              Check assigned centre, readiness, expiry and one-time code state.
            </p>
            <label className="field">
              Manual demo code
              <input value={code} onChange={(e) => setCode(e.target.value)} />
            </label>
            <button className="primary" onClick={verify}>
              Verify & confirm collection
            </button>
            <button
              className="secondary"
              onClick={() => {
                setScan(!scan);
                setResult("");
              }}
            >
              Scan QR with camera
            </button>
            {scan && (
              <Scanner
                onCode={(c) => {
                  setCode(c);
                  setScan(false);
                }}
                onError={(e) => {
                  setResult(e);
                  setScan(false);
                }}
              />
            )}
            {result && (
              <p role="status" className="demo-note">
                {result}
              </p>
            )}
            <p className="text-xs">
              Scanning fills the code; tap Verify to redeem. Client-side
              validation is insecure outside this demo.
            </p>
          </section>
        )}
        {tab === "Retailers" && result && <p role="status">{result}</p>}
        {tab === "Retailers" &&
          operations.retailers.map((r) => (
            <div className="panel" key={r.id}>
              <h2>{r.name}</h2>
              <p>{r.status}</p>
              <p className="text-xs">
                {r.documentStatus || "Seed fixture"} ?{" "}
                {r.identityStatus || "No live identity verification"}. Review
                target: 48 hours; no automatic approval.
              </p>
              {r.status === "Pending" && (
                <button
                  className="secondary"
                  onClick={async () => {
                    try {
                      await onReviewApplication(r.id, "Approved");
                      setResult("Demo retailer approved.");
                    } catch (e) {
                      setResult(e.message);
                    }
                  }}
                >
                  Approve demo retailer
                </button>
              )}
              {r.status === "Pending" && (
                <button
                  className="secondary"
                  onClick={async () => {
                    try {
                      await onReviewApplication(r.id, "Changes requested");
                      setResult("Application changes requested.");
                    } catch (e) {
                      setResult(e.message);
                    }
                  }}
                >
                  Request application changes
                </button>
              )}
            </div>
          ))}
        {tab === "Invitations" && (
          <>
            <label className="field">
              Invitee demo label
              <input
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
              />
            </label>
            <label className="field">
              Invited role
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
              >
                <option value="deliverer">Deliverer</option>
                <option value="pickup">Pickup centre</option>
              </select>
            </label>
            <button
              className="primary"
              disabled={!inviteName.trim()}
              onClick={() => {
                update(
                  {
                    invitations: [
                      ...operations.invitations,
                      { name: inviteName, role: inviteRole },
                    ],
                  },
                  `Created ${inviteRole} invitation fixture`,
                );
                setInviteName("");
              }}
            >
              Create local invitation
            </button>
            {operations.invitations.map((i, n) => (
              <p className="panel" key={n}>
                {i.name} · {i.role} · pending (not sent)
              </p>
            ))}
          </>
        )}
        {tab === "Centres" && (
          <>
            {operations.centres.map((c) => (
              <div className="panel" key={c.id}>
                <h2>{c.name}</h2>
                <p>{c.address}</p>
                <label className="field">
                  {c.name} road km from Harare
                  <input
                    type="number"
                    min="0"
                    value={c.roadKm ?? operations.shipping.routeKm[c.town]}
                    onChange={(e) =>
                      update(
                        {
                          centres: operations.centres.map((x) =>
                            x.id === c.id
                              ? {
                                  ...x,
                                  roadKm: Math.max(0, Number(e.target.value)),
                                }
                              : x,
                          ),
                        },
                        `Updated centre route ${c.id}`,
                      )
                    }
                  />
                </label>
                <button
                  className="secondary"
                  onClick={() =>
                    update(
                      {
                        centres: operations.centres.map((x) =>
                          x.id === c.id ? { ...x, enabled: !x.enabled } : x,
                        ),
                      },
                      `Toggled demo centre ${c.id}`,
                    )
                  }
                >
                  {c.enabled ? "Disable" : "Enable"} demo centre
                </button>
              </div>
            ))}
            <section className="panel">
              <h2>Configure an approved demo centre</h2>
              <p>
                Fixture only. Production requires verified approval and
                road-routing evidence.
              </p>
              <label className="field">
                Centre town
                <select
                  value={newCentre.town}
                  onChange={(e) =>
                    setNewCentre({ ...newCentre, town: e.target.value })
                  }
                >
                  {Object.keys(operations.shipping.routeKm).map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              {[
                ["name", "Centre name"],
                ["address", "Collection address"],
                ["roadKm", "Road-route km from Harare"],
              ].map(([key, label]) => (
                <label className="field" key={key}>
                  {label}
                  <input
                    type={key === "roadKm" ? "number" : "text"}
                    min={key === "roadKm" ? 0 : undefined}
                    value={newCentre[key]}
                    onChange={(e) =>
                      setNewCentre({ ...newCentre, [key]: e.target.value })
                    }
                  />
                </label>
              ))}
              <button
                className="primary"
                disabled={
                  !newCentre.name.trim() ||
                  !newCentre.address.trim() ||
                  newCentre.roadKm === "" ||
                  Number(newCentre.roadKm) < 0
                }
                onClick={() => {
                  update(
                    {
                      centres: [
                        ...operations.centres,
                        {
                          ...newCentre,
                          id: "centre-" + crypto.randomUUID().slice(0, 8),
                          roadKm: Number(newCentre.roadKm),
                          enabled: true,
                        },
                      ],
                    },
                    "Configured approved demo collection point",
                  );
                  setNewCentre({
                    ...newCentre,
                    name: "",
                    address: "",
                    roadKm: "",
                  });
                }}
              >
                Save approved demo centre
              </button>
            </section>
          </>
        )}
        {tab === "Corridor" && (
          <>
            <p>
              Editable illustrative road-route positions from Harare. Additional
              towns require verified business approval and road kilometres.
            </p>
            {Object.entries(operations.shipping.routeKm).map(([t, km]) => (
              <label className="field" key={t}>
                {t} road km
                <input
                  type="number"
                  min="0"
                  value={km}
                  onChange={(e) =>
                    update(
                      {
                        shipping: {
                          ...operations.shipping,
                          routeKm: {
                            ...operations.shipping.routeKm,
                            [t]: Math.max(0, Number(e.target.value)),
                          },
                        },
                      },
                      `Updated demo route ${t}`,
                    )
                  }
                />
              </label>
            ))}
            <label className="field">
              Additional approved demo town
              <input value={town} onChange={(e) => setTown(e.target.value)} />
            </label>
            <label className="field">
              Road km from Harare
              <input
                type="number"
                min="0"
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
              />
            </label>
            <button
              className="secondary"
              disabled={!town.trim() || distance === "" || Number(distance) < 0}
              onClick={() => {
                update(
                  {
                    shipping: {
                      ...operations.shipping,
                      routeKm: {
                        ...operations.shipping.routeKm,
                        [town.trim()]: Number(distance),
                      },
                    },
                  },
                  `Added demo corridor town ${town}`,
                );
                setTown("");
                setDistance("");
              }}
            >
              Record approved demo town (quotation only)
            </button>
          </>
        )}
        {tab === "Admins" && (
          <>
            {operations.admins.map((a) => (
              <div className="panel" key={a.id}>
                <strong>{a.name}</strong>
                <button
                  className="secondary"
                  onClick={() =>
                    update(
                      {
                        admins: operations.admins.map((x) =>
                          x.id === a.id ? { ...x, active: !x.active } : x,
                        ),
                      },
                      "Changed admin fixture state",
                    )
                  }
                >
                  {a.active ? "Suspend" : "Restore"} demo admin
                </button>
              </div>
            ))}
            <p>
              Provisioning real administrators requires a backend identity
              service.
            </p>
          </>
        )}
        {tab === "Permissions" && (
          <div className="panel">
            {[
              "Customer: shop, own orders and QR",
              "Retailer: assigned product stock and fulfillment only",
              "Deliverer: assigned corridor tasks",
              "Pickup centre: assigned parcels and collection verification",
              "Admin: retailer approvals and logistics",
              "Superadmin: admin lifecycle, settings and audit",
            ].map((s) => (
              <p key={s}>{s}</p>
            ))}
            <p>
              All future permissions must be enforced on the server. Customers
              and retailers have no direct communication channel.
            </p>
          </div>
        )}
        {tab === "Audit" && (
          <>
            {operations.audit.length ? (
              operations.audit.map((a, i) => (
                <p className="panel" key={i}>
                  {a.actor} · {a.message}
                  <small>{new Date(a.at).toISOString()}</small>
                </p>
              ))
            ) : (
              <p>No local audit activity yet.</p>
            )}
          </>
        )}
        {tab === "Settings" && (
          <button
            className="secondary"
            onClick={() =>
              update(
                { settings: { maintenance: !operations.settings.maintenance } },
                "Changed demo ordering availability",
              )
            }
          >
            {operations.settings.maintenance ? "Resume" : "Pause"} demo ordering
          </button>
        )}
      </div>
    </div>
  );
}
