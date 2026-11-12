import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSharedDemoMiddleware } from "../dev/sharedDemoStore.js";
test("shared demo persists one canonical snapshot and rejects conflicting writes", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "shopsure-store-"));
  const file = join(dir, "state.json");
  const middleware = createSharedDemoMiddleware(file);
  const server = createServer((req, res) =>
    middleware(req, res, () => {
      res.writeHead(404);
      res.end();
    }),
  );
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(async () => {
    await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  });
  const url = `http://127.0.0.1:${server.address().port}/_shopsure/demo-state`;
  const snapshot = {
    smartHandoffVersion: 1,
    catalog: [],
    orders: [],
    pickupBatches: [],
  };
  const put = (expectedRevision, value = snapshot, headers = {}) =>
    fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ expectedRevision, snapshot: value }),
    });
  assert.deepEqual(await (await fetch(url)).json(), {
    revision: 0,
    snapshot: null,
  });
  const responses = await Promise.all([put(0), put(0)]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await (await fetch(url)).json()).revision, 1);
  const isolated = await fetch(url, {
    headers: { "X-ShopSure-Demo-Workspace": "test-isolated" },
  });
  assert.equal((await isolated.json()).snapshot, null);
  assert.equal(
    (await put(1, snapshot, { Origin: "http://unrelated.example" })).status,
    403,
  );
  assert.equal((await put(1, { bad: true })).status, 400);
  assert.equal((await put(1, snapshot, { Origin: "null" })).status, 403);
  assert.equal(
    (
      await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: "broken",
      })
    ).status,
    400,
  );
  const restored = createSharedDemoMiddleware(file);
  const second = createServer((req, res) =>
    restored(req, res, () => res.end()),
  );
  await new Promise((r) => second.listen(0, "127.0.0.1", r));
  try {
    const saved = await (
      await fetch(
        `http://127.0.0.1:${second.address().port}/_shopsure/demo-state`,
      )
    ).json();
    assert.equal(saved.revision, 1);
    assert.deepEqual(saved.snapshot, snapshot);
  } finally {
    await new Promise((r) => second.close(r));
  }
});
