import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";
if (
  process.env.PGHOST !== "127.0.0.1" ||
  process.env.SHOPSURE_EMPTY_TEST_DB !== "yes"
)
  throw Error("Use only with a fresh loopback PostgreSQL test cluster");
const c = new pg.Client({ database: "postgres" });
await c.connect();
try {
  await c.query(
    "begin;create role shopsure_runtime;create schema shopsure;create table shopsure.products(id uuid primary key default gen_random_uuid(),name text,active boolean default false,pilot_review_state text default 'draft',pilot_category text check(pilot_category in ('Women','Men')),pilot_details_revision uuid);create table shopsure.audit(actor_id text,action text,subject_id uuid);grant usage on schema shopsure to shopsure_runtime;grant select,insert,update on shopsure.products,shopsure.audit to shopsure_runtime;",
  );
  await c.query(
    fs
      .readFileSync("apps/api/tools/pilot-taxonomy.sql", "utf8")
      .replace("begin;", "")
      .replace("commit;", ""),
  );
  await c.query("set local role shopsure_runtime");
  const { resolveClassification, registerClassifications } =
    await import("../src/classification.js");
  const terms = (await c.query("select * from shopsure.classifications")).rows;
  console.log("pairs", terms.length);
  const pair = terms[0];
  await assert.rejects(
    resolveClassification(
      c,
      { category: "Wrong", classification_id: pair.id },
      "test",
    ),
  );
  for (const values of [
    ["Women", "Sets", false],
    ["Women", null, true],
    ["Women", "All", false],
  ]) {
    await c.query("savepoint trial");
    await assert.rejects(
      c.query(
        "insert into shopsure.products(pilot_category,pilot_subcategory,active) values($1,$2,$3)",
        values,
      ),
    );
    await c.query("rollback to trial");
  }
  await c.query(
    "insert into shopsure.products(pilot_category,pilot_subcategory,active) values('Women','Dresses',true)",
  );
  const proposal = { parent: "Men", child: "Jackets" };
  const first = await resolveClassification(c, { proposal }, "test");
  assert.deepEqual(
    first,
    await resolveClassification(
      c,
      { proposal: { ...proposal, child: "JACKETS" } },
      "test",
    ),
  );
  const { Hono } = await import("hono");
  const app = new Hono();
  const pool = {
    connect: async () => ({
      query: (q, p) =>
        c.query(
          q === "begin"
            ? "savepoint review"
            : q === "commit"
              ? "release savepoint review"
              : q === "rollback"
                ? "rollback to review"
                : q,
          p,
        ),
      release: () => {},
    }),
    query: (...args) => c.query(...args),
  };
  registerClassifications(app, {
    pool,
    identity: async () => ({ userId: "staff" }),
    json: async (ctx, schema) => schema.parse(await ctx.req.json()),
    validated: (schema, v) => schema.parse(v),
    invalidate: () => {},
  });
  for (const action of ["approve", "merge", "decline"]) {
    const [, , id] = await resolveClassification(
      c,
      { proposal: { parent: "Men", child: "Coats " + action } },
      "test",
    );
    await c.query(
      "insert into shopsure.products(classification_request) values($1)",
      [id],
    );
    const body =
      action === "approve"
        ? { action }
        : action === "merge"
          ? { action, target: pair.id }
          : { action, reason: "Duplicate" };
    for (let i = 0; i < 2; i++) {
      const response = await app.request("/api/admin/classifications/" + id, {
        method: "POST",
        body: JSON.stringify(body),
      });
      assert.equal(response.status, 200);
    }
    const item = (
      await c.query(
        "select * from shopsure.products order by ctid desc limit 1",
      )
    ).rows[0];
    assert.equal(item.active, false);
    assert.equal(
      item.pilot_subcategory,
      action === "approve"
        ? "Coats approve"
        : action === "merge"
          ? pair.child
          : null,
    );
    console.log(action, "and replay passed");
  }
  console.log(
    "Passed wrong parent, missing, reserved, valid and idempotent proposal checks",
  );
} finally {
  await c.query("rollback");
  await c.end();
}
