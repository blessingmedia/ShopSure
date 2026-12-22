import assert from "node:assert/strict";
import test from "node:test";
import {
  catalogueManualReviewRequired,
  catalogueReviewEnabled,
  pilotCheckoutEnabled,
  pilotStaffInvitationsEnabled,
  qaCheckoutEnabled,
  qaMarketplaceEnabled,
  qaRetailerHandoffEnabled,
  readConfig,
} from "../src/config.js";

const base = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://fixture:fixture@localhost/fixture",
  BETTER_AUTH_URL: "https://api.investor.example",
  BETTER_AUTH_SECRET: "synthetic-config-secret-for-testing-only",
  PILOT_CHECKOUT_ENABLED: "true",
};

const investor = {
  ...base,
  INVESTOR_DEMO_ENABLED: "true",
  STAFF_CONTROL_ORIGIN: "https://control.investor.example",
  STAFF_OPERATOR_ORIGIN: "https://operator.investor.example",
  TRUSTED_ORIGINS:
    "https://control.investor.example,https://operator.investor.example,shopsure://",
  TURNSTILE_SECRET_KEY: "synthetic-non-dummy-turnstile-key",
};

test("catalogue review defaults on and an investor flag cannot disable it", () => {
  const defaultInvestor = readConfig(investor);
  assert.equal(catalogueReviewEnabled(defaultInvestor), true);
  assert.equal(catalogueManualReviewRequired(defaultInvestor), true);
  const explicit = { ...investor, PILOT_CATALOGUE_MANUAL_REVIEW: "false" };
  const explicitInvestor = readConfig(explicit);
  assert.equal(catalogueReviewEnabled(explicitInvestor), true);
  assert.equal(catalogueManualReviewRequired(explicitInvestor), true);
  assert.equal(
    catalogueManualReviewRequired(
      readConfig({
        ...base,
        NODE_ENV: "test",
        PILOT_CATALOGUE_MANUAL_REVIEW: "false",
      }),
    ),
    false,
  );
});

test("restricted email normalizes pasted recipients and rejects a missing or malformed allowlist", () => {
  const enabled = {
    ...base,
    AUTH_EMAIL_OTP_ENABLED: "true",
    AUTH_EMAIL_OTP_SENDER: "accounts@example.invalid",
    AUTH_EMAIL_OTP_RESEND_KEY: "fixture-only",
  };
  const config = readConfig({
    ...enabled,
    AUTH_EMAIL_OTP_RECIPIENTS:
      " First@example.invalid, second@example.invalid, first@example.invalid, ",
  });
  assert.equal(
    config.AUTH_EMAIL_OTP_RECIPIENTS,
    "first@example.invalid,second@example.invalid",
  );
  for (const list of [" , ", "first@example.invalid, not-an-email"]) {
    assert.throws(
      () => readConfig({ ...enabled, AUTH_EMAIL_OTP_RECIPIENTS: list }),
      /sender, provider credential and recipient policy/,
    );
  }
});

