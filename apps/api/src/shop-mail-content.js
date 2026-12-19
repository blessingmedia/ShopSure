const codeMessages = {
  signup: [
    "accounts",
    "Confirm your ShopSure email",
    "Use this code to create your ShopSure account.",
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
    "Enter this code in Retailer Studio to submit your application.",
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
    "Open Retailer Studio to set up your workspace and list products.",
  ],
  correction: [
    "retailer",
    "Your retailer application needs an update",
    "Open Retailer Studio to see what needs to change and submit the update.",
  ],
  declined: [
    "retailer",
    "A decision on your retailer application",
    "Open ShopSure to view your application decision.",
  ],
  product: [
    "retailer",
    "Your product status changed",
    "Open Retailer Studio to review the product and any requested changes.",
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

export function shopMailContent(purpose, code, qa) {
  const isCode = Object.hasOwn(codeMessages, purpose);
  const dict = isCode ? codeMessages : notices;
  if (
    !Object.hasOwn(dict, purpose) ||
    (isCode && (typeof code !== "string" || !/^\d{6}$/.test(code)))
  )
    throw new Error("invalid_notice");
  const [sender, title, description] = dict[purpose];
  // The catalogue above is static. The only interpolated user-flow value is a
  // six-digit code. Identity details and provider links stay out of mail.
  const codeBlock = isCode
    ? `<p style="margin:20px 0 12px;padding:16px 20px;background:#edf6f1;color:#123e2c;font-family:monospace;font-size:30px;font-weight:bold;letter-spacing:4px">${code}</p>
      <p style="margin:0 0 16px">${codeHelp}</p>`
    : "";
  return {
    sender,
    subject: qa ? `ShopSure QA | ${title}` : title,
    text: [
      qa ? "ShopSure QA" : "ShopSure",
      title,
      description,
      ...(isCode ? [code, codeHelp] : []),
    ].join("\n\n"),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="margin:0;background:#f3f6f4;color:#17231d;font-family:Arial,sans-serif;font-size:16px;line-height:1.55">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #d9e3dc;border-radius:16px">
          <tr><td style="padding:24px 28px 10px;color:#136047;font-size:18px;font-weight:bold">${qa ? "ShopSure QA" : "ShopSure"}</td></tr>
          <tr><td style="padding:0 28px 24px">
            <h1 style="margin:4px 0 12px;font-size:25px;line-height:1.2">${title}</h1>
            <p style="margin:0 0 16px">${description}</p>${codeBlock}
          </td></tr>
        </table>
      </td></tr></table>
    </body></html>`,
  };
}
