import { readFile } from "node:fs/promises";
import { openDatabase } from "../src/db.js";

async function purgeExpiredRetailerEvidence(db) {
  const sql = await readFile(
    new URL("./purge-expired-retailer-evidence.sql", import.meta.url),
    "utf8",
  );
  let cleared = 0;
  for (let batch = 0; batch < 10; batch++) {
    const {
      rows: [{ cleared_applications }],
    } = await db.query(sql);
    if (Number(cleared_applications) === 0)
      return { cleared, batchLimitReached: false };
    cleared += Number(cleared_applications);
  }
  return { cleared, batchLimitReached: true };
}

async function main() {
  const url = process.env.RETAILER_EVIDENCE_MAINTENANCE_DATABASE_URL;
  if (!url) {
    console.error(
      JSON.stringify({ event: "retailer_evidence_maintenance_unconfigured" }),
    );
    process.exitCode = 1;
    return;
  }
  const db = openDatabase({ DATABASE_URL: url });
  try {
    const result = await purgeExpiredRetailerEvidence(db);
    console.log(
      JSON.stringify({ event: "retailer_evidence_maintenance", ...result }),
    );
  } finally {
    await db.end();
  }
}

await main().catch(() => {
  console.error(
    JSON.stringify({ event: "retailer_evidence_maintenance_failed" }),
  );
  process.exitCode = 1;
});
