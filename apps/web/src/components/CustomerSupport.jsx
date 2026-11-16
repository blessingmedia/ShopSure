import React, { useState } from "react";
import { Sheet } from "./UI";
import { recordSupportRequest } from "../services/supportMock";
export default function CustomerSupport({ open, onClose, orderId }) {
  const [topic, setTopic] = useState("Order tracking"),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [request, setRequest] = useState(null);
  return (
    <Sheet open={open} onClose={onClose} title="ShopSure support">
      <p className="demo-note">
        Local demo support request. No message is sent. Use fictional details;
        ShopSure mediates all support.
      </p>
      {request ? (
        <div role="status" className="panel">
          <h2>Request recorded</h2>
          <p>
            {request.id} · {request.topic}
          </p>
          <p>
            This request exists on this device only. Response times and
            operational support channels require business configuration.
          </p>
          <button
            className="secondary"
            onClick={() => {
              setRequest(null);
              setMessage("");
            }}
          >
            Start another request
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            try {
              setRequest(recordSupportRequest({ topic, message, orderId }));
              setError("");
            } catch (error) {
              setError(error.message);
            }
          }}
        >
          <label className="field">
            Request topic
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              {[
                "Order tracking",
                "Sizing and fit",
                "Pickup collection",
                "Returns",
                "Cancellation",
                "Delivery coverage",
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {["Returns", "Cancellation"].includes(topic) && (
            <p className="privacy-caption">
              Return eligibility, refund terms and cancellation policies are
              unconfirmed. Recording a request does not approve a return or
              refund.
            </p>
          )}
          {orderId && <p className="text-sm">Order: {orderId}</p>}
          <label className="field">
            Describe your request
            <textarea
              rows="4"
              maxLength="500"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="primary" type="submit">
            Record demo support request
          </button>
        </form>
      )}
    </Sheet>
  );
}
