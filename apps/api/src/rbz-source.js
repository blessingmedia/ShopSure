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
  return { date: selected.date, mid, url: rbzUrl };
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
  if (
    !response.ok ||
    !/^text\/html(?:\s*;|$)/i.test(
      response.headers.get("content-type") ?? "",
    ) ||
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
  return { ...parseRbzHtml(Buffer.concat(chunks).toString("utf8"), now), url };
}
