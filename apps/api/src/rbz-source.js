import { execFile } from "node:child_process";

export const rbzUrl = "https://www.rbz.co.zw/index.php/13-daily-exchange-rates";
export const rbzHomeUrl = "https://www.rbz.co.zw/";
const maxBytes = 512 * 1024;
const harareDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Harare",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function validDate(value) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function publicationDay(now = new Date()) {
  return harareDate.format(now);
}

function text(html) {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;|&#160;|\u00a0/gi, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function midUnits(value) {
  if (!/^(?:0|[1-9]\d{0,5})(?:\.\d{1,4})?$/.test(value)) return 0n;
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(4, "0"));
}

export function parseRbzHtml(html, now = new Date()) {
  if (Buffer.byteLength(html) > maxBytes) throw new Error("rbz_size");
  const cleaned = html.replace(
    /<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    "",
  );
  const candidates = [];
  for (const table of cleaned.matchAll(
    /<table\b[^>]*>((?:(?!<table\b)[\s\S])*?)<\/table\s*>/gi,
  )) {
    const rows = Array.from(
      table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi),
      ([, row]) =>
        Array.from(
          row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi),
          ([, cell]) => text(cell),
        ),
    );
    const heading = rows.find((row) =>
      row.some((cell) => /^EXCHANGE RATES /i.test(cell)),
    );
    if (!heading || !rows.some((row) => row.includes("INTERBANK RATES")))
      continue;
    const dateMatch = heading
      .find((cell) => /^EXCHANGE RATES /i.test(cell))
      .match(/^EXCHANGE RATES (\d{2})-(\d{2})-(\d{4})$/i);
    if (!dateMatch) throw new Error("rbz_date");
    const [, day, month, year] = dateMatch;
    const date = [year, month, day].join("-");
    if (!validDate(date) || date > publicationDay(now))
      throw new Error("rbz_date");
    const header = rows.findIndex(
      (row) => row.join("|") === "CURRENCY|BID|ASK|AVG",
    );
    const usd = rows.slice(header + 1).filter((row) => row[0] === "USD/ZWG");
    candidates.push({
      date,
      row: header >= 0 && usd.length === 1 ? usd[0] : null,
    });
  }
  candidates.sort((a, b) => b.date.localeCompare(a.date));
  const selected = candidates[0];
  if (
    !selected ||
    (candidates[1]?.date === selected.date &&
      candidates.some(
        (entry) =>
          entry.date === selected.date &&
          JSON.stringify(entry.row) !== JSON.stringify(selected.row),
      ))
  )
    throw new Error("rbz_table");

  if (selected.row?.length !== 4) throw new Error("rbz_table");
  const [, bid, ask, mid] = selected.row;
  return { date: selected.date, mid: validatedMid(bid, ask, mid), url: rbzUrl };
}

function validatedMid(bid, ask, mid) {
  const [low, high, average] = [bid, ask, mid].map(midUnits);
  if (
    average < 1000n ||
    average > 1000000000n ||
    !low ||
    low > average ||
    average > high
  ) {
    throw new Error("rbz_rate");
  }
  return mid;
}

export async function fetchRbzPublication(
  fetcher = fetch,
  now = new Date(),
  url = rbzUrl,
) {
  if (url !== rbzUrl && url !== rbzHomeUrl) throw new Error("rbz_source");
  // The two fixed HTTPS sources never follow redirects.
  const response = await fetcher(url, {
    redirect: "error",
    signal: AbortSignal.timeout(3500),
    headers: { Accept: "text/html" },
  });
  const bytes = await readPublicationBody(response, /^text\/html(?:\s*;|$)/i);
  return { ...parseRbzHtml(bytes.toString("utf8"), now), url };
}

