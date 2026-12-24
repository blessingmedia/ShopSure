import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { Hono } from "hono";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";
import { openDatabase } from "../src/db.js";
import { checkStaffSession } from "../src/identity.js";
import { migrate } from "../src/migrate.js";
import { deliverRetailerNotices } from "../src/retailer-mail-outbox.js";
import { registerTrends } from "../src/trends.js";
import { registerTrendsEditor } from "../src/trends-editor.js";
import { HttpError } from "../src/identity.js";

// Windows endpoint scanning can delay a fresh Node process. This bound applies only to fixture CLIs.
const provisionTimeout = process.platform === "win32" ? 60_000 : 10_000;
const databaseUrl = process.env.TEST_FRESH_MARKETPLACE_DATABASE_URL;
const secureFixtureValue = () => randomBytes(32).toString("hex");
const staffOrigin = "https://operator.example";
const controlOrigin = "https://control.example";
const internalOrigin = "https://api.example";
const nativeHeaders = { "expo-origin": "shopsure://" };
const cataloguePath = "/api/catalogue";
const studioPath = "/api/retailer/products";
const applicationPath = "/api/retailer/application";
const png = (background) =>
  sharp({
    create: { width: 7, height: 5, channels: 3, background },
  })
    .png()
    .toBuffer();

