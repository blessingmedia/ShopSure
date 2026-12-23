import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { shopMailContent } from "./shop-mail-content.js";
import { qaOpenCustomerOtpEnabled } from "./config.js";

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

export function qaMailer(options, transport = fetch) {
  return createMailer(options, transport);
}

const openCustomerPurposes = ["signup", "retailer-application"];

export function admitsQaCustomerOtp(config, purpose) {
  return (
    openCustomerPurposes.includes(purpose) && qaOpenCustomerOtpEnabled(config)
  );
}

export function canSendShopCode(config, email, purpose) {
  return (
    config.AUTH_EMAIL_OTP_PUBLIC === "true" ||
    admitsQaCustomerOtp(config, purpose) ||
    config.AUTH_EMAIL_OTP_RECIPIENTS.split(",").some(
      (recipient) => recipient.trim().toLowerCase() === email.toLowerCase(),
    )
  );
}

export function configuredMailer(config, transport = fetch) {
  return createMailer(
    {
      apiKey: config.AUTH_EMAIL_OTP_RESEND_KEY,
      from: config.AUTH_EMAIL_OTP_SENDER,
      securityFrom: config.AUTH_EMAIL_SECURITY_SENDER,
      retailerFrom: config.RETAILER_EMAIL_SENDER,
      replyTo: config.SHOP_EMAIL_REPLY_TO,
      recipients: config.AUTH_EMAIL_OTP_RECIPIENTS.split(",").map((value) =>
        value.trim().toLowerCase(),
      ),
      publicMail: config.AUTH_EMAIL_OTP_PUBLIC === "true",
      openQaCustomerOtp: qaOpenCustomerOtpEnabled(config),
      qaRetailerNotices: config.QA_OPERATING_POLICY_ENABLED === "true",
      qaFulfilmentInvites:
        config.QA_OPERATING_POLICY_ENABLED === "true" &&
        config.STAFF_SHIFTS_ENABLED === "true",
    },
    transport,
  );
}

function createMailer(
  {
    apiKey,
    from,
    securityFrom,
    retailerFrom,
    replyTo,
    recipients,
    publicMail = false,
    openQaCustomerOtp = false,
    qaRetailerNotices = false,
    qaFulfilmentInvites = false,
  },
  transport,
) {
  if (
    !apiKey ||
    !address.test(from) ||
    [securityFrom, retailerFrom, replyTo].some(
      (value) => value !== undefined && !address.test(value),
    ) ||
    (!publicMail &&
      (!Array.isArray(recipients) ||
        !recipients.length ||
        !recipients.every((x) => address.test(x))))
  )
    throw new Error("mail_disabled");
  const allowed = new Set(recipients.map((value) => value.toLowerCase()));
  const identities = {
    accounts: ["ShopSure Accounts", from],
    security: ["ShopSure Security", securityFrom ?? from],
    retailer: ["ShopSure Retailer Team", retailerFrom ?? from],
  };
  return async ({ id, email, purpose, code }) => {
    const normalized = typeof email === "string" ? email.toLowerCase() : "";
    if (
      !uuid.test(id) ||
      !address.test(normalized) ||
      (!publicMail &&
        !allowed.has(normalized) &&
        !(
          qaFulfilmentInvites &&
          ["invite-deliverer", "invite-pickup_operator"].includes(purpose)
        ) &&
        !(openQaCustomerOtp && openCustomerPurposes.includes(purpose)) &&
        !(
          qaRetailerNotices &&
          [
            "application",
            "approved",
            "correction",
            "declined",
            "product",
          ].includes(purpose)
        ))
    )
      throw new Error("mail_denied");
    const { sender, subject, text, html } = shopMailContent(
      purpose,
      code,
      !publicMail,
    );
    const [name, mailbox] = identities[sender];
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
          from: `${name} <${mailbox}>`,
          to: [normalized],
          subject,
          text,
          html,
          ...(replyTo && { reply_to: replyTo }),
        }),
      });
      if (result.ok && (await result.json()).id) return { accepted: true };
    } catch {
      /* Do not expose provider payloads or credentials. */
    }
    throw new Error("mail_unconfirmed");
  };
}
