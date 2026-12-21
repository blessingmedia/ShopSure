const codeMessages = {
  "invite-deliverer": [
    "security",
    "Your ShopSure Deliverer invitation",
    "Open ShopSure, choose Sign in, then Accept staff invitation. Enter this email address and the code below.",
  ],
  "invite-pickup_operator": [
    "security",
    "Your ShopSure Collection Centre invitation",
    "Open ShopSure, choose Sign in, then Accept staff invitation. Use this email address and code to join your assigned centre.",
  ],
  signup: [
    "accounts",
    "Confirm your ShopSure email",
    "Enter the code below in the signup form to verify this email address and create your ShopSure account. Once verified, sign in to finish setting up your account and manage your details in Me.",
  ],
  "customer-reset": [
    "accounts",
    "Reset your ShopSure password",
    "Use this code in ShopSure to set a new password.",
  ],
  "staff-reset": [
    "security",
    "Reset your staff password",
    "Use this code in the ShopSure staff workspace where you requested the reset.",
  ],
  "retailer-application": [
    "retailer",
    "Confirm your retailer application",
    "Return to the retailer application in ShopSure and enter this code to confirm your submission. You can check the application status in Me after submitting it.",
  ],
};

const notices = {
  application: [
    "retailer",
    "Retailer application received",
    "We’ll email you when the status changes. You can also check your application in ShopSure.",
  ],
  approved: [
    "retailer",
    "Your retailer application was approved",
    "You can now open Retailer Studio from Me in the ShopSure app. Review your store details, then add a product with accurate photos, price, variants and stock. Use Studio to track orders and prepare parcels for ShopSure handoff.",
  ],
  correction: [
    "retailer",
    "Your retailer application needs an update",
    "Open Retailer Studio to see what needs to change and submit the update.",
  ],
  declined: [
    "retailer",
    "Your retailer application was not approved",
    "Open Me in ShopSure to see the decision and any details shared about your application. If your application screen offers a next step, follow it there. Your customer account is still available for shopping.",
  ],
  product: [
    "retailer",
    "ShopSure removed a listing",
    "Operations withdrew one of your listings under ShopSure’s listing policy. Customers can no longer purchase it. Open Products in Retailer Studio to find the withdrawn listing. Contact ShopSure Operations if you need details or believe the listing should be restored.",
  ],
  deliverer: [
    "security",
    "You have a ShopSure delivery invitation",
    "Sign in to ShopSure to review the invitation and its next steps.",
  ],
  centre: [
    "security",
    "You have a ShopSure collection centre invitation",
    "Sign in to ShopSure to review the invitation and its next steps.",
  ],
};

const codeHelp =
  "This code expires in 10 minutes. Never share it. If you did not request it, you can ignore this email.";
const termsUrl = "https://shopsure.co.zw/terms/";
const privacyUrl = "https://shopsure.co.zw/privacy/";

export function shopMailContent(purpose, code, qa) {
  const invitation =
    purpose === "invite-deliverer" || purpose === "invite-pickup_operator";
  const help = invitation
    ? "This invitation expires in 24 hours. Keep this code private. Only the latest invitation works."
    : codeHelp;
  const isCode = Object.hasOwn(codeMessages, purpose);
  const dict = isCode ? codeMessages : notices;
  if (
    !Object.hasOwn(dict, purpose) ||
    (isCode &&
      (typeof code !== "string" ||
        !(invitation ? /^[A-Za-z0-9_-]{43}$/ : /^\d{6}$/).test(code)))
  )
    throw new Error("invalid_notice");
  const [sender, title, description] = dict[purpose];
  // Only validated codes are interpolated into the static template.
  const codeBlock = isCode
    ? `<p style="margin:20px 0 12px;padding:16px 20px;background:#edf6f1;color:#123e2c;font-family:monospace;font-size:${invitation ? 16 : 30}px;font-weight:bold;letter-spacing:${invitation ? 0 : 4}px;overflow-wrap:anywhere">${code}</p>
      <p style="margin:0 0 16px">${help}</p>`
    : "";
  return {
    sender,
    subject: qa ? `ShopSure QA | ${title}` : title,
    text: [
      qa ? "ShopSure QA" : "ShopSure",
      title,
      description,
      ...(isCode ? [code, help] : []),
      `Terms of Service: ${termsUrl}\nPrivacy Policy: ${privacyUrl}`,
    ].join("\n\n"),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="margin:0;background:#f3f6f4;color:#17231d;font-family:Arial,sans-serif;font-size:16px;line-height:1.55">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #d9e3dc;border-radius:16px">
          <tr><td style="padding:24px 28px 10px;color:#136047;font-size:18px;font-weight:bold">${qa ? "ShopSure QA" : "ShopSure"}</td></tr>
          <tr><td style="padding:0 28px 24px">
            <h1 style="margin:4px 0 12px;font-size:25px;line-height:1.2">${title}</h1>
            <p style="margin:0 0 16px">${description}</p>${codeBlock}
            <p style="margin:20px 0 0;font-size:14px"><a href="${termsUrl}">Terms of Service</a> · <a href="${privacyUrl}">Privacy Policy</a></p>
          </td></tr>
        </table>
      </td></tr></table>
    </body></html>`,
  };
}
