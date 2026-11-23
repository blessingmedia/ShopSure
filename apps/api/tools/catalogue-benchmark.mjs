import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { serve } from "@hono/node-server";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";
import { catalogue } from "../src/commerce.js";
import { openDatabase } from "../src/db.js";
import { migrate } from "../src/migrate.js";

const url = new URL(process.env.SHOPSURE_BENCH_DATABASE_URL);
assert(
  ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) &&
    url.pathname === "/shopsure_benchmark",
  "Use a disposable loopback database named shopsure_benchmark.",
);
const pool = openDatabase({ DATABASE_URL: url.href });
const retailer = "00000000-0000-4000-8000-000000000001";
const baseline = `
  select p.id, p.name, p.requires_size, p.image_key, p.base_minor + p.markup_minor as price_minor,
    json_agg(json_build_object('id',v.id,'size',v.size,'inStock',v.stock > 0) order by v.size) as variants
  from shopsure.products p join shopsure.variants v on v.product_id = p.id
  where p.active and (not p.requires_size or nullif(trim(v.size),'') is not null)
    and ($1::uuid is null or p.id > $1)
    and ($2::text = '' or strpos(lower(p.name), lower($2)) > 0)
    and ($3::uuid is null or p.id = $3)
  group by p.id order by p.id limit $4
`;

async function seed(from, to) {
  await pool.query(
    `insert into shopsure.products(id, retailer_id, name, requires_size, active, base_minor, markup_minor)
     select overlay(overlay(md5('product' || n) placing '4' from 13) placing '8' from 17)::uuid, $3::uuid,
       case when n % 97 = 0 then 'Cotton tee'
         when n % 11 = 0 then 'Black handbag'
         when n % 7 = 0 then 'Men''s shoes'
         else (array['Linen trousers','Travel backpack','Leather belt','Cookware set','Running socks'])[1+n%5]
       end || ' ' || n,
       n % 3 <> 0, n % 5 <> 0, 1000 + n % 10000, n % 300
     from generate_series($1::int, $2::int) n`,
    [from, to, retailer],
  );
  await pool.query(
    `insert into shopsure.variants(id, product_id, size, stock)
     select overlay(overlay(md5('variant' || n || size) placing '4' from 13) placing '8' from 17)::uuid,
       overlay(overlay(md5('product' || n) placing '4' from 13) placing '8' from 17)::uuid, size,
       case when n % 9 = 0 then 0 else 12 end
     from generate_series($1::int, $2::int) n
     cross join unnest(array['S','M','L']) size`,
    [from, to],
  );
}

async function explain(sql, params) {
  const { rows } = await pool.query(
    "explain (analyze, buffers, format json) " + sql,
    params,
  );
  const plan = rows[0]["QUERY PLAN"][0];
  return {
    ms: plan["Execution Time"],
    hit: plan.Plan["Shared Hit Blocks"],
    read: plan.Plan["Shared Read Blocks"],
    plan: plan.Plan,
  };
}

