import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const address = /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const purposes = [
  "signup",
  "customer-reset",
  "staff-reset",
  "retailer-application",
];

function digest(secret, { id, purpose, email }, code) {
  if (
    typeof secret !== "string" ||
    Buffer.byteLength(secret) < 32 ||
    !uuid.test(id) ||
    !purposes.includes(purpose) ||
    !address.test(email)
  )
    throw new Error("invalid_challenge");
  return createHmac("sha256", secret)
    .update(JSON.stringify([id, purpose, email, code]))
    .digest();
}

// Caller persists only the record. Lock it and consume an attempt atomically
// before verification. Invalidate previous challenges when resending.
export function issueChallenge(secret, context, now = Date.now()) {
  const code = String(randomInt(1000000)).padStart(6, "0");
  const { id, purpose, email } = context;
  return {
    code,
    record: {
      id,
      purpose,
      email,
      expires: now + 600000,
      hash: digest(secret, context, code),
    },
  };
}

export function matchesChallenge(
  secret,
  record,
  context,
  code,
  now = Date.now(),
) {
  return (
    typeof code === "string" &&
    /^\d{6}$/.test(code) &&
    now < record.expires &&
    Buffer.isBuffer(record.hash) &&
    record.hash.length === 32 &&
    timingSafeEqual(record.hash, digest(secret, context, code))
  );
}

const notices = new Map([
  [
    "application",
    "ShopSure received your retailer application. We’ll email you when its status changes.",
  ],
  [
    "approved",
    "Your retailer application was approved. Open Retailer Studio to continue.",
  ],
  [
    "correction",
    "Your application needs an update. Open Retailer Studio for details.",
  ],
  ["declined", "Your application was declined. Open ShopSure for details."],
  [
    "product",
    "Your product status changed. Check Retailer Studio for details.",
  ],
  [
    "deliverer",
    "You have a delivery invitation. Sign in to ShopSure to review it.",
  ],
  [
    "centre",
    "You have a collection centre invitation. Sign in to ShopSure to review it.",
  ],
]);

export function qaMailer(options, transport = fetch) {
  return createMailer(options, transport);
}

export function configuredMailer(config, transport = fetch) {
  return createMailer(
    {
      apiKey: config.AUTH_EMAIL_OTP_RESEND_KEY,
      from: config.AUTH_EMAIL_OTP_SENDER,
      recipients: config.AUTH_EMAIL_OTP_RECIPIENTS.split(",").map((value) =>
        value.trim().toLowerCase(),
      ),
      publicMail: config.AUTH_EMAIL_OTP_PUBLIC === "true",
    },
    transport,
  );
}

function createMailer(
  { apiKey, from, recipients, publicMail = false },
  transport,
) {
  if (
    !apiKey ||
    !address.test(from) ||
    (!publicMail &&
      (!Array.isArray(recipients) ||
        !recipients.length ||
        !recipients.every((x) => address.test(x))))
  )
    throw new Error("mail_disabled");
  const allowed = new Set(recipients);
  return async ({ id, email, purpose, code }) => {
    if (
      !uuid.test(id) ||
      !address.test(email) ||
      (!publicMail && !allowed.has(email))
    )
      throw new Error("mail_denied");
    let text = notices.get(purpose);
    if (
      purposes.includes(purpose) &&
      typeof code === "string" &&
      /^\d{6}$/.test(code)
    ) {
      const action =
        purpose === "signup"
          ? "registration"
          : purpose === "retailer-application"
            ? "retailer application"
            : purpose === "staff-reset"
              ? "staff password reset"
              : "customer password reset";
      text =
        "Your ShopSure " +
        action +
        " code is " +
        code +
        ". It expires in 10 minutes. Never share it. Ignore this if you did not request it.";
    }
    if (!text) throw new Error("invalid_notice");
    try {
      const result = await transport("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: "Bearer " + apiKey,
          "Content-Type": "application/json",
          "Idempotency-Key": (publicMail ? "shopsure/" : "shopsure-qa/") + id,
        },
        body: JSON.stringify({
          from,
          to: [email],
          subject: publicMail
            ? "ShopSure account update"
            : "ShopSure QA | Account update",
          text,
        }),
      });
      if (result.ok && (await result.json()).id) return { accepted: true };
    } catch {
      /* Do not expose provider payloads or credentials. */
    }
    throw new Error("mail_unconfirmed");
  };
}
