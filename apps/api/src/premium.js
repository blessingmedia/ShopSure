import { customerTransaction } from "./commerce.js";

export async function hasPremium(db, customerId) {
  const { rowCount } = await db.query(
    `select 1 from shopsure.premium_entitlements where customer_id=$1
       and starts_at<=statement_timestamp() and ends_at>statement_timestamp()`,
    [customerId],
  );
  return rowCount === 1;
}

export function customerHasPremium(pool, customerId) {
  return customerTransaction(pool, customerId, (db) =>
    hasPremium(db, customerId),
  );
}
