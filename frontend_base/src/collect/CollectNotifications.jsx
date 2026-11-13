import React, { useState } from "react";
import {
  Bell,
  Package,
  TriangleAlert,
  CheckCheck,
  ChevronRight,
} from "lucide-react";
import { Sheet } from "../components/UI";
import { useCollect } from "./CollectContext";
import { stamp } from "./CollectUI";
export default function CollectNotifications({ open, onClose }) {
  const { notifications, act, busy, nav } = useCollect(),
    [error, setError] = useState("");
  const unread = notifications.filter((n) => !n.read);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Notifications"
      className="cl-notifications-sheet"
    >
      <div className="cl-notification-toolbar">
        <p>
          {unread.length ? `${unread.length} unread` : "You are up to date"}
        </p>
        {unread.length > 0 && (
          <button
            disabled={busy}
            onClick={async () => {
              setError("");
              if (
                !(await act(
                  "markCollectNotificationsRead",
                  unread.map((n) => n.id),
                ))
              )
                setError(
                  "Unable to mark notifications as read. Check your connection and try again.",
                );
            }}
          >
            <CheckCheck size={17} />
            Mark all read
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="cl-field-error">
          {error}
        </p>
      )}
      <div className="cl-notification-list">
        {notifications.map((n) => (
          <button
            key={n.id}
            disabled={busy}
            className={`cl-notification-item ${n.read ? "" : "cl-notification-unread"}`}
            onClick={async () => {
              if (!n.read) await act("markCollectNotificationsRead", [n.id]);
              onClose();
              nav(n.route);
            }}
          >
            <span className="cl-notification-icon">
              {n.kind === "EXCEPTION" ? (
                <TriangleAlert size={21} />
              ) : (
                <Package size={21} />
              )}
            </span>
            <span>
              <strong>
                {n.title}
                {!n.read && (
                  <span className="cl-unread-dot" aria-label="Unread" />
                )}
              </strong>
              <span>{n.body}</span>
              {n.at && (
                <time dateTime={new Date(n.at).toISOString()}>
                  {stamp(n.at)}
                </time>
              )}
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
        {!notifications.length && (
          <div className="cl-notifications-empty">
            <Bell size={32} />
            <h4>No notifications yet</h4>
            <p>Parcel arrivals and updates for your centre will appear here.</p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
