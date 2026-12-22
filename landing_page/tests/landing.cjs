const { chromium, expect } = require("@playwright/test");
const { default: AxeBuilder } = require("@axe-core/playwright");
const { readFile, mkdir, access } = require("node:fs/promises");
const path = require("node:path");

const base = process.env.BASE_URL || "http://localhost:3000";
const output = process.env.TEST_ARTIFACTS || "/tmp/shopsure-qa";
const pages = { "/": "home", "/retailers": "retailers", "/privacy": "privacy", "/terms": "terms" };
const contentTypes = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};

async function serveBuild(context) {
  await context.route("https://shopsure.test/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const file = path.join(
      "dist",
      pathname === "/"
        ? "index.html"
        : pages[pathname.replace(/\/$/, "")]
          ? `${pathname}/index.html`
          : pathname,
    );
    try {
      const body = await readFile(file);
      await route.fulfill({
        body,
        contentType: contentTypes[path.extname(file)] || "application/octet-stream",
      });
    } catch {
      if (route.request().isNavigationRequest()) {
        await route.fulfill({
          status: 404,
          contentType: "text/html",
          body: await readFile("dist/404.html"),
        });
      } else {
        await route.fulfill({ status: 404, body: "Not found" });
      }
    }
  });
}

async function scan(context, page, label) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  if (result.violations.length) {
    await require("node:fs/promises").writeFile(
      path.join(output, `axe-${label}.json`),
      JSON.stringify(result.violations, null, 2),
    );
    throw new Error(
      `${label} accessibility: ${result.violations.map((v) => `${v.id} (${v.nodes.length} nodes)`).join(", ")}`,
    );
  }
}

