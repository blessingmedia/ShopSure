import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { Hono } from "hono";
import { registerPromotions } from "../src/promotions.js";
import { registerTrends } from "../src/trends.js";
import { cart, catalogue, readCheckoutCart } from "../src/commerce.js";

// Run only on a new disposable local cluster. All fixture DDL rolls back.
test(
  "retailer promotions apply atomically to owned products, discovery, Bag and checkout",
  { skip: process.env.SS_PROMO_TEST !== "1" },
  async (t) => {
    assert.equal(process.env.PGHOST, "127.0.0.1");
    const db = new pg.Client({ host: "127.0.0.1", database: "postgres" });
    await db.connect();
    t.after(async () => {
      await db.query("rollback");
      await db.end();
    });
    await db.query("begin");
    assert.equal(
      (await db.query("show server_version_num")).rows[0].server_version_num,
      "180007",
    );
    await db.query(`
 create role shopsure_runtime nologin;
 create schema shopsure;
 set local search_path=shopsure,public;
 create table retailers(id uuid primary key,pilot_suspended boolean default false,display_name text,pickup_site_id uuid);
 create table products(id uuid primary key,retailer_id uuid,name text default 'Test',base_minor int,markup_minor int default 0,active boolean default true,pilot_catalogue boolean default true,pilot_review_state text default 'published',pilot_blocked boolean default false,requires_size boolean default false,image_key text,pilot_category text,size_guide jsonb);
 create table retailer_applications(user_id text,status text,retailer_id uuid);
 create table audit(actor_id text,action text,subject_id text,id serial,occurred_at timestamptz);
 create table variants(id uuid primary key,product_id uuid,size text,colour text,stock int);
 create table cart_items(customer_id text,variant_id uuid,quantity int);
 create table pickup_sites(id uuid,name text);
 create table pilot_product_photos(product_id uuid,digest text,key uuid);
 create table orders(id uuid,customer_id text,created_at timestamptz,status text);
 create table order_items(order_id uuid,variant_id uuid);
 create table customer_wishlist(customer_id text,product_id uuid);
 create table trends_feedback(customer_id text,product_id uuid,preference text,updated_at timestamptz);
 create table trends_offers(product_id uuid,previous_minor int,promotional_minor int,starts_at timestamptz,ends_at timestamptz);
 create table trends_product_details(product_id uuid,width int,height int,tags text[],fixture_rank int);
 create table trends_media(photo_key uuid,width int,height int,blurhash text);
 grant usage on schema shopsure to shopsure_runtime;
 grant select on all tables in schema shopsure to shopsure_runtime;
 grant usage on sequence audit_id_seq to shopsure_runtime;
 grant insert on audit to shopsure_runtime;
 grant update(display_name) on retailers to shopsure_runtime;
 grant update(stock) on variants to shopsure_runtime;
 `);
    const [seller, other, item, foreign, variant, cover, site] = Array.from(
      { length: 7 },
      () => randomUUID(),
    );
    await db.query(
      "insert into retailers(id,display_name,pickup_site_id) values ($1,'Seller',$3),($2,'Other',$3)",
      [seller, other, site],
    );
    await db.query(
      "insert into retailer_applications values ('owner','approved',$1)",
      [seller],
    );
    await db.query(
      "insert into products(id,retailer_id,base_minor,markup_minor,image_key) values ($1,$2,2500,50,$5),($3,$4,100,0,null)",
      [item, seller, foreign, other, cover],
    );
    await db.query(
      "insert into pilot_product_photos values($1,'a',$2),($1,'b',gen_random_uuid()),($1,'c',gen_random_uuid())",
      [item, cover],
    );
    await db.query("insert into variants values($1,$2,null,null,9)", [
      variant,
      item,
    ]);
    await db.query("insert into cart_items values('buyer',$1,2)", [variant]);
    assert.equal((await catalogue(db, { id: item }))[0].price_minor, 2550);
    const migration = await readFile(
      new URL("../tools/pilot-promotions.sql", import.meta.url),
      "utf8",
    );
    const ddl = migration.replace(/^begin;$/im, "").replace(/^commit;$/im, "");
    assert.doesNotMatch(ddl, /^commit;/im);
    await db.query(ddl);
    await db.query("set local role shopsure_runtime");
    const pool = {
      connect: async () => ({
        release() {},
        query: (query, args) =>
          db.query(
            {
              begin: "savepoint test_request",
              commit: "release savepoint test_request",
              rollback: "rollback to savepoint test_request",
            }[query] ?? query,
            args,
          ),
      }),
    };
    const app = new Hono();
    app.onError((err, c) => {
      if (err.status) return c.json({ error: err.code }, err.status);
      throw err;
    });
    let actor = "owner";
    registerPromotions(app, {
      pool,
      identity: async () => ({ role: "customer", userId: actor }),
      json: async (c, schema) => schema.parse(await c.req.json()),
      invalidate() {},
    });
    registerTrends(app, { pool, validated: (s, v) => s.parse(v) });
    const path = "/api/retailer/promotions";
    const read = async () => (await app.request(path)).json();
    const initial = await read();
    assert.match(initial.revision, /^[a-f0-9]{64}$/);
    const set = (percent, ids, revision = initial.revision) =>
      app.request(path, {
        method: "PUT",
        body: JSON.stringify(
          ids
            ? { scope: "selected", product_ids: ids, percent, revision }
            : { scope: "all", percent, revision },
        ),
      });
    assert.equal((await set(5, [item, foreign])).status, 409);
    actor = "other";
    assert.equal((await set(5)).status, 403);
    actor = "owner";
    assert.equal((await set(5)).status, 200);
    assert.equal((await set(10)).status, 409);
    assert.equal((await set(5, [item])).status, 409);
    const refreshed = await read();
    assert.equal((await set(5, [item], refreshed.revision)).status, 200);
    assert.equal((await db.query("select * from audit")).rowCount, 1);
    await db.query("savepoint wrong_shop");
    await assert.rejects(
      db.query("update products set pilot_discount_percent=80 where id=$1", [
        foreign,
      ]),
      { code: "42501" },
    );
    await db.query("rollback to savepoint wrong_shop");
    const published = (await (await app.request(path)).json()).products;
    assert.equal(published.length, 1);
    assert.equal(published[0].price_minor, 2423);
    const product = (await catalogue(db, { id: item }))[0];
    assert.equal(product.previous_minor, 2550);
    assert.equal(product.discount_percent, 5);
    assert.equal(product.price_minor, 2423);
    const deals = async () =>
      (await (await app.request("/api/trends/feed?tab=deals")).json()).items;
    const [deal] = await deals();
    assert.equal(deal.price_minor, 2423);
    assert.equal(deal.seller_name, "Seller");
    assert.equal(deal.previous_minor, 2550);
    assert.equal((await cart(pool, "buyer"))[0].unit_minor, 2423);
    assert.equal((await readCheckoutCart(db, "buyer")).subtotal, 4846);
    assert.equal((await readCheckoutCart(db, "buyer", true)).subtotal, 4846);
    assert.equal((await set(0, undefined, refreshed.revision)).status, 200);
    assert.deepEqual(await deals(), []);
    assert.equal((await cart(pool, "buyer"))[0].unit_minor, 2550);
    assert.equal(
      (await set(10, undefined, (await read()).revision)).status,
      200,
    );
    await db.query("reset role");
    const old = await read();
    await db.query(
      "insert into products(id,retailer_id,base_minor) values(gen_random_uuid(),$1,1000)",
      [seller],
    );
    await db.query("set local role shopsure_runtime");
    assert.equal((await set(40, undefined, old.revision)).status, 409);
    assert.equal(
      (await read()).products.filter((row) => row.discount_percent).length,
      1,
    );
    await db.query("reset role");
    await db.query("update products set active=false where id=$1", [item]);
    assert.equal(
      (
        await db.query(
          "select pilot_discount_percent from products where id=$1",
          [item],
        )
      ).rows[0].pilot_discount_percent,
      null,
    );
  },
);
