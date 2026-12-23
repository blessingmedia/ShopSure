import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";

export const openStatuses = ["paid", "packed", "ready_for_pickup", "released"];
// Legacy deployments do not yet have the optional Studio promotion column.
export const promotionPercentSql =
  "(to_jsonb(p)->>'pilot_discount_percent')::int";
export const regularPriceSql = "(p.base_minor + p.markup_minor)";
// Round the final unit price once to the nearest cent, half up.
export const discountedPriceSql = (percent) =>
  `((${regularPriceSql} * (100 - ${percent}) + 50) / 100)`;
export const customerPriceMinorSql = `coalesce(${discountedPriceSql(promotionPercentSql)},${regularPriceSql})`;
export const promotionFields = `${promotionPercentSql} as discount_percent,
  case when ${promotionPercentSql} is not null then ${regularPriceSql} end as previous_minor`;
const publicOrder = "id, status, total_minor, created_at";

export async function catalogue(
  pool,
  {
    limit = 100,
    after = null,
    query = "",
    id = null,
    variantLimit = null,
    includeDetails = false,
    includeCategory = false,
    category = null,
  } = {},
) {
  const { rows } = await pool.query(
    `
    with page as materialized (
      select p.id, p.name, p.requires_size, p.image_key, ${customerPriceMinorSql} as price_minor, ${promotionFields}
        ${includeDetails || includeCategory || category ? ", p.pilot_category as category, to_jsonb(p)->>'pilot_subcategory' as subcategory" : ""}
        ${includeDetails ? ", p.pilot_description as description" : ""}
        ${id ? ", p.size_guide" : ""}
      from shopsure.products p
      where p.active
        and ($1::uuid is null or p.id > $1)
        and ($2::text = '' or strpos(lower(p.name), lower($2)) > 0)
        and ($3::uuid is null or p.id = $3)
        ${category ? "and p.pilot_category = $6" : ""}
        and exists (
          select 1 from shopsure.variants v where v.product_id = p.id
            and ($3::uuid is not null or v.stock > 0)
            and (not p.requires_size or nullif(trim(v.size),'') is not null)
        )
      order by p.id limit $4
    )
    select p.*, options.variants
    from page p cross join lateral (
      select json_agg(jsonb_build_object('id',v.id,'size',v.size,'inStock',v.stock > 0)
        || jsonb_strip_nulls(jsonb_build_object('colour',v.colour))
        || case when $3::uuid is not null then jsonb_build_object('stock',v.stock) else '{}'::jsonb end
        order by v.size,v.colour,v.id) as variants
      from (
        select v.id, v.size, v.stock, to_jsonb(v)->>'colour' as colour
        from shopsure.variants v where v.product_id = p.id
          and (not p.requires_size or nullif(trim(v.size),'') is not null)
        order by case when $5::int is not null then v.stock > 0 end desc, v.size,colour,v.id
        limit $5
      ) v
    ) options
    order by p.id`,
    [after, query, id, limit, variantLimit, ...(category ? [category] : [])],
  );
  return rows.map(({ previous_minor, discount_percent, ...row }) =>
    previous_minor ? { ...row, previous_minor, discount_percent } : row,
  );
}

export async function lockCart(db, customerId) {
  await db.query("select pg_advisory_xact_lock(40817,hashtext($1))", [
    customerId,
  ]);
}

export function customerTransaction(pool, customerId, run) {
  return transaction(pool, async (db) => {
    await db.query("select set_config('shopsure.customer_id', $1, true)", [
      customerId,
    ]);
    return run(db);
  });
}