async function run() {
  await mkdir(output, { recursive: true });
  await access("dist/index.html");
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
      acceptDownloads: true,
    });
    const page = await context.newPage();
    const errors = [];
    const posts = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      if (request.method() === "POST") posts.push(request.url());
    });
    await page.goto(base, { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText("Great style");
    await expect(page.locator("body")).not.toContainText(/HURU|\$1,000/);
    await expect(page.getByRole("link", { name: "ShopSure home" }).first()).toBeVisible();

    for (const [width, height] of [
      [1440, 900],
      [1280, 800],
      [768, 1024],
      [390, 844],
      [360, 800],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto(base, { waitUntil: "networkidle" });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      if (width <= 600) {
        expect(
          await page.locator("h1").evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
        ).toBeGreaterThanOrEqual(40);
        const cta = await page.locator(".hero-actions").boundingBox();
        expect(cta.y + cta.height).toBeLessThan(height);
      }
      await page.screenshot({ path: path.join(output, `viewport-${width}.png`) });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
    await page
      .getByRole("navigation", { name: "Mobile navigation" })
      .getByRole("link", { name: /Our pilot/ })
      .focus();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("navigation", { name: "Mobile navigation" })).not.toBeVisible();
    await expect(page.getByRole("button", { name: "Open menu", exact: true })).toBeFocused();
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await page
      .getByRole("navigation", { name: "Mobile navigation" })
      .getByRole("link", { name: /How it works/ })
      .click();
    await expect(page.getByRole("navigation", { name: "Mobile navigation" })).not.toBeVisible();
    await expect(page).toHaveURL(/#how-it-works/);

    const tabs = page.getByRole("tab");
    await tabs.nth(0).click();
    await tabs.nth(0).press("ArrowRight");
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".actual-screen.screen-active")).toHaveAttribute(
      "src",
      "/app/product.webp",
    );
    await tabs.nth(1).press("End");
    await expect(tabs.nth(3)).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".actual-screen.screen-active")).toHaveAttribute(
      "src",
      "/app/collection.webp",
    );
    await page.getByRole("button", { name: "Previous journey step" }).click();
    await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".actual-screen.screen-active")).toHaveAttribute("src", "/app/bag.webp");
    await page.locator(".showcase-stage").evaluate((element) => {
      const touch = (x, y) => new Touch({ identifier: 1, target: element, clientX: x, clientY: y });
      element.dispatchEvent(
        new TouchEvent("touchstart", { bubbles: true, touches: [touch(290, 300)] }),
      );
      element.dispatchEvent(
        new TouchEvent("touchend", { bubbles: true, changedTouches: [touch(120, 305)] }),
      );
    });
    await expect(tabs.nth(3)).toHaveAttribute("aria-selected", "true");
    await tabs.nth(0).click();
    await expect(page.locator(".actual-screen.screen-active")).toBeVisible();

    for (const town of ["Harare", "Norton", "Chegutu", "Kadoma", "Kwekwe", "Gweru"]) {
      await page
        .locator(".corridor button")
        .filter({ has: page.locator("b", { hasText: new RegExp(`^${town}$`) }) })
        .click();
      await expect(page.locator("#coverage-details h3")).toHaveText(town);
      await expect(page.locator("#coverage-details")).toContainText(
        "No street addresses or live availability",
      );
    }
    await page.getByRole("button", { name: /Explore pilot coverage/ }).click();
    await expect(page.locator("#coverage-details")).not.toBeVisible();
    await page.getByRole("button", { name: /Explore pilot coverage/ }).click();
    await expect(page.locator("#coverage-details")).toBeVisible();
    await page.getByRole("button", { name: "Orders", exact: true }).click();
    await expect(page.locator(".studio-active")).toHaveAttribute("src", "/app/studio-orders.webp");
    await page.getByRole("button", { name: "Store", exact: true }).click();
    await expect(page.locator(".studio-active")).toHaveAttribute("src", "/app/studio-store.webp");
    await page.getByRole("button", { name: "Overview", exact: true }).click();
    await page.getByRole("button", { name: /See how ShopSure Studio works/ }).click();
    await expect(page.locator("#studio-guide")).toBeVisible();
    for (let i = 0; i < 8; i++) {
      const question = page.locator(".faq-item button").nth(i);
      await question.click();
      await expect(question).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator(`#faq-${i}`)).toBeVisible();
      await question.click();
      await expect(page.locator(`#faq-${i}`)).not.toBeVisible();
    }

    // Unconfigured forms must validate, create only a local draft and never claim receipt.
    await page.locator(".header-cta").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Nothing you enter is sent");
    await dialog.getByRole("button", { name: "Prepare my request" }).click();
    await expect(dialog.locator(".draft-result")).toHaveCount(0);
    await dialog.getByLabel("Your name").fill("Pilot Shopper");
    await dialog.getByLabel("Town", { exact: true }).selectOption("Kwekwe");
    await dialog.getByLabel("Email address", { exact: true }).fill("shopper@example.test");
    await dialog.getByRole("checkbox").check();
    await dialog.getByRole("button", { name: "Prepare my request" }).click();
    await expect(dialog).toContainText("Your draft is ready — not submitted.");
    const downloadEvent = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Download draft" }).click();
    const download = await downloadEvent;
    expect(download.suggestedFilename()).toBe("shopsure-customer-draft.txt");
    await dialog.getByRole("button", { name: "Edit my details" }).click();
    await expect(dialog.getByLabel("Your name")).toHaveValue("Pilot Shopper");
    await expect(dialog.getByLabel("Town", { exact: true })).toHaveValue("Kwekwe");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    await page
      .getByRole("button", { name: /Apply as a retailer/ })
      .first()
      .click();
    await dialog.getByLabel("Business name").fill("Pilot Fashion");
    await dialog.getByLabel("Contact name").fill("Retailer Example");
    await dialog.getByLabel("Town", { exact: true }).selectOption("Kadoma");
    await dialog.getByLabel("Fashion category").selectOption("Women's fashion");
    await dialog.getByLabel("Email address or phone number").fill("incorrect");
    await dialog.getByRole("checkbox").check();
    await dialog.getByRole("button", { name: "Prepare my request" }).click();
    await expect(dialog.locator(".draft-result")).toHaveCount(0);
    await dialog.getByLabel("Email address or phone number").fill("+263 77 123 4567");
    await dialog.getByRole("button", { name: "Prepare my request" }).click();
    await expect(dialog.locator("pre")).toContainText("business name: Pilot Fashion");
    await expect(dialog).toContainText("UNSENT DRAFT");
    await page.getByRole("button", { name: "Close inquiry" }).click();

    for (const [trigger, message] of [
      [/Request an investor briefing/, "Organization and what you’d like to discuss"],
      [/Contact ShopSure/, "Anything else we should know?"],
    ]) {
      await page.getByRole("button", { name: trigger }).first().click();
      await dialog.getByLabel("Your name").fill("Inquiry Example");
      await dialog.getByLabel("Email address", { exact: true }).fill("enquiry@example.test");
      await dialog
        .getByLabel(message)
        .fill("I would like to discuss ShopSure's pilot preparation.");
      await dialog.getByRole("checkbox").check();
      await dialog.getByRole("button", { name: "Prepare my request" }).click();
      await expect(dialog).toContainText("Your draft is ready — not submitted.");
      await page.getByRole("button", { name: "Close inquiry" }).click();
    }
    expect(posts).toEqual([]);
    expect(await page.evaluate(() => Object.keys(localStorage).length)).toBe(0);

    await page.getByRole("button", { name: "Lightweight view: off" }).click();
    await expect(page.locator(".fashion-edit")).not.toBeVisible();
    await expect(page.locator(".hero-visual")).not.toBeVisible();
    await page.getByRole("button", { name: "Lightweight view: on" }).click();
    await expect(page.locator(".hero-visual")).toBeVisible();

    await page.setViewportSize({ width: 1440, height: 900 });
    // Load lazy media as a real scrolling user would, then inspect screenshots.
    for (const selector of [
      ".fashion-edit",
      "#how-it-works",
      "#pilot",
      "#retailers",
      ".trust",
      ".social",
      ".diaspora",
      ".final-cta",
      ".footer",
    ]) {
      await page.locator(selector).scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);
    }
    const brokenImages = await page
      .locator("img")
      .evaluateAll((images) =>
        images
          .filter(
            (img) =>
              getComputedStyle(img).visibility !== "hidden" &&
              img.offsetWidth &&
              (!img.complete || !img.naturalWidth),
          )
          .map((img) => img.src),
      );
    expect(brokenImages).toEqual([]);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(output, "desktop-full.png"), fullPage: true });
    await scan(context, page, "home");
    await page.locator(".header-cta").click();
    await scan(context, page, "inquiry");
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(output, "mobile-full.png"), fullPage: true });
    await scan(context, page, "mobile");
    expect(errors).toEqual([]);
    await context.close();

    // Verify pre-rendered production content and hydration, without starting a second server.
    const production = await browser.newContext({ reducedMotion: "reduce" });
    await serveBuild(production);
    const built = await production.newPage();
    const hydrationErrors = [];
    built.on("pageerror", (e) => hydrationErrors.push(e.message));
    built.on("console", (msg) => {
      if (msg.type() === "error") hydrationErrors.push(msg.text());
    });
    for (const route of Object.keys(pages)) {
      await built.goto(`https://shopsure.test${route}`, { waitUntil: "networkidle" });
      await expect(built.locator("h1")).toHaveCount(1);
      await expect(built.locator("meta[name=description]")).toHaveCount(1);
      await expect(built.locator("meta[property='og:title']")).toHaveCount(1);
      await expect(built.locator("meta[property='og:image']")).toHaveCount(1);
      await expect(built.locator("script[type='application/ld+json']")).toHaveCount(1);
      await expect(built.locator("meta[name=robots]")).toHaveAttribute(
        "content",
        "noindex, nofollow",
      );
      if (route === "/retailers")
        await expect(built).toHaveTitle("Sell on ShopSure | Fashion Retailers in Zimbabwe");
      await scan(production, built, pages[route]);
    }
    expect(hydrationErrors).toEqual([]);
    for (const route of ["/retailers/", "/retailers/index.html"]) {
      await built.goto(`https://shopsure.test${route}`, { waitUntil: "networkidle" });
      await expect(built).toHaveTitle("Sell on ShopSure | Fashion Retailers in Zimbabwe");
      await expect(built.locator("meta[property='og:image']")).toHaveAttribute(
        "content",
        /retailers-social\.jpg$/,
      );
    }
    const missing = await production.newPage();
    const missingResponse = await missing.goto("https://shopsure.test/this-page-does-not-exist", {
      waitUntil: "networkidle",
    });
    expect(missingResponse.status()).toBe(404);
    await expect(missing).toHaveTitle("Page Not Found | ShopSure");
    await expect(missing.locator("h1")).toContainText("We couldn’t find");
    await expect(missing.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(missing.locator("meta[property='og:url']")).toHaveCount(0);
    await expect(missing.locator("meta[name=robots]")).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
    await scan(production, missing, "not-found");
    await missing.setViewportSize({ width: 360, height: 800 });
    expect(await missing.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await missing.screenshot({ path: path.join(output, "not-found-mobile.png"), fullPage: true });
    await missing.getByRole("link", { name: "Back to ShopSure", exact: true }).click();
    await expect(missing.locator("h1")).toContainText("Great style");
    await production.close();
    const noJS = await browser.newContext({ javaScriptEnabled: false });
    await serveBuild(noJS);
    const crawler = await noJS.newPage();
    await crawler.goto("https://shopsure.test/");
    await expect(crawler.locator("h1")).toContainText("Great style");
    await expect(crawler.getByText("No need to ask for every product price.")).toBeVisible();
    await crawler.goto("https://shopsure.test/no-such-page");
    await expect(crawler.locator("h1")).toContainText("We couldn’t find");
    await noJS.close();

    // Exercise configured states using test-only destinations and response mocks.
    const configured = await browser.newContext();
    const sourceConfig = JSON.parse(await readFile("src/site-config.json", "utf8"));
    const testConfig = {
      ...sourceConfig,
      launchStatus: "controlled-pilot",
      publicOrigin: "https://launch.example.test",
      appDownloadUrl: "https://app.example.test/download",
      instagramUrl: "https://social.example.test/shopsure",
      formEndpoints: {
        ...sourceConfig.formEndpoints,
        customer: "https://forms.example.test/customer",
      },
    };
    await configured.route("**/src/site-config.json*", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `export default ${JSON.stringify(testConfig)}`,
      }),
    );
    let accepts = false;
    await configured.route("https://forms.example.test/customer", (route) =>
      route.fulfill({ status: accepts ? 200 : 503, contentType: "application/json", body: "{}" }),
    );
    const alternate = await configured.newPage();
    await alternate.goto(base, { waitUntil: "networkidle" });
    await expect(alternate.locator(".header-cta")).toHaveAttribute(
      "href",
      testConfig.appDownloadUrl,
    );
    await expect(alternate.locator(".header-cta")).toContainText("Get the free app");
    await expect(alternate.locator("#pilot .section-heading .status-pill")).toHaveText(
      "CONTROLLED PILOT",
    );
    await expect(alternate.getByRole("link", { name: "ShopSure on Instagram" })).toHaveAttribute(
      "href",
      testConfig.instagramUrl,
    );
    await alternate.getByRole("button", { name: /Join the updates/ }).click();
    const online = alternate.getByRole("dialog");
    await online.getByLabel("Your name").fill("Test only");
    await online.getByLabel("Town", { exact: true }).selectOption("Harare");
    await online.getByLabel("Email address", { exact: true }).fill("test@example.test");
    await online.getByRole("checkbox").check();
    await online.getByRole("button", { name: "Send my request" }).click();
    await expect(online.getByRole("alert")).toContainText("could not be confirmed");
    await scan(configured, alternate, "inquiry-error");
    accepts = true;
    await online.getByRole("button", { name: "Send my request" }).click();
    await expect(online).toContainText("Your request was received.");
    await scan(configured, alternate, "inquiry-received");
    await alternate.goto(`${base}/retailers`, { waitUntil: "networkidle" });
    await expect(alternate.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${testConfig.publicOrigin}/retailers`,
    );
    await expect(alternate.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      `${testConfig.publicOrigin}/retailers`,
    );
    for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      await expect(alternate.locator(selector)).toHaveAttribute(
        "content",
        `${testConfig.publicOrigin}/brand/retailers-social.jpg`,
      );
    }
    await expect(alternate.locator('meta[name="twitter:image:alt"]')).toHaveAttribute(
      "content",
      /Studio/,
    );
    // A configured canonical domain must not make a preview host indexable.
    await expect(alternate.locator("meta[name=robots]")).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
    await alternate.goto(`${base}/unrecognized`, { waitUntil: "networkidle" });
    await expect(alternate.locator("h1")).toContainText("We couldn’t find");
    await expect(alternate.locator('link[rel="canonical"]')).toHaveCount(0);
    await configured.close();

    const invalidConfig = await browser.newContext();
    const unsafeUrl = "https://example:do-not-use@app.example.test/download";
    await invalidConfig.route("**/src/site-config.json*", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `export default ${JSON.stringify({
          ...sourceConfig,
          publicOrigin: unsafeUrl,
          appDownloadUrl: unsafeUrl,
          interactiveDemoUrl: "javascript:void(0)",
          instagramUrl: "http://social.example.test/shopsure",
          formEndpoints: { ...sourceConfig.formEndpoints, customer: unsafeUrl },
        })}`,
      }),
    );
    const safe = await invalidConfig.newPage();
    const unexpectedPosts = [];
    safe.on("request", (request) => {
      if (request.method() === "POST") unexpectedPosts.push(request.url());
    });
    await safe.goto(base, { waitUntil: "networkidle" });
    await expect(safe.locator(".header-cta")).toHaveRole("button");
    await expect(safe.locator(".header-cta")).toContainText("Join early access");
    await expect(safe.getByRole("link", { name: "Open the interactive demo" })).toHaveCount(0);
    await expect(safe.getByRole("link", { name: "ShopSure on Instagram" })).toHaveCount(0);
    await expect(safe.locator('link[rel="canonical"]')).toHaveCount(0);
    await safe.locator(".header-cta").click();
    await expect(safe.getByRole("dialog")).toContainText("Nothing you enter is sent or saved");
    await expect(safe.getByRole("button", { name: "Prepare my request" })).toBeVisible();
    expect(unexpectedPosts).toEqual([]);
    await invalidConfig.close();
    console.log(
      "PASS: five viewports; mobile menu and keyboard; screenshot tabs and swipe; all pilot towns; Studio previews; all FAQs; all inquiry types; draft validation/download/edit; no unconfigured submissions; lightweight view; production hydration, metadata and no-JS content; accessible not-found recovery and route variants; configured CTA and endpoint failure/success accessibility; preview indexing protection; unsafe destination rejection.",
    );
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
