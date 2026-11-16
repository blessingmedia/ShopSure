import React from "react";
export default function DevOrderControls({ order, onAdvance }) {
  if (
    !import.meta.env.DEV ||
    new URLSearchParams(window.location.search).get("demoTools") !== "1"
  )
    return null;
  return ["Delivered", "Collected", "Cancelled", "Ready for Pickup"].includes(
    order.status,
  ) ? null : (
    <details className="dev-fixture-tools" data-dev-fixtures>
      <summary>Development order fixtures</summary>
      <p>
        Local fixture controls, excluded from normal customer mode and
        production builds.
      </p>
      <button className="secondary" onClick={() => onAdvance(order.id)}>
        Demo controls: advance status
      </button>
    </details>
  );
}
