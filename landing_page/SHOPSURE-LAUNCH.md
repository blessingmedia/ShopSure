# ShopSure launch configuration

The existing React/Vite project has been transformed in place. Its editorial typography, spacious section rhythm, accessible FAQ/dialog patterns and one existing editorial image have been retained and adapted. All public positioning is now ShopSure.

## Verified assets and product truth

- The transparent supplied ShopSure logo is preserved in `public/brand/shopsure-logo.webp`; it has an alpha channel.
- Home, Product Details, Studio Overview and Studio Orders are actual supplied screenshots, compressed to WebP without redesigning their contents.
- No Bag or delivery-choice screenshot was supplied. Steps 03 and 04 explicitly show journey outlines, not fabricated app screens. Replace those outlines only after receiving approved screenshots.
- Other supplied operations/courier screenshots are not used to imply live performance, delivery coverage or retailer activity.
- All screenshots contain demonstration content. No live catalog, checkout, transaction, biometric, delivery-time or payment-partner claims are made.
- Customer access is free. The public app listing, operating pilot routes and fulfillment locations have not been independently confirmed.
- Editorial photography is illustrative, not confirmed ShopSure inventory. Credits appear on the information pages.

## Single source of configuration

Edit **`src/site-config.json`**, then rebuild with `pnpm build`.

| Field | Approved value needed |
|---|---|
| `publicOrigin` | The actual HTTPS public domain, without a path. Enables absolute social images, canonical URLs, share control, indexing and sitemap generation. Leave empty for previews. |
| `appDownloadUrl` | Approved public app download URL. Changes the primary access CTA from “Join early access” to “Get the free app.” |
| `interactiveDemoUrl` | An approved working app demo URL. Adds “Open the interactive demo.” |
| `instagramUrl` | Exact official Instagram account URL. No account has been invented. |
| `contactEmail` | Official contact mailbox. Adds a real email-draft option to prepared inquiries. |
| `returnsPolicyUrl` | Approved purchasing returns policy; absent until finalized. |
| `formEndpoints.customer` | Approved public customer-interest endpoint. |
| `formEndpoints.retailer` | Approved public retailer-application endpoint. |
| `formEndpoints.investor` | Approved public investor-inquiry endpoint. |
| `formEndpoints.contact` | Approved public contact endpoint. |

Only HTTPS URLs without embedded usernames/passwords are accepted. Do not put credentials into this file. An app URL is a launch switch and must not be set before the app is actually available.

`launchStatus` is currently `pilot-preparation`. The alternative `controlled-pilot` updates pilot status labels and summaries. A configured app URL updates the access CTA and the free-access FAQ. These switches do not assert live payment rails, service locations or nationwide operations; operational details and approved policies must still be reviewed alongside any genuine launch.

## Forms — intentionally no fake submission

Unconfigured inquiry forms clearly say nothing is sent or saved. Validated forms prepare an **unsent draft** which can be downloaded or copied. The draft is not approval, a waitlist enrollment or a received application. No local storage or fake backend is used.

When a configured endpoint exists, the form POSTs JSON with `inquiryType` plus the named fields and consent acknowledgment. A 2xx response is treated as receipt only; non-2xx/network/timeout responses display an error and allow retry. Each endpoint must:

- Allow the actual website origin through CORS.
- Accept JSON, validate all fields server-side and safely store/forward the request.
- Provide spam protection, access controls, retention and deletion processes.
- Return 2xx **only after** the request is actually accepted.
- Be covered by an approved privacy notice and responsible business contact details before enabling it.

Retailer contact accepts an email or phone number. Investor requests require a description. No form accepts payment or creates an order.

## SEO and hosting

- `pnpm build` runs Vite and pre-renders `/`, `/retailers`, `/privacy` and `/terms` into static HTML, plus a branded `404.html`. Core text and links are crawlable without JavaScript.
- Retailers have a dedicated title, description and share image.
- Organization JSON-LD contains only the supplied name, positioning and any configured official destinations. No invented address, reviews, performance or registration details.
- FAQ rich-result schema is intentionally omitted: this commercial fashion website is not eligible for Google's restricted FAQ rich-result program. FAQs remain accessible and crawlable.
- Social images are real local 1200×630 JPEG assets. Once `publicOrigin` is set, metadata uses absolute image and page URLs suitable for WhatsApp and other crawlers.
- A sitemap is generated only when a real domain exists. Previews are deliberately `noindex` and disallowed in robots.txt.
- Configure the static host to serve generated `dist/retailers/index.html`, `dist/privacy/index.html` and `dist/terms/index.html` for their corresponding clean paths. Route missing pages to `dist/404.html` with **HTTP status 404**, not a homepage rewrite or a 200 status. The browser route resolver also renders the not-found experience for unknown SPA fallback URLs. Clean paths, trailing slashes and explicit `index.html` page URLs resolve consistently.
- Social images, descriptions, canonical URLs and indexing rules are shared between the preview and static build. A preview on a different origin from `publicOrigin` stays noindex. The not-found page always stays noindex, is omitted from the sitemap and has no canonical or Open Graph page URL.
- The Figma preview metadata in `.figma/make/site.json` matches the brand. Its preview-only noindex is replaced by the production build according to `publicOrigin`.

## Performance and accessibility

- One self-hosted Latin variable font (~40KB), no external font calls.
- Responsive locally served WebP editorial photography; only the main hero is high priority.
- Real screenshots are compressed WebP. Below-the-fold images are lazy-loaded and have reserved dimensions.
- No autoplay media, social embeds, analytics, animation framework or map SDK.
- Native modal focus handling; keyboard tabs and arrow-key screenshot navigation; mobile swipe; accessible accordions; reduced-motion support.
- Lightweight view hides decorative sections/media and simplifies layouts. Browser Save-Data enables it automatically; hiding below-the-fold lazy images avoids loading those not yet fetched. Already downloaded images cannot be “un-downloaded.” The control does not imply provider-specific data-bundle access.

## Publication approvals still needed

1. Public app/demo destinations, official domain and social/contact details.
2. Real inquiry endpoints and a reviewed data-handling/privacy process.
3. Pilot fulfillment locations, delivery fees, support process, approved payment methods and commercial retailer terms.
4. Final transaction/returns policies and responsible legal business information.
5. Approved Bag and fulfillment-choice screenshots.
6. Verify actual hosting behavior, crawl previews and Lighthouse on the deployed public origin. A preview build is not proof of live logistics.

## Repeatable QA

Use the existing preview server; do not start an additional one.

```sh
pnpm exec tsc --noEmit
pnpm build
pnpm test
```

On a machine without the test browser, first run `pnpm exec playwright install chromium`. `BASE_URL` can point the tests at the existing preview server; its default is `http://localhost:3000`. Screenshots are saved outside the repository in `/tmp/shopsure-qa`.

The suite covers the five requested viewport sizes, keyboard/mobile menu behavior, screenshot steps and swipe, all six towns, Studio controls, eight accordions, all inquiry types, validation, draft download/edit behavior, absence of unconfigured submissions, lightweight view, pre-rendered production hydration, page metadata, no-JavaScript text, not-found recovery, alternate page URL formats, preview indexing protection and unsafe destination rejection. Configured app/social links and form endpoint error/success paths are exercised with test-only URLs and mocked responses, not real submissions. Automated WCAG A/AA checks include the not-found page and inquiry error/received states; these checks are useful regression checks, not a substitute for assistive-technology user testing or a certification.
