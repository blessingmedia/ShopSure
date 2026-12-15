import assert from "node:assert/strict";
import {
  generateKeyPairSync,
  randomBytes,
  randomUUID,
  sign,
} from "node:crypto";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";

export async function exerciseGoogleOwnership(t, options) {
  const { pool, request, cookiesFrom, email, userId } = options;
  const config = readConfig({
    NODE_ENV: "test",
    DATABASE_URL: process.env.TEST_DATABASE_URL,
    BETTER_AUTH_URL: "http://localhost:3000",
    BETTER_AUTH_SECRET: randomBytes(48).toString("hex"),
    AUTH_GOOGLE_ENABLED: "true",
    GOOGLE_CLIENT_ID: "fixture-client",
    GOOGLE_CLIENT_SECRET: randomBytes(32).toString("hex"),
  });
  // Only the public key response is simulated. Never forward a provider call.
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const kid = randomUUID();
  const key = publicKey.export({ format: "jwk" });
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    assert.ok(url === "https://www.googleapis.com/oauth2/v3/certs");
    return Response.json({ keys: [{ ...key, kid, alg: "RS256", use: "sig" }] });
  });

  const sub = randomUUID();
  const encode = (data) =>
    Buffer.from(JSON.stringify(data)).toString("base64url");
  let peer = 0;
  const start = () =>
    createApp({
      config,
      pool,
      log: () => {},
      peerIp: () => `192.0.2.${peer}`,
    });
  let targetApp = start();
  const call = (path, options) =>
    request(path, { targetApp, expoOrigin: "shopsure://", ...options });
  const signIn = (claims = {}) => {
    peer++;
    const now = Math.floor(Date.now() / 1000);
    const payload = encode({
      iss: "https://accounts.google.com",
      aud: config.GOOGLE_CLIENT_ID,
      iat: now,
      exp: now + 300,
      name: "Synthetic customer",
      email,
      email_verified: true,
      sub,
      ...claims,
    });
    const data = `${encode({ kid, alg: "RS256" })}.${payload}`;
    const signature = sign("sha256", Buffer.from(data), privateKey);
    return call("/api/auth/sign-in/social", {
      method: "POST",
      body: {
        provider: "google",
        requestSignUp: true,
        idToken: { token: `${data}.${signature.toString("base64url")}` },
      },
    });
  };
  const denied = async (claims, code) => {
    const response = await signIn(claims);
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, code);
    assert.equal(response.headers.get("set-cookie"), null);
  };
  const unknown = `${randomUUID()}@example.com`;
  await denied({ email: unknown }, "OAUTH_LINK_ERROR");
  await denied({}, "OAUTH_LINK_ERROR");
  const identities = await pool.query(
    'select id from shopsure_auth."user" where email in ($1, $2)',
    [email, unknown],
  );
  assert.deepEqual(identities.rows, [{ id: userId }]);

  // Model an existing link only. Enrollment went through the real signup API.
  await pool.query(
    `insert into shopsure_auth.account
      (id, "userId", "providerId", "accountId", "createdAt", "updatedAt")
      values ($1, $2, 'google', $3, now(), now())`,
    [randomUUID(), userId, sub],
  );
  await denied({ aud: "other-client" }, "INVALID_TOKEN");
  await denied({ iss: "https://other.example" }, "INVALID_TOKEN");
  await denied({ exp: 1 }, "INVALID_TOKEN");
  const response = await signIn();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).user.id, userId);
  const cookie = cookiesFrom(response);
  assert.ok(cookie);
  targetApp = start();
  const me = await call("/api/me", { cookie });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).role, "customer");
  const local = await pool.query(
    'select "emailVerified" from shopsure_auth."user" where id=$1',
    [userId],
  );
  assert.equal(local.rows[0].emailVerified, true);
  await denied({ sub: randomUUID() }, "OAUTH_LINK_ERROR");
  const links = await pool.query(
    `select "accountId" from shopsure_auth.account
      where "userId"=$1 and "providerId"='google'`,
    [userId],
  );
  assert.deepEqual(links.rows, [{ accountId: sub }]);
  const removed = await pool.query(
    "delete from shopsure.memberships where user_id=$1 and role='customer'",
    [userId],
  );
  assert.equal(removed.rowCount, 1);
  const revoked = await call("/api/me", { cookie });
  assert.equal(revoked.status, 403);
  assert.equal((await revoked.json()).code, "access_denied");
  const logout = await call("/api/auth/sign-out", {
    method: "POST",
    cookie,
    body: {},
  });
  assert.equal(logout.status, 200);
  assert.equal((await call("/api/me", { cookie })).status, 401);
  const sessions = await pool.query(
    'select id from shopsure_auth.session where "userId"=$1',
    [userId],
  );
  assert.equal(sessions.rowCount, 0);
}
