import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import {
  automaticRate,
  convertMinor,
  movementExceeds,
} from "../../../packages/core/domain/exchange-rate.js";
import { audit } from "./commerce.js";
import { transaction } from "./db.js";
import { HttpError } from "./identity.js";
import {
  fetchRbzDatedPublication,
  fetchRbzPublication,
  publicationDay,
  rbzHomeUrl,
  rbzUrl,
} from "./rbz-source.js";

const settingsTable = "shopsure.exchange_rate_settings";
const versionsTable = "shopsure.exchange_rate_versions";
const holidays2026 = new Set(
  "01-01 02-21 04-03 04-04 04-05 04-06 04-18 05-01 05-25 08-10 08-11 09-15 12-22 12-25 12-26"
    .split(" ")
    .map((day) => "2026-" + day),
);

export function publicationFresh(date, days, now, holidays = []) {
  const today = publicationDay(now);
  if (!date || date > today) return false;
  const cursor = new Date(date);
  let missed = 0;
  while (true) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = cursor.toISOString().slice(0, 10);
    if (day > today) return true;
    if (
      cursor.getUTCDay() % 6 &&
      !holidays2026.has(day) &&
      !holidays.includes(day) &&
      ++missed > days
    )
      return false;
  }
}

const decimalPercent = z.string().regex(/^(?:0|[1-9]\d{0,2})(?:\.\d{1,2})?$/);
const fields = {
  expectedRevision: z.string().regex(/^(?:0|[1-9]\d{0,18})$/),
  premiumPercent: decimalPercent.refine((value) => Number(value) <= 500),
  freshnessDays: z.number().int().min(0).max(5),
  anomalyPercent: decimalPercent.refine(
    (value) => Number(value) >= 0.01 && Number(value) <= 100,
  ),
};
export const fxPolicy = z.discriminatedUnion("mode", [
  z.strictObject({ ...fields, mode: z.literal("automatic") }),
  z.strictObject({
    ...fields,
    mode: z.literal("manual"),
    manualRate: z
      .string()
      .regex(/^(?:0|[1-9]\d{0,6})(?:\.\d{1,8})?$/)
      .refine((value) => /[1-9]/.test(value) && Number(value) <= 9999999),
    overrideReason: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .regex(/^[^\p{Cc}]+$/u),
  }),
]);
export const fxReview = z.strictObject({
  expectedRevision: fields.expectedRevision,
});

async function readSettings(db, lock) {
  if (lock)
    await db.query("select singleton from " + settingsTable + " for " + lock);
  const {
    rows: [settings],
  } = await db.query(
    "select s.*, s.publication_date::text, s.pending_date::text, v.effective_rate, v.effective_at " +
      "from " +
      settingsTable +
      " s left join " +
      versionsTable +
      " v on v.id=s.active_version",
  );
  return settings;
}

function publicRate(settings, now, holidays) {
  const sourceFresh = publicationFresh(
    settings?.publication_date,
    settings?.freshness_days,
    now,
    holidays,
  );
  return {
    baseCurrency: "USD",
    displayCurrency: "ZWG",
    effectiveRate: settings?.effective_rate ?? null,
    rateVersion: settings?.active_version ?? null,
    effectiveAt: settings?.effective_at ?? null,
    availability: !settings?.active_version
      ? "unavailable"
      : sourceFresh
        ? "available"
        : "stale",
    sourceFresh,
    paymentAvailable: false,
  };
}

export async function getExchangeRate(db, enabled, now, holidays, lock) {
  return publicRate(
    enabled ? await readSettings(db, lock) : null,
    now(),
    holidays,
  );
}

export async function getExchangeSettings(pool, now, holidays) {
  const {
    rows: [{ settings, history }],
  } = await pool.query(
    "select (select to_jsonb(s) || jsonb_build_object(" +
      "'revision',s.revision::text,'rbz_mid',s.rbz_mid::text,'manual_rate',s.manual_rate::text," +
      "'premium_percent',s.premium_percent::text,'anomaly_percent',s.anomaly_percent::text,'pending_mid',s.pending_mid::text," +
      "'effective_rate',v.effective_rate::text,'effective_at',v.effective_at) " +
      "from " +
      settingsTable +
      " s left join " +
      versionsTable +
      " v on v.id=s.active_version) as settings, " +
      "(select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('effective_rate',v.effective_rate::text," +
      "'rbz_mid',v.rbz_mid::text,'premium_percent',v.premium_percent::text) order by effective_at desc,id desc),'[]') " +
      "from (select * from " +
      versionsTable +
      " order by effective_at desc,id desc limit 30) v) as history",
  );
  delete settings.attempt_id;
  delete settings.singleton;
  return { settings, history, rate: publicRate(settings, now(), holidays) };
}

