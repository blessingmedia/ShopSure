import React from "react";
import { Package, Truck, ChevronRight, TriangleAlert } from "lucide-react";
import {
  Button,
  Card,
  Tile,
  Badge,
  Notice,
  AssignmentCard,
  RouteTimeline,
  photo,
  date,
} from "./CourierUI";
import { useCourier } from "./CourierContext";
import CourierProfile from "./CourierProfile";
export default function CourierTabs() {
  const {
    view,
    active,
    next,
    p,
    s,
    busy,
    act,
    nav,
    open,
    setSheet,
    all,
    days,
    setDays,
    records,
    setFilter,
    filter,
    duty,
    organization,
    logout,
    setMessage,
    openReceipt,
  } = useCourier();
  return (
    <>
      {!view.screen && view.tab === "Tasks" && (
        <>
          <div className="c-metrics">
            <button onClick={() => setSheet("Assigned tasks")}>
              <Tile />
              <div>
                <strong>{active.length}</strong>
                <span>Assigned tasks</span>
              </div>
              <ChevronRight size={16} />
            </button>
            <button onClick={() => setSheet("In transit")}>
              <Tile icon={Truck} />
              <div>
                <strong>
                  {
                    active.filter((a) => a.currentStatus === "IN_TRANSIT")
                      .length
                  }
                </strong>
                <span>In transit</span>
              </div>
              <ChevronRight size={16} />
            </button>
          </div>
          {next ? (
            <AssignmentCard assignment={next} priority onOpen={open} />
          ) : (
            <Card className="c-empty-state">
              <h2>
                {all.length
                  ? "You’re all caught up"
                  : "Ready for your first assignment"}
              </h2>
              <p>
                {all.length
                  ? "Completed handovers are available in History."
                  : "Assigned collections will appear here when dispatch is ready."}
              </p>
              {
                <>
                  <img
                    className="c-welcome-photo"
                    src={photo("emerald-boutique-collection")}
                    alt="Emerald Boutique collection location"
                  />
                  <Button
                    disabled={busy}
                    onClick={() => act("prepareCourierDemo")}
                  >
                    {s.courierDemoPrepared?.[p.id]
                      ? "Start another courier demo"
                      : "Load shared courier demo"}{" "}
                    <ChevronRight size={18} />
                  </Button>
                  <p className="c-caption">
                    A fresh collection, ready to run end to end. Your previous
                    receipts stay in History.
                  </p>
                </>
              }
            </Card>
          )}
          <RouteTimeline
            next={next?.origin}
            onMap={() => nav({ tab: "Route" })}
          />
          {active.length > 1 && (
            <>
              <h2 className="c-list-heading">
                Other assignments ({active.length - 1})
              </h2>
              {active.slice(1).map((a) => (
                <AssignmentCard
                  key={a.assignmentId}
                  assignment={a}
                  onOpen={open}
                />
              ))}
            </>
          )}
          {all.some((a) => a.currentStatus === "HANDOVER_COMPLETED") && (
            <div className="c-list-heading c-section-heading">
              <h2>Completed assignments</h2>
              <button
                className="c-inline-link"
                onClick={() => nav({ tab: "History" })}
              >
                History <ChevronRight size={16} />
              </button>
            </div>
          )}
          {all
            .filter((a) => a.currentStatus === "HANDOVER_COMPLETED")
            .map((a) => (
              <AssignmentCard
                key={a.assignmentId}
                assignment={a}
                onOpen={open}
              />
            ))}
        </>
      )}
      {!view.screen && view.tab === "Route" && (
        <>
          <RouteTimeline next={next?.origin} />
          <div className="c-metrics">
            <button onClick={() => nav({ tab: "Tasks" })}>
              <Tile />
              <div>
                <strong>{active.length}</strong>
                <span>tasks</span>
              </div>
            </button>
            <button onClick={() => setSheet("In transit")}>
              <Tile icon={Truck} />
              <div>
                <strong>
                  {
                    active.filter((a) => a.currentStatus === "IN_TRANSIT")
                      .length
                  }
                </strong>
                <span>in transit</span>
              </div>
            </button>
          </div>
          <h2 className="c-list-heading">
            Route schedule ({active.length}{" "}
            {active.length === 1 ? "assignment" : "assignments"})
          </h2>
          {active.length ? (
            active.map((a, i) => (
              <Card key={a.assignmentId}>
                <button className="c-stop" onClick={() => open(a.assignmentId)}>
                  <span className="c-stop-number">{i + 1}</span>
                  <Tile
                    icon={
                      a.assignmentType === "RETAILER_PICKUP" ? Package : Truck
                    }
                  />
                  <div>
                    <h3>{a.origin}</h3>
                    <p>
                      {a.assignmentType === "RETAILER_PICKUP"
                        ? "Pickup"
                        : "Transfer"}
                      : {a.reference}
                    </p>
                    <small>To {a.destination}</small>
                    <Badge status={a.currentStatus} />
                  </div>
                  <ChevronRight size={18} />
                </button>
              </Card>
            ))
          ) : (
            <Card>
              <p>No outstanding stops. Your route is up to date.</p>
            </Card>
          )}
          <Notice>
            Planned itinerary. Live GPS and arrival estimates are unavailable.
            Stop safely before operating the app.
          </Notice>
          {next && (
            <Button onClick={() => open(next.assignmentId)}>
              Open current assignment <ChevronRight size={20} />
            </Button>
          )}
        </>
      )}
      {!view.screen && view.tab === "History" && (
        <>
          <label className="c-period">
            Period{" "}
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="3650">All time</option>
            </select>
          </label>
          <div className="c-metrics">
            <button onClick={() => setFilter("Handoffs")}>
              <Tile />
              <div>
                <strong>
                  {records.filter((r) => r.kind === "Handoffs").length}
                </strong>
                <span>Handoffs completed</span>
              </div>
            </button>
            <button onClick={() => setFilter("Deliveries")}>
              <Tile icon={Truck} />
              <div>
                <strong>
                  {records.filter((r) => r.kind === "Deliveries").length}
                </strong>
                <span>Deliveries completed</span>
              </div>
            </button>
          </div>
          <div className="c-filters">
            {["All", "Handoffs", "Deliveries", "Exceptions"].map((f) => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f} (
                {f === "All"
                  ? records.length
                  : records.filter((r) => r.kind === f).length}
                )
              </button>
            ))}
          </div>
          <h2 className="c-list-heading">Recent activity</h2>
          {records
            .filter((r) => filter === "All" || r.kind === filter)
            .map((r, i) => (
              <Card key={r.receiptId || r.exceptionId || i}>
                <button
                  className="c-history-row"
                  onClick={() =>
                    r.receiptId
                      ? openReceipt(r)
                      : (setMessage(r.reason), setSheet("Issue details"))
                  }
                >
                  <Tile
                    icon={
                      r.kind === "Exceptions"
                        ? TriangleAlert
                        : r.kind === "Deliveries"
                          ? Truck
                          : Package
                    }
                  />
                  <div>
                    <h3>{r.title}</h3>
                    <p>{r.collectionReference || r.reason}</p>
                    <small>{date(r.at)}</small>
                  </div>
                  <ChevronRight size={18} />
                </button>
              </Card>
            ))}
          {!records.filter((r) => filter === "All" || r.kind === filter)
            .length && (
            <Card>
              <h2>
                No {filter === "All" ? "activity" : filter.toLowerCase()} yet
              </h2>
              <p>Completed actions and reported problems will appear here.</p>
            </Card>
          )}
        </>
      )}
      {!view.screen && view.tab === "Profile" && (
        <CourierProfile
          profile={p}
          organization={organization}
          duty={duty}
          onDuty={() => act("setDuty", !duty)}
          onSetting={setSheet}
          onLogout={logout}
        />
      )}
    </>
  );
}
