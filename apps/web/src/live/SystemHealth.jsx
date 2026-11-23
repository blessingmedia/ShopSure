import React from "react";

const numeric = new Intl.NumberFormat();
const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const missing = "Not instrumented";

export function SystemHealth({ data }) {
  const { database, pool, requests } = data;
  return (
    <div className="grid gap-4">
      <HealthGroup
        title="Dependencies"
        items={[
          ["API", "Responding"],
          ["Readiness", data.ready ? "Ready" : "Degraded"],
          ["API revision", data.revision ?? missing],
          ["PostgreSQL", database ? "Connected" : "Unavailable"],
          ["PostgreSQL version", database?.version ?? "Unavailable"],
          [
            "Database response",
            database ? `${database.latencyMs} ms` : "Unavailable",
          ],
          [
            "Database size",
            database
              ? `${numeric.format(Number(database.bytes) / 1048576)} MiB`
              : "Unavailable",
          ],
          ["Latest applied migration", database?.migration ?? "Unavailable"],
          ["Pool connections", pool.total],
          ["Idle pool connections", pool.idle],
          ["Requests waiting for a connection", pool.waiting],
          [
            "Upload storage",
            data.uploadsAvailable ? "Accessible" : "Unavailable",
          ],
          ["Host disk pressure", missing],
        ]}
      />
      <HealthGroup
        title="API requests since process start"
        items={[
          ["Started", dateTime.format(new Date(requests.since))],
          ["Completed", requests.total],
          ["HTTP 4xx", requests.clientErrors],
          ["HTTP 5xx", requests.serverErrors],
          ["1 second or longer", requests.slow],
        ]}
      />
      <HealthGroup
        title="Workflow exceptions"
        items={[
          [
            "Out-of-stock variants",
            database?.outOfStockVariants ?? "Unavailable",
          ],
          [
            "Open demo orders created over 48 hours ago",
            database?.olderOpenDemoOrders ?? "Unavailable",
          ],
        ]}
      />
      <p className="text-xs text-muted-foreground">
        Checked{" "}
        <time dateTime={data.checkedAt}>
          {dateTime.format(new Date(data.checkedAt))}
        </time>
      </p>
    </div>
  );
}

function HealthGroup({ title, items }) {
  return (
    <div className="grid gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map(([label, value]) => (
          <div key={label} className="grid min-w-0 gap-1">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="break-words text-sm font-medium tabular-nums">
              {value ?? missing}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
