import { randomUUID } from "node:crypto";
import { z } from "zod";
import { audit } from "./commerce.js";
import { HttpError } from "./identity.js";
import { staffTransaction } from "./pilot-fulfilment.js";

const amount = z.number().int().min(0).max(1000000);
export const collectionCity = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^\p{Cc}]+$/u);
const changeBase = { expected_revision: z.uuid() };
const rateChange = z.discriminatedUnion("type", [
  z.strictObject({
    ...changeBase,
    type: z.literal("tariff"),
    per_km_milli_minor: amount,
    base_minor: amount,
    minimum_minor: amount,
  }),
  z.strictObject({
    ...changeBase,
    type: z.literal("destination"),
    centre_id: z.uuid(),
    city: collectionCity.nullable(),
    fixed_minor: amount.nullable(),
  }),
  z.strictObject({
    ...changeBase,
    type: z.literal("route"),
    centre_id: z.uuid(),
    origin_id: z.uuid(),
    distance_m: z.number().int().min(1).max(5000000).nullable(),
  }),
]);

// A missing tariff or route makes distance pricing unavailable. A fixed
// override includes a genuine zero tariff. A local collection uses zero km.
const collectionOptions = `select centre.id,centre.name,d.city,quote.shipping_minor,
  case when d.fixed_minor is null then coalesce(route.distance_m, 0) end as distance_m
from shopsure.pilot_collection_destinations d
join shopsure.pickup_sites centre on centre.id=d.centre_id and centre.pilot_open
join shopsure.pickup_sites origin on origin.id=$1 and origin.pilot_open
cross join shopsure.pilot_collection_tariff t
left join shopsure.pilot_collection_routes route
  on route.origin_id=origin.id and route.destination_id=centre.id
cross join lateral (
  select coalesce(d.fixed_minor, greatest(t.minimum_minor,
    t.base_minor + round(coalesce(route.distance_m, 0)::numeric * t.per_km_milli_minor / 1000000)::int)
  ) as shipping_minor
) quote
where t.singleton and quote.shipping_minor <= 1000000 and (d.fixed_minor is not null or
  (t.per_km_milli_minor is not null and (centre.id=origin.id or route.distance_m is not null)))`;

export async function listPilotCollectionCities(db, originCentreId) {
  const { rows } = await db.query(
    `select min(city) as city from (${collectionOptions}) options
     group by lower(city) order by lower(city) limit 100`,
    [originCentreId],
  );
  return rows.map(({ city }) => city);
}

export async function listPilotCollectionOptions(db, originCentreId, city) {
  const { rows } = await db.query(
    `${collectionOptions} and lower(d.city)=lower($2)
     order by centre.name,centre.id limit 100`,
    [originCentreId, city],
  );
  return rows;
}

export async function readPilotCollectionOption(
  db,
  originCentreId,
  city,
  destinationCentreId,
  lock = false,
) {
  if (lock) {
    // Overseen tariff and route changes take an exclusive lock here.
    // Checkout confirmations can hold shared locks concurrently.
    await db.query(
      "select revision from shopsure.pilot_collection_tariff where singleton for share",
    );
  }
  const { rows } = await db.query(
    `${collectionOptions} and lower(d.city)=lower($2) and centre.id=$3
     ${lock ? "for share of centre, origin" : ""}`,
    [originCentreId, city, destinationCentreId],
  );
  return rows[0] ?? null;
}

async function readTariff(db, lock = "share") {
  const { rows } = await db.query(
    `select revision,per_km_milli_minor,base_minor,minimum_minor
     from shopsure.pilot_collection_tariff where singleton ${lock === "update" ? "for update" : "for share"}`,
  );
  if (!rows[0]) throw new HttpError(503, "collection_tariff_unavailable");
  return rows[0];
}

async function readConfiguredCentres(db) {
  const { rows } = await db.query(
    `select s.id,s.name,s.pilot_open as active,d.city,d.fixed_minor
     from shopsure.pickup_sites s
     left join shopsure.pilot_collection_destinations d on d.centre_id=s.id
     order by s.name,s.id limit 100`,
  );
  return rows;
}

