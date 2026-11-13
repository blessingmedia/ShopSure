import React from "react";
import {
  ScanLine,
  ScanQrCode,
  MapPin,
  Package,
  CircleCheck,
  PlusCircle,
  Clock,
  Check,
  TriangleAlert,
} from "lucide-react";
import { useCollect } from "./CollectContext";
import {
  Button,
  Card,
  Notice,
  Tile,
  ParcelCard,
  ParcelSummary,
  Fields,
  Badge,
  Search,
  Filters,
  stamp,
  dayKey,
} from "./CollectUI";
export function ScanHome() {
  const { parcels, nav, duty, name, receiving, verification } = useCollect();
  const ready = parcels.filter((p) => p.collectStatus === "READY"),
    today = parcels.filter(
      (p) =>
        p.collectStatus === "COLLECTED" &&
        dayKey(p.releasedAt) === dayKey(Date.now()),
    );
  return (
    <div className="cl-home">
      <div className="cl-home-brand">
        <img src="/assets/courier/shopsure-wordmark.webp" alt="ShopSure" />
        <h1>ShopSure Collect</h1>
      </div>
      <div className="cl-centre-row">
        <span className="cl-avatar" aria-hidden="true">
          <img src="/assets/avatar.webp" alt="" />
        </span>
        <span className="cl-location">
          <MapPin size={19} />
          <span>{name}</span>
        </span>
        <Badge>{duty ? "● Active shift" : "Off duty"}</Badge>
      </div>
      {receiving && (
        <Notice>
          Receiving in progress.
          <button
            className="cl-text-button"
            onClick={() =>
              nav({
                tab: "Parcels",
                screen: "receive",
                parcelId: receiving.parcelId,
              })
            }
          >
            Resume saved receiving
          </button>
        </Notice>
      )}
      {verification && (
        <Notice>
          Collection verified, handover unfinished.
          <button
            className="cl-text-button"
            onClick={() =>
              nav({
                tab: "Scan",
                screen: "verify",
                parcelId: verification.parcelId,
              })
            }
          >
            Resume safety checks
          </button>
        </Notice>
      )}
      <Card className="cl-verify-hero">
        <span className="cl-hero-scan">
          <ScanQrCode size={76} strokeWidth={1.7} />
        </span>
        <h2>Verify collection</h2>
        <p>Scan a customer's code before releasing a parcel.</p>
        <Button onClick={() => nav({ tab: "Scan", screen: "scanner" })}>
          <ScanLine size={25} />
          Open scanner
        </Button>
      </Card>
      <div className="cl-metrics">
        <button onClick={() => nav({ tab: "Parcels", filter: "READY" })}>
          <Tile />
          <span>
            <strong>{ready.length}</strong>Ready for collection
          </span>
        </button>
        <button onClick={() => nav({ tab: "History", filter: "RELEASED" })}>
          <Tile icon={CircleCheck} />
          <span>
            <strong>{today.length}</strong>Collected today
          </span>
        </button>
      </div>
      <h2>Parcels awaiting collection</h2>
      <div className="cl-home-parcels">
        {ready.slice(0, 2).map((p) => (
          <ParcelCard
            key={p.parcelId}
            parcel={p}
            compact
            onClick={() =>
              nav({ tab: "Parcels", screen: "detail", parcelId: p.parcelId })
            }
          />
        ))}
        {!ready.length && <Notice>All collections are up to date.</Notice>}
      </div>
      <Button
        secondary
        onClick={() => nav({ tab: "Parcels", screen: "receive" })}
      >
        <PlusCircle size={25} />
        Receive incoming parcel
      </Button>
    </div>
  );
}
export function Parcels() {
  const { parcels, nav, listState, setListState } = useCollect();
  const { search, filter } = listState;
  const shown = parcels.filter(
    (p) =>
      (filter === "ALL" || p.collectStatus === filter) &&
      `${p.orderId} ${p.parcelId}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <h1>Parcels</h1>
      <p className="cl-muted">
        Search, locate and manage parcels at your centre.
      </p>
      <Search
        value={search}
        setValue={(search) => setListState((s) => ({ ...s, search }))}
        placeholder="Search order or parcel ID"
      />
      <Filters
        value={filter}
        onChange={(filter) => setListState((s) => ({ ...s, filter }))}
        options={["ALL", "READY", "INCOMING", "COLLECTED", "EXCEPTION"].map(
          (id) => [
            id,
            `${{ ALL: "All", READY: "Ready", INCOMING: "Incoming", COLLECTED: "Collected", EXCEPTION: "Issues" }[id]} (${parcels.filter((p) => id === "ALL" || p.collectStatus === id).length})`,
          ],
        )}
      />
      <Card className="cl-list">
        {shown.map((p) => (
          <ParcelCard
            key={p.parcelId}
            parcel={p}
            onClick={() =>
              nav({ tab: "Parcels", screen: "detail", parcelId: p.parcelId })
            }
          />
        ))}
        {!shown.length && (
          <p className="cl-empty" role="status">
            No matching parcels. Try another ID or filter.
          </p>
        )}
      </Card>
      <Button onClick={() => nav({ tab: "Parcels", screen: "receive" })}>
        <PlusCircle size={21} />
        Receive incoming parcel
      </Button>
    </>
  );
}
export function ParcelDetails({ parcel: p }) {
  const { state, nav } = useCollect();
  const events = [
    ...state.custodyEvents.filter((e) => e.parcelId === p.parcelId),
    ...(p.receivedAt
      ? [
          {
            handoffEventId: `stored-${p.parcelId}`,
            type: "STORED",
            at: p.receivedAt,
            shelf:
              state.storageLocations?.find(
                (l) =>
                  l.locationId ===
                  state.parcelStorageAssignments?.find(
                    (a) => a.parcelId === p.parcelId,
                  )?.storageLocationId,
              )?.displayCode || p.shelf,
            actorName: "Staff confirmation",
            seeded: p.seeded,
          },
        ]
      : []),
  ].sort((a, b) => a.at - b.at);
  return (
    <>
      <Card>
        <ParcelSummary parcel={p} />
        <Fields
          rows={[
            ["Storage location", p.shelf ? `Shelf ${p.shelf}` : "Not stored"],
            ["Packages", `${p.packageIndex || 1} of ${p.packageTotal || 1}`],
            ["Received at", stamp(p.receivedAt)],
            ["Collection centre", p.centreId === "kadoma" ? "Kadoma" : "Gweru"],
          ]}
        />
      </Card>
      <Card>
        <h2>Parcel journey</h2>
        <ol className="cl-timeline">
          {events.map((e) => (
            <li key={e.handoffEventId}>
              <span className="cl-event-icon">
                {e.type === "EXCEPTION" ? (
                  <TriangleAlert size={17} />
                ) : (
                  <Check size={17} />
                )}
              </span>
              <div>
                <strong>
                  {e.type === "RECEIVED"
                    ? "Received at centre"
                    : e.type === "RELEASED"
                      ? "Released to authorized collector"
                      : e.type === "STORED"
                        ? `Stored on Shelf ${e.shelf}`
                        : e.type === "STORAGE_RELOCATED"
                          ? `Moved from ${e.fromShelf} to ${e.toShelf}`
                          : "Issue reported"}
                </strong>
                <small>
                  {stamp(e.at)} ·{" "}
                  {e.seeded ? "Seeded demo history" : e.actorName}
                </small>
              </div>
            </li>
          ))}
          {p.collectStatus !== "COLLECTED" && (
            <li className="cl-next-event">
              <span className="cl-event-icon">
                <Clock size={17} />
              </span>
              <div>
                <strong>
                  {p.collectStatus === "INCOMING"
                    ? "Awaiting verified receipt"
                    : p.collectStatus === "EXCEPTION"
                      ? "Operations review pending"
                      : "Awaiting customer collection"}
                </strong>
                <small>Next step · not yet completed</small>
              </div>
            </li>
          )}
        </ol>
      </Card>
      <Notice>
        A ready parcel must remain secured until the collection code and
        recipient are verified.
      </Notice>
      {p.collectStatus === "READY" && (
        <Button
          onClick={() =>
            nav({ tab: "Scan", screen: "scanner", parcelId: p.parcelId })
          }
        >
          <ScanLine size={22} />
          Scan customer collection code
        </Button>
      )}
      {p.collectStatus === "INCOMING" && (
        <Button
          onClick={() =>
            nav({ tab: "Parcels", screen: "receive", parcelId: p.parcelId })
          }
        >
          Continue receiving
        </Button>
      )}
      {p.custody === "CENTRE" && p.collectStatus !== "COLLECTED" && (
        <Button
          secondary
          onClick={() =>
            nav({ tab: "Parcels", screen: "relocate", parcelId: p.parcelId })
          }
        >
          Change storage location
        </Button>
      )}
      {p.collectStatus === "COLLECTED" ? (
        <Button
          onClick={() =>
            nav({
              tab: "History",
              screen: "receipt",
              parcelId: p.parcelId,
              receiptId: p.releaseReceiptId,
            })
          }
        >
          View collection receipt
        </Button>
      ) : (
        <Button
          secondary
          onClick={() =>
            nav({ tab: "Parcels", screen: "exception", parcelId: p.parcelId })
          }
        >
          <TriangleAlert size={21} />
          {p.collectStatus === "EXCEPTION"
            ? "View exception"
            : "Report parcel issue"}
        </Button>
      )}
    </>
  );
}
