import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { issueChallenge, matchesChallenge, qaMailer } from "./owner-mail.js";
const key = "x".repeat(32);
const ctx = {
  id: randomUUID(),
  purpose: "signup",
  email: "test@example.invalid",
};
const config = {
  from: "qa@example.invalid",
  apiKey: "fake",
  recipients: [ctx.email],
};
test("OTP binding, format and expiry", () => {
  const { record, code } = issueChallenge(key, ctx, 0);
  assert.match(code, /^\d{6}$/);
  assert.ok(matchesChallenge(key, record, ctx, code, 1));
  assert.equal(record.code, undefined);
  for (const change of [
    { id: randomUUID() },
    { purpose: "staff-reset" },
    { email: config.from },
  ])
    assert.equal(
      matchesChallenge(key, record, { ...ctx, ...change }, code, 1),
      false,
    );
  assert.equal(matchesChallenge(key, record, ctx, code, 600000), false);
  assert.equal(matchesChallenge(key, record, ctx, "123", 1), false);
});
test("allowlist, templates and stable retry keys", async () => {
  const calls = [];
  const send = qaMailer(config, async (_, options) => {
    calls.push(options);
    return Response.json({ id: "accepted" });
  });
  await assert.rejects(send({ ...ctx, email: config.from, code: "000123" }));
  await assert.rejects(send(ctx));
  assert.equal(calls.length, 0);
  for (let i = 0; i < 2; i++) await send({ ...ctx, code: "000123" });
  assert.equal(
    calls[0].headers["Idempotency-Key"],
    calls[1].headers["Idempotency-Key"],
  );
  assert.match(JSON.parse(calls[0].body).text, /000123/);
  for (const purpose of [
    "application",
    "approved",
    "correction",
    "declined",
    "product",
    "deliverer",
    "centre",
  ])
    await send({ ...ctx, id: randomUUID(), purpose });
});
test("redact failures", async () => {
  for (const response of [
    () => Response.json({}, { status: 429 }),
    () => {
      throw Error("private");
    },
  ])
    await assert.rejects(
      qaMailer(config, response)({ ...ctx, code: "123456" }),
      /^Error: mail_unconfirmed$/,
    );
});

test("branded mail keeps codes out of subjects and uses the configured sender for each role", async () => {
  const payloads = [];
  const send = qaMailer(
    {
      ...config,
      publicMail: true,
      securityFrom: "security@example.invalid",
      retailerFrom: "applications@example.invalid",
      replyTo: "support@example.invalid",
    },
    async (_url, options) => {
      payloads.push(JSON.parse(options.body));
      return Response.json({ id: "accepted" });
    },
  );
  await send({ ...ctx, purpose: "staff-reset", code: "001234" });
  await send({ ...ctx, id: randomUUID(), purpose: "approved" });
  const [staff, approval] = payloads;
  assert.equal(staff.from, "ShopSure Security <security@example.invalid>");
  assert.equal(staff.reply_to, "support@example.invalid");
  assert.match(staff.text, /001234/);
  assert.match(staff.html, /001234/);
  assert.doesNotMatch(staff.subject, /001234/);
  assert.equal(
    approval.from,
    "ShopSure Retailer Team <applications@example.invalid>",
  );
  assert.match(approval.subject, /approved/);
  assert.doesNotMatch(approval.html, />\d{6}</);
});

test("allowlist matching is case-insensitive and validates invitation code length and templates", async () => {
  const sent = [];
  const send = qaMailer(
    { ...config, recipients: ["Test@Example.Invalid"] },
    async (_url, options) => {
      sent.push(JSON.parse(options.body));
      return Response.json({ id: "accepted" });
    },
  );
  await send({ ...ctx, email: "test@example.invalid", code: "001234" });
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].to, ["test@example.invalid"]);
  // Short/invalid invitation code is rejected without invoking transport.
  await assert.rejects(
    send({
      ...ctx,
      id: randomUUID(),
      purpose: "invite-deliverer",
      code: "short",
    }),
    /^Error: invalid_notice$/,
  );
  // Valid 43-char base64url invitation code states 24-hour expiry and uses exact recipient.
  const inviteCode = "A".repeat(43);
  await send({
    ...ctx,
    id: randomUUID(),
    purpose: "invite-deliverer",
    code: inviteCode,
  });
  assert.equal(sent.length, 2);
  assert.match(sent[1].text, /24 hours/);
  assert.match(sent[1].text, new RegExp(inviteCode));
  assert.doesNotMatch(sent[1].subject, new RegExp(inviteCode));
});
