import pg from "pg";

export function openDatabase(config) {
  // Both app and identity use one pool, with identity tables resolved in their schema.
  const url = new URL(config.DATABASE_URL);
  url.searchParams.set("options", "-c search_path=shopsure_auth,public");
  return new pg.Pool({
    connectionString: url.href,
    max: 10,
    connectionTimeoutMillis: 3000,
    statement_timeout: 10000,
    idle_in_transaction_session_timeout: 10000,
  });
}

export async function transaction(pool, run) {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("begin");
    const result = await run(client);
    await client.query("commit");
    return result;
  } catch (error) {
    try {
      await client.query("rollback");
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}
