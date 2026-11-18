import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { readConfig } from "./config.js";
import { openDatabase, transaction } from "./db.js";

export async function migrate(pool) {
  const directory = new URL("../migrations/", import.meta.url);
  const names = (await readdir(directory))
    .filter((name) => /^\d{3}_[a-z_]+\.sql$/.test(name))
    .sort();
  await transaction(pool, async (db) => {
    await db.query("select pg_advisory_xact_lock(291437812)");
    await db.query(`create schema if not exists shopsure_migrations;
      create table if not exists shopsure_migrations.applied(
        name text primary key, checksum text not null, applied_at timestamptz not null default now()
      )`);
    const { rows } = await db.query(
      "select name, checksum from shopsure_migrations.applied",
    );
    const applied = new Map(rows.map((row) => [row.name, row.checksum]));
    for (const name of applied.keys()) {
      if (!names.includes(name))
        throw new Error(`Database has unknown migration ${name}`);
    }
    for (const name of names) {
      const sql = (await readFile(new URL(name, directory), "utf8")).replaceAll(
        "\r\n",
        "\n",
      );
      const checksum = createHash("sha256").update(sql).digest("hex");
      if (applied.get(name) === checksum) continue;
      if (applied.has(name))
        throw new Error(`Applied migration changed: ${name}`);
      await db.query(sql);
      await db.query(
        "insert into shopsure_migrations.applied(name, checksum) values ($1, $2)",
        [name, checksum],
      );
    }
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  let pool;
  try {
    pool = openDatabase(readConfig());
    await migrate(pool);
    console.log(JSON.stringify({ event: "migrations_complete" }));
  } catch {
    console.error(JSON.stringify({ event: "migration_failed" }));
    process.exitCode = 1;
  } finally {
    await pool?.end();
  }
}