async function readPublicationBody(response, contentType) {
  if (
    !response.ok ||
    !contentType.test(response.headers.get("content-type") ?? "") ||
    Number(response.headers.get("content-length")) > maxBytes ||
    !response.body
  ) {
    await response.body?.cancel();
    throw new Error("rbz_response");
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw new Error("rbz_size");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
const pdfOrigin = "https://www.rbz.co.zw/documents/Exchange_Rates";

function datedPdfUrl(date) {
  const [year, month, day] = date.split("-");
  const monthName = months[Number(month) - 1];
  return `${pdfOrigin}/${year}/${monthName}/RATES_${Number(day)}_${monthName.toUpperCase()}_${year}.pdf`;
}

export function parseRbzPdfText(layout, date) {
  if (!validDate(date)) throw new Error("rbz_date");
  const lines = layout
    .replace(/[\t ]+/g, " ")
    .split(/\r?\n/)
    .map((line) => line.trim());
  const dates = lines
    .map((line) =>
      line.match(
        /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s+(\d{1,2}) ([A-Za-z]+) (\d{4})$/i,
      ),
    )
    .filter(Boolean);
  const [year, month, day] = date.split("-");
  if (
    dates.length !== 1 ||
    Number(dates[0][1]) !== Number(day) ||
    dates[0][2].toLowerCase() !== months[Number(month) - 1]?.toLowerCase() ||
    dates[0][3] !== year
  )
    throw new Error("rbz_date");

  const section = lines.findIndex((line) => line === "INTERBANK RATE");
  if (
    section < 0 ||
    lines.lastIndexOf("INTERBANK RATE") !== section ||
    !/(?:^| )CURRENCY INDICES BID ASK MID RATE BID RATE ASK RATE MID RATE ZWG ZWG ZWG$/.test(
      lines.slice(0, section).filter(Boolean).join(" "),
    )
  )
    throw new Error("rbz_table");
  const data = lines.slice(section + 1).filter(Boolean);
  const cells = data[0]?.split(" ") ?? [];
  if (
    cells[0] !== "USD" ||
    data.slice(1).some((line) => /^USD(?: |$)/.test(line))
  )
    throw new Error("rbz_table");
  if (
    cells.length !== 7 ||
    !cells.slice(1, 4).every((cell) => midUnits(cell) === 10000n)
  )
    throw new Error("rbz_table");
  const [bid, ask, mid] = cells.slice(4);
  validatedMid(bid, ask, mid);
  const midpointError = 2n * midUnits(mid) - midUnits(bid) - midUnits(ask);
  // Allow one unit in the official four-decimal publication precision.
  if (midpointError < -2n || midpointError > 2n) throw new Error("rbz_rate");
  return { date, mid, url: datedPdfUrl(date) };
}

async function extractFirstPage(bytes) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      "pdftotext",
      ["-f", "1", "-l", "1", "-layout", "-nopgbrk", "-enc", "UTF-8", "-", "-"],
      {
        timeout: 1000,
        killSignal: "SIGKILL",
        maxBuffer: 64 * 1024,
        windowsHide: true,
      },
      (error, output) => (error ? reject(error) : resolve(output)),
    );
    child.stdin.on("error", reject);
    child.stdin.end(bytes);
  });
}

export async function fetchRbzDatedPublication(
  fetcher,
  now,
  { after = "", notBefore = "", extract = extractFirstPage } = {},
) {
  const cursor = new Date(publicationDay(now));
  const signal = AbortSignal.timeout(5000);
  let attempts = 0;
  for (let age = 0; age <= 4 && attempts < 2; age += 1) {
    const date = cursor.toISOString().slice(0, 10);
    const weekday = cursor.getUTCDay();
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (date <= after || date < notBefore) break;
    if (weekday === 0 || weekday === 6) continue;
    attempts += 1;
    const response = await fetcher(datedPdfUrl(date), {
      redirect: "error",
      signal,
      headers: { Accept: "application/pdf" },
    });
    if (response.status === 404) {
      await response.body?.cancel();
      continue;
    }
    const bytes = await readPublicationBody(
      response,
      /^application\/pdf(?:\s*;|$)/i,
    );
    if (!bytes.subarray(0, 5).equals(Buffer.from("%PDF-")))
      throw new Error("rbz_response");
    return parseRbzPdfText(await extract(bytes), date);
  }
  return null;
}
