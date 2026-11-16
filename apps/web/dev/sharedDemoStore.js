import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";

const endpoint = "/_shopsure/demo-state";

/** Local demo transport only; a deployed application needs an authenticated domain API. */
export function createSharedDemoMiddleware(filePath) {
  let shared = existsSync(filePath)
    ? JSON.parse(readFileSync(filePath, "utf8"))
    : { revision: 0, snapshot: null };
  const tests = new Map();
  const reply = (res, status, value) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(value));
  };
  return async (req, res, next) => {
    if (req.url?.split("?")[0] !== endpoint) return next();
    const workspace = req.headers["x-shopsure-demo-workspace"] || "shared";
    if (workspace !== "shared" && !/^test-[a-z0-9-]{1,80}$/.test(workspace))
      return reply(res, 400, { error: "Invalid demo workspace." });
    const read = () =>
      workspace === "shared"
        ? shared
        : tests.get(workspace) || { revision: 0, snapshot: null };
    if (req.method === "GET") return reply(res, 200, read());
    if (req.method !== "PUT")
      return reply(res, 405, { error: "Method not allowed." });
    try {
      if (
        req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host
      )
        return reply(res, 403, {
          error: "Use the same demo server for this update.",
        });
    } catch {
      return reply(res, 403, { error: "Invalid request origin." });
    }
    if (!req.headers["content-type"]?.startsWith("application/json"))
      return reply(res, 415, { error: "JSON required." });
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 50 * 1024 * 1024)
          return reply(res, 413, { error: "Demo snapshot is too large." });
        chunks.push(chunk);
      }
      let payload;
      try {
        payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch {
        return reply(res, 400, { error: "Invalid JSON." });
      }
      const { expectedRevision, snapshot } = payload || {};
      if (
        !Number.isSafeInteger(expectedRevision) ||
        !snapshot ||
        snapshot.smartHandoffVersion !== 1 ||
        !Array.isArray(snapshot.catalog) ||
        !Array.isArray(snapshot.orders) ||
        !Array.isArray(snapshot.pickupBatches)
      )
        return reply(res, 400, { error: "Invalid demo snapshot." });
      // No await between revision check and replacement: concurrent browser writes cannot win twice.
      const current = read();
      if (expectedRevision !== current.revision)
        return reply(res, 409, current);
      const updated = { revision: current.revision + 1, snapshot };
      if (workspace === "shared") {
        mkdirSync(dirname(filePath), { recursive: true });
        const temporary = filePath + ".tmp";
        writeFileSync(temporary, JSON.stringify(updated), "utf8");
        renameSync(temporary, filePath);
        shared = updated;
      } else tests.set(workspace, updated);
      return reply(res, 200, updated);
    } catch {
      return reply(res, 500, {
        error: "Could not save shared demo data. No handoff was confirmed.",
      });
    }
  };
}

export function sharedDemoPlugin(filePath) {
  const middleware = createSharedDemoMiddleware(filePath);
  return {
    name: "shopsure-shared-local-demo",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
