import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  fetchRbzPublication,
  parseRbzHtml,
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
