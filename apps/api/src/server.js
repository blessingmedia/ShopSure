import { serve } from "@hono/node-server";
import { getConnInfo } from "@hono/node-server/conninfo";
import { isIP } from "node:net";
import { createApp } from "./app.js";
import {
  internalRelease,
  pilotStaffInvitationsEnabled,
  qaCourierHandoffEnabled,
  readConfig,
} from "./config.js";
import { openDatabase } from "./db.js";
import { configuredMailer } from "./owner-mail.js";
import { deliverRetailerNotices } from "./retailer-mail-outbox.js";
import { synchronizeExchangeRate } from "./exchange-rates.js";

try {
  const config = readConfig();
  const isolatedQaInvitations =
    qaCourierHandoffEnabled(config) && pilotStaffInvitationsEnabled(config);
  const pool = openDatabase(config);
  pool.on("error", () =>
    console.error(JSON.stringify({ event: "database_connection_error" })),
  );
  if (internalRelease(config)) {
    const {
      rows: [runtime],
    } = await pool.query(`select
      not (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb or rolreplication)
      and pg_has_role(current_user, 'shopsure_runtime', 'USAGE')
      and not pg_has_role(current_user, nspowner, 'USAGE') as restricted
      from pg_roles cross join pg_namespace
      where rolname=current_user and nspname='shopsure'`);
    if (!runtime?.restricted)
      throw new Error(
        "Internal release requires the restricted database login",
      );
  }
  const app = createApp({
    config,
    pool,
    peerIp: (c) => {
      const remote = getConnInfo(c).remote.address;
      if (
        (!internalRelease(config) &&
          !isolatedQaInvitations &&
          config.AUTH_EMAIL_OTP_PUBLIC !== "true") ||
        !remote
      )
        return remote;
      const peer = remote.replace(/^::ffff:/, "");
      if (!config.proxyIps.includes(peer)) return peer;
      // Traefik appends the client IP in the rightmost position.
      const forwarded = c.req
        .header("x-forwarded-for")
        ?.split(",")
        .at(-1)
        ?.trim();
      return forwarded && isIP(forwarded) ? forwarded : peer;
    },
  });
  const server = serve(
    {
      fetch: app.fetch,
      hostname:
        !internalRelease(config) &&
        !isolatedQaInvitations &&
        (config.AUTH_ALLOW_SIGNUP === "true" ||
          pilotStaffInvitationsEnabled(config))
          ? "127.0.0.1"
          : "0.0.0.0",
      port: config.PORT,
    },
    () =>
      console.log(JSON.stringify({ event: "listening", port: config.PORT })),
  );
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.on("error", () => {
    console.error(JSON.stringify({ event: "server_error" }));
    process.exit(1);
  });

  const refresh = () =>
    synchronizeExchangeRate(pool, {
      interval: config.RBZ_REFRESH_MINUTES,
      now: () => new Date(),
      holidays: config.RBZ_PUBLIC_HOLIDAYS,
    }).catch(() =>
      console.error(JSON.stringify({ event: "exchange_rate_job_failed" })),
    );
  let timer;
  if (config.EXCHANGE_RATES_ENABLED === "true") {
    void refresh();
    timer = setInterval(refresh, 60000);
    timer.unref();
  }

  let retailerMailTimer;
  let retailerMailJob;
  if (config.RETAILER_EMAIL_UPDATES_ENABLED === "true") {
    const mail = configuredMailer(config);
    const sendNotices = () => {
      if (retailerMailJob) return;
      retailerMailJob = deliverRetailerNotices(pool, mail)
        .catch(() =>
          console.error(JSON.stringify({ event: "retailer_mail_job_failed" })),
        )
        .finally(() => {
          retailerMailJob = undefined;
        });
    };
    sendNotices();
    retailerMailTimer = setInterval(sendNotices, 30000);
    retailerMailTimer.unref();
  }

  function shutdown() {
    clearInterval(timer);
    clearInterval(retailerMailTimer);
    const timeout = setTimeout(() => process.exit(1), 15000);
    timeout.unref();
    server.close(async () => {
      try {
        await retailerMailJob;
        await pool.end();
      } catch {
        process.exitCode = 1;
      }
      clearTimeout(timeout);
    });
    server.closeIdleConnections();
  }
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
} catch {
  console.error(JSON.stringify({ event: "startup_configuration_error" }));
  process.exitCode = 1;
}