export async function readExchangeHealth(pool, rate) {
  try {
    const {
      rows: [health],
    } = await pool.query(
      "select sync_status, sync_error, last_attempt_at, last_success_at, publication_date::text from " +
        settingsTable,
    );
    const active = await rate();
    return {
      ...health,
      availability: active.availability,
      rateVersion: active.rateVersion,
    };
  } catch {
    return {
      sync_status: "error",
      sync_error: "exchange_database_unavailable",
    };
  }
}

async function requireSuperadmin(db, actor) {
  const result = await db.query(
    "select 1 from shopsure.memberships where user_id=$1 and role='superadmin' for share",
    [actor],
  );
  if (!result.rowCount) throw new HttpError(403, "access_denied");
}

function checkRevision(settings, expectedRevision) {
  if (settings.revision !== expectedRevision)
    throw new HttpError(409, "exchange_revision_changed");
}

async function activate(db, settings, rate, actor) {
  if (!rate || rate === settings.effective_rate) return;
  const id = randomUUID();
  await db.query(
    "insert into " +
      versionsTable +
      "(id,effective_rate,mode,rbz_mid,publication_date,source_url,premium_percent,override_reason,actor_id) " +
      "values($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    [
      id,
      rate,
      settings.mode,
      settings.rbz_mid,
      settings.publication_date,
      settings.source_url,
      settings.premium_percent,
      settings.mode === "manual" ? settings.override_reason : null,
      actor,
    ],
  );
  await db.query("update " + settingsTable + " set active_version=$1", [id]);
  await audit(db, actor, "exchange_rate_activated", id);
}

function proposedRate(settings, input) {
  if (input.mode === "manual") {
    const [whole, fraction = ""] = input.manualRate.split(".");
    return whole + "." + fraction.padEnd(8, "0");
  }
  if (!settings.rbz_mid)
    throw new HttpError(409, "exchange_source_unavailable");
  return automaticRate(settings.rbz_mid, input.premiumPercent);
}

export async function previewExchangePolicy(pool, input) {
  const settings = await readSettings(pool);
  checkRevision(settings, input.expectedRevision);
  const effectiveRate = proposedRate(settings, input);
  return { effectiveRate, exampleZwgMinor: convertMinor(100, effectiveRate) };
}

export async function saveExchangePolicy(pool, actor, input) {
  await transaction(pool, async (db) => {
    await requireSuperadmin(db, actor);
    const previous = await readSettings(db, "update");
    checkRevision(previous, input.expectedRevision);
    const nextRate = proposedRate(previous, input);
    await db.query(
      "update " +
        settingsTable +
        " set revision=revision+1, mode=$1, premium_percent=$2, " +
        "manual_rate=$3, override_reason=$4, actor_id=$5, freshness_days=$6, anomaly_percent=$7",
      [
        input.mode,
        input.premiumPercent,
        input.manualRate ?? null,
        input.overrideReason ?? null,
        actor,
        input.freshnessDays,
        input.anomalyPercent,
      ],
    );
    const settings = await readSettings(db);
    if (settings.mode !== previous.mode) settings.effective_rate = null;
    await activate(db, settings, nextRate, actor);
    await audit(
      db,
      actor,
      previous.mode === input.mode
        ? "exchange_policy_updated"
        : "exchange_mode_" + input.mode,
      "exchange-rate-policy/" + settings.revision,
    );
  });
}

async function acceptPublication(db, settings, publication, actor) {
  await db.query(
    "update " +
      settingsTable +
      " set rbz_mid=$1, publication_date=$2, source_url=$3," +
      " pending_mid=null, pending_date=null, pending_source_url=null, revision=revision+1, sync_status='ok', sync_error=null",
    [publication.mid, publication.date, publication.url],
  );
  if (settings.mode === "automatic") {
    await activate(
      db,
      await readSettings(db),
      automaticRate(publication.mid, settings.premium_percent),
      actor,
    );
  }
}