test("HTTPS QA checkout is opt-in and does not open the staff pilot", () => {
  const qa = {
    ...base,
    BETTER_AUTH_URL: "https://shopsure-shopsure-qa-api.54llhf.easypanel.host",
    TRUSTED_ORIGINS: "shopsure-pilotci://",
    AUTH_GOOGLE_ENABLED: "true",
    GOOGLE_CLIENT_ID: "fixture",
    GOOGLE_CLIENT_SECRET: "fixture",
  };
  assert.equal(qaCheckoutEnabled(readConfig(qa)), false);
  const enabled = { ...qa, QA_CHECKOUT_ENABLED: "true" };
  const config = readConfig(enabled);
  assert.equal(qaCheckoutEnabled(config), true);
  assert.equal(qaMarketplaceEnabled(config), false);
  const marketplace = { ...enabled, QA_MARKETPLACE_ENABLED: "true" };
  const studio = readConfig(marketplace);
  assert.equal(qaMarketplaceEnabled(studio), true);
  assert.equal(studio.QA_TRENDS_EDITOR_ENABLED, "false");
  const editorial = {
    ...marketplace,
    QA_TRENDS_ENABLED: "true",
    QA_TRENDS_EDITOR_ENABLED: "true",
  };
  assert.equal(readConfig(editorial).QA_TRENDS_EDITOR_ENABLED, "true");
  assert.throws(
    () => readConfig({ ...editorial, QA_TRENDS_ENABLED: "false" }),
    /requires active QA Trends/,
  );
  assert.throws(
    () => readConfig({ ...editorial, QA_MARKETPLACE_ENABLED: "false" }),
    /no-money QA marketplace/,
  );
  assert.equal(catalogueManualReviewRequired(studio), true);
  const autoPublishQa = readConfig({
    ...marketplace,
    PILOT_CATALOGUE_MANUAL_REVIEW: "false",
  });
  assert.equal(catalogueManualReviewRequired(autoPublishQa), false);
  assert.equal(pilotCheckoutEnabled(studio), false);
  assert.equal(pilotStaffInvitationsEnabled(studio), false);
  assert.throws(() =>
    readConfig({ ...marketplace, QA_CHECKOUT_ENABLED: "false" }),
  );
  assert.equal(pilotCheckoutEnabled(config), false);
  assert.equal(pilotStaffInvitationsEnabled(config), false);
  for (const override of [
    { NODE_ENV: "test" },
    { BETTER_AUTH_URL: "https://shopsure-qa-api.other.easypanel.host" },
    { TRUSTED_ORIGINS: "shopsure-pilotci://,shopsure://" },
    { AUTH_GOOGLE_ENABLED: "false" },
    { AUTH_ALLOW_SIGNUP: "true" },
    { PAYNOW_MODE: "sandbox" },
    { INVESTOR_DEMO_ENABLED: "true" },
    { INTERNAL_RELEASE_ENABLED: "true" },
    { PILOT_STAFF_INVITATIONS_ENABLED: "true" },
  ]) {
    assert.throws(() => readConfig({ ...enabled, ...override }), Error);
    assert.throws(() => readConfig({ ...marketplace, ...override }), Error);
  }
});

test("pilot checkout stays off by default in production and on in test", () => {
  const production = readConfig(base);
  assert.equal(production.INVESTOR_DEMO_ENABLED, "false");
  assert.equal(pilotCheckoutEnabled(production), false);
  assert.equal(
    pilotCheckoutEnabled(readConfig({ ...base, NODE_ENV: "test" })),
    true,
  );
});

test("explicit production investor config permits no-money pilot checkout", () => {
  assert.equal(pilotCheckoutEnabled(readConfig(investor)), true);
  assert.equal(
    pilotCheckoutEnabled(
      readConfig({ ...investor, PILOT_CHECKOUT_ENABLED: "false" }),
    ),
    false,
  );
});

