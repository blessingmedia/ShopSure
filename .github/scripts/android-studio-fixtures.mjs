import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import sharp from "sharp";

const api = "http://127.0.0.1:38417";
const operator = "https://operator.example";
const applicantEmail = "stage3-retailer@example.invalid";
const adminEmail = "admin@example.invalid";
const applicationPath = "/api/retailer/application";
const productsPath = "/api/retailer/products";
const {
  GITHUB_ACTIONS,
  NODE_ENV,
  PAYNOW_MODE,
  BETTER_AUTH_URL,
  BETTER_AUTH_SECRET,
  AUTH_SIGNUP_PILOT_SECRET: enrollmentSecret,
  PROVISION_PASSWORD: password,
  PILOT_NATIVE_SCHEME: nativeScheme,
} = process.env;
const [command, id] = process.argv.slice(2);

if (
  GITHUB_ACTIONS !== "true" ||
  NODE_ENV !== "test" ||
  PAYNOW_MODE !== "disabled" ||
  BETTER_AUTH_URL !== api ||
  !["shopsure", "shopsure-pilotci"].includes(nativeScheme) ||
  (BETTER_AUTH_SECRET?.length ?? 0) < 32 ||
  !enrollmentSecret ||
  enrollmentSecret.length < 32 ||
  enrollmentSecret === BETTER_AUTH_SECRET ||
  !password ||
  password.length < 12
)
  throw Error("Studio fixtures require the isolated Android CI configuration.");
if (
  !["approve", "photos"].includes(command) ||
  !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id ?? "")
)
  throw Error(
    "Provide the Studio fixture command and its synthetic record UUID.",
  );

async function request(
  path,
  { method = "GET", headers = {}, json, image, status = 200 } = {},
) {
  const sentBody = json !== undefined || image !== undefined;
  const url = new URL(path, api);
  if (url.origin !== api)
    throw Error("The Studio fixture API must stay on loopback.");
  const response = await fetch(url, {
    method,
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
    headers: {
      ...headers,
      ...(sentBody && {
        "Content-Type": image === undefined ? "application/json" : "image/png",
        "X-ShopSure-Request": "1",
      }),
    },
    body: image ?? (json === undefined ? undefined : JSON.stringify(json)),
  });
  if (response.status !== status)
    throw Error(
      `Studio fixture ${method} ${path} returned HTTP ${response.status}.`,
    );
  return response;
}

async function json(path, options) {
  const response = await request(path, options);
  try {
    return await response.json();
  } catch {
    throw Error(`Studio fixture response to ${path} was not JSON.`);
  }
}

async function signIn(email, staff = false) {
  const headers = staff
    ? { Origin: operator }
    : { "Expo-Origin": `${nativeScheme}://` };
  const response = await request(
    staff ? "/api/auth/staff/sign-in/email" : "/api/auth/sign-in/email",
    {
      method: "POST",
      headers: {
        ...headers,
        ...(staff && { "X-Captcha-Response": "studio-fixture-token" }),
      },
      json: { email, password },
    },
  );
  const cookies = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0]);
  if (!cookies.some((value) => value.startsWith("shopsure.session_token=")))
    throw Error("The fixture sign-in did not establish a session.");
  return { ...headers, Cookie: cookies.join("; ") };
}

async function signOut(headers) {
  await request("/api/auth/sign-out", { method: "POST", headers, json: {} });
}

const png = (background) =>
  sharp({
    create: { width: 48, height: 32, channels: 3, background },
  })
    .png()
    .toBuffer();

async function approve(pickupSiteId) {
  const code = createHmac("sha256", enrollmentSecret)
    .update(applicantEmail)
    .digest("base64url");
  assert.equal(
    (
      await json("/api/auth/sign-up/email", {
        method: "POST",
        headers: { "Expo-Origin": `${nativeScheme}://` },
        json: {
          name: "Studio fixture retailer",
          email: applicantEmail,
          password,
          code,
        },
      })
    ).ok,
    true,
  );
  const customer = await signIn(applicantEmail);
  try {
    assert.ok(
      (await json(applicationPath, { headers: customer })) === null,
      "The synthetic retailer must start with no application.",
    );
    const draft = await json(applicationPath, {
      method: "PUT",
      headers: customer,
      json: {
        shop_name: "Studio fixture shop",
        legal_name: "Studio fixture retailer",
        adult: true,
        consent: true,
      },
    });
    assert.equal(draft.status, "draft");
    const attached = await json(
      `${applicationPath}/document/${draft.revision}`,
      {
        method: "PUT",
        headers: customer,
        image: await png("gray"),
      },
    );
    assert.equal(attached.has_document, true);
    const submitted = await json(`${applicationPath}/submit`, {
      method: "POST",
      headers: customer,
      json: { revision: attached.revision },
    });
    assert.equal(submitted.status, "submitted");
    const staff = await signIn(adminEmail, true);
    try {
      const reviewPath = `/api/admin/retailer-applications/${submitted.id}`;
      const document = await request(`${reviewPath}/document`, {
        headers: staff,
      });
      assert.equal(document.headers.get("Content-Type"), "image/webp");
      assert.ok((await document.arrayBuffer()).byteLength > 0);
      const approved = await json(`${reviewPath}/decision`, {
        method: "POST",
        headers: staff,
        json: {
          status: "approved",
          revision: submitted.revision,
          pickup_site_id: pickupSiteId,
        },
      });
      assert.equal(approved.status, "approved");
      assert.equal(approved.has_document, false);
      const studio = await json("/api/retailer/studio/access", {
        headers: customer,
      });
      assert.ok(studio.retailer_id);
      assert.equal(studio.retailer_id, approved.retailer_id);
      assert.equal(studio.catalogue, true);
    } finally {
      await signOut(staff);
    }
  } finally {
    await signOut(customer);
  }
  console.log("Approved the synthetic Studio retailer through the API.");
}

async function photos(productId) {
  const customer = await signIn(applicantEmail);
  try {
    const products = await json(productsPath, { headers: customer });
    const product = products.find(({ id }) => id === productId);
    assert.ok(product);
    assert.equal(product.active, false);
    assert.deepEqual(product.photo_keys, []);
    const upload = async (color) =>
      json(`${productsPath}/${productId}/photo`, {
        method: "PUT",
        headers: customer,
        image: await png(color),
        status: 201,
      });
    const first = await upload("olive");
    const second = await upload("navy");
    assert.equal(first.photo_keys.length, 1);
    assert.equal(second.photo_keys.length, 2);
    assert.equal(second.photo_keys[0], first.photo_keys[0]);
    assert.notEqual(second.photo_keys[0], second.photo_keys[1]);
    const third = await upload("teal");
    assert.equal(new Set(third.photo_keys).size, 3);
  } finally {
    await signOut(customer);
  }
  console.log("Attached three distinct synthetic photos to the Studio draft.");
}

await (command === "approve" ? approve(id) : photos(id));
