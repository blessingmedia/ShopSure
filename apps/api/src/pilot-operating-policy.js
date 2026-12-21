import { randomUUID } from "node:crypto";
import { z } from "zod";
import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

const fields =
  "revision, signup_country, signup_cities, manual_product_review, application_fee_minor, monthly_fee_minor";
const input = z.strictObject({
  revision: z.uuid(),
  signup_country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/),
  signup_cities: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(60)
        .regex(/^[^\p{Cc}]+$/u),
    )
    .min(1)
    .max(40)
    .refine(
      (cities) =>
        new Set(cities.map((city) => city.toLowerCase())).size ===
        cities.length,
    ),
  manual_product_review: z.boolean(),
  application_fee_minor: z.number().int().min(0).max(1000000),
  monthly_fee_minor: z.number().int().min(0).max(1000000),
});

export async function readPilotOperatingPolicy(db, lock = false) {
  const {
    rows: [policy],
  } = await db.query(
    `select ${fields} from shopsure.pilot_operating_policy where singleton${lock ? " for share" : ""}`,
  );
  if (!policy) throw new HttpError(503, "pilot_policy_unavailable");
  return policy;
}

export function registerPilotOperatingPolicy(
  app,
  { pool, identity, json, staffOrigin },
) {
  const path = "/api/admin/pilot-operating-policy";
  async function admin(c) {
    if (staffOrigin(c) !== "operator")
      throw new HttpError(403, "access_denied");
    return identity(c, ["admin"]);
  }
  app.get(path, async (c) => {
    await admin(c);
    return c.json(await readPilotOperatingPolicy(pool));
  });
  app.post(path, async (c) => {
    const actor = await admin(c);
    const next = await json(c, input);
    return c.json(
      await transaction(pool, async (db) => {
        const access = await db.query(
          "select 1 from shopsure.memberships where user_id=$1 and role='admin' for share",
          [actor.userId],
        );
        if (!access.rowCount) throw new HttpError(403, "access_denied");
        const {
          rows: [saved],
        } = await db.query(
          `update shopsure.pilot_operating_policy set revision=$2,signup_country=$3,signup_cities=$4,
           manual_product_review=$5,application_fee_minor=$6, monthly_fee_minor=$7
           where singleton and revision=$1 returning ${fields}`,
          [
            next.revision,
            randomUUID(),
            next.signup_country,
            next.signup_cities,
            next.manual_product_review,
            next.application_fee_minor,
            next.monthly_fee_minor,
          ],
        );
        if (!saved) throw new HttpError(409, "pilot_policy_changed");
        await audit(
          db,
          actor.userId,
          "pilot_operating_policy_updated",
          saved.revision,
        );
        return saved;
      }),
    );
  });
}
