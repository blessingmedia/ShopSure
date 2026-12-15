import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";

export async function exerciseGoogleLink(
  t,
  { pool, credentials, userId, other },
) {
  const origin = "shopsure-pilotci://";
  const returnURL = origin + "oauth";
  const api = "https://shopsure-qa-api.fixture.easypanel.host";
  const config = readConfig({
    NODE_ENV: "production",
    DATABASE_URL: process.env.TEST_DATABASE_URL,
    TRUSTED_ORIGINS: origin,
    BETTER_AUTH_URL: api,
    BETTER_AUTH_SECRET: randomBytes(48).toString("hex"),
    AUTH_GOOGLE_ENABLED: "true",
    GOOGLE_CLIENT_ID: "fixture-client",
    GOOGLE_CLIENT_SECRET: "test-only",
  });
  let peer = 0;
  const app = createApp({
    config,
    pool,
    log: () => {},
    peerIp: () => `192.0.2.${++peer}`,
  });
  const nonceURL = (nonce) => returnURL + "?returnNonce=" + nonce;
  const firstReturnURL = nonceURL(randomUUID());
  const body = {
    provider: "google",
    callbackURL: firstReturnURL,
    errorCallbackURL: firstReturnURL,
  };
  const call = (path, data, cookie, appOrigin = origin) =>
    app.request(api + path, {
      method: data ? "POST" : "GET",
      headers: {
        "expo-origin": appOrigin,
        ...(cookie && { cookie }),
        ...(data && {
          "content-type": "application/json",
          "x-shopsure-request": "1",
        }),
      },
      body: data && JSON.stringify(data),
    });
  const endpoint = "/api/auth/link-social";
  const status = "/api/auth/google-link";
  const signIn = async (account = { credentials, userId }) => {
    const response = await call("/api/auth/sign-in/email", account.credentials);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).user.id, account.userId);
    assert.ok(
      response.headers
        .getSetCookie()
        .some(
          (value) =>
            value.startsWith("__Secure-shopsure.session_token=") &&
            /; Secure(?:;|$)/.test(value),
        ),
    );
    return response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
  };
  const linked = async (cookie) => {
    const response = await call(status, undefined, cookie);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    return (await response.json()).linked;
  };
  const start = async (cookie, signIn = false) => {
    const returnNonce = randomUUID();
    const callbackURL = nonceURL(returnNonce);
    const response = await call(
      signIn ? "/api/auth/sign-in/social" : endpoint,
      {
        ...body,
        callbackURL,
        errorCallbackURL: callbackURL,
        ...(signIn && { requestSignUp: false }),
      },
      cookie,
    );
    assert.equal(response.status, 200);
    const { url, redirect } = await response.json();
    assert.equal(redirect, true);
    const google = new URL(url);
    assert.equal(google.origin, "https://accounts.google.com");
    assert.equal(
      google.searchParams.get("redirect_uri"),
      api + "/api/auth/callback/google",
    );
    assert.ok(google.searchParams.get("code_challenge"));
    const browser = await app.request(
      api +
        "/api/auth/expo-authorization-proxy?" +
        new URLSearchParams({ authorizationURL: url }),
    );
    assert.equal(browser.status, 302);
    assert.equal(browser.headers.get("Location"), url);
    const stateCookie = browser.headers.getSetCookie()[0].split(";")[0];
    const state = google.searchParams.get("state");
    assert.ok(state);
    return { stateCookie, state, returnNonce };
  };
  const callback = async ({ stateCookie, state }, params = {}) => {
    const response = await app.request(
      api +
        "/api/auth/callback/google?" +
        new URLSearchParams({ state, code: "fixture-code", ...params }),
      { headers: { cookie: stateCookie } },
    );
    assert.equal(response.status, 302);
    return new URL(response.headers.get("Location"), api);
  };
  // Stub the trusted provider token exchange only. No provider call leaves
  // this fixture. The browser path still validates its state and PKCE data.
  const subject = randomUUID();
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  let exchanges = 0;
  let providerEmail = credentials.email;
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const request = new Request(input, options);
    assert.equal(request.url, "https://oauth2.googleapis.com/token");
    assert.equal(request.method, "POST");
    const fields = await request.formData();
    assert.equal(fields.get("code"), "fixture-code");
    assert.ok(fields.get("code_verifier"));
    assert.equal(fields.get("redirect_uri"), api + "/api/auth/callback/google");
    exchanges++;
    const claims = encode({
      sub: subject,
      email: providerEmail,
      email_verified: true,
      name: "Google test customer",
    });
    return Response.json({
      id_token: `${encode({ alg: "RS256" })}.${claims}.fixture`,
      token_type: "Bearer",
    });
  });

  for (const disabled of [
    { ...config, socialProviders: {} },
    { ...config, BETTER_AUTH_URL: "http://isolated.example.invalid" },
  ]) {
    const gated = createApp({ config: disabled, pool, log: () => {} });
    assert.equal((await gated.request(status)).status, 404);
    assert.equal(
      (await gated.request(endpoint, { method: "POST" })).status,
      404,
    );
  }

  assert.equal((await call(endpoint, body)).status, 401);
  let cookie = await signIn();
  assert.equal(await linked(cookie), false);
  assert.equal((await call(endpoint, body, cookie, "shopsure://")).status, 403);
  assert.equal(
    (
      await call(
        endpoint,
        { ...body, callbackURL: "shopsure-pilotci://other" },
        cookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (await call(endpoint, { ...body, provider: "apple" }, cookie)).status,
    400,
  );
  for (const invalid of [
    { ...body, callbackURL: returnURL, errorCallbackURL: returnURL },
    { ...body, errorCallbackURL: nonceURL(randomUUID()) },
    { ...body, callbackURL: body.callbackURL + "&unexpected=1" },
  ]) {
    assert.equal((await call(endpoint, invalid, cookie)).status, 400);
    assert.equal(
      (
        await call(
          "/api/auth/sign-in/social",
          { ...invalid, requestSignUp: false },
          undefined,
        )
      ).status,
      400,
    );
  }
  assert.equal(
    (
      await call("/api/auth/sign-in/social", {
        ...body,
        requestSignUp: true,
      })
    ).status,
    400,
  );
  const cancelled = await start(cookie);
  assert.equal(
    (await callback(cancelled, { error: "access_denied" })).searchParams.get(
      "error",
    ),
    "access_denied",
  );
  assert.equal(await linked(cookie), false);
  assert.equal(exchanges, 0);

  const stale = await start(cookie);
  assert.equal((await call("/api/auth/sign-out", {}, cookie)).status, 200);
  assert.ok((await callback(stale)).searchParams.has("error"));
  cookie = await signIn();
  assert.equal(await linked(cookie), false);

  const member = await start(cookie);
  await pool.query("delete from shopsure.memberships where user_id = $1", [
    userId,
  ]);
  try {
    assert.equal((await call(endpoint, body, cookie)).status, 403);
    assert.ok((await callback(member)).searchParams.has("error"));
  } finally {
    await pool.query(
      "insert into shopsure.memberships (user_id, role) values ($1, 'customer')",
      [userId],
    );
  }
  assert.equal(await linked(cookie), false);

  await pool.query(
    "update shopsure.memberships set role = 'admin' where user_id = $1",
    [userId],
  );
  try {
    assert.equal((await call(endpoint, body, cookie)).status, 403);
    assert.equal((await call(status, undefined, cookie)).status, 403);
  } finally {
    await pool.query(
      "update shopsure.memberships set role = 'customer' where user_id = $1",
      [userId],
    );
  }

  const approved = await start(cookie);
  const returned = await callback(approved);
  assert.equal(
    returned.protocol + "//" + returned.host + returned.pathname,
    returnURL,
  );
  assert.equal(returned.searchParams.get("returnNonce"), approved.returnNonce);
  assert.ok(returned.href.startsWith(nonceURL(approved.returnNonce) + "&"));
  assert.equal(returned.searchParams.has("error"), false);
  assert.match(
    returned.searchParams.get("cookie") ?? "",
    /^__Secure-shopsure\.state=; Max-Age=0;/,
  );
  assert.equal(await linked(cookie), true);
  const consumed = exchanges;
  assert.ok((await callback(approved)).searchParams.has("error"));
  assert.equal(exchanges, consumed);
  // Exercise a fresh customer Google sign-in after explicit linking. The
  // provider exchange remains a synthetic fixture, never a real consent claim.
  const login = await start(undefined, true);
  const signedIn = await callback(login);
  assert.ok(signedIn.href.startsWith(nonceURL(login.returnNonce) + "&"));
  assert.equal(signedIn.searchParams.has("error"), false);
  const issuedCookie = signedIn.searchParams
    .get("cookie")
    ?.match(/__Secure-shopsure\.session_token=[^;]+/)?.[0];
  assert.ok(issuedCookie);
  const restored = await call("/api/auth/get-session", undefined, issuedCookie);
  assert.equal(restored.status, 200);
  assert.equal((await restored.json()).user.id, userId);
  assert.equal(
    (await call("/api/auth/sign-out", {}, issuedCookie)).status,
    200,
  );
  const revoked = await call("/api/auth/get-session", undefined, issuedCookie);
  assert.equal(revoked.status, 200);
  assert.equal(await revoked.json(), null);

  const otherCookie = await signIn(other);
  providerEmail = other.credentials.email;
  const conflicting = await callback(await start(otherCookie));
  assert.equal(
    conflicting.searchParams.get("error"),
    "account_already_linked_to_different_user",
  );
  assert.equal(await linked(otherCookie), false);
  const { rows } = await pool.query(
    `select "userId", "accountId" from shopsure_auth.account
     where "providerId" = 'google' and "accountId" = $1`,
    [subject],
  );
  assert.deepEqual(rows, [{ userId, accountId: subject }]);
}
