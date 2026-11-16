import { readDemo, writeDemo } from "../domain/commerce.js";
export function recordSupportRequest({ topic, message, orderId }) {
  if (!message || message.trim().length < 8)
    throw Error("Describe your request in at least 8 characters.");
  const request = {
    id: "SUP-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
    topic,
    message: message.trim().slice(0, 500),
    orderId: orderId || null,
    status: "Recorded locally",
    createdAt: Date.now(),
  };
  const stored = writeDemo(
    "support-requests",
    [request, ...readDemo("support-requests", [])].slice(0, 25),
  );
  if(!stored)throw Error("Demo storage is unavailable. This request was not recorded.");
  return request;
}