export async function updateCart(
  pool,
  customerId,
  { variantId, quantity, expectedQuantity },
) {
  await customerTransaction(pool, customerId, async (db) => {
    await lockCart(db, customerId);
    if (expectedQuantity !== undefined) {
      const { rows } = await db.query(
        "select quantity from shopsure.cart_items where customer_id=$1 and variant_id=$2",
        [customerId, variantId],
      );
      if ((rows[0]?.quantity ?? 0) !== expectedQuantity)
        throw new HttpError(409, "cart_quantity_changed");
    }
    if (quantity === 0) {
      await db.query(
        "delete from shopsure.cart_items where customer_id=$1 and variant_id=$2",
        [customerId, variantId],
      );
      return;
    }
    const { rowCount } = await db.query(
      `
      insert into shopsure.cart_items(customer_id,variant_id,quantity)
      select $1,v.id,$3 from shopsure.variants v join shopsure.products p on p.id=v.product_id
      where v.id=$2 and p.active and v.stock >= $3
        and (not p.requires_size or nullif(trim(v.size),'') is not null)
        and (exists(select 1 from shopsure.cart_items where customer_id=$1 and variant_id=$2)
          or (select count(*) from shopsure.cart_items where customer_id=$1) < 20)
      on conflict(customer_id,variant_id) do update set quantity=excluded.quantity`,
      [customerId, variantId, quantity],
    );
    if (!rowCount) throw new HttpError(409, "variant_unavailable_or_cart_full");
  });
}

export async function cart(pool, customerId) {
  return customerTransaction(pool, customerId, async (db) => {
    const { rows } = await db.query(
      `
      select v.id as variant_id,p.image_key,p.name,v.size,to_jsonb(v)->>'colour' as colour,
        c.quantity,${customerPriceMinorSql} as unit_minor,not p.active as withdrawn, v.stock<c.quantity as insufficient
      from shopsure.cart_items c join shopsure.variants v on v.id=c.variant_id
      join shopsure.products p on p.id=v.product_id where c.customer_id=$1 order by v.id`,
      [customerId],
    );
    return rows.map(({ colour, withdrawn, insufficient, ...line }) => ({
      ...(insufficient && { insufficient: true }),
      ...line,
      ...(colour && { colour }),
      ...(withdrawn && { withdrawn: true }),
    }));
  });
}

async function readCheckoutLines(db, customerId, reserve, group) {
  // The client selects a group using a variant already in its own cart.
  // Resolve its retailer here and keep that ID inside the checkout transaction.
  let retailerId = null;
  if (group) {
    const {
      rows: [selected],
    } = await db.query(
      `select p.retailer_id from shopsure.cart_items c
       join shopsure.variants v on v.id=c.variant_id
       join shopsure.products p on p.id=v.product_id
       where c.customer_id=$1 and c.variant_id=$2`,
      [customerId, group],
    );
    if (!selected) throw new HttpError(409, "cart_empty");
    retailerId = selected.retailer_id;
  }
  if (reserve) {
    // Studio and suspension lock the retailer before product rows.
    await db.query(
      `select r.id from shopsure.retailers r where r.id in (
         select p.retailer_id from shopsure.cart_items c
         join shopsure.variants v on v.id=c.variant_id
         join shopsure.products p on p.id=v.product_id where c.customer_id=$1
           and ($2::uuid is null or p.retailer_id=$2)
       ) order by r.id for share`,
      [customerId, retailerId],
    );
  }
  const { rows: lines } = await db.query(
    `select v.id,p.image_key,p.name,v.size,to_jsonb(v)->>'colour' as colour,v.stock,c.quantity,p.active,p.requires_size,p.retailer_id,
        ${customerPriceMinorSql} as unit_minor, r.pickup_site_id, s.name as pickup_name
      from shopsure.cart_items c join shopsure.variants v on v.id=c.variant_id
      join shopsure.products p on p.id=v.product_id
      join shopsure.retailers r on r.id=p.retailer_id
      left join shopsure.pickup_sites s on s.id=r.pickup_site_id
      where c.customer_id=$1 and ($2::uuid is null or p.retailer_id=$2)
      order by v.id ${reserve ? "for update of v for share of p" : ""}`,
    [customerId, retailerId],
  );
  if (!lines.length) throw new HttpError(409, "cart_empty");
  return lines;
}

