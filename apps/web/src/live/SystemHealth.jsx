import React from "react";

const numeric = new Intl.NumberFormat();
const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const missing = "Not instrumented";

export function SystemHealth({ data, isolatedFixtures }) {
  const { database, pool, requests, search, exchangeRates } = data;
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
            "API process memory",
            data.processMemoryRss == null
              ? missing
              : `${numeric.format(Math.round(data.processMemoryRss / 1048576))} MiB RSS`,
          ],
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
          ...(isolatedFixtures
            ? [
                [
                  "Open demo orders created over 48 hours ago",
                  database?.olderOpenDemoOrders ?? "Unavailable",
                ],
              ]
            : []),
        ]}
      />
      {exchangeRates && (
        <HealthGroup
          title="Exchange rates"
          items={[
            ["RBZ synchronization", exchangeRates.sync_status],
            ["Source issue", exchangeRates.sync_error ?? "None"],
            ["ZiG rate availability", exchangeRates.availability],
            ["Official publication", exchangeRates.publication_date],
          ]}
        />
      )}
      <HealthGroup
        title="Catalogue search"
        items={[
          ["Database searches", search?.queries],
          ["Cache hits", search?.hits],
          ["Shared in-flight searches", search?.joined],
          ["Searches rate-limited", search?.rejected],
          ["Search timeouts", search?.timeouts],
          ["Active searches", search?.active],
          ["Active browse and detail reads", search?.catalogueActive],
          ["Browse and detail reads shed", search?.catalogueRejected],
          ["Recent database reads measured", search?.recentDatabaseReads],
          [
            "Recent DB-read p50",
            search?.p50Ms == null ? missing : `${search.p50Ms} ms`,
          ],
          [
            "Recent DB-read p95",
            search?.p95Ms == null ? missing : `${search.p95Ms} ms`,
          ],
          [
            "Recent DB-read p99",
            search?.p99Ms == null ? missing : `${search.p99Ms} ms`,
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