async function loadCatalogue() {
  const config = readConfig({
    NODE_ENV: "test",
    DATABASE_URL: url.href,
    BETTER_AUTH_URL: "http://localhost:3000",
    BETTER_AUTH_SECRET: "local-synthetic-fixture-only-00000000",
  });
  const app = createApp({ config, pool, log() {} });
  const server = serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 0 });
  try {
    if (!server.listening) await once(server, "listening");
    const base = `http://127.0.0.1:${server.address().port}`;
    const detail = (
      await pool.query(
        "select id from shopsure.products where active order by id limit 1",
      )
    ).rows[0].id;
    let lastStable = 1;
    let rampStopped = false;
    for (const users of [1, 10, 25, 50, 100, 200, "burst"]) {
      const burst = users === "burst";
      if (rampStopped && !burst) continue;
      const total = burst ? lastStable : users;
      const samples = [];
      const statuses = {};
      const byKind = {};
      const peak = { connections: 0, waiting: 0, rss: 0 };
      const cpu = process.cpuUsage();
      const stop = new AbortController();
      let poolAcquires = 0;
      const acquired = () => poolAcquires++;
      pool.on("acquire", acquired);
      const started = performance.now();
      const sampler = setInterval(() => {
        peak.connections = Math.max(peak.connections, pool.totalCount);
        peak.waiting = Math.max(peak.waiting, pool.waitingCount);
        peak.rss = Math.max(peak.rss, process.memoryUsage.rss());
      }, 20);
      try {
        await Promise.all(
          Array.from({ length: total }, async (_, user) => {
            if (!burst) await delay((user * 7) % 250);
            for (let action = 0; action < (burst ? 1 : 6); action++) {
              if (stop.signal.aborted) return;
              const common = ["cotton tee", "black handbag", "men's shoes"];
              const kind = burst
                ? "search"
                : ["browse", "search", "detail", "search"][action % 4];
              const term =
                burst || (action === 3 && user % 3 === 0)
                  ? "unmatched synthetic " + user
                  : common[user % common.length];
              const path =
                kind === "search"
                  ? "/api/catalogue?limit=12&query=" + encodeURIComponent(term)
                  : kind === "detail"
                    ? "/api/catalogue/" + detail
                    : "/api/catalogue?limit=12";
              const start = performance.now();
              const response = await fetch(base + path, {
                signal: AbortSignal.any([
                  stop.signal,
                  AbortSignal.timeout(2500),
                ]),
              });
              if (response.status === 503) {
                assert.equal((await response.json()).code, "catalogue_busy");
              } else {
                await response.arrayBuffer();
                assert.ok(response.status === 200 || response.status === 429);
              }
              samples.push(performance.now() - start);
              statuses[response.status] = (statuses[response.status] ?? 0) + 1;
              const buckets = (byKind[kind] ??= {});
              buckets[response.status] = (buckets[response.status] ?? 0) + 1;
              if (response.status === 429 || response.status === 503)
                assert.equal(response.headers.get("retry-after"), "1");
              if (!burst) await delay(140 + ((user + action) % 190));
            }
          }),
        );
      } catch (error) {
        stop.abort();
        throw error;
      } finally {
        clearInterval(sampler);
        pool.off("acquire", acquired);
      }
      samples.sort((a, b) => a - b);
      const percentile = (p) =>
        +samples[Math.ceil(samples.length * p) - 1].toFixed(1);
      console.log(
        JSON.stringify({
          load: users,
          simulatedUsers: total,
          requests: samples.length,
          requestsPerSecond: +(
            (1000 * samples.length) /
            (performance.now() - started)
          ).toFixed(1),
          p50: percentile(0.5),
          p95: percentile(0.95),
          p99: percentile(0.99),
          statuses,
          byKind,
          peak,
          poolAcquires,
          cpu: process.cpuUsage(cpu),
        }),
      );
      assert.equal(byKind.browse?.[429] ?? 0, 0);
      assert.equal(byKind.detail?.[429] ?? 0, 0);
      if (!burst) {
        if (
          ((statuses[429] ?? 0) + (statuses[503] ?? 0)) / samples.length <=
            0.1 &&
          percentile(0.99) < 1500
        ) {
          lastStable = users;
        } else {
          console.log(
            JSON.stringify({
              stoppedRampAt: users,
              reason: "rejection or latency budget",
            }),
          );
          rampStopped = true;
        }
      }
      await delay(1100);
    }
    await delay(1100);
    const response = await fetch(
      base + "/api/catalogue?query=post-burst+recovery",
    );
    assert.equal(response.status, 200);
    await response.arrayBuffer();
    console.log(
      JSON.stringify({ recovery: response.status, waiting: pool.waitingCount }),
    );
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

try {
  const {
    rows: [db],
  } = await pool.query(
    "select current_setting('server_version') as version, to_regnamespace('shopsure') is null as empty",
  );
  assert.match(db.version, /^18\.7\b/);
  assert(db.empty, "The benchmark requires a fresh database.");
  await migrate(pool);
  await pool.query("insert into shopsure.retailers values ($1, 'Synthetic')", [
    retailer,
  ]);

  let from = 1;
  for (const size of [1000, 10000, 50000, 100000]) {
    for (let start = from; start <= size; start += 5000) {
      await seed(start, Math.min(start + 4999, size));
    }
    await pool.query("analyze shopsure.products; analyze shopsure.variants");
    from = size + 1;
    for (const query of ["cotton tee", "black handbag", "no such product"]) {
      const params = [null, query, null, 12];
      const original = await explain(baseline, params);
      let current;
      await catalogue(
        {
          async query(sql, args) {
            current = await explain(sql, args);
            return { rows: [] };
          },
        },
        { query, limit: 12 },
      );
      console.log(JSON.stringify({ size, query, original, current }));
    }
  }
  if (process.argv.includes("--load")) await loadCatalogue();
  const predicates = {
    prefix: "lower(name) like 'cotton tee%'",
    fullText:
      "to_tsvector('simple', name) @@ plainto_tsquery('simple', 'cotton tee')",
    substring: "lower(name) like '%cotton tee%'",
  };
  await pool.query(`
    create extension if not exists pg_trgm;
    create index on shopsure.products (lower(name) text_pattern_ops) where active;
    create index on shopsure.products using gin (to_tsvector('simple', name)) where active;
    create index on shopsure.products using gin (lower(name) gin_trgm_ops) where active;
    analyze shopsure.products;
  `);
  for (const [strategy, condition] of Object.entries(predicates)) {
    console.log(
      JSON.stringify({
        size: 100000,
        strategy,
        indexed: await explain(
          `select id from shopsure.products where active and ${condition} order by id limit 12`,
        ),
      }),
    );
  }
} finally {
  await pool.end();
}
