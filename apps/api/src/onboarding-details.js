import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import { z } from "zod";

const text = (max) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}]+$/u);

export const contactDetails = z.strictObject({
  first_name: text(48),
  surname: text(48),
  residential_address: text(240),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^\+?[0-9 ()-]+$/)
    .refine((phone) => /^\d{7,15}$/.test(phone.replace(/\D/g, ""))),
});

export const retailerDetails = contactDetails.extend({
  document_type: z.enum(["national_id", "passport"]),
  document_number: z
    .string()
    .trim()
    .min(4)
    .max(40)
    .regex(/^[A-Za-z0-9 -]+$/),
});

function key(secret) {
  return Buffer.from(
    hkdfSync("sha256", secret, "shopsure-onboarding", "identity-v1", 32),
  );
}

export function sealOnboardingDetails(secret, owner, scope, details) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), nonce);
  cipher.setAAD(Buffer.from(JSON.stringify([scope, owner])));
  const bytes = Buffer.concat([
    cipher.update(JSON.stringify(details), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([nonce, cipher.getAuthTag(), bytes]);
}

export function openOnboardingDetails(secret, owner, scope, value) {
  if (!value) return null;
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key(secret),
    value.subarray(0, 12),
  );
  decipher.setAAD(Buffer.from(JSON.stringify([scope, owner])));
  decipher.setAuthTag(value.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      decipher.update(value.subarray(28)),
      decipher.final(),
    ]).toString("utf8"),
  );
}
