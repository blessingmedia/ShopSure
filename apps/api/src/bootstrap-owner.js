import { readConfig } from "./config.js";
import { openDatabase } from "./db.js";
import { manageOwnerBootstrap } from "./staff-owner-bootstrap.js";

let pool;
try {
  const action = process.argv[2];
  if (action === "issue" && !process.stdout.isTTY)
    throw new Error("Issue owner invitations only in a private terminal");
  const config = readConfig();
  pool = openDatabase(config);
  const result = await manageOwnerBootstrap(pool, config, action, {
    email: process.env.PROVISION_EMAIL,
    name: process.env.PROVISION_NAME,
    password: process.env.PROVISION_PASSWORD,
    code: process.env.PROVISION_BOOTSTRAP_CODE,
  });
  console.log(JSON.stringify(result));
} catch {
  console.error(JSON.stringify({ event: "owner_bootstrap_failed" }));
  process.exitCode = 1;
} finally {
  await pool?.end();
}
