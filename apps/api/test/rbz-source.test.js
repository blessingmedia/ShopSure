import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  fetchRbzDatedPublication,
  fetchRbzPublication,
  parseRbzHtml,
  parseRbzPdfText,
  rbzUrl,
  rbzHomeUrl,
} from "../src/rbz-source.js";

const fixture = readFileSync(
  new URL("./fixtures/rbz-2026-11-27.html", import.meta.url),
  "utf8",
);
const now = new Date("2026-11-29T12:00:00Z");
const expected = { date: "2026-11-27", mid: "26.3806", url: rbzUrl };

test("reads the newest explicitly dated interbank USD/ZWG AVG", () => {
  const old = fixture
    .replace(">27</span>", ">26</span>")
    .replace("26.3806", "26.5013");
  assert.deepEqual(parseRbzHtml(old + fixture, now), expected);
  assert.deepEqual(parseRbzHtml(fixture + fixture, now), expected);
  assert.throws(() =>
    parseRbzHtml(fixture.replace("26.3806", "26.3807") + fixture, now),
  );
  assert.throws(() =>
    parseRbzHtml(old + fixture.replace("26.3806", "garbled"), now),
  );
});

test("rejects invalid, future, inverse, ambiguous and non-HTML data", () => {
  for (const html of [
    fixture.replace("-11-2026", "-11-0000"),
    fixture.replace(">27</span>", ">31</span>"),
    fixture.replace(">27</span>", ">30</span>"),
    fixture.replace("USD/ZWG", "ZWG/USD"),
    fixture.replace("AVG", "BID"),
    fixture.replace("26.3806", "2.63806e1"),
    fixture.replace("26.3806", "0"),
    fixture.replace("26.3806", "99.99"),
    fixture.replace("26.3806", "NaN"),
    "<script>" + fixture + "</script>",
    "%PDF-1.4 USD 26.3806",
    "CURRENCY,BID,ASK,AVG\nUSD/ZWG,25.7211,27.0401,26.3806",
  ])
    assert.throws(() => parseRbzHtml(html, now));
});

test("requests only the fixed HTTPS endpoint and bounds its response", async () => {
  assert.deepEqual(
    await fetchRbzPublication(async (url, init) => {
      assert.equal(url, rbzUrl);
      assert.equal(init.redirect, "error");
      assert.ok(init.signal);
      return new Response(fixture, {
        headers: { "Content-Type": "text/html" },
      });
    }, now),
    expected,
  );
  for (const response of [
    new Response("", {
      status: 302,
      headers: { Location: "https://example.net" },
    }),
    new Response(fixture, { headers: { "Content-Type": "application/pdf" } }),
    new Response("x".repeat(600000), {
      headers: { "Content-Type": "text/html" },
    }),
  ])
    await assert.rejects(fetchRbzPublication(async () => response, now));
});

test("uses the same strict parser and tracks the official homepage source", async () => {
  const home = "https://www.rbz.co.zw/";
  assert.equal(rbzHomeUrl, home);
  assert.deepEqual(
    await fetchRbzPublication(
      async (url, init) => {
        assert.equal(url, home);
        assert.equal(init.redirect, "error");
        assert.ok(init.signal);
        return new Response(fixture, {
          headers: { "Content-Type": "text/html" },
        });
      },
      now,
      home,
    ),
    { ...expected, url: home },
  );
  await assert.rejects(
    fetchRbzPublication(
      () => assert.fail("Unexpected fetch"),
      now,
      home + "other",
    ),
    /rbz_source/,
  );
});

const datedNow = new Date("2026-12-16T08:00:00Z");
const layout = [
  "CURRENCY  INDICES   BID   ASK   MID RATE   BID RATE   ASK RATE   MID RATE",
  "                                            ZWG        ZWG        ZWG",
  "                           INTERBANK RATE",
  "USD                 1     1     1.0000     25.8672    26.9230    26.3951",
  "ZAR                17     17    17.0000     0.6557     0.6827     0.6692",
  "Wednesday, 16 December 2026",
].join("\n");
const datedUrl =
  "https://www.rbz.co.zw/documents/Exchange_Rates/2026/December/RATES_16_DECEMBER_2026.pdf";
const pdf = () =>
  new Response("%PDF-1.4 fixture", {
    headers: { "Content-Type": "application/pdf" },
  });