function checkoutGroupIssue(lines) {
  if (
    lines.some(
      (line) =>
        !line.active ||
        line.stock < line.quantity ||
        (line.requires_size && !line.size?.trim()),
    )
  ) {
    return "variant_unavailable";
  }
  if (lines.some((line) => !line.pickup_site_id))
    return "pickup_site_unavailable";
  return null;
}

function pricedCheckoutGroup(lines) {
  const issue = checkoutGroupIssue(lines);
  if (issue) throw new HttpError(409, issue);
  const first = lines[0];
  return {
    lines,
    retailerId: first.retailer_id,
    origins: [...new Set(lines.map((line) => line.pickup_site_id))].sort(),
    pickup: { id: first.pickup_site_id, name: first.pickup_name },
    subtotal: lines.reduce(
      (sum, line) => sum + line.quantity * line.unit_minor,
      0,
    ),
  };
}

export async function readCheckoutCart(
  db,
  customerId,
  reserve = false,
  group,
  unified = false,
) {
  const lines = await readCheckoutLines(db, customerId, reserve, group);
  if (
    !unified &&
    lines.some((line) => line.retailer_id !== lines[0].retailer_id)
  )
    throw new HttpError(409, "select_one_retailer");

  return pricedCheckoutGroup(lines);
}

function previewItems(lines) {
  return lines.map(
    ({ id, image_key, name, size, colour, quantity, unit_minor }) => ({
      ...(image_key && { image_key }),
      variant_id: id,
      name,
      size,
      ...(colour && { colour }),
      quantity,
      unit_minor,
    }),
  );
}

function checkoutGroupPreview({ lines, pickup, subtotal }, collectionOnly) {
  return {
    currency: "USD",
    subtotal_minor: subtotal,
    pickup_site: pickup,
    ...(collectionOnly && { collection_only: true }),
    items: previewItems(lines),
  };
}

export async function checkoutPreview(
  pool,
  customerId,
  unified = false,
  collectionOnly = false,
) {
  return customerTransaction(pool, customerId, async (db) => {
    return checkoutGroupPreview(
      await readCheckoutCart(db, customerId, false, undefined, unified),
      collectionOnly,
    );
  });
}

export async function checkout(pool, customerId, key) {
  return customerTransaction(pool, customerId, async (db) => {
    await lockCart(db, customerId);
    const prior = await db.query(
      `select ${publicOrder},payment_url from shopsure.orders
      where customer_id=$1 and checkout_key=$2`,
      [customerId, key],
    );
    if (prior.rowCount) return { order: prior.rows[0], created: false };
    const { lines, retailerId, pickup, subtotal } = await readCheckoutCart(
      db,
      customerId,
      true,
    );
    const id = randomUUID();
    const {
      rows: [order],
    } = await db.query(
      `
      insert into shopsure.orders(id,customer_id,retailer_id,checkout_key,status,total_minor,pickup_site_id)
      values($1,$2,$3,$4,'awaiting_payment',$5,$6) returning ${publicOrder},payment_url`,
      [id, customerId, retailerId, key, subtotal, pickup.id],
    );
    for (const line of lines) {
      await db.query(
        "update shopsure.variants set stock=stock-$2 where id=$1",
        [line.id, line.quantity],
      );
      await db.query(
        `insert into shopsure.order_items(order_id,variant_id,name,size,quantity,unit_minor)
        values($1,$2,$3,$4,$5,$6)`,
        [id, line.id, line.name, line.size, line.quantity, line.unit_minor],
      );
    }
    await db.query("delete from shopsure.cart_items where customer_id=$1", [
      customerId,
    ]);
    await audit(db, customerId, "checkout_created", id);
    return { order, created: true };
  });
}

export function audit(db, actor, action, subject) {
  return db.query(
    "insert into shopsure.audit(actor_id,action,subject_id) values($1,$2,$3)",
    [actor, action, subject],
  );
}