async function readCentreRoutes(db, centreId) {
  const { rows } = await db.query(
    `select origin.id as origin_id,origin.name as origin_name,route.distance_m
     from shopsure.pilot_collection_routes route
     join shopsure.pickup_sites origin on origin.id=route.origin_id
     where route.destination_id=$1 order by origin.name,origin.id limit 100`,
    [centreId],
  );
  return rows;
}

async function saveRateChange(db, actor, input) {
  const current = await readTariff(db, "update");
  if (current.revision !== input.expected_revision.toLowerCase())
    throw new HttpError(409, "collection_rates_changed");

  const revision = randomUUID();
  if (input.type === "tariff") {
    await db.query(
      `update shopsure.pilot_collection_tariff
       set revision=$1,per_km_milli_minor=$2,base_minor=$3,minimum_minor=$4 where singleton`,
      [
        revision,
        input.per_km_milli_minor,
        input.base_minor,
        input.minimum_minor,
      ],
    );
  } else {
    const sites =
      input.type === "route"
        ? [input.centre_id, input.origin_id]
        : [input.centre_id];
    if (
      input.type === "route" &&
      input.centre_id.toLowerCase() === input.origin_id.toLowerCase()
    )
      throw new HttpError(400, "collection_same_centre");
    const { rowCount } = await db.query(
      "select id from shopsure.pickup_sites where id=any($1::uuid[]) order by id for key share",
      [sites],
    );
    if (rowCount !== sites.length)
      throw new HttpError(404, "pickup_site_not_found");
    if (input.type === "destination") {
      if (input.city === null) {
        if (input.fixed_minor !== null)
          throw new HttpError(400, "invalid_input");
        await db.query(
          "delete from shopsure.pilot_collection_destinations where centre_id=$1",
          [input.centre_id],
        );
      } else {
        await db.query(
          `insert into shopsure.pilot_collection_destinations (centre_id,city,fixed_minor)
           values ($1,$2,$3) on conflict (centre_id)
           do update set city=excluded.city,fixed_minor=excluded.fixed_minor`,
          [input.centre_id, input.city, input.fixed_minor],
        );
      }
    } else if (input.distance_m === null) {
      await db.query(
        "delete from shopsure.pilot_collection_routes where destination_id=$1 and origin_id=$2",
        [input.centre_id, input.origin_id],
      );
    } else {
      await db.query(
        `insert into shopsure.pilot_collection_routes (destination_id,origin_id,distance_m)
         values ($1,$2,$3) on conflict (destination_id,origin_id)
         do update set distance_m=excluded.distance_m`,
        [input.centre_id, input.origin_id, input.distance_m],
      );
    }
    await db.query(
      "update shopsure.pilot_collection_tariff set revision=$1 where singleton",
      [revision],
    );
  }
  await audit(
    db,
    actor.userId,
    "pilot_collection_rates_updated",
    input.centre_id ?? revision,
  );
  return { revision };
}

export function registerPilotCollectionRates(
  app,
  { pool, identity, json, validated, staffOrigin },
) {
  const path = "/api/admin/pilot-collection-rates";
  function admin(c) {
    c.header("Cache-Control", "private, no-store");
    if (staffOrigin(c) !== "operator")
      throw new HttpError(403, "access_denied");
    return identity(c, ["admin"]);
  }
  app.get(path, async (c) => {
    const actor = await admin(c);
    return c.json(
      await staffTransaction(pool, actor, async (db) => {
        return {
          tariff: await readTariff(db),
          centres: await readConfiguredCentres(db),
        };
      }),
    );
  });
  app.get(path + "/:id", async (c) => {
    const actor = await admin(c);
    const id = validated(z.uuid(), c.req.param("id"));
    return c.json(
      await staffTransaction(pool, actor, async (db) => ({
        routes: await readCentreRoutes(db, id),
      })),
    );
  });
  app.post(path, async (c) => {
    const actor = await admin(c);
    const input = await json(c, rateChange);
    return c.json(
      await staffTransaction(pool, actor, (db) =>
        saveRateChange(db, actor, input),
      ),
    );
  });
}