test("validates the dated publication's USD base and ZiG interbank columns", () => {
  assert.deepEqual(parseRbzPdfText(layout, "2026-12-16"), {
    date: "2026-12-16",
    mid: "26.3951",
    url: datedUrl,
  });
  for (const invalid of [
    layout.replace("16 December", "15 December"),
    layout.replace("ZWG", "USD"),
    layout.replace("1.0000", "2.0000"),
    layout.replace("26.3951", "26.9500"),
    layout.replace("26.3951", "26.4000"),
    layout.replace(
      /USD[^\n]+\n([^\n]+)/,
      "$1\nUSD 1 1 1.0000 25.8672 26.9230 26.3951",
    ),
    layout.replace("26.3951", "NaN"),
    layout + "\nUSD 1 1 1.0000 25.8672 26.9230 26.3951",
  ]) {
    assert.throws(() => parseRbzPdfText(invalid, "2026-12-16"));
  }
});

test("downloads only the fixed dated PDF and advances to a previous date only on 404", async () => {
  const calls = [];
  const publication = await fetchRbzDatedPublication(
    async (url, init) => {
      assert.equal(init.redirect, "error");
      assert.equal(init.headers.Accept, "application/pdf");
      assert.ok(init.signal);
      calls.push(url);
      return calls.length === 1 ? new Response(null, { status: 404 }) : pdf();
    },
    datedNow,
    {
      extract: async (bytes) => {
        assert.equal(bytes.toString(), "%PDF-1.4 fixture");
        return layout
          .replace("Wednesday, 16", "Tuesday, 15")
          .replace("25.8672", "25.8851")
          .replace("26.9230", "26.9417")
          .replace("26.3951", "26.4134");
      },
    },
  );
  assert.deepEqual(calls, [
    datedUrl,
    datedUrl.replace("16_DECEMBER", "15_DECEMBER"),
  ]);
  assert.equal(publication.mid, "26.4134");

  calls.length = 0;
  const absent = await fetchRbzDatedPublication(
    async (url) => {
      calls.push(url);
      return new Response(null, { status: 404 });
    },
    new Date("2027-02-01T12:00:00Z"),
    { after: "2027-01-28" },
  );
  assert.equal(absent, null);
  assert.deepEqual(calls, [
    "https://www.rbz.co.zw/documents/Exchange_Rates/2027/February/RATES_1_FEBRUARY_2027.pdf",
    "https://www.rbz.co.zw/documents/Exchange_Rates/2027/January/RATES_29_JANUARY_2027.pdf",
  ]);
  assert.equal(
    await fetchRbzDatedPublication(
      () => assert.fail("dated fallback cannot replace the same date"),
      datedNow,
      { after: "2026-12-16" },
    ),
    null,
  );
});

test("revalidates the stored publication date but never falls behind it", async () => {
  const calls = [];
  const options = {
    after: "2026-12-15",
    notBefore: "2026-12-16",
    extract: async () => layout,
  };
  const publication = await fetchRbzDatedPublication(
    async (url) => {
      calls.push(url);
      return pdf();
    },
    datedNow,
    options,
  );
  assert.equal(publication.mid, "26.3951");
  assert.deepEqual(calls, [datedUrl]);

  calls.length = 0;
  const absent = await fetchRbzDatedPublication(
    async (url) => {
      calls.push(url);
      return new Response(null, { status: 404 });
    },
    datedNow,
    { notBefore: "2026-12-16" },
  );
  assert.equal(absent, null);
  assert.deepEqual(calls, [datedUrl]);
});

test("rejects redirects, wrong content, oversized documents and invalid extraction", async () => {
  for (const response of [
    new Response(null, {
      status: 302,
      headers: { Location: "https://example.net" },
    }),
    new Response("<html>challenge</html>"),
    new Response("fake", { headers: { "Content-Type": "application/pdf" } }),
    new Response("%PDF-" + "x".repeat(512 * 1024), {
      headers: { "Content-Type": "application/pdf" },
    }),
  ]) {
    await assert.rejects(
      fetchRbzDatedPublication(async () => response, datedNow, {
        extract: () =>
          assert.fail("invalid response cannot reach PDF extraction"),
      }),
    );
  }
  let attempts = 0;
  await assert.rejects(
    fetchRbzDatedPublication(
      async () => {
        attempts += 1;
        return pdf();
      },
      datedNow,
      { extract: async () => "unrecognizable layout" },
    ),
    /rbz_date/,
  );
  assert.equal(attempts, 1);
});
