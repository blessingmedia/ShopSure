import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";
import { createAuth } from "../src/identity.js";

const env = {
  NODE_ENV: "test",
  DATABASE_URL: "postgres://localhost/fixture",
  BETTER_AUTH_URL: "https://api.example.invalid",
  BETTER_AUTH_SECRET: "synthetic-test-configuration-not-for-use",
};
const google = readConfig({
  ...env,
  AUTH_GOOGLE_ENABLED: "true",
  GOOGLE_CLIENT_ID: "test-client",
  GOOGLE_CLIENT_SECRET: "test-only",
});
const endpoint = "/api/auth/expo-authorization-proxy";

export async function exerciseExpoAuthProxy(pool) {
  const disabled = createApp({ pool, config: readConfig(env), log: () => {} });
  assert.equal((await disabled.request(endpoint)).status, 404);
  const app = createApp({ pool, config: google, log: () => {} });
  const auth = createAuth(pool, google);
  const ctx = await auth.$context;
  const provider = ctx.socialProviders.find(({ id }) => id === "google");
  const url = await provider.createAuthorizationURL({
    state: "fixture-state",
    codeVerifier: "fixture-verifier",
    redirectURI: env.BETTER_AUTH_URL + "/api/auth/callback/google",
  });
  const request = (target) =>
    app.request(
      endpoint +
        "?" +
        new URLSearchParams({
          authorizationURL: String(target),
          oauthState: "fixture-browser-cookie",
        }),
    );
  const accepted = await request(url);
  assert.equal(accepted.status, 302);
  assert.equal(accepted.headers.get("Location"), url.href);
  assert.equal(accepted.headers.get("Cache-Control"), "no-store");
  assert.equal(accepted.headers.get("Referrer-Policy"), "no-referrer");
  assert.match(accepted.headers.get("Set-Cookie") ?? "", /oauth_state/);

  const wrongClient = new URL(url);
  wrongClient.searchParams.set("client_id", "other-client");
  const wrongCallback = new URL(url);
  wrongCallback.searchParams.set("redirect_uri", "https://other.example");
  const wrongPath = new URL(url);
  wrongPath.pathname = "/other";
  const wrongHost = new URL(url);
  wrongHost.hostname = "other.example";
  for (const forbidden of [wrongPath, wrongCallback, wrongClient, wrongHost]) {
    const rejected = await request(forbidden);
    assert.equal(rejected.status, 400);
    assert.equal(rejected.headers.get("Location"), null);
    assert.equal(rejected.headers.get("Set-Cookie"), null);
  }
  for (const key of ["authorizationURL", "oauthState"]) {
    const query = new URLSearchParams({
      authorizationURL: url.href,
      oauthState: "fixture-browser-cookie",
    });
    query.append(key, query.get(key));
    const rejected = await app.request(endpoint + "?" + query);
    assert.equal(rejected.status, 400);
    assert.equal(rejected.headers.get("Location"), null);
    assert.equal(rejected.headers.get("Set-Cookie"), null);
  }

  // Recovered from the local server-issued-state harness; no provider
  // request or callback is made.
  const started = await app.request("/api/auth/sign-in/social", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-shopsure-request": "1",
      "expo-origin": "shopsure://",
    },
    body: JSON.stringify({
      provider: "google",
      callbackURL: "shopsure://oauth",
    }),
  });
  assert.equal(started.status, 200);
  const { url: issuedUrl, redirect } = await started.json();
  assert.equal(redirect, true);
  const issued = new URL(issuedUrl);
  assert.ok(issued.searchParams.get("state"));
  const browser = await app.request(
    endpoint + "?" + new URLSearchParams({ authorizationURL: issuedUrl }),
  );
  assert.equal(browser.status, 302);
  assert.equal(browser.headers.get("Location"), issuedUrl);
  assert.equal(browser.headers.get("Cache-Control"), "no-store");
  assert.equal(browser.headers.get("Referrer-Policy"), "no-referrer");
  assert.match(browser.headers.get("Set-Cookie") ?? "", /state/);
}