const filters = {
  customer: ["customer_id=$1", (identity) => identity.userId],
  retailer: [
    "retailer_id=$1 and status in ('paid','packed','ready_for_pickup','released')",
    (identity) => identity.retailerId,
  ],
  pickup_operator: [
    "pickup_site_id=$1 and status in ('packed','ready_for_pickup','released')",
    (identity) => identity.pickupSiteId ?? null,
  ],
  admin: ["true"],
  superadmin: ["true"],
};

const orderItems = `
  (select json_agg(json_build_object('name',i.name,'size',i.size,'quantity',i.quantity,'unit_minor',i.unit_minor)
    order by i.variant_id) from shopsure.order_items i where i.order_id=o.id) as items`;

export async function listOrders(pool, identity, exposePaymentUrl = false) {
  const [where, value] = filters[identity.role];
  const { rows } = await pool.query(
    `
    select ${publicOrder}, ${orderItems},
      case when $${value ? 2 : 1}::boolean and status='awaiting_payment' then payment_url end as payment_url
    from shopsure.orders o where ${where} order by created_at desc,id desc limit 100`,
    value
      ? [value(identity), exposePaymentUrl && identity.role === "customer"]
      : [false],
  );
  return rows;
}

export async function getCustomerOrder(pool, customerId, orderId) {
  const {
    rows: [order],
  } = await pool.query(
    `select ${publicOrder}, ${orderItems}
    from shopsure.orders o where o.id=$1 and o.customer_id=$2`,
    [orderId, customerId],
  );
  if (!order) throw new HttpError(404, "order_not_found");
  return order;
}

export function pickupCode(secret, orderId) {
  return createHmac("sha256", secret)
    .update(`shopsure-pickup-v1:${orderId}`)
    .digest("hex")
    .slice(0, 16)
    .toUpperCase();
}

const actions = {
  pack: { role: "retailer", from: "paid", to: "packed" },
  ready: { role: "pickup_operator", from: "packed", to: "ready_for_pickup" },
  release: {
    role: "pickup_operator",
    from: "ready_for_pickup",
    to: "released",
  },
};

export async function fulfill(
  pool,
  identity,
  orderId,
  action,
  code,
  secret,
  readShift = null,
) {
  const { role, from, to } = actions[action];
  if (identity.role !== role) throw new HttpError(403, "access_denied");
  return transaction(pool, async (db) => {
    const { rowCount: authorized } = await db.query(
      `select 1 from shopsure.memberships
       where user_id=$1 and role=$2
         and retailer_id is not distinct from $3::uuid
         and pickup_site_id is not distinct from $4::uuid
       for share`,
      [identity.userId, role, identity.retailerId, identity.pickupSiteId],
    );
    if (!authorized) throw new HttpError(403, "access_denied");
    if (
      readShift &&
      role === "pickup_operator" &&
      !(await readShift(db, identity.userId)).on_shift
    )
      throw new HttpError(409, "off_shift");
    const {
      rows: [order],
    } = await db.query(
      `
      select id,status,retailer_id,pickup_site_id from shopsure.orders where id=$1 for update`,
      [orderId],
    );
    if (
      !order ||
      (role === "retailer" && order.retailer_id !== identity.retailerId) ||
      (role === "pickup_operator" &&
        (!identity.pickupSiteId ||
          order.pickup_site_id !== identity.pickupSiteId))
    ) {
      throw new HttpError(404, "order_not_found");
    }
    if (
      action === "release" &&
      !timingSafeEqual(
        Buffer.from(code),
        Buffer.from(pickupCode(secret, orderId)),
      )
    ) {
      throw new HttpError(403, "invalid_pickup_code");
    }
    if (order.status === to) return { id: order.id, status: to };
    if (order.status !== from) throw new HttpError(409, "invalid_order_state");
    await db.query("update shopsure.orders set status=$2 where id=$1", [
      orderId,
      to,
    ]);
    await audit(db, identity.userId, `order_${to}`, orderId);
    return { id: order.id, status: to };
  });
}