export function reviewExchangePublication(
  pool,
  actor,
  { expectedRevision },
  now,
  holidays,
) {
  return transaction(pool, async (db) => {
    await requireSuperadmin(db, actor);
    const settings = await readSettings(db, "update");
    checkRevision(settings, expectedRevision);
    if (!settings.pending_mid)
      throw new HttpError(409, "exchange_no_review_pending");
    if (
      !publicationFresh(
        settings.pending_date,
        settings.freshness_days,
        now(),
        holidays,
      )
    )
      throw new HttpError(409, "exchange_publication_stale");
    await acceptPublication(
      db,
      settings,
      {
        mid: settings.pending_mid,
        date: settings.pending_date,
        url: settings.pending_source_url ?? rbzUrl,
      },
      actor,
    );
    await audit(
      db,
      actor,
      "exchange_publication_approved",
      settings.pending_date,
    );
  });
}

export async function synchronizeExchangeRate(
  pool,
  { actor = null, fetcher, now, holidays, interval = 60, log = console.log },
) {
  const attempt = randomUUID();
  const claimed = await transaction(pool, async (db) => {
    if (actor) await requireSuperadmin(db, actor);
    const result = await db.query(
      "update " +
        settingsTable +
        " set last_attempt_at=clock_timestamp(), attempt_id=$1, sync_status='fetching' " +
        "where last_attempt_at is null or last_attempt_at <= clock_timestamp() - ($2::int * interval '1 minute') " +
        "returning publication_date::text, pending_date::text, freshness_days",
      [attempt, actor ? 1 : interval],
    );
    return result.rows[0];
  });
  if (!claimed) return false;
  const knownDate = claimed.pending_date ?? claimed.publication_date;

  let publication;
  for (const [url, backoff] of [
    [rbzUrl, 0],
    [rbzHomeUrl, 250],
    [rbzUrl, 750],
  ]) {
    if (backoff) await delay(backoff);
    try {
      const observedAt = now();
      const candidate = await fetchRbzPublication(fetcher, observedAt, url);
      if (
        !publication ||
        candidate.date > publication.date ||
        (candidate.date === publication.date &&
          candidate.url === rbzUrl &&
          publication.url !== rbzUrl)
      )
        publication = candidate;

      // Keep the best valid publication if the other source is also behind or unavailable.
      if (
        (!knownDate || publication.date >= knownDate) &&
        publicationFresh(
          publication.date,
          claimed.freshness_days,
          observedAt,
          holidays,
        ) &&
        (url === rbzHomeUrl || publication.date === publicationDay(observedAt))
      )
        break;
    } catch {
      // Avoid persisting remote HTML, exceptions, or network details.
    }
  }

  const observedAt = now();
  if (!publication || publication.date < publicationDay(observedAt)) {
    try {
      const dated = await fetchRbzDatedPublication(
        fetcher ?? fetch,
        observedAt,
        {
          after: publication?.date,
          notBefore: knownDate ?? undefined,
        },
      );
      if (dated) publication = dated;
    } catch {
      // Keep the best validated HTML result when the dated publication is unavailable.
    }
  }

  const outcome = await transaction(pool, async (db) => {
    const settings = await readSettings(db, "update");
    if (settings.attempt_id !== attempt) return null;
    const newest = settings.pending_date ?? settings.publication_date;
    if (!publication || (newest && publication.date < newest)) {
      const reason = publication
        ? "publication_regression"
        : "source_fetch_or_validation_failed";
      await db.query(
        "update " +
          settingsTable +
          " set sync_status='error', sync_error=$1, attempt_id=null",
        [reason],
      );
      return reason;
    }
    const { mid, date } = publication;
    const sameDay = date === settings.publication_date;
    const changed =
      settings.rbz_mid && movementExceeds(settings.rbz_mid, mid, "0");
    const anomalous =
      changed &&
      (sameDay ||
        movementExceeds(settings.rbz_mid, mid, settings.anomaly_percent));
    if (anomalous) {
      const samePending =
        date === settings.pending_date &&
        !movementExceeds(settings.pending_mid, mid, "0");
      const pendingSource = samePending
        ? (settings.pending_source_url ?? rbzUrl)
        : publication.url;
      await db.query(
        "update " +
          settingsTable +
          " set pending_mid=$1, pending_date=$2, pending_source_url=$3, sync_status='review', sync_error=null, " +
          "revision=revision+$4 where singleton",
        [mid, date, pendingSource, samePending ? 0 : 1],
      );
    } else if (!sameDay || settings.pending_date) {
      await acceptPublication(db, settings, publication, null);
    } else {
      await db.query(
        "update " + settingsTable + " set sync_status='ok', sync_error=null",
      );
    }
    await db.query(
      "update " +
        settingsTable +
        " set last_success_at=clock_timestamp(), attempt_id=null",
    );
    return anomalous ? "review" : null;
  });
  if (outcome) log(JSON.stringify({ event: "exchange_rate_sync", outcome }));
  return true;
}
