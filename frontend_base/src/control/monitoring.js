// Clock values timestamp actual refresh attempts or explicitly identified demo fixtures, never fabricated live telemetry.
export const services = [
  ["Authentication", "Sign-in, sessions and access control"],
  ["Catalog", "Products, categories and listings"],
  ["Orders", "Order processing and lifecycle"],
  ["Logistics", "Shipments, handoffs and collection"],
  ["Notifications", "In-app and email delivery"],
  ["Identity verification", "Retailer and staff verification"],
];
export async function refreshMonitoring({
  adapter,
  fixture = false,
  now = Date.now(),
} = {}) {
  if (fixture)
    return {
      fixture: true,
      checkedAt: now,
      services: services.map(([name, description]) => ({
        id: name,
        name,
        description,
        status: name === "Notifications" ? "Degraded" : "Operational",
        checkedAt: now,
      })),
      incidents: [
        {
          id: "DEMO-NOTIFICATIONS",
          service: "Notifications",
          title: "Demo notification delivery delayed",
          severity: "Warning",
          status: "Investigating",
          startedAt: now - 720000,
          resolvedAt: null,
        },
      ],
      connections: [{ name: "Demo fixture adapter", status: "Fixture only" }],
    };
  if (!adapter)
    return {
      fixture: false,
      checkedAt: now,
      services: services.map(([name, description]) => ({
        id: name,
        name,
        description,
        status: "Monitoring not connected",
        checkedAt: null,
      })),
      incidents: [],
      connections: [
        { name: "Application monitor", status: "Not connected" },
        { name: "Error tracking", status: "Not connected" },
        { name: "Uptime monitor", status: "Not connected" },
        { name: "Alert notifications", status: "Not configured" },
      ],
    };
  try {
    const result = await adapter();
    return {
      fixture: false,
      checkedAt: now,
      services: services.map(([name, description]) => {
        const signal = result.services?.find((s) => s.name === name);
        return {
          id: name,
          name,
          description,
          status: ["Operational", "Degraded", "Unavailable"].includes(
            signal?.status,
          )
            ? signal.status
            : "Unknown",
          checkedAt: signal?.checkedAt || null,
        };
      }),
      incidents: result.incidents || [],
      connections: result.connections || [],
    };
  } catch {
    return {
      error: "Monitoring could not refresh. Try again.",
      fixture: false,
      checkedAt: now,
      services: services.map(([name, description]) => ({
        id: name,
        name,
        description,
        status: "Unknown",
        checkedAt: null,
      })),
      incidents: [],
      connections: [],
    };
  }
}