test("investor mode rejects incomplete or unsafe production config", () => {
  const overrides = [
    ["non-production environment", { NODE_ENV: "test" }],
    [
      "cleartext API origin",
      { BETTER_AUTH_URL: "http://api.investor.example" },
    ],
    ["missing staff origin", { STAFF_CONTROL_ORIGIN: undefined }],
    [
      "API origin reused for staff",
      { BETTER_AUTH_URL: investor.STAFF_CONTROL_ORIGIN },
    ],
    ["staff origin missing from allowlist", { TRUSTED_ORIGINS: "shopsure://" }],
    [
      "native origin missing from allowlist",
      {
        TRUSTED_ORIGINS: `${investor.STAFF_OPERATOR_ORIGIN},${investor.STAFF_CONTROL_ORIGIN}`,
      },
    ],
    ["missing Turnstile secret", { TURNSTILE_SECRET_KEY: undefined }],
    [
      "dummy Turnstile secret",
      { TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA" },
    ],
    [
      "payment sandbox enabled",
      {
        PAYNOW_MODE: "sandbox",
        PAYNOW_INTEGRATION_ID: "1",
        PAYNOW_INTEGRATION_KEY: "fixture",
        PAYNOW_TEST_EMAIL: "fixture@example.com",
      },
    ],
    ["signup enabled", { AUTH_ALLOW_SIGNUP: "true" }],
    [
      "Google sign-in enabled",
      {
        AUTH_GOOGLE_ENABLED: "true",
        GOOGLE_CLIENT_ID: "fixture",
        GOOGLE_CLIENT_SECRET: "fixture",
      },
    ],
    [
      "Apple sign-in enabled",
      {
        AUTH_APPLE_ENABLED: "true",
        APPLE_CLIENT_ID: "fixture",
        APPLE_CLIENT_SECRET: "fixture",
      },
    ],
  ];

  for (const [reason, values] of overrides) {
    assert.throws(() => readConfig({ ...investor, ...values }), Error, reason);
  }
});

test("QA native origin requires explicit opt-in outside protected releases", () => {
  const qaOrigin = "shopsure-pilotci://";
  assert.deepEqual(readConfig(base).origins, ["shopsure://"]);
  assert.deepEqual(readConfig({ ...base, TRUSTED_ORIGINS: qaOrigin }).origins, [
    qaOrigin,
  ]);
  assert.throws(() =>
    readConfig({ ...base, TRUSTED_ORIGINS: qaOrigin + "auth/return" }),
  );
  const protectedOrigins = investor.TRUSTED_ORIGINS + "," + qaOrigin;
  assert.throws(() =>
    readConfig({ ...investor, TRUSTED_ORIGINS: protectedOrigins }),
  );
  assert.throws(() =>
    readConfig({
      ...investor,
      INVESTOR_DEMO_ENABLED: "false",
      INTERNAL_RELEASE_ENABLED: "true",
      TRUSTED_ORIGINS: protectedOrigins,
    }),
  );
});

test("the Samsung handoff accepts only the known QA workspace origins", () => {
  const operator = "https://shopsure-staff-qa-operations.pages.dev";
  const control = "https://shopsure-staff-qa-control.pages.dev";
  const rehearsal = {
    ...base,
    BETTER_AUTH_URL: "https://shopsure-shopsure-qa-api.54llhf.easypanel.host",
    TRUSTED_ORIGINS: "shopsure-pilotci://," + operator,
    STAFF_OPERATOR_ORIGIN: operator,
    TURNSTILE_SECRET_KEY: "synthetic-managed-captcha-fixture",
    AUTH_GOOGLE_ENABLED: "true",
    GOOGLE_CLIENT_ID: "fixture",
    GOOGLE_CLIENT_SECRET: "fixture",
    QA_CHECKOUT_ENABLED: "true",
    QA_MARKETPLACE_ENABLED: "true",
    QA_RETAILER_HANDOFF_ENABLED: "true",
  };
  const config = readConfig(rehearsal);
  assert.equal(qaRetailerHandoffEnabled(config), true);
  assert.equal(qaMarketplaceEnabled(config), true);
  assert.equal(pilotCheckoutEnabled(config), false);
  assert.equal(pilotStaffInvitationsEnabled(config), false);
  const bothWorkspaces = readConfig({
    ...rehearsal,
    STAFF_CONTROL_ORIGIN: control,
    TRUSTED_ORIGINS: rehearsal.TRUSTED_ORIGINS + "," + control,
  });
  assert.equal(qaRetailerHandoffEnabled(bothWorkspaces), true);
  assert.equal(qaMarketplaceEnabled(bothWorkspaces), true);
  assert.equal(pilotCheckoutEnabled(bothWorkspaces), false);
  for (const override of [
    { QA_RETAILER_HANDOFF_ENABLED: "false" },
    { STAFF_OPERATOR_ORIGIN: "https://other.pages.dev" },
    { TRUSTED_ORIGINS: operator },
    { TRUSTED_ORIGINS: rehearsal.TRUSTED_ORIGINS + ",https://other.pages.dev" },
    { TRUSTED_ORIGINS: rehearsal.TRUSTED_ORIGINS + "," + control },
    {
      STAFF_CONTROL_ORIGIN: control,
      TRUSTED_ORIGINS:
        rehearsal.TRUSTED_ORIGINS + "," + control + ",https://other.pages.dev",
    },
    { TURNSTILE_SECRET_KEY: undefined },
    { TURNSTILE_SECRET_KEY: "1x" + "0".repeat(31) + "AA" },
    { AUTH_ALLOW_SIGNUP: "true" },
    { PAYNOW_MODE: "sandbox" },
    { QA_MARKETPLACE_ENABLED: "false" },
    { BETTER_AUTH_URL: "https://shopsure-staff-qa-api.54llhf.easypanel.host" },
  ]) {
    assert.throws(() => readConfig({ ...rehearsal, ...override }), Error);
  }
});
