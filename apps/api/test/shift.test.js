import test from "node:test";
import assert from "node:assert/strict";
import { nextShift } from "../src/shift-state.js";
import { qaMailer } from "../src/owner-mail.js";
import { randomUUID } from "node:crypto";

test("off by default, duplicate requests converge, stale devices cannot reverse a shift", () => {
  const first = nextShift(null, { on_shift: true, revision: null });
  assert.equal(first.on_shift, true);
  assert.equal(nextShift(first, { on_shift: true, revision: null }), null);
  const end = nextShift(first, { on_shift: false, revision: first.revision });
  assert.equal(end.on_shift, false);
  assert.notEqual(end.revision, first.revision);
  assert.equal(nextShift(end, { on_shift: true, revision: null }), "conflict");
  assert.equal(nextShift(null, { on_shift: false, revision: null }), null);
});

test("both staff invitations respect the mail allowlist and keep codes out of subjects", async () => {
  const email = "worker@example.invalid";
  const sent = [];
  const mail = qaMailer(
    { apiKey: "test", from: "sender@example.invalid", recipients: [email] },
    async (_, request) => {
      sent.push(JSON.parse(request.body));
      return Response.json({ id: randomUUID() });
    },
  );
  for (const purpose of ["invite-deliverer", "invite-pickup_operator"]) {
    const input = { id: randomUUID(), email, purpose, code: "a".repeat(43) };
    await assert.rejects(mail({ ...input, email: "other@example.invalid" }));
    await assert.rejects(mail({ ...input, code: "<invalid>" }));
    await mail(input);
    assert.ok(sent.at(-1).text.includes(input.code));
    assert.ok(!sent.at(-1).subject.includes(input.code));
  }
  assert.equal(sent.length, 2);
  assert.notEqual(sent[0].subject, sent[1].subject);
});

import { readConfig, pilotStaffInvitationsEnabled } from "../src/config.js";

test("shared QA requires the approved native and Operations origins, restricted email and shifts", () => {
  const operator = "https://shopsure-staff-qa-operations.pages.dev";
  const env = {
    NODE_ENV: "production",
    DATABASE_URL: "postgres://localhost/example",
    BETTER_AUTH_URL: "https://shopsure-shopsure-qa-api.54llhf.easypanel.host",
    BETTER_AUTH_SECRET: randomUUID(),
    STAFF_OPERATOR_ORIGIN: operator,
    TRUSTED_ORIGINS: "shopsure-pilotci://," + operator,
    TURNSTILE_SECRET_KEY: randomUUID(),
    AUTH_GOOGLE_ENABLED: "true",
    GOOGLE_CLIENT_ID: randomUUID(),
    GOOGLE_CLIENT_SECRET: randomUUID(),
    QA_RETAILER_HANDOFF_ENABLED: "true",
    QA_COURIER_HANDOFF_ENABLED: "true",
    QA_MARKETPLACE_ENABLED: "true",
    QA_CHECKOUT_ENABLED: "true",
    PILOT_STAFF_INVITATIONS_ENABLED: "true",
    STAFF_SHIFTS_ENABLED: "true",
    AUTH_EMAIL_OTP_ENABLED: "true",
    AUTH_EMAIL_OTP_RECIPIENTS: "worker@example.invalid",
    AUTH_EMAIL_OTP_SENDER: "sender@example.invalid",
    AUTH_EMAIL_OTP_RESEND_KEY: randomUUID(),
  };
  assert.equal(pilotStaffInvitationsEnabled(readConfig(env)), true);
  for (const change of [
    { STAFF_SHIFTS_ENABLED: "false" },
    { QA_COURIER_HANDOFF_ENABLED: "false" },
    { AUTH_EMAIL_OTP_ENABLED: "false" },
    { AUTH_EMAIL_OTP_PUBLIC: "true" },
    { TRUSTED_ORIGINS: env.TRUSTED_ORIGINS + ",https://other.example.invalid" },
    { PAYNOW_MODE: "sandbox" },
    { TURNSTILE_SECRET_KEY: undefined },
  ])
    assert.throws(() => readConfig({ ...env, ...change }));
});
