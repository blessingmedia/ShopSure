import React from "react";
import { Package, Truck, ChevronRight } from "lucide-react";
import {
  Button,
  Card,
  Tile,
  Badge,
  Notice,
  Progress,
  Manifest,
  photo,
  date,
} from "./CourierUI";
import { useCourier } from "./CourierContext";
export default function CourierAssignment() {
  const {
    view,
    a,
    nav,
    busy,
    duty,
    begin,
    itemReceipt,
    openReceipt,
    s,
    act,
    open,
    setSheet,
    p,
  } = useCourier();
  return (
    <>
      {view.screen && view.screen !== "receipt" && !a && (
        <Card>
          <h2>Assignment unavailable</h2>
          <p>
            This task is no longer assigned to your courier. Contact Operations.
          </p>
          <Button onClick={() => nav({ tab: "Tasks" })}>Return to tasks</Button>
        </Card>
      )}
      {a && view.screen === "assignment" && (
        <>
          <Notice warning={a.currentStatus === "ASSIGNED"}>
            <Badge status={a.currentStatus} />
            <p>
              {a.currentStatus === "ASSIGNED"
                ? "Go to pickup, then verify the code."
                : "Complete the next action below."}
            </p>
          </Notice>
          {a.batch && (
            <Card>
              <h2>Next action</h2>
              <div className="c-row">
                <Tile />
                <div>
                  <p>{a.batch.reference}</p>
                  <h3>{a.retailerName}</h3>
                </div>
              </div>
              {!duty && ["ASSIGNED", "AT_PICKUP"].includes(a.currentStatus) && (
                <Notice warning>
                  You’re off duty. Go on duty to start this pickup.
                </Notice>
              )}
              {["ASSIGNED", "AT_PICKUP"].includes(a.currentStatus) && (
                <Button
                  disabled={busy}
                  onClick={async () => {
                    if (!duty && !(await act("setDuty", true))) return;
                    await begin();
                  }}
                >
                  {!duty
                    ? "Go on duty and verify pickup"
                    : a.currentStatus === "ASSIGNED"
                      ? "I’m at pickup · begin verification"
                      : "Scan pickup code"}{" "}
                  <ChevronRight size={20} />
                </Button>
              )}
              {[
                "CODE_VALIDATED",
                "MANIFEST_INSPECTED",
                "COURIER_ACCEPTED",
              ].includes(a.currentStatus) && (
                <Button
                  onClick={() =>
                    nav({ tab: "Tasks", id: a.assignmentId, screen: "confirm" })
                  }
                >
                  {a.currentStatus === "COURIER_ACCEPTED"
                    ? "View handoff status"
                    : "Check goods and confirm"}{" "}
                  <ChevronRight size={20} />
                </Button>
              )}
              {a.currentStatus === "HANDOVER_COMPLETED" && (
                <>
                  <Button
                    disabled={
                      busy ||
                      s.deliveryAssignments?.some(
                        (t) => t.assignmentId === "HUB-" + a.assignmentId,
                      )
                    }
                    onClick={async () => {
                      if (await act("createHubTask", a.assignmentId))
                        open("HUB-" + a.assignmentId);
                    }}
                  >
                    Continue to hub drop-off
                  </Button>
                  <Button secondary onClick={() => openReceipt(itemReceipt)}>
                    View custody receipt
                  </Button>
                </>
              )}
              {[
                "CODE_VALIDATED",
                "MANIFEST_INSPECTED",
                "COURIER_ACCEPTED",
              ].includes(a.currentStatus) && (
                <Button secondary onClick={() => setSheet("Cancel handoff?")}>
                  Cancel handoff
                </Button>
              )}
            </Card>
          )}
          <Card>
            <div className="c-row">
              <Tile icon={a.batch ? Package : Truck} />
              <div>
                <h2>{a.reference}</h2>
                <p>
                  {a.batch
                    ? "Pickup to collection centre"
                    : "Goods transfer to authorized receiver"}
                </p>
              </div>
            </div>
            <dl className="c-details">
              <div>
                <dt>Pickup</dt>
                <dd>{a.origin}</dd>
              </div>
              <div>
                <dt>Destination</dt>
                <dd>{a.destination}</dd>
              </div>
              <div>
                <dt>Authorized window</dt>
                <dd>
                  {date(a.authorizedWindow?.start)}
                  {a.authorizedWindow && " – " + date(a.authorizedWindow.end)}
                </dd>
              </div>
              {a.parcelId && (
                <div>
                  <dt>Parcel / seal</dt>
                  <dd>
                    {a.parcelId} · {a.sealReference} · {a.shipmentId}
                  </dd>
                </div>
              )}
            </dl>
          </Card>
          {a.batch ? (
            <>
              <Manifest batch={a.batch} />
              <details className="c-disclosure">
                <summary>Handoff steps</summary>
                <Progress stage={a.currentStatus} />
              </details>
            </>
          ) : (
            <Card>
              <img
                className="c-welcome-photo"
                src={photo(
                  a.parcelId ? "shopsure-sealed-parcel" : "shopsure-hub-demo",
                )}
                alt={a.parcelId ? "Sealed parcel sample" : "ShopSure hub demo"}
              />
              <Notice>
                {a.parcelId
                  ? "Check the parcel seal before handover."
                  : "Unpackaged goods from the accepted collection. No sealed parcel is claimed."}
              </Notice>
              {a.currentStatus === "IN_TRANSIT" && (
                <Button
                  disabled={busy}
                  onClick={() =>
                    a.parcelId
                      ? setSheet("Check parcel seal")
                      : act("movementAction", a.assignmentId, "ARRIVE")
                  }
                >
                  {a.parcelId
                    ? "Check parcel and seal"
                    : "I’m at the destination"}
                </Button>
              )}
              {a.currentStatus === "RECEIVER_PENDING" && (
                <>
                  <Notice>
                    Awaiting authorized receiving staff acknowledgment.
                  </Notice>
                  {a.assignmentType === "PICKUP_CENTRE_DELIVERY" ? <Notice>Open ShopSure Collect with the assigned centre employee to identify, inspect and store this parcel. The receiving receipt will appear here after confirmation.</Notice> : <details className="c-demo-tools">
                    <summary>Authorized receiver demo</summary>
                    <p>
                      Simulates the assigned hub receiver. This is a local
                      fixture, not live receiver authentication.
                    </p>
                    <Button
                      disabled={busy}
                      onClick={() =>
                        act(
                          "movementAction",
                          a.assignmentId,
                          "ACKNOWLEDGE_DEMO",
                        )
                      }
                    >
                      Simulate receiver acknowledgment
                    </Button>
                  </details>}
                </>
              )}
              {a.currentStatus === "HANDOVER_COMPLETED" && itemReceipt && (
                <>
                  <Button onClick={() => openReceipt(itemReceipt)}>
                    View receiver receipt
                  </Button>
                  {[
                    "HUB_DROPOFF",
                    "HUB_COLLECTION",
                    "INTER_HUB_TRANSFER",
                  ].includes(a.assignmentType) &&
                    p.permissions.includes("HUB_COLLECTION") && (
                      <details className="c-demo-tools">
                        <summary>Next authorized movement demo</summary>
                        <p>
                          The hub fixture records packaging before creating a
                          sealed parcel. Each next receiving party must
                          acknowledge the transfer.
                        </p>
                        <Button
                          disabled={busy}
                          onClick={async () => {
                            if (
                              await act("prepareNextMovement", a.assignmentId)
                            )
                              nav({ tab: "Tasks" });
                          }}
                        >
                          Prepare next movement (demo)
                        </Button>
                      </details>
                    )}
                </>
              )}
            </Card>
          )}
          <Button secondary onClick={() => setSheet("Report an issue")}>
            Report issue
          </Button>
          <Button secondary onClick={() => nav({ tab: "Route" })}>
            View route
          </Button>
        </>
      )}
    </>
  );
}