test(
  "an empty PostgreSQL marketplace grows through authorized user flows",
  { skip: !databaseUrl },
  async (t) => {
    const target = new URL(databaseUrl);
    assert.equal(target.hostname, "127.0.0.1");
    assert.equal(target.pathname, "/shopsure_marketplace_test");
    assert.equal(target.search, "");
    const uploadRoot = await mkdtemp(
      join(tmpdir(), "shopsure-marketplace-test-"),
    );
    t.after(() => rm(uploadRoot, { recursive: true, force: true }));
    const env = {
      NODE_ENV: "test",
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_URL: "http://127.0.0.1:3000",
      BETTER_AUTH_SECRET: secureFixtureValue(),
      TRUSTED_ORIGINS: `${staffOrigin},shopsure://`,
      STAFF_OPERATOR_ORIGIN: staffOrigin,
      TURNSTILE_SECRET_KEY: secureFixtureValue(),
      UPLOAD_ROOT: uploadRoot,
      PILOT_CATALOGUE_MANUAL_REVIEW: "true",
    };
    const owner = openDatabase(readConfig(env));
    t.after(() => owner.end());
    const {
      rows: [database],
    } = await owner.query(
      "select current_database() as name, current_setting('server_version_num') as version",
    );
    assert.deepEqual(database, {
      name: "shopsure_marketplace_test",
      version: "180007",
    });
    await migrate(owner);

    const nodeArgs = (name) => [
      fileURLToPath(new URL(`../src/${name}.js`, import.meta.url)),
    ];
    for (const seed of ["seed", "seed-demo-orders"]) {
      const refused = spawnSync(process.execPath, nodeArgs(seed), {
        encoding: "utf8",
        timeout: provisionTimeout,
        env: {
          ...env,
          NODE_ENV: "production",
          BETTER_AUTH_URL: "https://api.example.test",
          SHOPSURE_DEMO_SEED: "true",
        },
      });
      assert.equal(refused.status, 1);
      assert.match(refused.stderr, /production/i);
    }
    const stockCounts = () =>
      owner.query(`select
    (select count(*)::int from shopsure.products) as products,
    (select count(*)::int from shopsure.variants) as variants,
    (select count(*)::int from shopsure.orders) as orders,
    (select count(*)::int from shopsure.demo_orders) as demo_orders`);
    assert.deepEqual((await stockCounts()).rows, [
      { products: 0, variants: 0, orders: 0, demo_orders: 0 },
    ]);
    for (const tool of [
      "runtime-role",
      "pilot-checkout",
      "pilot-fulfilment",
      "pilot-collection-rates",
      "pilot-premium",
      "pilot-fulfilment-search",
      "pilot-studio-fulfilment",
      "exchange-rate-grants",
      "pilot-retailer",
      "pilot-retailer-face-screening",
      "onboarding-details",
      "retailer-mail-outbox",
      "pilot-operating-policy",
      "pilot-retailer-queue",
      "pilot-retailer-business-documents",
      "pilot-catalogue",
      "pilot-store-settings",
      "pilot-studio-store-cover",
      "pilot-public-storefronts",
      "pilot-product-details",
      "pilot-trends",
      "pilot-trends-editor",
      "pilot-product-review",
      "pilot-studio-order-history",
      "pilot-studio-multi",
      "pilot-parcel-allocation",
      "pilot-customer-state",
      "pilot-customer-preferences",
      "pilot-customer-notifications",
      "samsung-qa-views",
      "pilot-staff-invitations",
      "pilot-staff-shifts",
      "internal-enrollment",
    ]) {
      await owner.query(
        await readFile(
          new URL(`../tools/${tool}.sql`, import.meta.url),
          "utf8",
        ),
      );
    }
    const runtimePassword = secureFixtureValue();
    await owner.query(
      `create role shopsure_marketplace_fixture login in role shopsure_runtime password '${runtimePassword}'`,
    );
    target.username = "shopsure_marketplace_fixture";
    target.password = runtimePassword;
    const runtime = openDatabase({ DATABASE_URL: target.href });
    t.after(() => runtime.end());
    const {
      rows: [permissions],
    } = await runtime.query(`select
    rolsuper, rolcreaterole, rolcreatedb, rolbypassrls,
    pg_has_role(current_user,'shopsure_runtime','MEMBER') as runtime_member
    from pg_roles where rolname=current_user`);
    assert.deepEqual(permissions, {
      rolsuper: false,
      rolcreaterole: false,
      rolcreatedb: false,
      rolbypassrls: false,
      runtime_member: true,
    });

    const administrator = {
      email: "fresh-admin@example.invalid",
      password: secureFixtureValue(),
    };
    const provisioned = execFileSync(process.execPath, nodeArgs("provision"), {
      encoding: "utf8",
      timeout: provisionTimeout,
      env: {
        ...env,
        AUTH_ALLOW_SIGNUP: "false",
        PROVISION_ROLE: "admin",
        PROVISION_NAME: "Fresh fixture staff",
        PROVISION_EMAIL: administrator.email,
        PROVISION_PASSWORD: administrator.password,
      },
    });
    assert.match(provisioned, /account_provisioned/);

    const enrollmentSecret = secureFixtureValue();
    const config = readConfig({
      ...env,
      DATABASE_URL: target.href,
      AUTH_ALLOW_SIGNUP: "true",
      AUTH_SIGNUP_PILOT_SECRET: enrollmentSecret,
      PAYNOW_MODE: "disabled",
      PILOT_CHECKOUT_ENABLED: "true",
      PILOT_RETAILER_ENABLED: "true",
      PILOT_STUDIO_FULFILMENT_ENABLED: "true",
      PILOT_CATALOGUE_ENABLED: "true",
      PILOT_CATALOGUE_DETAILS_ENABLED: "true",
      PILOT_CATALOGUE_REVIEW_ENABLED: "true",
      PILOT_CUSTOMER_STATE_ENABLED: "true",
    });
    let verificationCalls = 0;
    t.mock.method(globalThis, "fetch", async (input, options) => {
      assert.equal(
        String(input),
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      );
      verificationCalls++;
      const { secret, response } = JSON.parse(options.body);
      const hostname = {
        "fresh-marketplace-staff": "operator.example",
        "internal-control": "control.example",
        "internal-operations": "operator.example",
        "samsung-qa-operations": "shopsure-staff-qa-operations.pages.dev",
        "samsung-qa-control": "shopsure-staff-qa-control.pages.dev",
      }[response];
      return Response.json({
        success: secret === env.TURNSTILE_SECRET_KEY && Boolean(hostname),
        hostname,
        action: "staff-login",
      });
    });
    let fixturePeer = 1;
    const appOptions = {
      config,
      pool: runtime,
      log: () => {},
      peerIp: () => `127.0.0.${fixturePeer}`,
      fetcher: () => {
        throw new Error(
          "The fresh marketplace must not call a payment provider.",
        );
      },
    };
    let app = createApp(appOptions);

    assert.throws(
      () =>
        readConfig({
          ...env,
          PILOT_CHECKOUT_ENABLED: "true",
          PILOT_RETAILER_ENABLED: "true",
          PILOT_STUDIO_FULFILMENT_ENABLED: "true",
          PILOT_CATALOGUE_ENABLED: "false",
        }),
      /Studio fulfilment requires/,
    );

    async function request(
      path,
      {
        method = "GET",
        session,
        body,
        image,
        headers,
        status = 200,
        targetApp = app,
        base,
      } = {},
    ) {
      const response = await targetApp.request(
        base ? new URL(path, base) : path,
        {
          method,
          headers: {
            ...headers,
            ...(session && { cookie: session.cookie, ...session.headers }),
            ...((body !== undefined || image) && {
              "content-type": image ? "image/png" : "application/json",
              "x-shopsure-request": "1",
            }),
          },
          body:
            image ?? (body === undefined ? undefined : JSON.stringify(body)),
        },
      );
      const expected = Array.isArray(status) ? status : [status];
      assert.ok(
        expected.includes(response.status),
        `${method} ${path}: expected ${expected.join(" or ")}, received ${response.status}`,
      );
      return response;
    }
    const json = async (path, options) => (await request(path, options)).json();
    async function signIn(fields, staff = false) {
      const headers = staff ? { origin: staffOrigin } : nativeHeaders;
      const response = await request(
        staff ? "/api/auth/staff/sign-in/email" : "/api/auth/sign-in/email",
        {
          method: "POST",
          body: fields,
          headers: {
            ...headers,
            ...(staff && { "x-captcha-response": "fresh-marketplace-staff" }),
          },
        },
      );
      const cookie = response.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");
      assert.match(cookie, /shopsure\.session_token=/);
      return { cookie, headers, id: (await response.json()).user.id };
    }
    async function enroll(label, login = signIn) {
      fixturePeer += 1;
      const email = `fresh-${label}@example.invalid`;
      const password = secureFixtureValue();
      const code = createHmac("sha256", enrollmentSecret)
        .update(email)
        .digest("base64url");
      assert.deepEqual(
        await json("/api/auth/sign-up/email", {
          method: "POST",
          headers: nativeHeaders,
          body: { name: `Fresh fixture ${label}`, email, password, code },
        }),
        { ok: true },
      );
      return login({ email, password });
    }

    assert.deepEqual(await json("/health/ready"), { status: "ready" });
    await owner.query(
      "revoke select on shopsure.pilot_studio_orders from shopsure_runtime",
    );
    try {
      assert.deepEqual(await json("/health/ready", { status: 503 }), {
        status: "unavailable",
      });
    } finally {
      await owner.query(
        "grant select on shopsure.pilot_studio_orders to shopsure_runtime",
      );
    }
    assert.deepEqual(await json(cataloguePath), []);
    assert.deepEqual(await json(`${cataloguePath}/categories`), []);
    assert.deepEqual(
      await json(`${cataloguePath}?query=market&category=Bags&limit=1`),
      [],
    );
    const staff = await signIn(administrator, true);
    assert.equal(verificationCalls, 1);
    const centreInput = {
      name: "Fresh fixture pickup centre",
      key: randomUUID(),
    };
    const centre = await json("/api/pilot/centres", {
      method: "POST",
      session: staff,
      body: centreInput,
      status: 201,
    });
    assert.deepEqual(centre, {
      id: centreInput.key,
      name: centreInput.name,
      active: true,
    });
    const seller = await enroll("seller");
    const buyer = await enroll("buyer");
    const notificationsPath = "/api/account/notifications";
    const readNotifications = (session) => json(notificationsPath, { session });
    const markRead = (id, session, status, body = {}) =>
      json(`${notificationsPath}/${id}/read`, {
        method: "PUT",
        session,
        status,
        body,
      });
    assert.notEqual(seller.id, buyer.id);
    assert.equal((await json("/api/me", { session: buyer })).role, "customer");
    assert.deepEqual(await readNotifications(seller), []);
    assert.deepEqual(await readNotifications(buyer), []);
    assert.equal(await json(applicationPath, { session: seller }), null);
    await request("/api/retailer/studio/access", {
      session: seller,
      status: 403,
    });
    async function applyForStudio(session, shopName) {
      const application = await json(applicationPath, {
        method: "PUT",
        session,
        body: {
          shop_name: shopName,
          legal_name: "Synthetic retailer",
          adult: true,
          consent: true,
        },
      });
      const attached = await json(
        `${applicationPath}/document/${application.revision}`,
        { method: "PUT", session, image: await png("gray") },
      );
      const submitted = await json(`${applicationPath}/submit`, {
        method: "POST",
        session,
        body: { revision: attached.revision },
      });
      const reviewPath = `/api/admin/retailer-applications/${submitted.id}`;
      const reviewed = await request(`${reviewPath}/document`, {
        session: staff,
      });
      assert.equal(reviewed.headers.get("content-type"), "image/webp");
      const approved = await json(`${reviewPath}/decision`, {
        method: "POST",
        session: staff,
        body: {
          status: "approved",
          revision: submitted.revision,
          pickup_site_id: centre.id,
        },
      });
      return { submitted, approved };
    }
    const { submitted, approved } = await applyForStudio(
      seller,
      "Fresh fixture seller",
    );
    assert.equal(approved.status, "approved");
    assert.deepEqual(
      await json("/api/retailer/studio/access", { session: seller }),
      {
        retailer_id: approved.retailer_id,
        catalogue: true,
        orders: true,
      },
    );
    await request("/api/retailer/studio/access", {
      session: buyer,
      status: 403,
    });

    await t.test(
      "customers see only their own audit notifications and preserve read state",
      async () => {
        await request(notificationsPath, { status: 401 });
        await request(notificationsPath, { session: staff, status: 403 });
        const notifications = await readNotifications(seller);
        const { rows } = await owner.query(
          `select id::text, action, subject_id, occurred_at from shopsure.audit
          where subject_id=$1 and action in ('retailer_application_submitted','retailer_application_approved')
          order by shopsure.audit.id desc`,
          [submitted.id],
        );
        assert.equal(rows.length, 2);
        assert.deepEqual(
          notifications,
          rows.map((event) => ({
            ...event,
            occurred_at: event.occurred_at.toISOString(),
            read: false,
          })),
        );
        assert.deepEqual(await readNotifications(buyer), []);
        const approvedNotification = notifications.find(
          ({ action }) => action === "retailer_application_approved",
        );
        assert.ok(approvedNotification);
        const approvedId = approvedNotification.id;
        await markRead(approvedId, undefined, 401);
        await markRead(approvedId, staff, 403);
        const unowned = await markRead(approvedId, buyer, 404);
        assert.equal(unowned.code, "notification_not_found");
        await markRead(approvedId, seller, 400, { read: true });
        await markRead("invalid", seller, 400);
        assert.deepEqual(await readNotifications(seller), notifications);
        assert.deepEqual(await markRead(approvedId, seller), { read: true });
        assert.deepEqual(await markRead(approvedId, seller), { read: true });
        const readHistory = await owner.query(
          "select customer_id, audit_id::text from shopsure.customer_notification_reads",
        );
        assert.deepEqual(readHistory.rows, [
          { customer_id: seller.id, audit_id: approvedId },
        ]);
        app = createApp(appOptions);
        assert.deepEqual(
          await readNotifications(seller),
          notifications.map((event) => ({
            ...event,
            read: event.id === approvedId,
          })),
        );
        assert.deepEqual(await readNotifications(buyer), []);
      },
    );

    const photos = [await png("navy"), await png("olive"), await png("teal")];
    const publish = (id, active, session = seller, status) =>
      json(`${studioPath}/${id}/publication`, {
        method: "PUT",
        session,
        body: { active },
        status,
      });
    const ownedProduct = async (id) =>
      (await json(studioPath, { session: seller })).find(
        (row) => row.id === id,
      );
    const changeOptions = (id, body, status) =>
      json(`${studioPath}/${id}/variants/options`, {
        method: "PUT",
        session: seller,
        body,
        status,
      });
    const listingsPath = "/api/admin/pilot-products";
    const decision = (id, revision, action = "approve", options = {}) =>
      request(`${listingsPath}/${id}/review`, {
        method: "POST",
        session: staff,
        ...options,
        body: { action, expected_revision: revision, ...options.body },
      });
    async function createProduct(name, category, session = seller) {
      const description = `Synthetic ${name} for the isolated catalogue.`;
      const draft = await json(studioPath, {
        method: "POST",
        session,
        status: 201,
        body: {
          name,
          category,
          description,
          base_minor: 125,
          variants: [
            {
              size: null,
              colour: "Navy",
              stock: 2,
            },
          ],
        },
      });
      assert.equal(draft.active, false);
      await request(`${cataloguePath}/${draft.id}`, { status: 404 });
      await publish(draft.id, true, session, 409);
      for (const [index, image] of photos.entries()) {
        await request(`${studioPath}/${draft.id}/photo`, {
          method: "PUT",
          session,
          image,
          status: 201,
        });
        if (index === 1) await publish(draft.id, true, session, 409);
      }
      return { ...draft, category, description };
    }
    async function submitProduct(id, session = seller) {
      const listings = await json(studioPath, { session });
      assert.equal(
        listings.find((listing) => listing.id === id).review_required,
        true,
      );
      const submission = await publish(id, true, session);
      assert.equal(submission.active, false);
      assert.equal(submission.review_state, "pending_review");
      assert.match(submission.review_revision, /^[0-9a-f-]{36}$/i);
      assert.equal(new Set(submission.photo_keys).size, photos.length);
      return submission;
    }
    async function approveProduct(id, submission) {
      const approved = await decision(id, submission.review_revision);
      assert.equal((await approved.json()).active, true);
    }
    const bag = await createProduct("Market tote", "Bags");

    await t.test(
      "encrypted onboarding details prefill the same customer",
      async () => {
        const email = "fresh-detailed-enrollment@example.invalid";
        const password = secureFixtureValue();
        const messages = [];
        const targetApp = createApp({
          ...appOptions,
          config: {
            ...config,
            ONBOARDING_DETAILS_ENABLED: "true",
            PILOT_RETAILER_SELFIE_REQUIRED: "true",
            AUTH_EMAIL_OTP_ENABLED: "true",
            AUTH_EMAIL_OTP_RECIPIENTS: email,
            AUTH_EMAIL_OTP_SENDER: "shop@example.invalid",
            AUTH_EMAIL_OTP_RESEND_KEY: secureFixtureValue(),
          },
          ownerMailTransport: async (_url, options) => {
            messages.push(JSON.parse(options.body));
            return Response.json({ id: randomUUID() });
          },
        });
        fixturePeer += 1;
        const contact = {
          first_name: "Synthetic",
          surname: "Applicant",
          residential_address: "Fictional verification address",
          phone: "+263 771 234 567",
        };
        const post = (path, body, session, status = 200) =>
          request(path, {
            targetApp,
            headers: nativeHeaders,
            session,
            method: "POST",
            body,
            status,
          });
        await post("/api/auth/email-signup/request", { email });
        assert.deepEqual(messages.at(-1).to, [email]);
        await post("/api/auth/email-signup/confirm", {
          email,
          password,
          code: messages.at(-1).text.match(/\b\d{6}\b/)[0],
          details: contact,
        });
        const signed = await post("/api/auth/sign-in/email", {
          email,
          password,
        });
        const applicant = {
          headers: nativeHeaders,
          cookie: signed.headers
            .getSetCookie()
            .map((value) => value.split(";")[0])
            .join("; "),
        };
        const requirements = await json(applicationPath + "/requirements", {
          targetApp,
          session: applicant,
        });
        assert.deepEqual(requirements.contact, contact);
        assert.equal(requirements.email, email);
        assert.equal(requirements.email_code_required, true);
        assert.equal(
          (
            await json(applicationPath + "/requirements", {
              targetApp,
              session: buyer,
            })
          ).contact,
          null,
        );
        const details = {
          ...contact,
          document_type: "passport",
          document_number: "TEST-12345",
        };
        const saveDraft = {
          targetApp,
          method: "PUT",
          session: applicant,
          body: {
            shop_name: "Synthetic identity fixture",
            legal_name: "Synthetic Applicant",
            adult: true,
            consent: true,
            details,
          },
        };
        const [first, replay] = await Promise.all([
          json(applicationPath, saveDraft),
          json(applicationPath, saveDraft),
        ]);
        assert.deepEqual(replay, first);

        let draft = first;
        for (const kind of ["document", "selfie"]) {
          const target = `${applicationPath}/${kind}/${draft.revision}`;
          const upload = {
            targetApp,
            method: "PUT",
            session: applicant,
            image: await png("gray"),
          };
          draft = await json(target, upload);
          assert.deepEqual(await json(target, upload), draft);
          await request(target, {
            ...upload,
            image: await png("red"),
            status: 409,
          });
        }
        assert.deepEqual(await json(applicationPath, saveDraft), draft);
        assert.equal(draft.has_document, true);
        assert.equal(draft.has_selfie, true);
        const attachments = await owner.query(
          `select action from shopsure.audit where subject_id=$1
             and action in ('retailer_document_updated','retailer_selfie_updated')
             order by action`,
          [draft.id],
        );
        assert.deepEqual(
          attachments.rows.map((row) => row.action),
          ["retailer_document_updated", "retailer_selfie_updated"],
        );
        await post(
          applicationPath + "/email-code",
          { revision: draft.revision },
          applicant,
        );
        assert.deepEqual(messages.at(-1).to, [email]);
        const code = messages.at(-1).text.match(/\b\d{6}\b/)[0];
        await post(
          applicationPath + "/submit",
          {
            revision: draft.revision,
            code: code === "000000" ? "111111" : "000000",
          },
          applicant,
          403,
        );
        const submitted = await (
          await post(
            applicationPath + "/submit",
            { revision: draft.revision, code },
            applicant,
          )
        ).json();
        assert.equal(submitted.status, "submitted");
        assert.ok(!JSON.stringify(submitted).includes(details.document_number));
        const identityPath = `/api/admin/retailer-applications/${submitted.id}/identity`;
        await request(identityPath, {
          targetApp,
          session: applicant,
          status: 403,
        });
        const reviewed = await request(identityPath, {
          targetApp,
          session: staff,
        });
        assert.equal(
          reviewed.headers.get("cache-control"),
          "private, no-store",
        );
        assert.deepEqual(await reviewed.json(), details);
        await post(
          applicationPath + "/submit",
          { revision: draft.revision, code },
          applicant,
          409,
        );
        await post(
          `/api/admin/retailer-applications/${submitted.id}/decision`,
          {
            revision: submitted.revision,
            status: "rejected",
            reason: "Completed isolated test",
          },
          staff,
        );
        await request(identityPath, { targetApp, session: staff, status: 404 });
      },
    );

    await t.test(
      "eligible listings auto-publish, support live staff edits and remain removable by staff",
      async () => {
        const listing = await createProduct("Automatic fixture tote", "Bags");
        const targetApp = createApp({
          ...appOptions,
          config: { ...config, PILOT_CATALOGUE_MANUAL_REVIEW: "false" },
        });
        const publication = {
          targetApp,
          session: seller,
          method: "PUT",
          body: { active: true },
        };
        const published = await json(
          `${studioPath}/${listing.id}/publication`,
          publication,
        );
        assert.equal(published.review_state, "published");
        assert.equal(published.active, true);
        assert.equal(
          (await json(`${cataloguePath}/${listing.id}`, { targetApp })).id,
          listing.id,
        );
        const staffProduct = await json(
          `${listingsPath}/${listing.id}/review`,
          {
            targetApp,
            session: staff,
          },
        );
        const edits = {
          targetApp,
          method: "POST",
          body: {
            name: "Updated automatic fixture tote",
            category: "Bags",
            description: "Edited by Operations while live.",
            base_minor: staffProduct.base_minor + 100,
            expected_revision: staffProduct.details_revision,
          },
        };
        await request(`${listingsPath}/${listing.id}/details`, {
          ...edits,
          session: seller,
          status: 403,
        });
        const edited = await json(`${listingsPath}/${listing.id}/details`, {
          ...edits,
          session: staff,
        });
        assert.equal(edited.active, true);
        const publicListing = await json(`${cataloguePath}/${listing.id}`, {
          targetApp,
        });
        assert.equal(publicListing.name, edits.body.name);
        assert.equal(publicListing.description, edits.body.description);
        assert.equal(publicListing.price_minor, staffProduct.price_minor + 100);
        await request(`${listingsPath}/${listing.id}/details`, {
          ...edits,
          session: staff,
          status: 409,
        });
        const orders = await json(`${listingsPath}?q=Updated+automatic`, {
          targetApp,
          session: staff,
        });
        assert.deepEqual(
          orders.map(({ id, review_required }) => [id, review_required]),
          [[listing.id, false]],
        );
        await request(`${listingsPath}/${listing.id}/moderation`, {
          targetApp,
          session: staff,
          method: "POST",
          body: { blocked: true, expected_active: true },
        });
        await request(`${cataloguePath}/${listing.id}`, {
          targetApp,
          status: 404,
        });
        await request(`${studioPath}/${listing.id}/publication`, {
          ...publication,
          status: 409,
        });
      },
    );

    const otherSeller = await enroll("other-seller");
    await t.test(
      "only staff can approve or inspect submitted photos",
      async () => {
        await applyForStudio(otherSeller, "Other fixture seller");
        await publish(bag.id, true, buyer, 403);
        await publish(bag.id, true, otherSeller, 404);
        await request(`${listingsPath}/${bag.id}/review`, {
          session: staff,
          status: 404,
        });
        const submission = await submitProduct(bag.id);
        await request(`${cataloguePath}/${bag.id}`, { status: 404 });
        assert.deepEqual(await json(`${cataloguePath}?query=market`), []);
        await request("/api/cart", {
          method: "PUT",
          session: buyer,
          body: { variantId: bag.variants[0].id, quantity: 1 },
          headers: { "x-shopsure-cart-quantity": "0" },
          status: 409,
        });
        const [key] = submission.photo_keys;
        const staffPhoto = `${listingsPath}/${bag.id}/photo/${key}`;
        await request(`/media/${key}/main`, { status: 404 });
        await request(staffPhoto, { status: 401 });
        await request(staffPhoto, { session: buyer, status: 403 });
        await request(`${studioPath}/${bag.id}/photo/${key}`, {
          session: otherSeller,
          status: 404,
        });
        for (const photoKey of submission.photo_keys) {
          const photo = await request(
            `${listingsPath}/${bag.id}/photo/${photoKey}`,
            { session: staff },
          );
          assert.equal(photo.headers.get("content-type"), "image/webp");
          assert.match(photo.headers.get("cache-control"), /no-store/);
          assert.ok((await photo.arrayBuffer()).byteLength > 0);
        }
        const details = await json(`${listingsPath}/${bag.id}/review`, {
          session: staff,
        });
        assert.equal(details.review_revision, submission.review_revision);
        assert.equal(details.description, bag.description);
        assert.deepEqual(details.photo_keys, submission.photo_keys);
        await decision(bag.id, submission.review_revision, "approve", {
          session: buyer,
          status: 403,
        });
        const concurrent = await Promise.all([
          decision(bag.id, submission.review_revision, "approve", {
            status: [200, 409],
          }),
          decision(bag.id, submission.review_revision, "approve", {
            status: [200, 409],
          }),
        ]);
        assert.deepEqual(
          concurrent.map(({ status }) => status).sort(),
          [200, 409],
        );
        assert.equal((await json(`${cataloguePath}/${bag.id}`)).id, bag.id);
        await request(`/media/${key}/main`);
        const stockPath = `${studioPath}/${bag.id}/variants/${bag.variants[0].id}`;
        const changedStock = await json(stockPath, {
          method: "PUT",
          session: seller,
          body: { stock: 3, expected_stock: 2 },
        });
        assert.equal(changedStock.stock, 3);
        const rows = await json(studioPath, { session: seller });
        assert.equal(rows.find(({ id }) => id === bag.id).active, true);
        const { rows: events } = await owner.query(
          "select action, actor_id from shopsure.audit where subject_id=$1 and action in ('pilot_product_submitted','pilot_product_approved') order by id",
          [bag.id],
        );
        assert.deepEqual(events, [
          { action: "pilot_product_submitted", actor_id: seller.id },
          { action: "pilot_product_approved", actor_id: staff.id },
        ]);
      },
    );

    const secondBag = await createProduct("Market satchel", "Bags");
    await t.test(
      "corrected listings require a new staff decision",
      async () => {
        const submitted = await submitProduct(secondBag.id);
        await decision(
          secondBag.id,
          submitted.review_revision,
          "request_changes",
          {
            status: 400,
          },
        );
        await decision(
          secondBag.id,
          submitted.review_revision,
          "request_changes",
          {
            body: { reason: "Describe the closure." },
          },
        );
        await decision(secondBag.id, submitted.review_revision, "approve", {
          status: 409,
        });
        const listings = await json(studioPath, { session: seller });
        const listing = listings.find(({ id }) => id === secondBag.id);
        await json(`${studioPath}/${listing.id}/details`, {
          method: "PUT",
          session: seller,
          body: {
            name: listing.name,
            category: listing.category,
            description: `${listing.description} Includes a zip closure.`,
            base_minor: listing.base_minor,
            expected_revision: listing.details_revision,
          },
        });
        const revised = await submitProduct(secondBag.id);
        assert.notEqual(revised.review_revision, submitted.review_revision);
        await decision(secondBag.id, submitted.review_revision, "approve", {
          status: 409,
        });
        await request(`${cataloguePath}/${secondBag.id}`, { status: 404 });
        await approveProduct(secondBag.id, revised);
        assert.match(
          (await json(`${cataloguePath}/${secondBag.id}`)).description,
          /zip closure/,
        );

        assert.equal((await publish(secondBag.id, false)).active, false);
        const [oldCover] = revised.photo_keys;
        const replacement = await json(
          `${studioPath}/${secondBag.id}/photo/${oldCover}`,
          { method: "PUT", session: seller, image: await png("brown") },
        );
        const updatedGallery = await submitProduct(secondBag.id);
        assert.deepEqual(updatedGallery.photo_keys, replacement.photo_keys);
        await decision(secondBag.id, revised.review_revision, "approve", {
          status: 409,
        });
        await request(`/media/${updatedGallery.photo_keys[0]}/main`, {
          status: 404,
        });
        await approveProduct(secondBag.id, updatedGallery);
        assert.equal(
          (await json(`${cataloguePath}/${secondBag.id}`)).image_key,
          updatedGallery.photo_keys[0],
        );

        const { rows: events } = await owner.query(
          "select action from shopsure.audit where subject_id=$1 and action in ('pilot_product_changes_requested','pilot_product_unpublished') order by id",
          [secondBag.id],
        );
        assert.deepEqual(events, [
          { action: "pilot_product_changes_requested" },
          { action: "pilot_product_unpublished" },
        ]);
      },
    );

    const shoe = await createProduct("Market trainer", "Shoes");
    await t.test("footwear needs a size before it enters review", async () => {
      const missingSize = await publish(shoe.id, true, seller, 409);
      assert.equal(missingSize.code, "product_needs_shoe_sizes");
      const { details_revision } = await ownedProduct(shoe.id);
      const option = {
        id: shoe.variants[0].id,
        size: "42",
        colour: "Navy",
        expected_revision: details_revision,
      };
      assert.deepEqual(await changeOptions(shoe.id, option), {
        id: option.id,
        size: "42",
        colour: "Navy",
        stock: 2,
      });
      const stale = await changeOptions(
        shoe.id,
        { ...option, size: "43" },
        409,
      );
      assert.equal(stale.code, "product_details_changed");
      const pending = await submitProduct(shoe.id);
      await changeOptions(
        shoe.id,
        {
          ...option,
          size: "43",
          expected_revision: (await ownedProduct(shoe.id)).details_revision,
        },
        409,
      );
      await approveProduct(shoe.id, pending);
      const published = await json(`${cataloguePath}/${shoe.id}`);
      assert.equal(published.variants[0].size, "42");
    });
    const names = (rows) => rows.map(({ name }) => name);
    const itemIds = (rows) => rows.map(({ id }) => id);
    const browse = (query) =>
      json(`${cataloguePath}?${query}`, { session: buyer });
    const categories = () =>
      json(`${cataloguePath}/categories`, { session: buyer });
    assert.deepEqual((await categories()).sort(), ["Bags", "Shoes"]);
    const publicBag = (await browse("limit=12")).find(
      (row) => row.id === bag.id,
    );
    assert.equal(publicBag.category, "Bags");
    assert.equal(Object.hasOwn(publicBag, "description"), false);
    const detail = await json(`${cataloguePath}/${bag.id}`, { session: buyer });
    assert.equal(detail.description, bag.description);
    assert.equal(detail.category, "Bags");
    assert.equal(detail.price_minor, 125);
    assert.deepEqual(names(await browse("query=trainer")), [shoe.name]);

    const wishlistPath = "/api/account/wishlist";
    const readWishlist = (session) => json(wishlistPath, { session });
    const setSaved = (id, body, session, status) =>
      json(`${wishlistPath}/${id}`, { method: "PUT", body, session, status });
    app = createApp({
      ...appOptions,
      config: { ...config, PILOT_CUSTOMER_STATE_ENABLED: "false" },
    });
    await request(wishlistPath, { session: buyer, status: 404 });
    await setSaved(shoe.id, { saved: true }, buyer, 404);
    app = createApp(appOptions);
    await request(wishlistPath, { status: 401 });
    await request(wishlistPath, { session: staff, status: 403 });
    assert.deepEqual(await readWishlist(buyer), []);
    assert.deepEqual(await readWishlist(seller), []);
    await setSaved(
      shoe.id,
      { saved: true, customer_id: seller.id },
      buyer,
      400,
    );
    await setSaved(shoe.id, { saved: "true" }, buyer, 400);
    const missingProduct = await setSaved(
      randomUUID(),
      { saved: true },
      buyer,
      404,
    );
    assert.equal(missingProduct.code, "product_not_found");
    assert.deepEqual(
      await Promise.all([
        setSaved(shoe.id, { saved: true }, buyer),
        setSaved(shoe.id, { saved: true }, buyer),
      ]),
      [{ saved: true }, { saved: true }],
    );
    const savedRecord = () =>
      owner.query(
        "select saved_at from shopsure.customer_wishlist where customer_id=$1 and product_id=$2",
        [buyer.id, shoe.id],
      );
    const originalSave = (await savedRecord()).rows;
    assert.equal(originalSave.length, 1);
    assert.deepEqual(await setSaved(shoe.id, { saved: true }, buyer), {
      saved: true,
    });
    assert.deepEqual(await setSaved(shoe.id, { saved: false }, seller), {
      saved: false,
    });
    assert.deepEqual(await setSaved(bag.id, { saved: true }, seller), {
      saved: true,
    });
    assert.deepEqual((await savedRecord()).rows, originalSave);
    const reusedBackend = await runtime.connect();
    const readScopedProducts = async () =>
      (
        await reusedBackend.query(
          "select product_id from shopsure.customer_wishlist",
        )
      ).rows;
    try {
      assert.deepEqual(await readScopedProducts(), []);
      await reusedBackend.query("begin");
      await reusedBackend.query(
        "select set_config('shopsure.customer_id', $1, true)",
        [buyer.id],
      );
      assert.deepEqual(await readScopedProducts(), [{ product_id: shoe.id }]);
      await reusedBackend.query("commit");
      assert.deepEqual(await readScopedProducts(), []);
      await reusedBackend.query("begin");
      await reusedBackend.query(
        "select set_config('shopsure.customer_id', $1, true)",
        [seller.id],
      );
      assert.deepEqual(await readScopedProducts(), [{ product_id: bag.id }]);
      await reusedBackend.query("rollback");
      assert.deepEqual(await readScopedProducts(), []);
    } finally {
      reusedBackend.release(true);
    }
    const shoeDetail = await json(`${cataloguePath}/${shoe.id}`);
    app = createApp(appOptions);
    assert.deepEqual(await readWishlist(buyer), [
      {
        id: shoe.id,
        name: shoe.name,
        price_minor: 125,
        image_key: shoeDetail.image_key,
        active: true,
      },
    ]);
    assert.deepEqual(itemIds(await readWishlist(seller)), [bag.id]);

    const bagIds = [bag.id, secondBag.id].sort();
    assert.deepEqual(itemIds(await browse("limit=1&category=Bags")), [
      bagIds[0],
    ]);
    assert.deepEqual(itemIds(await browse("limit=1&category=Shoes")), [
      shoe.id,
    ]);
    assert.deepEqual(
      itemIds(await browse(`limit=1&category=Bags&after=${bagIds[0]}`)),
      [bagIds[1]],
    );
    assert.deepEqual(
      await browse(`limit=1&category=Bags&after=${bagIds[1]}`),
      [],
    );
    assert.deepEqual(
      itemIds(await browse("query=market&category=Bags&limit=1")),
      [bagIds[0]],
    );
    assert.deepEqual(
      itemIds(await browse("query=market&category=Shoes&limit=1")),
      [shoe.id],
    );
    assert.deepEqual(
      itemIds(
        await browse(`query=market&category=Bags&limit=1&after=${bagIds[0]}`),
      ),
      [bagIds[1]],
    );
    assert.deepEqual(await browse("category=Accessories"), []);
    for (const invalid of [
      "category=unknown",
      "limit=101",
      "query=market&limit=25",
      "after=invalid",
    ]) {
      await request(`${cataloguePath}?${invalid}`, { status: 400 });
    }

    await t.test(
      "delivery preferences persist by account and reject stale writes",
      async () => {
        const path = "/api/account/preferences";
        const read = (session) => json(path, { session });
        const write = (session, delivery_town, expected_town, status) =>
          json(path, {
            method: "PUT",
            session,
            body: { delivery_town, expected_town },
            status,
          });
        app = createApp({
          ...appOptions,
          config: { ...config, PILOT_CUSTOMER_STATE_ENABLED: "false" },
        });
        await request(path, { session: buyer, status: 404 });
        await write(buyer, "Harare", null, 404);
        app = createApp(appOptions);
        await request(path, { status: 401 });
        await request(path, { session: staff, status: 403 });
        await write(undefined, "Harare", null, 401);
        await write(staff, "Harare", null, 403);
        assert.deepEqual(await read(buyer), { delivery_town: null });
        assert.deepEqual(await read(seller), { delivery_town: null });
        for (const town of ["  ", "x".repeat(81), "East\u0085West"]) {
          const invalid = await write(buyer, town, null, 400);
          assert.equal(invalid.code, "invalid_input");
        }
        for (const body of [
          { delivery_town: "Harare" },
          {
            delivery_town: "Harare",
            expected_town: null,
            customer_id: seller.id,
          },
        ]) {
          await request(path, {
            method: "PUT",
            session: buyer,
            body,
            status: 400,
          });
        }
        assert.deepEqual(await write(buyer, "  Harare  ", null), {
          delivery_town: "Harare",
        });
        assert.deepEqual(await write(buyer, "Harare", null), {
          delivery_town: "Harare",
        });
        assert.deepEqual(await write(seller, "Mutare", null), {
          delivery_town: "Mutare",
        });

        const outcomes = await Promise.all(
          ["Bulawayo", "Gweru"].map((delivery_town) =>
            app.request(path, {
              method: "PUT",
              headers: {
                cookie: buyer.cookie,
                ...buyer.headers,
                "content-type": "application/json",
                "x-shopsure-request": "1",
              },
              body: JSON.stringify({ delivery_town, expected_town: "Harare" }),
            }),
          ),
        );
        assert.deepEqual(
          outcomes.map(({ status }) => status).sort(),
          [200, 409],
        );
        const winner = (
          await outcomes.find(({ status }) => status === 200).json()
        ).delivery_town;
        assert.equal(winner, outcomes[0].status === 200 ? "Bulawayo" : "Gweru");
        assert.equal(
          (await outcomes.find(({ status }) => status === 409).json()).code,
          "preferences_changed",
        );
        const stale = await write(buyer, "Kwekwe", "Harare", 409);
        assert.equal(stale.code, "preferences_changed");
        app = createApp(appOptions);
        assert.deepEqual(await read(buyer), { delivery_town: winner });
        assert.deepEqual(await read(seller), { delivery_town: "Mutare" });
        const persisted = await owner.query(
          "select customer_id, delivery_town from shopsure.customer_preferences order by delivery_town",
        );
        assert.deepEqual(persisted.rows, [
          { customer_id: buyer.id, delivery_town: winner },
          { customer_id: seller.id, delivery_town: "Mutare" },
        ]);
        assert.deepEqual(await write(buyer, null, winner), {
          delivery_town: null,
        });
        assert.deepEqual(await write(buyer, null, winner), {
          delivery_town: null,
        });
        assert.deepEqual(await read(buyer), { delivery_town: null });
        assert.deepEqual(await read(seller), { delivery_town: "Mutare" });
      },
    );

    const variantId = shoe.variants[0].id;
    const recipient = {
      method: "pickup",
      recipient: "Synthetic buyer",
      phone: "+263 771 234 567",
    };
    await json("/api/cart", {
      method: "PUT",
      session: buyer,
      body: { variantId, quantity: 1 },
      headers: { "x-shopsure-cart-quantity": "0" },
    });
    const quote = () => ({ method: "POST", session: buyer, body: recipient });
    const offer = await json("/api/checkout/pilot/quote", quote());
    assert.equal(offer.mode, "no_money_pilot");
    assert.equal(offer.total_minor, 125);
    assert.equal(offer.items[0].variant_id, variantId);
    await publish(shoe.id, false, buyer, 403);
    assert.equal((await publish(shoe.id, false)).active, false);
    const originalOption = await changeOptions(
      shoe.id,
      {
        id: variantId,
        size: "43",
        colour: "Navy",
        expected_revision: (await ownedProduct(shoe.id)).details_revision,
      },
      409,
    );
    assert.equal(originalOption.code, "variant_options_locked");
    await request(`${cataloguePath}/${shoe.id}`, {
      session: buyer,
      status: 404,
    });
    assert.deepEqual(await browse("query=market&category=Shoes&limit=1"), []);
    assert.deepEqual(await categories(), ["Bags"]);
    await request("/api/checkout/pilot/quote", { ...quote(), status: 409 });
    assert.deepEqual(await readWishlist(buyer), [
      {
        id: shoe.id,
        name: "Unavailable product",
        price_minor: null,
        image_key: null,
        active: false,
      },
    ]);
    const withdrawn = await setSaved(shoe.id, { saved: true }, seller, 404);
    assert.equal(withdrawn.code, "product_not_found");
    assert.deepEqual(await setSaved(shoe.id, { saved: false }, buyer), {
      saved: false,
    });
    assert.deepEqual(await setSaved(shoe.id, { saved: false }, buyer), {
      saved: false,
    });
    assert.deepEqual(await readWishlist(buyer), []);
    await request("/api/auth/sign-out", {
      method: "POST",
      body: {},
      session: buyer,
    });
    await request(wishlistPath, { session: buyer, status: 401 });
    await request("/api/account/preferences", { session: buyer, status: 401 });
    await request(notificationsPath, { session: buyer, status: 401 });
    await setSaved(bag.id, { saved: true }, buyer, 401);
    assert.deepEqual(itemIds(await readWishlist(seller)), [bag.id]);
    const remainingSaved = await owner.query(
      "select customer_id, product_id from shopsure.customer_wishlist",
    );
    assert.deepEqual(remainingSaved.rows, [
      { customer_id: seller.id, product_id: bag.id },
    ]);
    const heldListing = await owner.query(
      `select p.active, v.id, v.stock from shopsure.products p
    join shopsure.variants v on v.product_id=p.id where p.id=$1`,
      [shoe.id],
    );
    assert.deepEqual(heldListing.rows, [
      { active: false, id: variantId, stock: 2 },
    ]);
    const withdrawal = await owner.query(
      "select actor_id from shopsure.audit where action='pilot_product_unpublished' and subject_id=$1",
      [shoe.id],
    );
    assert.deepEqual(withdrawal.rows, [{ actor_id: seller.id }]);
    assert.deepEqual((await stockCounts()).rows, [
      { products: 4, variants: 4, orders: 0, demo_orders: 0 },
    ]);
    assert.equal(
      (await owner.query("select id from shopsure.pilot_orders")).rowCount,
      0,
    );

    await t.test(
      "a no-money confirmation notifies only the order's customer",
      async () => {
        const customer = await enroll("notification-buyer");
        assert.deepEqual(await readNotifications(customer), []);
        const discoveryPaths = [
          `${cataloguePath}?limit=10`,
          `${cataloguePath}?query=market`,
          `${cataloguePath}?category=Bags&limit=10`,
        ];
        for (const path of discoveryPaths) {
          assert.ok((await json(path)).some(({ id }) => id === bag.id));
        }
        assert.ok((await json(`${cataloguePath}/categories`)).includes("Bags"));
        const variantId = bag.variants[0].id;
        const {
          rows: [{ stock }],
        } = await owner.query(
          "select stock from shopsure.variants where id=$1",
          [variantId],
        );
        assert.ok(stock > 0);
        const recipient = {
          method: "pickup",
          recipient: "Synthetic buyer",
          phone: "+263 771 234 567",
        };
        await request("/api/cart", {
          method: "PUT",
          session: customer,
          body: { variantId, quantity: stock },
          headers: { "x-shopsure-cart-quantity": "0" },
        });
        const quote = await json("/api/checkout/pilot/quote", {
          method: "POST",
          session: customer,
          body: recipient,
        });
        const order = await json("/api/checkout/pilot/confirm", {
          method: "POST",
          session: customer,
          status: 201,
          body: {
            details: recipient,
            quote_id: quote.quote_id,
            expires_at: quote.expires_at,
            quote_signature: quote.quote_signature,
            idempotency_key: randomUUID(),
          },
        });
        assert.equal(order.mode, "no_money_pilot");
        for (const path of discoveryPaths) {
          assert.ok(!(await json(path)).some(({ id }) => id === bag.id));
        }
        const soldOut = await json(`${cataloguePath}/${bag.id}`);
        assert.equal(soldOut.variants[0].inStock, false);
        const events = await readNotifications(customer);
        assert.equal(events.length, 1);
        assert.equal(events[0].action, "pilot_order_confirmed");
        assert.equal(events[0].subject_id, order.id);
        assert.equal(events[0].read, false);
        assert.equal(
          (await readNotifications(seller)).some(
            ({ subject_id }) => subject_id === order.id,
          ),
          false,
        );
        const foreign = await markRead(events[0].id, seller, 404);
        assert.equal(foreign.code, "notification_not_found");
        await request(`/api/orders/${order.id}/pilot-cancel`, {
          method: "POST",
          session: customer,
          body: {},
        });
        for (const path of discoveryPaths) {
          assert.ok((await json(path)).some(({ id }) => id === bag.id));
        }
        assert.ok((await json(`${cataloguePath}/categories`)).includes("Bags"));
        assert.deepEqual((await stockCounts()).rows, [
          { products: 4, variants: 4, orders: 0, demo_orders: 0 },
        ]);
      },
    );

    await t.test(
      "HTTPS QA checkout keeps orders and notifications customer-scoped",
      async (qaTest) => {
        const base = "https://shopsure-shopsure-qa-api.54llhf.easypanel.host";
        const headers = { "expo-origin": "shopsure-pilotci://" };
        const qaEnv = {
          NODE_ENV: "production",
          DATABASE_URL: databaseUrl,
          BETTER_AUTH_URL: base,
          BETTER_AUTH_SECRET: secureFixtureValue(),
          TRUSTED_ORIGINS: headers["expo-origin"],
          AUTH_GOOGLE_ENABLED: "true",
          GOOGLE_CLIENT_ID: "fixture-client",
          GOOGLE_CLIENT_SECRET: "fixture-secret",
          QA_CHECKOUT_ENABLED: "true",
          UPLOAD_ROOT: uploadRoot,
        };
        const qa = createApp({ ...appOptions, config: readConfig(qaEnv) });
        const options = { base, targetApp: qa };
        const call = (path, extra) => request(path, { ...options, ...extra });
        const body = (path, extra) => json(path, { ...options, ...extra });
        const login = async (fields) => {
          fixturePeer++;
          const response = await call("/api/auth/sign-in/email", {
            method: "POST",
            headers,
            body: fields,
          });
          const cookie = response.headers
            .getSetCookie()
            .map((value) => value.split(";")[0])
            .join("; ");
          assert.match(cookie, /__Secure-shopsure\.session_token=/);
          return { cookie, headers, id: (await response.json()).user.id };
        };
        const customer = await enroll("https-qa-buyer", login);
        const other = await enroll("https-qa-other", login);
        assert.deepEqual(await body("/health/ready"), { status: "ready" });
        const me = await body("/api/me", { session: customer });
        assert.equal(me.pilot_checkout, true);
        assert.equal(me.notifications, true);
        assert.equal(me.pilot_retailer, undefined);
        const marketplace = {
          base,
          session: customer,
          targetApp: createApp({
            ...appOptions,
            config: readConfig({ ...qaEnv, QA_MARKETPLACE_ENABLED: "true" }),
          }),
        };
        const buyer = await json("/api/me", marketplace);
        assert.equal(buyer.pilot_checkout, true);
        assert.equal(buyer.notifications, true);
        assert.equal(buyer.pilot_retailer, true);
        assert.equal(buyer.pilot_catalogue_details, true);
        assert.equal(buyer.pilot_studio_fulfilment, true);
        assert.equal(buyer.pilot_catalogue, undefined);
        assert.equal(await json(applicationPath, marketplace), null);
        await request("/api/retailer/studio/access", {
          ...marketplace,
          status: 403,
        });
        await request("/api/pilot/fulfilment", { ...marketplace, status: 404 });
        await call("/api/pilot/centres", { session: customer, status: 404 });
        await call("/api/pilot/fulfilment", { session: customer, status: 404 });
        await call("/api/checkout", {
          method: "POST",
          session: customer,
          body: {},
          status: 503,
        });
        await call("/api/cart", {
          method: "PUT",
          session: customer,
          body: { variantId: bag.variants[0].id, quantity: 1 },
          headers: { "x-shopsure-cart-quantity": "0" },
        });
        const details = {
          method: "pickup",
          recipient: "QA buyer",
          phone: "+263 771 234 567",
        };
        const quotePath = "/api/checkout/pilot/quote";
        await call(quotePath, { method: "POST", body: details, status: 401 });
        const quoted = await body(quotePath, {
          method: "POST",
          session: customer,
          body: details,
        });
        const confirmPath = "/api/checkout/pilot/confirm";
        const confirmation = {
          method: "POST",
          session: customer,
          body: {
            details,
            quote_id: quoted.quote_id,
            expires_at: quoted.expires_at,
            quote_signature: quoted.quote_signature,
            idempotency_key: randomUUID(),
          },
        };
        const order = await body(confirmPath, { ...confirmation, status: 201 });
        assert.equal(order.mode, "no_money_pilot");
        assert.equal((await body(confirmPath, confirmation)).id, order.id);
        assert.equal(
          (await body("/api/orders/" + order.id, { session: customer })).id,
          order.id,
        );
        await call("/api/orders/" + order.id, { session: other, status: 404 });
        const notifications = await body(notificationsPath, {
          session: customer,
        });
        assert.equal(notifications.length, 1);
        assert.equal(notifications[0].subject_id, order.id);
        assert.deepEqual(await body(notificationsPath, { session: other }), []);
        const operator = "https://shopsure-staff-qa-operations.pages.dev";
        const shared = {
          base,
          targetApp: createApp({
            ...appOptions,
            config: readConfig({
              ...qaEnv,
              QA_MARKETPLACE_ENABLED: "true",
              QA_RETAILER_HANDOFF_ENABLED: "true",
              STAFF_OPERATOR_ORIGIN: operator,
              TURNSTILE_SECRET_KEY: env.TURNSTILE_SECRET_KEY,
              TRUSTED_ORIGINS: headers["expo-origin"] + "," + operator,
            }),
          }),
        };
        await request("/api/auth/staff/sign-in/email", {
          ...shared,
          method: "POST",
          headers,
          body: administrator,
          status: 403,
        });
        fixturePeer++;
        const staffLogin = await request("/api/auth/staff/sign-in/email", {
          ...shared,
          method: "POST",
          headers: {
            origin: operator,
            "x-captcha-response": "samsung-qa-operations",
          },
          body: administrator,
        });
        const qaStaff = {
          headers: { origin: operator },
          cookie: staffLogin.headers
            .getSetCookie()
            .map((value) => value.split(";")[0])
            .join("; "),
        };
        await qaTest.test(
          "collection checkout keeps city, price and stock correct under concurrent retries",
          async () => {
            const collectionApp = createApp({
              ...appOptions,
              config: readConfig({
                ...qaEnv,
                QA_MARKETPLACE_ENABLED: "true",
                QA_RETAILER_HANDOFF_ENABLED: "true",
                QA_COLLECTION_ONLY_ENABLED: "true",
                PILOT_CUSTOMER_STATE_ENABLED: "true",
                STAFF_OPERATOR_ORIGIN: operator,
                TURNSTILE_SECRET_KEY: env.TURNSTILE_SECRET_KEY,
                TRUSTED_ORIGINS: headers["expo-origin"] + "," + operator,
              }),
            });
            const collection = {
              base,
              targetApp: collectionApp,
              session: customer,
            };
            assert.deepEqual(await json("/health/ready", collection), {
              status: "ready",
            });
            const preferencesPath = "/api/account/preferences";
            await json(preferencesPath, {
              ...collection,
              method: "PUT",
              body: { delivery_town: "Norton", expected_town: null },
            });
            assert.equal(
              (await json(preferencesPath, collection)).delivery_town,
              "Norton",
            );
            assert.equal(
              (await json(preferencesPath, { ...collection, session: other }))
                .delivery_town,
              null,
            );
            const norton = randomUUID();
            const gweru = randomUUID();
            const variantId = bag.variants[0].id;
            await owner.query(
              "insert into shopsure.pickup_sites(id,name) values ($1,'Fixture Norton'),($2,'Fixture Gweru')",
              [norton, gweru],
            );
            const ratePath = "/api/admin/pilot-collection-rates";
            const admin = { ...collection, session: qaStaff };
            const { tariff } = await json(ratePath, admin);
            let revision = tariff.revision;
            async function saveRate(change) {
              const saved = await json(ratePath, {
                ...admin,
                method: "POST",
                body: { ...change, expected_revision: revision },
              });
              revision = saved.revision;
            }
            const tariffFor = (base_minor) => ({
              type: "tariff",
              per_km_milli_minor: 2000,
              base_minor,
              minimum_minor: 0,
            });
            await saveRate(tariffFor(100));
            await saveRate({
              type: "destination",
              centre_id: norton,
              city: "Norton",
              fixed_minor: null,
            });
            await saveRate({
              type: "destination",
              centre_id: gweru,
              city: "Gweru",
              fixed_minor: 475,
            });
            await saveRate({
              type: "route",
              centre_id: norton,
              origin_id: centre.id,
              distance_m: 40000,
            });
            await request(ratePath, {
              ...admin,
              method: "POST",
              status: 409,
              body: { ...tariffFor(100), expected_revision: tariff.revision },
            });
            const {
              rows: [{ stock }],
            } = await owner.query(
              "select stock from shopsure.variants where id=$1",
              [variantId],
            );
            assert.ok(stock > 0);
            await owner.query(
              "update shopsure.variants set stock=1 where id=$1",
              [variantId],
            );
            for (const session of [customer, other]) {
              await request("/api/cart", {
                ...collection,
                session,
                method: "PUT",
                body: { variantId, quantity: 1 },
                headers: { "x-shopsure-cart-quantity": "0" },
              });
            }
            assert.equal(
              (await json("/api/checkout/preview", collection)).collection_only,
              true,
            );
            const optionsPath = "/api/checkout/pilot/collection-options";
            const nortonOptions = await json(
              optionsPath + "?city=Norton",
              collection,
            );
            assert.ok(nortonOptions.cities.includes("Gweru"));
            assert.deepEqual(
              nortonOptions.centres.map(({ id }) => id),
              [norton],
            );
            assert.deepEqual(
              (await json(optionsPath + "?city=Gweru", collection)).centres.map(
                ({ id }) => id,
              ),
              [gweru],
            );
            assert.deepEqual(
              (await json(optionsPath + "?city=Harare", collection)).centres,
              [],
            );
            async function quoteFor(session, fields) {
              return json(quotePath, {
                ...collection,
                session,
                method: "POST",
                body: fields,
              });
            }
            await request(quotePath, {
              ...collection,
              method: "POST",
              status: 409,
              body: {
                ...details,
                method: "delivery",
                address: {
                  street: "Fixture Road",
                  area: "Fixture",
                  town: "Norton",
                },
              },
            });
            await request(quotePath, {
              ...collection,
              method: "POST",
              status: 409,
              body: {
                ...details,
                collection: { id: norton, city: "Gweru" },
              },
            });
            const pickupDetails = {
              ...details,
              collection: { id: norton, city: "Norton" },
            };
            const fixed = await quoteFor(customer, {
              ...details,
              collection: { id: gweru, city: "Gweru" },
            });
            assert.equal(fixed.shipping_minor, 475);
            assert.equal(fixed.delivery_distance_m, undefined);
            const old = await quoteFor(customer, pickupDetails);
            assert.equal(old.shipping_minor, 180);
            assert.equal(old.delivery_distance_m, 40000);
            const latencies = [];
            for (let wave = 0; wave < 8; wave++) {
              await Promise.all(
                Array.from({ length: 8 }, async (_, index) => {
                  const start = performance.now();
                  const quote = await quoteFor(
                    index % 2 ? other : customer,
                    pickupDetails,
                  );
                  latencies.push(performance.now() - start);
                  assert.equal(quote.shipping_minor, 180);
                  assert.equal(quote.pickup_site.id, norton);
                }),
              );
            }
            latencies.sort((a, b) => a - b);
            console.info(
              `Collection QA rehearsal: 64 quotes at concurrency 8, p95 ${latencies[60].toFixed(1)} ms`,
            );
            const confirmQuoted = (quote, session, key, status) =>
              request(confirmPath, {
                ...collection,
                session,
                status,
                method: "POST",
                body: {
                  details: quote.recipient,
                  quote_id: quote.quote_id,
                  expires_at: quote.expires_at,
                  quote_signature: quote.quote_signature,
                  idempotency_key: key,
                },
              });
            await saveRate(tariffFor(150));
            await confirmQuoted(old, customer, randomUUID(), 409);
            const current = await quoteFor(customer, pickupDetails);
            assert.equal(current.shipping_minor, 230);
            const competitor = await quoteFor(other, pickupDetails);
            const key = randomUUID();
            const competitors = await Promise.all([
              ...Array.from({ length: 12 }, () =>
                confirmQuoted(current, customer, key, [200, 201, 409]),
              ),
              confirmQuoted(competitor, other, randomUUID(), [201, 409]),
            ]);
            assert.equal(
              competitors.filter(({ status }) => status === 201).length,
              1,
            );
            const successes = await Promise.all(
              competitors
                .filter((response) => response.ok)
                .map((response) => response.json()),
            );
            assert.equal(new Set(successes.map(({ id }) => id)).size, 1);
            assert.equal(successes[0].pickup_site.id, norton);
            assert.equal(
              (
                await owner.query(
                  "select stock from shopsure.variants where id=$1",
                  [variantId],
                )
              ).rows[0].stock,
              0,
            );
            assert.equal(
              (
                await owner.query(
                  "select centre_id from shopsure.pilot_pickups where id=$1",
                  [successes[0].id],
                )
              ).rows[0].centre_id,
              norton,
            );
            const winner = competitors.at(-1).ok ? other : customer;
            const remaining = competitors.at(-1).ok ? customer : other;
            await request("/api/orders/" + successes[0].id + "/pilot-cancel", {
              ...collection,
              session: winner,
              method: "POST",
              body: {},
            });
            await request("/api/cart", {
              ...collection,
              session: remaining,
              method: "PUT",
              headers: { "x-shopsure-cart-quantity": "1" },
              body: { variantId, quantity: 0 },
            });
            assert.equal(
              (
                await owner.query(
                  "select stock from shopsure.variants where id=$1",
                  [variantId],
                )
              ).rows[0].stock,
              1,
            );
            await owner.query(
              "update shopsure.variants set stock=$2 where id=$1",
              [variantId, stock],
            );
          },
        );
        assert.equal(
          (await json("/api/staff/account", { ...shared, session: qaStaff }))
            .role,
          "admin",
        );
        assert.equal(
          (await json("/api/me", { ...shared, session: qaStaff }))
            .pilot_fulfilment_search,
          true,
        );
        await request("/api/pilot/fulfilment", { ...shared, session: qaStaff });
        await request("/api/pilot/fulfilment", {
          ...shared,
          session: { ...qaStaff, headers },
          status: 403,
        });

        const courierEnv = {
          ...qaEnv,
          QA_MARKETPLACE_ENABLED: "true",
          QA_RETAILER_HANDOFF_ENABLED: "true",
          QA_COURIER_HANDOFF_ENABLED: "true",
          STAFF_OPERATOR_ORIGIN: operator,
          TURNSTILE_SECRET_KEY: env.TURNSTILE_SECRET_KEY,
          TRUSTED_ORIGINS: headers["expo-origin"] + "," + operator,
        };
        await qaTest.test(
          "open QA OTPs are restricted to customer signup and retailer applications",
          async () => {
            const otpEnv = {
              ...courierEnv,
              AUTH_EMAIL_OTP_ENABLED: "true",
              ONBOARDING_DETAILS_ENABLED: "true",
              AUTH_EMAIL_OTP_RECIPIENTS: "allowed-fixture@example.invalid",
              AUTH_EMAIL_OTP_SENDER: "shop@example.invalid",
              AUTH_EMAIL_OTP_RESEND_KEY: secureFixtureValue(),
              QA_OPEN_CUSTOMER_OTP_ENABLED: "true",
              QA_OPERATING_POLICY_ENABLED: "true",
              QA_REQUIRE_SIGNUP_LOCATION: "true",
            };
            assert.throws(
              () => readConfig({ ...otpEnv, AUTH_EMAIL_OTP_ENABLED: "false" }),
              /Open customer OTPs/,
            );
            const messages = [];
            const otp = {
              base,
              headers,
              targetApp: createApp({
                ...appOptions,
                config: readConfig(otpEnv),
                ownerMailTransport: async (_url, options) => {
                  messages.push(JSON.parse(options.body));
                  return Response.json({ id: randomUUID() });
                },
              }),
            };
            fixturePeer++;
            const email = "outside-qa-allowlist@example.invalid";
            const password = secureFixtureValue();
            const contact = {
              first_name: "Synthetic",
              surname: "Applicant",
              residential_address: "Fictional address",
              phone: "+263771234567",
              city: "Harare",
              country: "ZW",
            };
            const post = (path, body, session) =>
              request(path, { ...otp, method: "POST", body, session });
            await post("/api/auth/email-signup/request", { email });
            assert.deepEqual(messages.at(-1).to, [email]);
            const code = messages.at(-1).text.match(/\b\d{6}\b/)[0];
            await request("/api/auth/email-signup/confirm", {
              ...otp,
              method: "POST",
              status: 409,
              body: {
                email,
                password,
                code,
                details: { ...contact, city: "Out of pilot" },
              },
            });
            await post("/api/auth/email-signup/confirm", {
              email,
              password,
              details: contact,
              code,
            });
            const signed = await post("/api/auth/sign-in/email", {
              email,
              password,
            });
            await post("/api/auth/email-recovery/request", { email });
            assert.equal(messages.length, 1);
            const applicant = {
              headers,
              cookie: signed.headers
                .getSetCookie()
                .map((value) => value.split(";")[0])
                .join("; "),
            };
            const draft = await json(applicationPath, {
              ...otp,
              session: applicant,
              method: "PUT",
              body: {
                shop_name: "Synthetic OTP retailer",
                legal_name: "Synthetic Applicant",
                adult: true,
                consent: true,
                details: {
                  ...contact,
                  document_type: "passport",
                  document_number: "TEST-12345",
                },
              },
            });
            const proof = await json(
              `${applicationPath}/document/${draft.revision}`,
              {
                ...otp,
                session: applicant,
                method: "PUT",
                image: await png("gray"),
              },
            );
            await post(
              applicationPath + "/email-code",
              { revision: proof.revision },
              applicant,
            );
            assert.equal(messages.length, 2);
            assert.deepEqual(messages[1].to, [email]);
            const policyPath = "/api/admin/pilot-operating-policy";
            const staffOptions = {
              base,
              targetApp: otp.targetApp,
              session: qaStaff,
            };
            await request(policyPath, {
              ...otp,
              session: applicant,
              status: 403,
            });
            const policy = await json(policyPath, staffOptions);
            assert.equal(policy.application_fee_minor, 600);
            assert.equal(policy.monthly_fee_minor, 900);
            const update = {
              ...staffOptions,
              method: "POST",
              body: {
                ...policy,
                signup_cities: [...policy.signup_cities, "Bulawayo"],
                manual_product_review: true,
                application_fee_minor: 650,
              },
            };
            const saved = await json(policyPath, update);
            assert.equal(saved.manual_product_review, true);
            assert.equal(saved.application_fee_minor, 650);
            await request(policyPath, { ...update, status: 409 });
            const registration = await json("/api/auth/registration", otp);
            assert.ok(registration.signupLocation.cities.includes("Bulawayo"));
          },
        );
        const courierCredentials = {
          email: "fresh-shared-qa-courier@example.invalid",
          password: secureFixtureValue(),
        };
        assert.match(
          execFileSync(process.execPath, nodeArgs("provision"), {
            encoding: "utf8",
            timeout: provisionTimeout,
            env: {
              ...courierEnv,
              PROVISION_ROLE: "deliverer",
              PROVISION_NAME: "Synthetic shared QA courier",
              PROVISION_EMAIL: courierCredentials.email,
              PROVISION_PASSWORD: courierCredentials.password,
            },
          }),
          /account_provisioned/,
        );
        const courierShared = {
          base,
          targetApp: createApp({
            ...appOptions,
            config: readConfig(courierEnv),
          }),
        };
        for (const [target, loginHeaders] of [
          [shared, headers],
          [courierShared, { origin: operator, ...headers }],
        ]) {
          fixturePeer++;
          await request("/api/auth/sign-in/email", {
            ...target,
            method: "POST",
            headers: loginHeaders,
            body: courierCredentials,
            status: [401, 403],
          });
        }
        fixturePeer++;
        const courierLogin = await request("/api/auth/sign-in/email", {
          ...courierShared,
          method: "POST",
          headers,
          body: courierCredentials,
        });
        const courierSession = {
          headers,
          cookie: courierLogin.headers
            .getSetCookie()
            .map((value) => value.split(";")[0])
            .join("; "),
        };
        assert.equal(
          (await json("/api/me", { ...courierShared, session: courierSession }))
            .role,
          "deliverer",
        );
        assert.deepEqual(
          await json("/api/pilot/fulfilment", {
            ...courierShared,
            session: courierSession,
          }),
          { orders: [], couriers: [] },
        );
        await request("/api/pilot/fulfilment", {
          ...courierShared,
          session: {
            ...courierSession,
            headers: { origin: operator, ...headers },
          },
          status: 403,
        });
        await request("/api/pilot/fulfilment", {
          ...courierShared,
          session: { ...courierSession, headers: {} },
          status: 403,
        });

        const recipients = ["deliverer", "pickup_operator"].map(
          (role) => role + "@example.invalid",
        );
        const messages = [];
        const shiftsApp = createApp({
          ...appOptions,
          config: readConfig({
            ...courierEnv,
            STAFF_SHIFTS_ENABLED: "true",
            PILOT_STAFF_INVITATIONS_ENABLED: "true",
            AUTH_EMAIL_OTP_ENABLED: "true",
            AUTH_EMAIL_OTP_SENDER: "sender@example.invalid",
            AUTH_EMAIL_OTP_RECIPIENTS: recipients.join(","),
            AUTH_EMAIL_OTP_RESEND_KEY: secureFixtureValue(),
          }),
          ownerMailTransport: async (_, options) => {
            messages.push(JSON.parse(options.body));
            return Response.json({ id: randomUUID() });
          },
        });
        const rehearsal = { base, targetApp: shiftsApp };
        const writes = { ...rehearsal, method: "POST" };
        const queue = (session) =>
          json("/api/pilot/fulfilment", { ...rehearsal, session });
        await request("/api/pilot/shift", {
          ...writes,
          session: qaStaff,
          body: { on_shift: true, revision: null },
          status: 403,
        });
        for (const email of recipients) {
          fixturePeer++;
          const role = email.split("@")[0];
          const issued = await json("/api/admin/staff-invitations", {
            ...writes,
            session: qaStaff,
            status: 201,
            body: {
              email,
              role,
              ...(role === "pickup_operator" && { pickup_site_id: centre.id }),
            },
          });
          assert.equal(issued.email_accepted, true);
          assert.equal(Object.hasOwn(issued, "code"), false);
          assert.deepEqual(messages.at(-1).to, [email]);
          const code = messages
            .at(-1)
            .text.split("\n\n")
            .find((value) => /^[A-Za-z0-9_-]{43}$/.test(value));
          assert.ok(code);
          const credentials = { email, password: secureFixtureValue() };
          const accept = {
            ...writes,
            headers,
            body: { ...credentials, code, name: "Invited " + role },
          };
          await request("/api/staff/invitations/redeem", accept);
          await request("/api/staff/invitations/redeem", {
            ...accept,
            status: 409,
          });
          const login = await request("/api/auth/sign-in/email", {
            ...writes,
            headers,
            body: credentials,
          });
          const session = {
            headers,
            cookie: login.headers
              .getSetCookie()
              .map((value) => value.split(";")[0])
              .join("; "),
          };
          assert.equal(
            (await json("/api/me", { ...rehearsal, session })).role,
            role,
          );
          const initial = await queue(session);
          assert.equal(initial.shift.on_shift, false);
          assert.deepEqual(initial.orders, []);
          const change = (on_shift, revision, status = 200) =>
            json("/api/pilot/shift", {
              ...writes,
              session,
              body: { on_shift, revision },
              status,
            });
          const start = await change(true, null);
          assert.equal((await change(true, null)).revision, start.revision);
          assert.equal((await queue(session)).shift.revision, start.revision);
          assert.equal(
            (await queue(qaStaff)).team.find(
              (member) => member.name === "Invited " + role,
            ).on_shift,
            true,
          );
          if (role === "deliverer") {
            const { user } = await login.json();
            try {
              for (const status of ["pilot_assigned", "pilot_in_transit"]) {
                const assigned = await owner.query(
                  "update shopsure.pilot_pickups set status=$2,courier_id=$3 where id=$1",
                  [order.id, status, user.id],
                );
                assert.equal(assigned.rowCount, 1);
                const denied = await change(false, start.revision, 409);
                assert.equal(denied.code, "staff_courier_in_use");
                const current = await queue(session);
                assert.equal(current.shift.on_shift, true);
                assert.equal(current.shift.revision, start.revision);
                assert.ok(
                  current.orders.some((entry) => entry.id === order.id),
                );
              }
            } finally {
              await owner.query(
                "update shopsure.pilot_pickups set status='pilot_confirmed',courier_id=null where id=$1",
                [order.id],
              );
            }
          }
          if (role === "pickup_operator") {
            const { user: deliveringCourier } = await courierLogin.json();
            await owner.query(
              "update shopsure.pilot_pickups set status='pilot_ready_for_pickup',courier_id=$2 where id=$1",
              [order.id, deliveringCourier.id],
            );
            try {
              assert.ok(
                (await queue(session)).orders.some(
                  (entry) => entry.id === order.id,
                ),
              );
              assert.equal(
                (await change(false, start.revision)).on_shift,
                false,
              );
              const { rows } = await owner.query(
                "select status from shopsure.pilot_pickups where id=$1",
                [order.id],
              );
              assert.equal(rows[0].status, "pilot_ready_for_pickup");
            } finally {
              await owner.query(
                "update shopsure.pilot_pickups set status='pilot_confirmed',courier_id=null where id=$1",
                [order.id],
              );
            }
          } else {
            await change(false, start.revision);
          }
          await change(true, null, 409);
          const denied = await json("/api/pilot/fulfilment/" + order.id, {
            ...writes,
            session,
            body: { action: role === "deliverer" ? "dispatch" : "receive" },
            status: 409,
          });
          assert.equal(denied.code, "off_shift");
        }

        const fromPhone = { ...shared, session: customer };
        const application = await json(applicationPath, {
          ...fromPhone,
          method: "PUT",
          body: {
            shop_name: "QA shared handoff shop",
            legal_name: "Synthetic retailer",
            adult: true,
            consent: true,
          },
        });
        const attached = await json(
          `${applicationPath}/document/${application.revision}`,
          {
            ...fromPhone,
            method: "PUT",
            image: await png("gray"),
          },
        );
        const submitted = await json(`${applicationPath}/submit`, {
          ...fromPhone,
          method: "POST",
          body: { revision: attached.revision },
        });
        const reviewPath = "/api/admin/retailer-applications/" + submitted.id;
        await request(reviewPath + "/document", { ...fromPhone, status: 403 });
        const fromOperations = { ...shared, session: qaStaff };
        const document = await request(
          reviewPath + "/document",
          fromOperations,
        );
        assert.equal(document.headers.get("content-type"), "image/webp");
        assert.match(document.headers.get("cache-control"), /no-store/);
        const approved = await json(reviewPath + "/decision", {
          ...fromOperations,
          method: "POST",
          body: {
            status: "approved",
            revision: submitted.revision,
            pickup_site_id: centre.id,
          },
        });
        assert.deepEqual(await json("/api/retailer/studio/access", fromPhone), {
          retailer_id: approved.retailer_id,
          catalogue: true,
          orders: true,
        });
        await request("/api/auth/sign-out", {
          ...fromOperations,
          method: "POST",
          body: {},
        });
        await request("/api/staff/account", { ...fromOperations, status: 401 });
        await call("/api/orders/" + order.id + "/pilot-cancel", {
          method: "POST",
          session: customer,
          body: {},
        });
      },
    );

    await t.test(
      "Studio readiness remains scoped and gates a single connected handoff",
      async (handoffTest) => {
        const customer = await enroll("studio-order-buyer");
        const otherSeller = await enroll("other-studio-order-retailer");
        await applyForStudio(otherSeller, "Other order fixture retailer");

        async function provisionFixture(role, label, pickupSiteId) {
          const credentials = {
            email: `fresh-${label}@example.invalid`,
            password: secureFixtureValue(),
          };
          const result = execFileSync(process.execPath, nodeArgs("provision"), {
            encoding: "utf8",
            timeout: provisionTimeout,
            env: {
              ...env,
              PILOT_CHECKOUT_ENABLED: "true",
              PROVISION_ROLE: role,
              PROVISION_NAME: `Fresh fixture ${label}`,
              PROVISION_EMAIL: credentials.email,
              PROVISION_PASSWORD: credentials.password,
              ...(pickupSiteId && { PROVISION_PICKUP_SITE_ID: pickupSiteId }),
            },
          });
          assert.match(result, /account_provisioned/);
          fixturePeer += 1;
          return signIn(credentials);
        }
        const courier = await provisionFixture("deliverer", "ready-courier");
        const alternate = await provisionFixture("deliverer", "other-courier");
        const collector = await provisionFixture(
          "pickup_operator",
          "ready-collector",
          centre.id,
        );
        const secondCollector = await provisionFixture(
          "pickup_operator",
          "second-ready-collector",
          centre.id,
        );
        const foreignCentre = await json("/api/pilot/centres", {
          method: "POST",
          session: staff,
          body: {
            name: "Separate fixture collection centre",
            key: randomUUID(),
          },
          status: 201,
        });
        const foreignCollector = await provisionFixture(
          "pickup_operator",
          "other-collector",
          foreignCentre.id,
        );

        const readiness = "/api/retailer/studio/orders";
        const fulfilment = "/api/pilot/fulfilment";
        const readQueue = (session) => json(fulfilment, { session });
        const list = (session) => json(readiness, { session });
        const mark = (id, session, status = 200) =>
          json(`${readiness}/${id}/readiness`, {
            method: "POST",
            session,
            body: {},
            status,
          });
        const advance = (id, session, body, status = 200) =>
          request(`${fulfilment}/${id}`, {
            method: "POST",
            session,
            body,
            status,
          });
        const siteOrder = (queue, id) =>
          queue.orders.find((order) => order.id === id);
        const bagVariant = bag.variants[0].id;
        const currentStock = async () =>
          (
            await owner.query(
              "select stock from shopsure.variants where id=$1",
              [bagVariant],
            )
          ).rows[0].stock;
        const persistedOrder = async (id) =>
          (
            await owner.query(
              "select snapshot from shopsure.pilot_orders where id=$1",
              [id],
            )
          ).rows[0].snapshot;
        const countAudit = async (id, action) =>
          (
            await owner.query(
              "select count(*)::int as total from shopsure.audit where subject_id=$1 and action=$2",
              [id, action],
            )
          ).rows[0].total;
        const issueOrder = async (targetApp = app) => {
          await request("/api/cart", {
            method: "PUT",
            session: customer,
            body: { variantId: bagVariant, quantity: 1 },
            headers: { "x-shopsure-cart-quantity": "0" },
            targetApp,
          });
          const details = {
            method: "pickup",
            recipient: "Synthetic Studio buyer",
            phone: "+263 771 234 567",
          };
          const quote = await json("/api/checkout/pilot/quote", {
            method: "POST",
            session: customer,
            body: details,
            targetApp,
          });
          return json("/api/checkout/pilot/confirm", {
            method: "POST",
            session: customer,
            status: 201,
            targetApp,
            body: {
              details,
              quote_id: quote.quote_id,
              expires_at: quote.expires_at,
              quote_signature: quote.quote_signature,
              idempotency_key: randomUUID(),
            },
          });
        };

        const before = await currentStock();
        const order = await issueOrder();
        const historyApp = createApp({
          ...appOptions,
          config: { ...config, PILOT_STUDIO_ORDER_HISTORY_ENABLED: "true" },
        });
        const historyPath =
          readiness + "/page?reference=" + order.id.slice(0, 8);
        const { orders: matchingOrders } = await json(historyPath, {
          targetApp: historyApp,
          session: seller,
        });
        assert.equal(matchingOrders.length, 1);
        assert.equal(matchingOrders[0].id, order.id);
        assert.equal(matchingOrders[0].subtotal_minor, order.subtotal_minor);
        for (const key of [
          "customer_id",
          "delivery_address",
          "recipient",
          "payment_url",
        ]) {
          assert.equal(matchingOrders[0][key], undefined);
        }
        assert.deepEqual(
          (
            await json(historyPath, {
              targetApp: historyApp,
              session: otherSeller,
            })
          ).orders,
          [],
        );
        await request(historyPath, {
          targetApp: historyApp,
          session: customer,
          status: 403,
        });
        const sales = "/api/retailer/studio/sales";
        const sellerStudio = await json("/api/retailer/studio/access", {
          session: seller,
        });
        const otherStudio = await json("/api/retailer/studio/access", {
          session: otherSeller,
        });
        const reportingFixtures = [randomUUID(), randomUUID(), randomUUID()];
        const {
          rows: [paid],
        } = await owner.query(
          `insert into shopsure.orders(id,customer_id,retailer_id,checkout_key,status,total_minor,created_at)
           values ($1,$4,$5,$1,'paid',1725,now()-interval '12 days'),
                  ($2,$4,$5,$2,'awaiting_payment',5000,now()-interval '12 days'),
                  ($3,$4,$6,$3,'paid',9999,now()-interval '12 days')
           returning to_char(created_at at time zone 'Africa/Harare','YYYY-MM-DD') as day`,
          [
            ...reportingFixtures,
            customer.id,
            sellerStudio.retailer_id,
            otherStudio.retailer_id,
          ],
        );
        try {
          await request(sales, { status: 401 });
          await request(sales, { session: customer, status: 403 });
          await request(sales + "?days=365", { session: seller, status: 400 });
          assert.deepEqual(await json(sales, { session: seller }), {
            days: [],
          });
          const salesApp = createApp({
            ...appOptions,
            config: { ...config, PILOT_STUDIO_FULFILMENT_ENABLED: "false" },
          });
          const report = await request(sales + "?days=30", {
            session: seller,
            targetApp: salesApp,
          });
          assert.equal(
            report.headers.get("cache-control"),
            "private, no-store",
          );
          assert.deepEqual(await report.json(), {
            days: [{ day: paid.day, orders: 1, gross_minor: "1725" }],
          });
        } finally {
          await owner.query(
            "delete from shopsure.orders where id=any($1::uuid[])",
            [reportingFixtures],
          );
        }
        const original = await persistedOrder(order.id);
        assert.equal(await currentStock(), before - 1);
        await handoffTest.test(
          "parcel allocations cannot cross fulfilments or exceed a confirmed line",
          async () => {
            const retailer = sellerStudio.retailer_id;
            const item = original.items.find(
              ({ variant_id }) => variant_id === bagVariant,
            );
            assert.equal(item.quantity, 1);
            const enrolled = await owner.query(
              `select retailer_id,variant_id,ordered_quantity,allocated_quantity
             from shopsure.pilot_fulfilment_lines where order_id=$1`,
              [order.id],
            );
            assert.deepEqual(enrolled.rows, [
              {
                retailer_id: retailer,
                variant_id: bagVariant,
                ordered_quantity: item.quantity,
                allocated_quantity: 0,
              },
            ]);
            await assert.rejects(
              runtime.query(
                `insert into shopsure.pilot_fulfilment_lines(order_id,retailer_id,variant_id,ordered_quantity)
             values($1,$2,$3,2)`,
                [order.id, retailer, bagVariant],
              ),
              { code: "42501" },
            );
            const parcels = [randomUUID(), randomUUID()];
            const label = (id) =>
              "SSP-" + id.replaceAll("-", "").slice(0, 16).toUpperCase();
            const addParcel = (id, number) =>
              owner.query(
                "insert into shopsure.pilot_parcels(id,order_id,retailer_id,parcel_number) values($1,$2,$3,$4)",
                [id, order.id, retailer, number],
              );
            for (const id of parcels) await addParcel(id, label(id));
            await assert.rejects(addParcel(randomUUID(), label(parcels[0])), {
              code: "23505",
            });
            const assign = (parcel, scope = retailer) =>
              owner.query(
                `insert into shopsure.pilot_parcel_lines(parcel_id,order_id,retailer_id,variant_id,quantity)
             values($1,$2,$3,$4,1) on conflict (parcel_id,variant_id) do nothing`,
                [parcel, order.id, scope, bagVariant],
              );
            await assert.rejects(assign(parcels[0], otherStudio.retailer_id), {
              code: "23503",
            });
            const race = await Promise.allSettled(
              parcels.map((parcel) => assign(parcel)),
            );
            assert.deepEqual(race.map(({ status }) => status).sort(), [
              "fulfilled",
              "rejected",
            ]);
            assert.equal(
              race.find(({ status }) => status === "rejected").reason
                .constraint,
              "pilot_parcel_quantity_available",
            );
            const winner =
              parcels[race.findIndex(({ status }) => status === "fulfilled")];
            const other = parcels.find((parcel) => parcel !== winner);
            assert.equal((await assign(winner)).rowCount, 0);
            const readAllocation = async () =>
              (
                await owner.query(
                  "select allocated_quantity from shopsure.pilot_fulfilment_lines where order_id=$1",
                  [order.id],
                )
              ).rows[0].allocated_quantity;
            assert.equal(await readAllocation(), 1);
            await owner.query(
              "delete from shopsure.pilot_parcel_lines where parcel_id=$1",
              [winner],
            );
            assert.equal(await readAllocation(), 0);
            assert.equal((await assign(other)).rowCount, 1);
            assert.equal(await readAllocation(), 1);
            assert.equal(await currentStock(), before - 1);
            await assert.rejects(
              runtime.query("select id from shopsure.pilot_parcels"),
              { code: "42501" },
            );
          },
        );
        const owned = siteOrder(await list(seller), order.id);
        assert.deepEqual(owned, {
          id: order.id,
          ready: false,
          items: order.items.map(({ name, size, colour, quantity }) => ({
            name,
            size,
            ...(colour && { colour }),
            quantity,
          })),
        });
        assert.equal(siteOrder(await list(otherSeller), order.id), undefined);
        await mark(order.id, otherSeller, 404);
        await mark(order.id, customer, 403);
        await mark(order.id, courier, 403);
        await advance(
          order.id,
          seller,
          { action: "assign", courier_id: courier.id },
          403,
        );
        const queued = siteOrder(await readQueue(staff), order.id);
        assert.equal(queued.retailer_ready, false);
        const shop = await owner.query(
          `select r.display_name from shopsure.pilot_studio_orders s
           join shopsure.retailers r on r.id=s.retailer_id where s.id=$1`,
          [order.id],
        );
        assert.equal(queued.studio_name, shop.rows[0].display_name);
        const blocked = await advance(order.id, staff, { action: "pack" }, 409);
        assert.equal((await blocked.json()).code, "pilot_studio_not_ready");
        assert.equal(siteOrder(await readQueue(courier), order.id), undefined);
        const flagOff = createApp({
          ...appOptions,
          config: { ...config, PILOT_STUDIO_FULFILMENT_ENABLED: "false" },
        });
        assert.equal(
          (
            await json(`${fulfilment}/${order.id}`, {
              method: "POST",
              status: 409,
              session: staff,
              body: { action: "pack" },
              targetApp: flagOff,
            })
          ).code,
          "pilot_studio_not_ready",
        );

        const marks = await Promise.all([
          mark(order.id, seller),
          mark(order.id, seller),
        ]);
        assert.deepEqual(marks, [
          { ...owned, ready: true },
          { ...owned, ready: true },
        ]);
        app = createApp(appOptions);
        assert.deepEqual(await mark(order.id, seller), {
          ...owned,
          ready: true,
        });
        assert.equal(await countAudit(order.id, "pilot_order_studio_ready"), 1);
        const readyQueue = await readQueue(staff);
        assert.equal(readyQueue.orders[0].id, order.id);
        assert.equal(readyQueue.orders[0].retailer_ready, true);
        await advance(order.id, staff, { action: "pack" });
        assert.equal((await readQueue(staff)).orders[0].id, order.id);
        assert.equal(siteOrder(await list(seller), order.id), undefined);
        await mark(order.id, seller, 409);
        const invalid = await advance(
          order.id,
          staff,
          { action: "assign", courier_id: customer.id },
          409,
        );
        assert.equal((await invalid.json()).code, "pilot_courier_unavailable");
        const assignments = await Promise.all(
          [courier, alternate].map(({ id }) =>
            advance(
              order.id,
              staff,
              { action: "assign", courier_id: id },
              [200, 409],
            ),
          ),
        );
        assert.deepEqual(
          assignments.map(({ status }) => status).sort(),
          [200, 409],
        );
        const assigned = (
          await assignments.find(({ status }) => status === 200).json()
        ).courier_id;
        const selected = assigned === courier.id ? courier : alternate;
        const unassigned = assigned === courier.id ? alternate : courier;
        await advance(order.id, staff, {
          action: "assign",
          courier_id: assigned,
        });
        assert.equal(await countAudit(order.id, "pilot_order_assigned"), 1);
        assert.equal(
          siteOrder(await readQueue(unassigned), order.id),
          undefined,
        );
        const courierOrder = siteOrder(await readQueue(selected), order.id);
        assert.equal(courierOrder.status, "pilot_assigned");
        assert.equal(Object.hasOwn(courierOrder, "studio_name"), false);
        await advance(order.id, selected, { action: "dispatch" });
        await advance(order.id, foreignCollector, { action: "receive" }, 404);
        await advance(order.id, collector, { action: "receive" });
        const { code } = await json(`${fulfilment}/${order.id}/code`, {
          session: customer,
        });
        const wrong = (code[0] === "0" ? "1" : "0") + code.slice(1);
        await advance(
          order.id,
          collector,
          { action: "release", code: wrong },
          409,
        );
        await owner.query(`alter table shopsure.audit add constraint fixture_release_commit_failure
          check (action<>'pilot_order_released') not valid`);
        try {
          await advance(order.id, collector, { action: "release", code }, 500);
          const pending = await json(`/api/orders/${order.id}`, {
            session: customer,
          });
          assert.equal(pending.status, "pilot_ready_for_pickup");
          assert.equal(await countAudit(order.id, "pilot_order_released"), 0);
          assert.equal(await currentStock(), before - 1);
        } finally {
          await owner.query(
            "alter table shopsure.audit drop constraint fixture_release_commit_failure",
          );
        }
        const scanners = [collector, secondCollector];
        const releases = await Promise.all(
          scanners.map((scanner) =>
            advance(order.id, scanner, { action: "release", code }, [200, 409]),
          ),
        );
        assert.deepEqual(
          releases.map(({ status }) => status).sort(),
          [200, 409],
        );
        const releasingCollector =
          scanners[releases.findIndex(({ status }) => status === 200)];
        const otherScanner = scanners.find(
          (scanner) => scanner !== releasingCollector,
        );
        // Recover the committed response after the API process is recreated.
        app = createApp(appOptions);
        await advance(order.id, releasingCollector, {
          action: "release",
          code,
        });
        await advance(order.id, otherScanner, { action: "release", code }, 409);
        assert.equal(await countAudit(order.id, "pilot_order_released"), 1);
        const result = await json(`/api/orders/${order.id}`, {
          session: customer,
        });
        assert.equal(result.status, "pilot_released");
        assert.deepEqual(await persistedOrder(order.id), original);
        assert.equal(await currentStock(), before - 1);

        const canceled = await issueOrder();
        const [competingReady] = await Promise.all([
          mark(canceled.id, seller, [200, 409]),
          json(`/api/orders/${canceled.id}/pilot-cancel`, {
            method: "POST",
            session: customer,
            body: {},
            targetApp: flagOff,
          }),
        ]);
        const final = await json(`/api/orders/${canceled.id}`, {
          session: customer,
        });
        assert.equal(final.status, "pilot_canceled");
        assert.equal(siteOrder(await list(seller), canceled.id), undefined);
        const markCount = competingReady.ready ? 1 : 0;
        assert.equal(
          await countAudit(canceled.id, "pilot_order_studio_ready"),
          markCount,
        );
        await mark(canceled.id, seller, 409);
        assert.equal(
          await countAudit(canceled.id, "pilot_order_studio_ready"),
          markCount,
        );
        assert.equal(await countAudit(canceled.id, "pilot_order_canceled"), 1);
        assert.equal(await currentStock(), before - 1);

        const legacy = await issueOrder(flagOff);
        assert.equal(
          siteOrder(await readQueue(staff), legacy.id).retailer_ready,
          null,
        );
        assert.equal(siteOrder(await list(seller), legacy.id), undefined);
        await advance(legacy.id, staff, { action: "pack" });
      },
    );

    await t.test(
      "a rejected listing remains private and auditable",
      async () => {
        const listing = await createProduct(
          "Rejected test listing",
          "Accessories",
        );
        const option = { size: null, colour: "Olive", initial_stock: 3 };
        const added = await changeOptions(listing.id, {
          ...option,
          expected_revision: (await ownedProduct(listing.id)).details_revision,
        });
        assert.equal(added.stock, 3);
        assert.notEqual(added.id, listing.variants[0].id);
        const duplicate = await changeOptions(
          listing.id,
          {
            ...option,
            colour: "olive",
            expected_revision: (await ownedProduct(listing.id))
              .details_revision,
          },
          409,
        );
        assert.equal(duplicate.code, "variant_options_invalid");
        const pending = await submitProduct(listing.id);
        const rejection = await decision(
          listing.id,
          pending.review_revision,
          "reject",
          {
            body: { reason: "Inventory description could not be verified." },
          },
        );
        assert.equal((await rejection.json()).active, false);
        await decision(listing.id, pending.review_revision, "approve", {
          status: 409,
        });
        await request(`${cataloguePath}/${listing.id}`, { status: 404 });
        await request(`/media/${pending.photo_keys[0]}/main`, { status: 404 });
        const { rows } = await owner.query(
          "select actor_id from shopsure.audit where subject_id=$1 and action='pilot_product_rejected'",
          [listing.id],
        );
        assert.deepEqual(rows, [{ actor_id: staff.id }]);
      },
    );

    await t.test(
      "internal HTTPS enrollment and rollback enforce roles",
      async (internalTest) => {
        const internalEnv = {
          ...env,
          NODE_ENV: "production",
          INTERNAL_RELEASE_ENABLED: "true",
          DATABASE_URL: target.href,
          BETTER_AUTH_URL: internalOrigin,
          TRUSTED_ORIGINS: `${controlOrigin},${staffOrigin},shopsure://`,
          STAFF_CONTROL_ORIGIN: controlOrigin,
          PAYNOW_MODE: "disabled",
          AUTH_ALLOW_SIGNUP: "true",
          PILOT_CHECKOUT_ENABLED: "true",
          PILOT_RETAILER_ENABLED: "true",
          PILOT_CATALOGUE_ENABLED: "true",
          PILOT_CATALOGUE_DETAILS_ENABLED: "true",
          PILOT_CUSTOMER_STATE_ENABLED: "true",
          PILOT_STAFF_INVITATIONS_ENABLED: "true",
        };
        for (const invalid of [
          { NODE_ENV: "test" },
          { INTERNAL_RELEASE_ENABLED: "false" },
          { INVESTOR_DEMO_ENABLED: "true" },
          { BETTER_AUTH_URL: "http://api.example" },
          { BETTER_AUTH_URL: controlOrigin },
          {
            TRUSTED_ORIGINS: `${internalEnv.TRUSTED_ORIGINS},https://extra.example`,
          },
          { AUTH_GOOGLE_ENABLED: "true" },
          { PAYNOW_MODE: "sandbox" },
          { TURNSTILE_SECRET_KEY: `1x${"0".repeat(31)}AA` },
        ]) {
          assert.throws(() => readConfig({ ...internalEnv, ...invalid }));
        }
        const internalConfig = readConfig(internalEnv);
        const internalApp = createApp({
          ...appOptions,
          config: internalConfig,
        });
        const control = {
          email: "fresh-internal-control@example.invalid",
          password: secureFixtureValue(),
        };
        const bootstrap = execFileSync(
          process.execPath,
          nodeArgs("provision"),
          {
            encoding: "utf8",
            timeout: provisionTimeout,
            env: {
              ...internalEnv,
              AUTH_ALLOW_SIGNUP: "false",
              PROVISION_ROLE: "superadmin",
              PROVISION_NAME: "Fresh internal Control",
              PROVISION_EMAIL: control.email,
              PROVISION_PASSWORD: control.password,
            },
          },
        );
        assert.match(bootstrap, /account_provisioned/);

        await internalTest.test(
          "shared HTTPS QA scopes staff sign-in to each configured workspace",
          async () => {
            const base =
              "https://shopsure-shopsure-qa-api.54llhf.easypanel.host";
            const operator = "https://shopsure-staff-qa-operations.pages.dev";
            const controlWorkspace =
              "https://shopsure-staff-qa-control.pages.dev";
            const targetApp = createApp({
              ...appOptions,
              config: readConfig({
                ...env,
                NODE_ENV: "production",
                DATABASE_URL: target.href,
                BETTER_AUTH_URL: base,
                TRUSTED_ORIGINS: `shopsure-pilotci://,${operator},${controlWorkspace}`,
                STAFF_OPERATOR_ORIGIN: operator,
                STAFF_CONTROL_ORIGIN: controlWorkspace,
                AUTH_GOOGLE_ENABLED: "true",
                GOOGLE_CLIENT_ID: "fixture-client",
                GOOGLE_CLIENT_SECRET: "fixture-secret",
                QA_CHECKOUT_ENABLED: "true",
                QA_MARKETPLACE_ENABLED: "true",
                QA_RETAILER_HANDOFF_ENABLED: "true",
              }),
            });
            const login = (account, origin, captcha, status = 200) => {
              fixturePeer++;
              return request("/api/auth/staff/sign-in/email", {
                base,
                targetApp,
                method: "POST",
                body: account,
                status,
                headers: { origin, "x-captcha-response": captcha },
              });
            };
            await login(control, operator, "samsung-qa-operations", 401);
            await login(
              administrator,
              controlWorkspace,
              "samsung-qa-control",
              401,
            );
            const response = await login(
              control,
              controlWorkspace,
              "samsung-qa-control",
            );
            const cookie = response.headers
              .getSetCookie()
              .find((value) =>
                value.startsWith("__Secure-shopsure.session_token="),
              )
              ?.split(";")[0];
            assert.ok(cookie);
            const session = { cookie, headers: { origin: controlWorkspace } };
            const profile = await request("/api/staff/account", {
              base,
              targetApp,
              session,
            });
            assert.equal((await profile.json()).role, "superadmin");
            await request("/api/staff/account", {
              base,
              targetApp,
              session: { cookie, headers: { origin: operator } },
              status: 403,
            });
          },
        );

        const call = (path, options) =>
          request(path, {
            targetApp: internalApp,
            base: internalOrigin,
            ...options,
          });
        const body = async (path, options) =>
          (await call(path, options)).json();
        const signInPath = "/api/auth/sign-in/email";
        const staffSignInPath = "/api/auth/staff/sign-in/email";
        const registrationPath = "/api/auth/sign-up/email";
        const enrollmentPath = "/api/admin/customer-enrollments";
        const controlHeaders = {
          origin: controlOrigin,
          "x-captcha-response": "internal-control",
        };
        const operationsHeaders = {
          origin: staffOrigin,
          "x-captcha-response": "internal-operations",
        };
        function sessionFrom(response, headers) {
          const signed = response.headers
            .getSetCookie()
            .find((cookie) =>
              /^__Secure-shopsure\.session_token=/.test(cookie),
            );
          assert.ok(signed);
          for (const attribute of [
            "Secure",
            "HttpOnly",
            "SameSite=None",
            "Partitioned",
          ]) {
            assert.ok(
              signed
                .split(";")
                .slice(1)
                .some(
                  (value) =>
                    value.trim().toLowerCase() === attribute.toLowerCase(),
                ),
            );
          }
          return { cookie: signed.split(";")[0], headers };
        }
        assert.deepEqual(await body("/health/ready"), { status: "ready" });
        assert.deepEqual(await body("/api/auth/registration"), {
          enabled: true,
        });
        assert.equal(
          (
            await body(staffSignInPath, {
              method: "POST",
              body: control,
              headers: { origin: controlOrigin },
              status: 400,
            })
          ).code,
          "MISSING_RESPONSE",
        );
        fixturePeer++;
        const superadmin = sessionFrom(
          await call(staffSignInPath, {
            method: "POST",
            body: control,
            headers: controlHeaders,
          }),
          { origin: controlOrigin },
        );
        fixturePeer++;
        const operations = sessionFrom(
          await call(staffSignInPath, {
            method: "POST",
            body: administrator,
            headers: operationsHeaders,
          }),
          { origin: staffOrigin },
        );
        assert.equal(
          (await body("/api/me", { session: superadmin })).role,
          "superadmin",
        );
        assert.equal(
          (await body("/api/me", { session: operations })).role,
          "admin",
        );

        await internalTest.test(
          "staff sessions expire against PostgreSQL timestamps",
          async () => {
            for (const [role, credentials, headers, idleLimit] of [
              ["admin", administrator, operationsHeaders, 30],
              ["superadmin", control, controlHeaders, 15],
            ]) {
              fixturePeer++;
              const disposable = sessionFrom(
                await call(staffSignInPath, {
                  method: "POST",
                  body: credentials,
                  headers,
                }),
                { origin: headers.origin },
              );
              const current = await body("/api/auth/get-session", {
                session: disposable,
              });
              const id = current.session.id;
              const readTiming = async () =>
                (
                  await owner.query(
                    `select "createdAt"::text as created, "updatedAt"::text as activity,
                  "expiresAt"::text as expiry from shopsure_auth.session where id=$1`,
                    [id],
                  )
                ).rows[0];
              const shift = (age, idle) =>
                owner.query(
                  `update shopsure_auth.session set
                 "createdAt"=clock_timestamp()-make_interval(hours=>$2::int),
                 "updatedAt"=clock_timestamp()-make_interval(mins=>$3::int) where id=$1`,
                  [id, age, idle],
                );
              try {
                const interval =
                  Date.parse(current.session.expiresAt) -
                  Date.parse(current.session.createdAt);
                assert.ok(Math.abs(interval - 8 * 60 * 60 * 1000) < 1000);
                await shift(1, idleLimit - 5);
                const prior = await readTiming();
                await checkStaffSession(runtime, current, role, false);
                assert.deepEqual(await readTiming(), prior);
                await checkStaffSession(runtime, current, role);
                const touched = await readTiming();
                assert.ok(
                  Date.parse(touched.activity) > Date.parse(prior.activity),
                );
                assert.equal(touched.created, prior.created);
                assert.equal(touched.expiry, prior.expiry);

                await shift(1, idleLimit + 5);
                await assert.rejects(
                  checkStaffSession(runtime, current, role),
                  { status: 401 },
                );
                assert.equal(
                  await body("/api/auth/get-session", { session: disposable }),
                  null,
                );
                await call("/api/me", { session: disposable, status: 401 });

                await shift(9, 1);
                await assert.rejects(
                  checkStaffSession(runtime, current, role, false),
                  { status: 401 },
                );

                await shift(1, 1);
                await call("/api/auth/sign-out", {
                  method: "POST",
                  body: {},
                  session: disposable,
                });
                await assert.rejects(
                  checkStaffSession(runtime, current, role),
                  { status: 401 },
                );
                await call("/api/me", { session: disposable, status: 401 });
              } finally {
                await owner.query(
                  "delete from shopsure_auth.session where id=$1",
                  [id],
                );
              }
            }
          },
        );

        const customer = {
          email: "fresh-internal-buyer@example.invalid",
          password: secureFixtureValue(),
        };
        const changeEnrollment = (action, options) =>
          body(enrollmentPath, {
            method: "POST",
            body: { email: customer.email, action },
            session: superadmin,
            status: action === "revoke" ? 200 : 201,
            ...options,
          });
        const redeem = (code, status, fields = {}) =>
          call(registrationPath, {
            method: "POST",
            headers: nativeHeaders,
            body: {
              name: "Fresh internal buyer",
              ...customer,
              code,
              ...fields,
            },
            status,
          });
        await changeEnrollment("issue", {
          session: undefined,
          headers: { origin: controlOrigin },
          status: 401,
        });
        await changeEnrollment("issue", {
          session: { ...operations, headers: superadmin.headers },
          status: 403,
        });
        await changeEnrollment("issue", {
          session: { ...superadmin, headers: operations.headers },
          status: 403,
        });
        const old = await changeEnrollment("issue");
        assert.match(old.code, /^[A-Za-z0-9_-]{43}$/);
        const lifetime = Date.parse(old.expires_at) - Date.now();
        assert.ok(lifetime > 86_390_000 && lifetime <= 86_410_000);
        const {
          rows: [stored],
        } = await owner.query(
          "select id, code_digest from shopsure.customer_enrollments where email=$1",
          [customer.email],
        );
        assert.equal(stored.id, old.id);
        assert.deepEqual(
          stored.code_digest,
          createHash("sha256").update(old.code).digest(),
        );
        const rotated = await changeEnrollment("issue");
        assert.notEqual(rotated.code, old.code);
        assert.equal(
          (await (await redeem(old.code, 403)).json()).code,
          "registration_denied",
        );
        assert.deepEqual(await changeEnrollment("revoke"), { ok: true });
        assert.equal(
          (await (await redeem(rotated.code, 403)).json()).code,
          "registration_denied",
        );
        const expired = await changeEnrollment("issue");
        await owner.query(
          "update shopsure.customer_enrollments set expires_at=statement_timestamp()-interval '1 second' where id=$1",
          [expired.id],
        );
        assert.equal(
          (await (await redeem(expired.code, 403)).json()).code,
          "registration_denied",
        );
        const enrollment = await changeEnrollment("issue");
        await redeem(enrollment.code, 403, {
          email: "other-internal-buyer@example.invalid",
        });
        await redeem(enrollment.code, 400, { role: "superadmin" });
        const enrolled = await redeem(enrollment.code, 200);
        assert.deepEqual(await enrolled.json(), { ok: true });
        assert.deepEqual(enrolled.headers.getSetCookie(), []);
        await redeem(enrollment.code, 403);
        await changeEnrollment("issue", { status: 409 });
        assert.equal(
          (
            await owner.query(
              "select email from shopsure.customer_enrollments where email=$1",
              [customer.email],
            )
          ).rowCount,
          0,
        );

        const {
          rows: [account],
        } = await owner.query(
          `
          select u.id, u.name, u."emailVerified", m.role, a.password from shopsure_auth."user" u
        join shopsure.memberships m on m.user_id=u.id
        join shopsure_auth.account a on a."userId"=u.id and a."providerId"='credential'
        where u.email=$1`,
          [customer.email],
        );
        assert.equal(account.emailVerified, false);
        assert.equal(account.role, "customer");
        assert.ok(account.password);
        assert.notEqual(account.password, customer.password);
        fixturePeer++;
        const buyerSession = sessionFrom(
          await call(signInPath, {
            method: "POST",
            body: customer,
            headers: nativeHeaders,
          }),
          nativeHeaders,
        );
        assert.equal(
          (await body("/api/me", { session: buyerSession })).role,
          "customer",
        );
        await call("/api/admin/staff-access", {
          session: { ...buyerSession, headers: superadmin.headers },
          status: 403,
        });

        const staffRecovery = await changeEnrollment("recover", {
          body: { action: "recover", email: administrator.email },
          status: 404,
        });
        assert.equal(staffRecovery.code, "customer_not_found");
        const recovery = await changeEnrollment("recover");
        const newPassword = secureFixtureValue();
        fixturePeer++;
        const recoveryResponse = await redeem(recovery.code, 200, {
          name: "Ignored recovery name",
          password: newPassword,
        });
        assert.deepEqual(await recoveryResponse.json(), { ok: true });
        assert.deepEqual(recoveryResponse.headers.getSetCookie(), []);
        await redeem(recovery.code, 403, { password: secureFixtureValue() });
        await call("/api/me", { session: buyerSession, status: 401 });
        fixturePeer++;
        await call(signInPath, {
          method: "POST",
          body: customer,
          headers: nativeHeaders,
          status: 401,
        });
        fixturePeer++;
        const recoveredLogin = await call(signInPath, {
          method: "POST",
          body: { ...customer, password: newPassword },
          headers: nativeHeaders,
        });
        const recoveredSession = sessionFrom(recoveredLogin, nativeHeaders);
        assert.equal((await recoveredLogin.json()).user.id, account.id);
        const {
          rows: [recovered],
        } = await owner.query(
          `
          select u.id, u.name, u."emailVerified", m.role, a.password
          from shopsure_auth."user" u
          join shopsure.memberships m on m.user_id=u.id
          join shopsure_auth.account a on a."userId"=u.id and a."providerId"='credential'
          where u.email=$1`,
          [customer.email],
        );
        assert.equal(recovered.id, account.id);
        assert.equal(recovered.name, account.name);
        assert.equal(recovered.emailVerified, false);
        assert.equal(recovered.role, "customer");
        assert.ok(recovered.password);
        assert.notEqual(recovered.password, newPassword);
        assert.notEqual(recovered.password, account.password);
        const { rows: recoveryAudit } = await owner.query(
          "select action, subject_id from shopsure.audit where (action='customer_recovery_issued' and subject_id=$1) or (action='customer_account_recovered' and subject_id=$2) order by id",
          [recovery.id, account.id],
        );
        assert.deepEqual(recoveryAudit, [
          { action: "customer_recovery_issued", subject_id: recovery.id },
          { action: "customer_account_recovered", subject_id: account.id },
        ]);

        const roster = await body("/api/admin/staff-access", {
          session: superadmin,
        });
        const operator = roster.assignments.find(
          ({ role }) => role === "admin",
        );
        assert.ok(operator);
        await body(`/api/admin/staff-access/${operator.id}`, {
          method: "POST",
          session: superadmin,
          body: { role: "revoke", expectedVersion: operator.version },
        });
        const rollbackApp = createApp({
          ...appOptions,
          config: readConfig({
            ...internalEnv,
            AUTH_ALLOW_SIGNUP: "false",
            PILOT_STAFF_INVITATIONS_ENABLED: "false",
          }),
        });
        assert.deepEqual(
          await body("/api/auth/registration", { targetApp: rollbackApp }),
          { enabled: false },
        );
        await call("/api/staff/invitations", {
          status: 404,
          targetApp: rollbackApp,
        });
        assert.equal(
          (
            await body("/api/me", {
              session: recoveredSession,
              targetApp: rollbackApp,
            })
          ).role,
          "customer",
        );
        await call("/api/me", {
          session: operations,
          status: 401,
          targetApp: rollbackApp,
        });
        fixturePeer++;
        await call(staffSignInPath, {
          method: "POST",
          body: administrator,
          headers: operationsHeaders,
          status: 401,
          targetApp: rollbackApp,
        });
        fixturePeer++;
        await call(signInPath, {
          method: "POST",
          body: administrator,
          headers: nativeHeaders,
          status: 401,
          targetApp: rollbackApp,
        });
      },
    );
    await t.test(
      "Samsung QA choices preserve edited stock on replay",
      async () => {
        const script = await readFile(
          new URL("../tools/samsung-qa-choices.sql", import.meta.url),
          "utf8",
        );
        const fixtures = [...script.matchAll(/'(d530[0-9a-f-]+)', '([^']+)'/g)];
        assert.equal(fixtures.length, 14);
        const db = await owner.connect();
        try {
          await assert.rejects(db.query(script), /Verify isolated Samsung QA/);
          await db.query("rollback");
          const shopId = randomUUID();
          await db.query(
            "insert into shopsure.retailers(id,display_name) values($1,'QA colours')",
            [shopId],
          );
          for (const [, id, name] of fixtures) {
            await db.query(
              `insert into shopsure.products
             (id,retailer_id,name,requires_size,active,base_minor,markup_minor)
             values($1,$2,$3,true,true,100,20)`,
              [id, shopId, name],
            );
            await db.query(
              "insert into shopsure.variants(id,product_id,size,stock) values($1,$2,'M',2)",
              [randomUUID(), id],
            );
          }
          await db.query(
            "set shopsure.fixture_target = 'shopsure-shopsure-qa-api.54llhf.easypanel.host'",
          );
          await db.query(script);
          await db.query(
            "update shopsure.variants set stock=1 where product_id=$1 and colour='Sage'",
            [fixtures[0][1]],
          );
          await db.query(script);
          const { rows } = await db.query(
            `select count(distinct v.colour)::int as choices, min(v.stock) as stock
           from shopsure.products p join shopsure.variants v on p.id=v.product_id
           where p.retailer_id=$1 and p.pilot_description is not null
           group by p.id order by p.id`,
            [shopId],
          );
          assert.equal(rows.length, 14);
          assert.deepEqual(rows[0], { choices: 8, stock: 1 });
          for (const row of rows.slice(1))
            assert.deepEqual(row, { choices: 3, stock: 2 });
        } finally {
          db.release(true);
        }
      },
    );
    await t.test(
      "retailer selfie review and email use the same committed application",
      async () => {
        const applicant = await enroll("face-review");
        const bystander = await enroll("face-review-bystander");
        fixturePeer += 1;
        const reviewerCredentials = {
          email: "fresh-face-review-staff@example.invalid",
          password: secureFixtureValue(),
        };
        const reviewerProvisioned = execFileSync(
          process.execPath,
          nodeArgs("provision"),
          {
            encoding: "utf8",
            timeout: provisionTimeout,
            env: {
              ...env,
              AUTH_ALLOW_SIGNUP: "false",
              PROVISION_ROLE: "admin",
              PROVISION_NAME: "Face review staff fixture",
              PROVISION_EMAIL: reviewerCredentials.email,
              PROVISION_PASSWORD: reviewerCredentials.password,
            },
          },
        );
        assert.match(reviewerProvisioned, /account_provisioned/);
        const reviewer = await signIn(reviewerCredentials, true);
        const targetApp = createApp({
          ...appOptions,
          config: {
            ...config,
            PILOT_RETAILER_SELFIE_REQUIRED: "true",
            RETAILER_EMAIL_UPDATES_ENABLED: "true",
            AUTH_EMAIL_OTP_RECIPIENTS: "fresh-face-review@example.invalid",
          },
        });
        const work = await json(applicationPath, {
          targetApp,
          session: applicant,
          method: "PUT",
          body: {
            shop_name: "Face review fixture",
            legal_name: "Synthetic reviewer fixture",
            adult: true,
            consent: true,
          },
        });
        const doc = await json(`${applicationPath}/document/${work.revision}`, {
          targetApp,
          session: applicant,
          method: "PUT",
          image: await png("gray"),
        });
        await request(`${applicationPath}/submit`, {
          targetApp,
          session: applicant,
          method: "POST",
          body: { revision: doc.revision },
          status: 409,
        });
        const withSelfie = await json(
          `${applicationPath}/selfie/${doc.revision}`,
          {
            targetApp,
            session: applicant,
            method: "PUT",
            image: await png("blue"),
          },
        );
        assert.equal(withSelfie.has_selfie, true);
        const submitted = await json(`${applicationPath}/submit`, {
          targetApp,
          session: applicant,
          method: "POST",
          body: { revision: withSelfie.revision },
        });
        const review = `/api/admin/retailer-applications/${submitted.id}`;
        await request(`${review}/selfie`, {
          targetApp,
          session: bystander,
          status: 403,
        });
        const selfie = await request(`${review}/selfie`, {
          targetApp,
          session: reviewer,
        });
        assert.equal(selfie.headers.get("cache-control"), "private, no-store");
        const {
          rows: [openCentre],
        } = await owner.query(
          "select id from shopsure.pickup_sites where pilot_open order by id limit 1",
        );
        assert.ok(openCentre);
        const decision = {
          status: "approved",
          revision: submitted.revision,
          pickup_site_id: openCentre.id,
        };
        await request(`${review}/decision`, {
          targetApp,
          session: reviewer,
          method: "POST",
          body: decision,
          status: 409,
        });
        const result = await json(`${review}/decision`, {
          targetApp,
          session: reviewer,
          method: "POST",
          body: { ...decision, face_reviewed: true },
        });
        assert.equal(result.has_selfie, false);
        await request(`${review}/selfie`, {
          targetApp,
          session: reviewer,
          status: 404,
        });
        const sent = [];
        const transport = async (notice) => {
          sent.push(notice);
        };
        await Promise.all([
          deliverRetailerNotices(runtime, transport),
          deliverRetailerNotices(runtime, transport),
        ]);
        assert.deepEqual(sent.map(({ purpose }) => purpose).sort(), [
          "application",
          "approved",
        ]);
        assert.ok(
          sent.every(
            ({ email }) => email === "fresh-face-review@example.invalid",
          ),
        );
        await deliverRetailerNotices(runtime, transport);
        assert.equal(sent.length, 2);
      },
    );

    await t.test(
      "one mixed checkout creates isolated retailer queues with one idempotent confirmation",
      async () => {
        const customer = await enroll("mixed-customer");
        const targetApp = createApp({
          ...appOptions,
          config: { ...config, PILOT_CATALOGUE_MANUAL_REVIEW: "false" },
        });
        const sizeGuide = [{ size: "M", measurements: "Chest 96 cm" }];
        async function list(name, session) {
          const draft = await json(studioPath, {
            method: "POST",
            session,
            targetApp,
            status: 201,
            body: {
              name,
              category: "Women",
              description: "Synthetic top for mixed fulfilment.",
              base_minor: 125,
              variants: [{ size: "M", colour: "Navy", stock: 2 }],
              size_guide: sizeGuide,
            },
          });
          for (const image of photos) {
            await request(`${studioPath}/${draft.id}/photo`, {
              method: "PUT",
              session,
              targetApp,
              image,
              status: 201,
            });
          }
          const listing = await json(`${studioPath}/${draft.id}/publication`, {
            method: "PUT",
            session,
            targetApp,
            body: { active: true },
          });
          assert.equal(listing.active, true);
          const detail = await json(`${cataloguePath}/${draft.id}`, {
            targetApp,
          });
          assert.deepEqual(detail.size_guide, sizeGuide);
          assert.equal(detail.variants[0].stock, 2);
          return detail.variants[0].id;
        }
        const first = await list("Mixed top A", seller);
        const second = await list("Mixed top B", otherSeller);
        for (const variantId of [first, second]) {
          await request("/api/cart", {
            method: "PUT",
            session: customer,
            targetApp,
            body: { variantId, quantity: 1 },
            headers: { "x-shopsure-cart-quantity": "0" },
          });
        }
        const context = { targetApp, session: customer };
        const preview = () => json("/api/checkout/preview", context);
        const basket = await preview();
        assert.equal(basket.items.length, 2);
        assert.ok(basket.items.every((item) => item.image_key));
        await owner.query("update shopsure.variants set stock=0 where id=$1", [
          second,
        ]);
        await request("/api/checkout/preview", { ...context, status: 409 });
        await owner.query("update shopsure.variants set stock=2 where id=$1", [
          second,
        ]);
        const details = {
          method: "pickup",
          recipient: "Mixed order tester",
          phone: "+263 771 234 567",
        };
        const quote = await json("/api/checkout/pilot/quote", {
          ...context,
          method: "POST",
          body: details,
        });
        const body = {
          details,
          quote_id: quote.quote_id,
          expires_at: quote.expires_at,
          quote_signature: quote.quote_signature,
          idempotency_key: randomUUID(),
        };
        const order = await json("/api/checkout/pilot/confirm", {
          ...context,
          method: "POST",
          body,
          status: 201,
        });
        const replay = await json("/api/checkout/pilot/confirm", {
          ...context,
          method: "POST",
          body,
          status: 200,
        });
        assert.equal(replay.id, order.id);
        const picks = await owner.query(
          "select retailer_id,items from shopsure.pilot_studio_orders where id=$1",
          [order.id],
        );
        assert.equal(new Set(picks.rows.map((row) => row.retailer_id)).size, 2);
        assert.ok(picks.rows.every((row) => row.items.length === 1));
        assert.deepEqual(picks.rows.map((row) => row.items[0].name).sort(), [
          "Mixed top A",
          "Mixed top B",
        ]);
        assert.deepEqual(await json("/api/cart", context), []);
      },
    );

    async function retailerFeatureReviewer(subject) {
      fixturePeer += 1;
      const credentials = {
        email: `fresh-${subject}-staff@example.invalid`,
        password: secureFixtureValue(),
      };
      const output = execFileSync(process.execPath, nodeArgs("provision"), {
        encoding: "utf8",
        timeout: provisionTimeout,
        env: {
          ...env,
          AUTH_ALLOW_SIGNUP: "false",
          PROVISION_ROLE: "admin",
          PROVISION_NAME: "Retailer feature staff fixture",
          PROVISION_EMAIL: credentials.email,
          PROVISION_PASSWORD: credentials.password,
        },
      });
      assert.match(output, /account_provisioned/);
      return signIn(credentials, true);
    }

    await t.test(
      "the owner can close a shop and reapply while Operations retains its record",
      async () => {
        const session = await enroll("closure-seller");
        const customer = await enroll("closure-customer");
        const reviewer = await retailerFeatureReviewer("closure");
        const targetApp = createApp({
          ...appOptions,
          config: {
            ...config,
            PILOT_RETAILER_BUSINESS_DOCUMENTS: "true",
            PILOT_RETAILER_SELFIE_REQUIRED: "true",
            PILOT_STORE_SETTINGS_ENABLED: "true",
            PILOT_STUDIO_COVER_ENABLED: "true",
            PILOT_PUBLIC_STOREFRONTS_ENABLED: "true",
          },
        });
        const fields = {
          shop_name: "Closure fixture",
          legal_name: "Synthetic retailer",
          adult: true,
          consent: true,
        };
        const requirements = await json(applicationPath + "/requirements", {
          targetApp,
          session,
        });
        assert.equal(requirements.business_documents_required, undefined);
        const draft = await json(applicationPath, {
          targetApp,
          session,
          method: "PUT",
          body: fields,
        });
        await request(
          `${applicationPath}/business-registration/${draft.revision}`,
          {
            targetApp,
            session,
            method: "PUT",
            image: await png("purple"),
            status: 404,
          },
        );
        const identity = await json(
          `${applicationPath}/document/${draft.revision}`,
          {
            targetApp,
            session,
            method: "PUT",
            image: await png("gray"),
          },
        );
        const record = await json(
          `${applicationPath}/selfie/${identity.revision}`,
          {
            targetApp,
            session,
            method: "PUT",
            image: await png("blue"),
          },
        );
        const submitted = await json(`${applicationPath}/submit`, {
          targetApp,
          session,
          method: "POST",
          body: { revision: record.revision },
        });
        const staffPath = `/api/admin/retailer-applications/${record.id}`;
        const approved = await json(staffPath + "/decision", {
          targetApp,
          session: reviewer,
          method: "POST",
          body: {
            status: "approved",
            revision: submitted.revision,
            pickup_site_id: centre.id,
            face_reviewed: true,
          },
        });
        assert.equal(approved.shop_closure_available, true);
        assert.equal(approved.has_selfie, true);
        await request(staffPath + "/selfie", { targetApp, session: reviewer });
        const storePath = "/api/retailer/studio/store";
        const coverPath = storePath + "/cover";
        const coverOptions = { targetApp, session };
        assert.deepEqual(await json(coverPath, coverOptions), {
          revision: null,
        });
        const coverImage = await png("#125bea");
        const cover = await json(coverPath + "/new", {
          ...coverOptions,
          method: "PUT",
          image: coverImage,
        });
        const imagePath = coverPath + "/" + cover.revision;
        assert.equal(
          (await request(imagePath, coverOptions)).headers.get("content-type"),
          "image/webp",
        );
        await request(imagePath, {
          targetApp,
          session: otherSeller,
          status: 404,
        });
        await request(coverPath + "/new", {
          ...coverOptions,
          method: "PUT",
          image: coverImage,
          status: 409,
        });
        assert.deepEqual(await json(coverPath, coverOptions), cover);
        assert.deepEqual(
          await json(imagePath + "/remove", {
            ...coverOptions,
            method: "POST",
            body: {},
          }),
          { revision: null },
        );
        await request(imagePath, { ...coverOptions, status: 404 });
        const storeOptions = { targetApp, session };
        const emptySettings = await json(storePath, storeOptions);
        assert.equal(emptySettings.storefront, undefined);
        const hours = [
          { opens: "09:00", closes: "17:00" },
          ...Array(6).fill(null),
        ];
        const collectionId = randomUUID();
        const input = {
          ...emptySettings,
          description: "A synthetic shop description.",
          pickup_notes: "Collect from the stock desk.",
          hours,
          collections: [
            { id: collectionId, name: "Seasonal edit", product_ids: [shoe.id] },
          ],
        };
        const writeStore = (body, status = 200) =>
          json(storePath, { ...storeOptions, method: "PUT", body, status });
        assert.equal(
          (await writeStore(input, 409)).code,
          "store_collection_product_unavailable",
        );
        const product = await json(studioPath, {
          ...storeOptions,
          method: "POST",
          status: 201,
          body: {
            name: "Seasonal fixture",
            category: "Women",
            description: "An isolated collection product.",
            base_minor: 500,
            variants: [{ size: "M", stock: 1 }],
          },
        });
        input.collections[0].product_ids = [product.id];
        await writeStore(
          {
            ...input,
            hours: [
              { opens: "17:00", closes: "09:00" },
              ...Array(6).fill(null),
            ],
          },
          400,
        );
        const store = await writeStore(input);
        assert.deepEqual(await json(storePath, storeOptions), store);
        assert.deepEqual(store.collections, input.collections);
        assert.equal(
          (await writeStore(input, 409)).code,
          "store_settings_changed",
        );
        await request(storePath, { targetApp, session: customer, status: 403 });
        const handoffPath = `/api/admin/retailers/${approved.retailer_id}/store`;
        await request(handoffPath, {
          targetApp,
          session: customer,
          status: [401, 403],
        });
        assert.deepEqual(
          (await json(handoffPath, { targetApp, session: reviewer })).store,
          {
            description: input.description,
            pickup_notes: input.pickup_notes,
            hours,
          },
        );
        const publicPath = `/api/catalogue/stores/${approved.retailer_id}`;
        await request(publicPath, { targetApp, status: 404 });
        await request(storePath + "/publication", {
          ...storeOptions,
          method: "PUT",
          body: { revision: store.revision, published: true },
          status: 404,
        });

        for (const image of photos)
          await request(`${studioPath}/${product.id}/photo`, {
            ...storeOptions,
            method: "PUT",
            image,
            status: 201,
          });
        const listing = await json(`${studioPath}/${product.id}/publication`, {
          ...storeOptions,
          method: "PUT",
          body: { active: true },
        });
        if (!listing.active)
          await decision(product.id, listing.review_revision, "approve", {
            targetApp,
            session: reviewer,
          });
        await request(publicPath, { targetApp, status: 404 });
        const publicProduct = await json(`${cataloguePath}/${product.id}`, {
          targetApp,
        });
        for (const key of ["store", "retailer_id", "pickup_notes", "hours"])
          assert.equal(publicProduct[key], undefined);

        const cartOptions = { targetApp, session: customer };
        const closedVariant = product.variants[0].id;
        const details = {
          method: "pickup",
          recipient: "Closure fixture customer",
          phone: "+263 771 234 567",
        };
        await request("/api/cart", {
          ...cartOptions,
          method: "PUT",
          body: { variantId: closedVariant, quantity: 1 },
        });
        const quote = await json("/api/checkout/pilot/quote", {
          ...cartOptions,
          method: "POST",
          body: details,
        });

        const closePath = `${applicationPath}/${approved.id}/close`;
        const close = (options = {}) =>
          json(closePath, {
            targetApp,
            session,
            method: "POST",
            body: { revision: approved.revision },
            ...options,
          });
        await close({ session: customer, status: 409 });
        const pendingCustomer = await enroll("closure-pending-customer");
        const pendingOptions = { targetApp, session: pendingCustomer };
        await request("/api/cart", {
          ...pendingOptions,
          method: "PUT",
          body: { variantId: closedVariant, quantity: 1 },
        });
        const pendingQuote = await json("/api/checkout/pilot/quote", {
          ...pendingOptions,
          method: "POST",
          body: details,
        });
        const pendingOrder = await json("/api/checkout/pilot/confirm", {
          ...pendingOptions,
          method: "POST",
          status: 201,
          body: {
            details,
            idempotency_key: randomUUID(),
            quote_id: pendingQuote.quote_id,
            expires_at: pendingQuote.expires_at,
            quote_signature: pendingQuote.quote_signature,
          },
        });
        assert.equal(
          (await close({ status: 409 })).code,
          "shop_has_open_orders",
        );
        await request(`/api/orders/${pendingOrder.id}/pilot-cancel`, {
          ...pendingOptions,
          method: "POST",
          body: {},
        });

        const openOrder = randomUUID();
        await owner.query(
          `insert into shopsure.orders(id, customer_id, retailer_id, checkout_key, status, total_minor, pickup_site_id)
         values($1,$2,$3,$4,'awaiting_payment',100,$5)`,
          [
            openOrder,
            customer.id,
            approved.retailer_id,
            randomUUID(),
            centre.id,
          ],
        );
        assert.equal(
          (await close({ status: 409 })).code,
          "shop_has_open_orders",
        );
        await owner.query(
          "update shopsure.orders set status='payment_cancelled' where id=$1",
          [openOrder],
        );
        assert.deepEqual(await close(), { closed: true });
        assert.deepEqual(await close(), { closed: true });
        await request(publicPath, { targetApp, status: 404 });
        const staleOrder = await json("/api/checkout/pilot/confirm", {
          ...cartOptions,
          method: "POST",
          status: 409,
          body: {
            details,
            idempotency_key: randomUUID(),
            quote_id: quote.quote_id,
            expires_at: quote.expires_at,
            quote_signature: quote.quote_signature,
          },
        });
        assert.equal(staleOrder.code, "variant_unavailable");
        const [withdrawn] = await json("/api/cart", cartOptions);
        assert.equal(withdrawn.variant_id, closedVariant);
        assert.equal(withdrawn.withdrawn, true);
        await request("/api/cart", {
          ...cartOptions,
          method: "PUT",
          body: { variantId: closedVariant, quantity: 0 },
        });
        assert.deepEqual(await json("/api/cart", cartOptions), []);
        const {
          rows: [afterClose],
        } = await owner.query(
          `select (select count(*)::int from shopsure.pilot_orders where customer_id=$1) as orders,
                  (select stock from shopsure.variants where id=$2) as stock`,
          [customer.id, closedVariant],
        );
        assert.deepEqual(afterClose, { orders: 0, stock: 1 });

        assert.equal(await json(applicationPath, { targetApp, session }), null);
        await request("/api/retailer/studio/access", {
          targetApp,
          session,
          status: 403,
        });
        await request(staffPath + "/document", {
          targetApp,
          session: reviewer,
        });
        const fresh = await json(applicationPath, {
          targetApp,
          session,
          method: "PUT",
          body: fields,
        });
        assert.notEqual(fresh.id, approved.id);
        const closed = await json(
          "/api/admin/retailer-applications?status=closed",
          { targetApp, session: reviewer },
        );
        assert.ok(
          closed.some(
            ({ id, evidence_available }) =>
              id === approved.id && evidence_available,
          ),
        );
        const {
          rows: [retainedOrder],
        } = await owner.query(
          "select retailer_id from shopsure.orders where id=$1",
          [openOrder],
        );
        assert.equal(retainedOrder.retailer_id, approved.retailer_id);
        const purgeEvidence = fileURLToPath(
          new URL(
            "../tools/purge-expired-retailer-evidence.js",
            import.meta.url,
          ),
        );
        const purge = () => {
          const result = spawnSync(process.execPath, [purgeEvidence], {
            encoding: "utf8",
            env: {
              ...process.env,
              RETAILER_EVIDENCE_MAINTENANCE_DATABASE_URL: databaseUrl,
            },
            timeout: 15000,
          });
          assert.equal(result.status, 0, result.stderr);
          const { cleared, batchLimitReached } = JSON.parse(result.stdout);
          assert.equal(batchLimitReached, false);
          return cleared;
        };
        assert.equal(purge(), 0);
        await owner.query(
          "update shopsure.retailer_applications set evidence_ended_at=now()-interval '91 days' where id=$1",
          [approved.id],
        );
        await owner.query(
          "update shopsure.retailer_evidence_policy set days=120 where id=1",
        );
        assert.equal(purge(), 0);
        await request(staffPath + "/document", {
          targetApp,
          session: reviewer,
        });
        await owner.query(
          "update shopsure.retailer_evidence_policy set days=90 where id=1",
        );
        await request(staffPath + "/document", {
          targetApp,
          session: reviewer,
          status: 404,
        });
        assert.equal(purge(), 1);
        assert.equal(purge(), 0);
        const {
          rows: [purged],
        } = await owner.query(
          `select status,retailer_id,verification_image,verification_selfie,business_registration,business_operating_document
           from shopsure.retailer_applications where id=$1`,
          [approved.id],
        );
        assert.deepEqual(purged, {
          status: "closed",
          retailer_id: approved.retailer_id,
          verification_image: null,
          verification_selfie: null,
          business_registration: null,
          business_operating_document: null,
        });
        assert.equal(
          (await json(applicationPath, { targetApp, session })).id,
          fresh.id,
        );
      },
    );

    await t.test(
      "commission is snapshotted per order and recognized only after payment",
      async () => {
        await owner.query(
          await readFile(
            new URL("../tools/retailer-order-commission.sql", import.meta.url),
            "utf8",
          ),
        );
        const customer = await enroll("commission-customer");
        const reviewer = await retailerFeatureReviewer("commission");
        const targetApp = createApp({
          ...appOptions,
          config: { ...config, RETAILER_COMMISSION_ENABLED: "true" },
        });
        const retailerId = approved.retailer_id;
        const settings = (
          await json("/api/admin/retailers", { targetApp, session: reviewer })
        ).find(({ id }) => id === retailerId);
        assert.equal(settings.commission_override_bps, null);
        async function createOrder() {
          const id = randomUUID();
          await owner.query(
            `insert into shopsure.orders(id,customer_id,retailer_id,checkout_key,status,total_minor,pickup_site_id)
           values($1,$2,$3,$4,'awaiting_payment',1111,$5)`,
            [id, customer.id, retailerId, randomUUID(), centre.id],
          );
          await owner.query(
            `insert into shopsure.order_items(order_id,variant_id,name,quantity,unit_minor)
           values($1,$2,'Synthetic item',2,505)`,
            [id, variantId],
          );
          return id;
        }
        const ledger = async (id) =>
          (
            await owner.query(
              "select commission_bps, commission_minor from shopsure.orders where id=$1",
              [id],
            )
          ).rows[0];
        const initial = await createOrder();
        assert.deepEqual(await ledger(initial), {
          commission_bps: 1500,
          commission_minor: null,
        });
        const update = {
          commission_override_bps: 1000,
          revision: settings.commission_revision,
        };
        const path = `/api/admin/retailers/${retailerId}/commission`;
        await request(path, {
          targetApp,
          session: customer,
          method: "POST",
          body: update,
          status: [401, 403],
        });
        await request(path, {
          targetApp,
          session: reviewer,
          method: "POST",
          body: update,
        });
        await request(path, {
          targetApp,
          session: reviewer,
          method: "POST",
          body: update,
          status: 409,
        });
        const adjusted = await createOrder();
        const canceled = await createOrder();
        await owner.query(
          "update shopsure.orders set status='paid' where id=any($1::uuid[])",
          [[initial, adjusted]],
        );
        await owner.query(
          "update shopsure.orders set status='payment_cancelled' where id=$1",
          [canceled],
        );
        assert.deepEqual(await ledger(initial), {
          commission_bps: 1500,
          commission_minor: "152",
        });
        assert.deepEqual(await ledger(adjusted), {
          commission_bps: 1000,
          commission_minor: "101",
        });
        assert.deepEqual(await ledger(canceled), {
          commission_bps: 1000,
          commission_minor: null,
        });
        const sales = await json("/api/retailer/studio/sales?days=7", {
          targetApp,
          session: seller,
        });
        assert.deepEqual(sales.commission, { current_bps: 1000 });
        assert.ok(
          sales.days.some(({ commission_minor }) => commission_minor === "253"),
        );
        const ledgerPath = path + "/orders";
        const operations = { targetApp, session: reviewer };
        await request(ledgerPath, {
          targetApp,
          session: customer,
          status: [401, 403],
        });
        await request(ledgerPath + "?before=2026-12-21T07:00:00Z", {
          ...operations,
          status: 400,
        });

        const { items: recorded } = await json(ledgerPath, operations);
        assert.deepEqual(
          recorded.map(
            ({ id, commission_bps, commission_minor, merchandise_minor }) => ({
              id,
              commission_bps,
              commission_minor,
              merchandise_minor,
            }),
          ),
          [
            {
              id: adjusted,
              commission_bps: 1000,
              commission_minor: "101",
              merchandise_minor: "1010",
            },
            {
              id: initial,
              commission_bps: 1500,
              commission_minor: "152",
              merchandise_minor: "1010",
            },
          ],
        );
        assert.ok(recorded.every((row) => !Object.hasOwn(row, "customer_id")));
        const more = [];
        for (let index = 0; index < 19; index += 1)
          more.push(await createOrder());
        await owner.query(
          "update shopsure.orders set status='paid', created_at=$2 where id=any($1::uuid[])",
          [more, recorded[0].placed_at],
        );
        const firstPage = await json(ledgerPath, operations);
        const lastPage = await json(
          ledgerPath + "?" + new URLSearchParams(firstPage.next_cursor),
          operations,
        );
        assert.equal(firstPage.items.length, 20);
        assert.equal(lastPage.items.length, 1);
        assert.equal(lastPage.next_cursor, null);
        assert.deepEqual(
          new Set([...firstPage.items, ...lastPage.items].map(({ id }) => id)),
          new Set([initial, adjusted, ...more]),
        );
      },
    );

    await t.test(
      "Premium eligibility is server scoped and expires",
      async () => {
        const premiumCustomer = await enroll("premium-customer");
        const freeCustomer = await enroll("premium-free");
        const targetApp = createApp({
          ...appOptions,
          config: { ...config, PILOT_PREMIUM_ENABLED: "true" },
        });
        const plan = (session) =>
          json("/api/account/plan", { targetApp, session });
        assert.deepEqual(await plan(premiumCustomer), {
          tier: "free",
          image_search: false,
        });
        await request("/api/catalogue/image-search", {
          targetApp,
          session: premiumCustomer,
          method: "POST",
          status: 403,
        });
        await owner.query(
          `insert into shopsure.premium_entitlements(customer_id,ends_at) values($1,now()+interval '1 hour')`,
          [premiumCustomer.id],
        );
        assert.deepEqual(await plan(premiumCustomer), {
          tier: "premium",
          image_search: false,
        });
        assert.deepEqual(await plan(freeCustomer), {
          tier: "free",
          image_search: false,
        });
        await request("/api/catalogue/image-search", {
          targetApp,
          session: premiumCustomer,
          method: "POST",
          status: 503,
        });
        await owner.query(
          `update shopsure.premium_entitlements set starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour' where customer_id=$1`,
          [premiumCustomer.id],
        );
        assert.deepEqual(await plan(premiumCustomer), {
          tier: "free",
          image_search: false,
        });
      },
    );

    await t.test(
      "Trends ranking, pagination and preferences are inventory and account scoped",
      async () => {
        const street = await enroll("trends-streetwear");
        const casual = await enroll("trends-casual");
        const targetApp = createApp({
          ...appOptions,
          config: {
            ...config,
            TRENDS_ENABLED: "true",
            PILOT_CATALOGUE_MANUAL_REVIEW: "false",
          },
        });
        const schemaId = [];
        for (let index = 0; index < 22; index++) {
          const context = { session: seller, targetApp };
          const draft = await json(studioPath, {
            ...context,
            method: "POST",
            status: 201,
            body: {
              name: "QA Trend " + index,
              category: "Accessories",
              description: "Synthetic catalogue media rehearsal.",
              base_minor: 1500,
              variants: [{ size: null, colour: "Ivory", stock: 10 }],
            },
          });
          for (const image of photos)
            await request(studioPath + "/" + draft.id + "/photo", {
              ...context,
              method: "PUT",
              image,
              status: 201,
            });
          await json(studioPath + "/" + draft.id + "/publication", {
            ...context,
            method: "PUT",
            body: { active: true },
          });
          schemaId.push(draft.id);
        }
        const muted = schemaId[21];
        await owner.query(
          "update shopsure.variants set stock=0 where product_id=$1",
          [muted],
        );
        await owner.query(
          `insert into shopsure.trends_product_details(product_id,tags,width,height,fixture_rank)
         select id,case when n%2=0 then array['streetwear'] else array['casual'] end,948,1659,n
         from unnest($1::uuid[]) with ordinality as source(id,n)`,
          [schemaId],
        );
        const trendApp = new Hono();
        trendApp.onError((error, c) =>
          c.json({ code: error.code ?? "unexpected" }, error.status ?? 500),
        );
        registerTrends(trendApp, {
          pool: runtime,
          identity: async (c) => {
            const user = c.req.header("cookie");
            if (![street.id, casual.id].includes(user))
              throw new HttpError(401, "unauthorized");
            return { userId: user, role: "customer" };
          },
          json: async (c, schema) => schema.parse(await c.req.json()),
          validated: (schema, supplied) => schema.parse(supplied),
        });
        const run = (path, session, body, status = 200) =>
          json("/api/trends" + path, {
            targetApp: trendApp,
            method: body ? "PUT" : "GET",
            headers: session ? { cookie: session.id } : undefined,
            body,
            status,
          });
        const first = await run("/feed?category=Accessories&colour=ivory");
        assert.equal(first.items.length, 20);
        assert.ok(first.next);
        const rest = await run(
          "/feed?category=Accessories&colour=ivory&after=" + first.next,
        );
        const seen = [...first.items, ...rest.items].map(({ id }) => id);
        assert.equal(seen.length, new Set(seen).size);
        assert.ok(!seen.includes(muted));
        assert.ok(
          first.items[0].width &&
            first.items[0].height &&
            first.items[0].blurhash,
        );
        await request(first.items[0].image_url, { targetApp });
        await request("/product/" + first.items[0].id, { targetApp });
        assert.ok(first.items.every((p) => !("retailer_id" in p)));
        await run("/preferences", street, { interests: ["streetwear"] });
        await run("/preferences", casual, { interests: ["casual"] });
        const streetFirst = (await run("/feed?category=Accessories", street))
          .items[0].id;
        const casualFirst = (await run("/feed?category=Accessories", casual))
          .items[0].id;
        assert.notEqual(streetFirst, casualFirst);
        await run("/feedback/" + streetFirst, street, { feedback: "hide" });
        assert.ok(
          !(await run("/feed?category=Accessories", street)).items.some(
            ({ id }) => id === streetFirst,
          ),
        );
        assert.equal(
          (await run("/preferences", street)).feedback[streetFirst],
          "hide",
        );
        assert.equal(
          (await run("/preferences", casual)).feedback[streetFirst],
          undefined,
        );
        await run("/preferences", street, { interests: [], reset: true });
        assert.deepEqual((await run("/preferences", street)).feedback, {});
        assert.ok(
          (await run("/similar/" + schemaId[0])).items.every(
            ({ id }) => id !== schemaId[0] && id !== muted,
          ),
        );
        assert.deepEqual((await run("/feed?tab=deals")).items, []);
      },
    );

    await t.test(
      "Trends editorial drafts enforce retailer scope and reversible publication",
      async () => {
        const prefix = "/api/trends/editor";
        const curator = {
          email: "fresh-trends-curator@example.invalid",
          password: secureFixtureValue(),
        };
        assert.match(
          execFileSync(process.execPath, nodeArgs("provision"), {
            encoding: "utf8",
            timeout: provisionTimeout,
            env: {
              ...env,
              AUTH_ALLOW_SIGNUP: "false",
              PROVISION_ROLE: "admin",
              PROVISION_NAME: "Trends fixture curator",
              PROVISION_EMAIL: curator.email,
              PROVISION_PASSWORD: curator.password,
            },
          }),
          /account_provisioned/,
        );
        const editorStaff = await signIn(curator, true);
        const productA = await createProduct("Editorial fixture tote", "Bags");
        const productB = await createProduct("Editorial fixture pouch", "Bags");
        const otherProduct = await createProduct(
          "Editorial fixture bag",
          "Bags",
          otherSeller,
        );
        for (const [listing, session] of [
          [productA, seller],
          [productB, seller],
          [otherProduct, otherSeller],
        ]) {
          const submission = await submitProduct(listing.id, session);
          const decisionResponse = await decision(
            listing.id,
            submission.review_revision,
            "approve",
            { session: editorStaff },
          );
          assert.equal((await decisionResponse.json()).active, true);
        }
        const targetApp = new Hono();
        targetApp.onError((error, c) => {
          if (!(error instanceof HttpError)) throw error;
          return c.json({ code: error.code }, error.status);
        });
        const dependencies = {
          pool: runtime,
          identity: async (c, roles) => {
            const id = c.req.header("x-editor-test-actor");
            if (!id) throw new HttpError(401, "unauthorized");
            const role = id === editorStaff.id ? "admin" : "customer";
            if (!roles.includes(role))
              throw new HttpError(403, "access_denied");
            return { userId: id, role };
          },
          json: async (c, schema) =>
            dependencies.validated(schema, await c.req.json()),
          validated: (schema, value) => {
            const result = schema.safeParse(value);
            if (!result.success) throw new HttpError(400, "invalid_input");
            return result.data;
          },
        };
        registerTrendsEditor(targetApp, dependencies);
        registerTrends(targetApp, dependencies);
        const callEditor = (path, session, options) =>
          json(prefix + path, {
            targetApp,
            headers: { "x-editor-test-actor": session?.id },
            ...options,
          });
        const get = (id, session, status) =>
          callEditor("/outfits/" + id, session, { status });
        const edit = (outfit, session, body, status) =>
          callEditor("/outfits/" + outfit.id, session, {
            method: "PUT",
            body: { revision: outfit.revision, ...body },
            status,
          });
        const transition = (outfit, action, session, status) =>
          callEditor("/outfits/" + outfit.id + "/" + action, session, {
            method: "POST",
            body: { revision: outfit.revision },
            status,
          });
        const publicOutfits = () =>
          json("/api/trends/feed?tab=outfits", { targetApp }).then(
            ({ outfits }) => outfits,
          );
        const makeDraft = (session, id = randomUUID(), status) =>
          callEditor("/outfits", session, {
            method: "POST",
            body: { id, title: "Editorial fixture look" },
            status,
          });
        const size = 160;
        const pixels = Buffer.alloc(size * size * 3);
        for (let i = 0, state = 205; i < pixels.length; i++) {
          state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
          pixels[i] = state >>> 24;
        }
        const editorialPhoto = await sharp(pixels, {
          raw: { width: size, height: size, channels: 3 },
        })
          .png()
          .toBuffer();
        assert.ok(editorialPhoto.length > 16 * 1024);
        const attachPhoto = (outfit, session, status) =>
          callEditor(
            "/outfits/" + outfit.id + "/photo/" + outfit.revision,
            session,
            { method: "PUT", image: editorialPhoto, status },
          );
        const sellerProducts = await callEditor(
          "/products?q=Editorial",
          seller,
        );
        assert.deepEqual(
          new Set(sellerProducts.items.map(({ id }) => id)),
          new Set([productA.id, productB.id]),
        );
        const staffProducts = await callEditor(
          "/products?q=Editorial",
          editorStaff,
        );
        assert.equal(staffProducts.items.length, 3);
        await callEditor("/outfits", buyer, { status: 403 });
        await callEditor("/outfits", undefined, { headers: {}, status: 401 });
        let draft = await makeDraft(seller, undefined, 201);
        assert.equal(draft.state, "draft");
        assert.equal(draft.photo, null);
        assert.equal(
          (await makeDraft(seller, draft.id)).revision,
          draft.revision,
        );
        await makeDraft(otherSeller, draft.id, 409);
        await get(draft.id, otherSeller, 404);
        assert.ok(!(await publicOutfits()).some(({ id }) => id === draft.id));
        await transition(draft, "publish", seller, 409);
        const entries = staffProducts.items.map((product, index) => ({
          product_id: product.id,
          photo_key: product.photo_keys[0],
          x: index * 0.2,
          y: 0.8,
        }));
        const production = new Hono();
        production.onError((error, c) =>
          c.json({ code: error.code }, error.status ?? 500),
        );
        registerTrendsEditor(production, {
          ...dependencies,
          marketplaceTrends: true,
        });
        const studio = (path, actor, options = {}) =>
          json(prefix + path, {
            targetApp: production,
            headers: { "x-editor-test-actor": actor.id },
            ...options,
          });
        await studio("/products", editorStaff, { status: 403 });
        assert.equal(
          (await studio("/products?q=Editorial", seller)).items.length,
          3,
        );
        const mixed = await studio("/outfits", seller, {
          method: "POST",
          status: 201,
          body: { id: randomUUID(), title: "Cross-shop QA look" },
        });
        const linked = await studio("/outfits/" + mixed.id, seller, {
          method: "PUT",
          body: {
            revision: mixed.revision,
            title: mixed.title,
            items: entries,
          },
        });
        assert.equal(linked.items.length, 3);
        assert.equal(
          new Set(linked.items.map((i) => i.product.retailer_id)).size,
          2,
        );
        assert.ok(
          linked.items.every(
            (i) => i.product.seller_name && Array.isArray(i.product.photo_keys),
          ),
        );
        const myPieces = await studio("/products?own=true&q=Editorial", seller);
        assert.equal(myPieces.items.length, 2);
        assert.ok(myPieces.items.every((p) => p.own));
        const bySeller = await studio(
          "/products?q=" + encodeURIComponent(myPieces.items[0].seller_name),
          seller,
        );
        assert.ok(
          bySeller.items.some(
            (p) => p.seller_name === myPieces.items[0].seller_name,
          ),
        );
        await studio("/outfits/" + mixed.id, otherSeller, { status: 404 });
        const owned = entries.filter(
          ({ product_id }) => product_id !== otherProduct.id,
        );
        await edit(draft, seller, { title: draft.title, items: entries }, 409);
        await edit(
          draft,
          editorStaff,
          { title: draft.title, items: entries },
          409,
        );
        await edit(
          draft,
          seller,
          { title: draft.title, items: [owned[0], owned[0]] },
          400,
        );
        await edit(
          draft,
          seller,
          { title: draft.title, items: [{ ...owned[0], x: -1 }] },
          400,
        );
        await edit(
          draft,
          seller,
          {
            title: draft.title,
            items: [{ ...owned[0], photo_key: owned[1].photo_key }, owned[1]],
          },
          409,
        );
        const beforePhoto = draft;
        draft = await attachPhoto(draft, seller);
        await attachPhoto(beforePhoto, seller, 409);
        const privatePhoto = await request(draft.photo.url, {
          targetApp,
          headers: { "x-editor-test-actor": seller.id },
        });
        assert.equal(
          privatePhoto.headers.get("cache-control"),
          "private, no-store",
        );
        await request(draft.photo.url, {
          targetApp,
          headers: { "x-editor-test-actor": otherSeller.id },
          status: 404,
        });
        draft = await edit(draft, seller, {
          title: draft.title,
          items: owned.reverse(),
        });
        assert.deepEqual(
          draft.items.map(({ product_id }) => product_id),
          owned.map(({ product_id }) => product_id),
        );
        const uncommitted = draft;
        const published = await transition(draft, "publish", seller);
        assert.equal(published.state, "published");
        await transition(uncommitted, "publish", seller, 409);
        assert.ok((await publicOutfits()).some(({ id }) => id === draft.id));
        const [firstPin, secondPin] = owned;
        const detailPath = `/api/trends/outfits/${draft.id}`;
        const pinnedPhoto = (await json(detailPath, { targetApp })).items.find(
          ({ product }) => product.id === firstPin.product_id,
        ).product;
        assert.equal(
          pinnedPhoto.image_url,
          `/media/${firstPin.photo_key}/thumb`,
        );
        // Simulate a stale imported pin in this disposable database.
        await owner.query(
          "update shopsure.trends_outfit_items set photo_key=$3 where outfit_id=$1 and product_id=$2",
          [draft.id, firstPin.product_id, secondPin.photo_key],
        );
        const fallback = (await json(detailPath, { targetApp })).items.find(
          ({ product }) => product.id === firstPin.product_id,
        ).product;
        assert.match(
          fallback.image_url,
          new RegExp(`^/media/${fallback.image_key}/`),
        );
        assert.deepEqual(
          (await json("/api/trends/feed?tab=for_you", { targetApp })).outfits,
          [],
        );
        await edit(
          published,
          seller,
          { title: draft.title, items: owned },
          409,
        );
        await publish(productA.id, false, seller);
        assert.ok(!(await publicOutfits()).some(({ id }) => id === draft.id));
        draft = await transition(published, "unpublish", seller);
        assert.equal(draft.state, "draft");
        assert.equal(
          (await transition(draft, "archive", editorStaff)).state,
          "archived",
        );
        let curated = await makeDraft(editorStaff, undefined, 201);
        curated = await attachPhoto(curated, editorStaff);
        curated = await edit(curated, editorStaff, {
          title: curated.title,
          items: entries.filter(({ product_id }) => product_id !== productA.id),
        });
        curated = await transition(curated, "publish", editorStaff);
        assert.equal(curated.state, "published");
        await get(curated.id, seller, 404);
        assert.equal(
          (await transition(curated, "archive", editorStaff)).state,
          "archived",
        );
        assert.ok(!(await publicOutfits()).some(({ id }) => id === curated.id));
        const auditRecords = await owner.query(
          "select action from shopsure.audit where subject_id=$1 order by id",
          [draft.id],
        );
        assert.deepEqual(
          auditRecords.rows.map(({ action }) => action),
          [
            "trends_outfit_created",
            "trends_outfit_photo_saved",
            "trends_outfit_saved",
            "trends_outfit_published",
            "trends_outfit_unpublished",
            "trends_outfit_archived",
          ],
        );
      },
    );

    await t.test(
      "Studio catalogue pages keep full counts and isolate a high-volume catalogue",
      async () => {
        const { retailer_id } = await json("/api/retailer/studio/access", {
          session: seller,
        });
        const shopper = await enroll("catalogue-page-shopper");
        const read = (query, session = seller) =>
          json(studioPath + "/page?" + query, { session });
        const baseline = await read("");
        const { rows: inserted } = await owner.query(
          `insert into shopsure.products(id,retailer_id,name,requires_size,base_minor,markup_minor,pilot_catalogue)
         select gen_random_uuid(),$1,'QA page probe ' || lpad(i::text,4,'0'),false,100,0,true
         from generate_series(1,1248) i returning id`,
          [retailer_id],
        );
        const ids = inserted.map(({ id }) => id);
        try {
          const query = "q=QA%20page%20probe&sort=price";
          const first = await read(query);
          assert.equal(first.items.length, 24);
          assert.equal(first.matches, 1248);
          assert.equal(first.counts.total, baseline.counts.total + 1248);
          const second = await read(query + "&after=" + first.next);
          assert.equal(second.matches, 1248);
          assert.equal(
            new Set([...first.items, ...second.items].map(({ id }) => id)).size,
            48,
          );
          assert.equal((await read(query, otherSeller)).matches, 0);
          await request(studioPath + "/page?" + query, {
            session: shopper,
            status: 403,
          });
          await request(studioPath + "/" + first.items[0].id, {
            session: otherSeller,
            status: 404,
          });
        } finally {
          await owner.query(
            "delete from shopsure.products where id=any($1::uuid[]) and retailer_id=$2",
            [ids, retailer_id],
          );
        }
      },
    );
  },
);
