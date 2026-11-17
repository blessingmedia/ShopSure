import { build } from "vite";
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";

// Pre-render public pages so core content and metadata do not depend on JavaScript.
const temporaryOutput = ".tmp/shopsure-prerender";
try {
  await build({
    build: {
      ssr: "src/prerender.tsx",
      outDir: temporaryOutput,
      emptyOutDir: true,
      rollupOptions: { output: { entryFileNames: "entry.js" } },
    },
  });
  const { render, metadata, site } = await import(
    pathToFileURL(path.resolve(temporaryOutput, "entry.js")).href
  );
  const template = await readFile("dist/index.html", "utf8");
  const escape = (value) =>
    String(value)
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const indexableRoutes = ["home", "retailers", "privacy", "terms"];
  const routes = [...indexableRoutes, "not-found"];

  for (const page of routes) {
    const info = metadata(page);
    const canonical = info.canonical;
    const image = info.socialImage;
    const meta = (name, content, property = false) =>
      `<meta ${property ? "property" : "name"}="${name}" content="${escape(content)}" />`;
    const schema = {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "ShopSure",
      description: `A Zimbabwe-first fashion marketplace. ${site.pilotSummary}`,
      slogan: "Style closer to home.",
      ...(site.publicOrigin
        ? { url: site.publicOrigin, logo: `${site.publicOrigin}/brand/shopsure-logo.webp` }
        : {}),
      ...(site.instagramUrl ? { sameAs: [site.instagramUrl] } : {}),
      ...(site.contactEmail ? { email: site.contactEmail } : {}),
    };
    const head = [
      `<title>${escape(info.title)}</title>`,
      meta("description", info.description),
      meta("og:title", info.title, true),
      meta("og:description", info.description, true),
      meta("og:image", image, true),
      meta("og:image:width", "1200", true),
      meta("og:image:height", "630", true),
      meta("og:image:alt", info.socialImageAlt, true),
      meta("twitter:card", "summary_large_image"),
      meta("twitter:title", info.title),
      meta("twitter:description", info.description),
      meta("twitter:image", image),
      meta("twitter:image:alt", info.socialImageAlt),
      meta("robots", info.robots),
      ...(canonical
        ? [`<link rel="canonical" href="${escape(canonical)}" />`, meta("og:url", canonical, true)]
        : []),
      `<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>`,
    ].join("\n    ");
    let html = template
      .replace(/<title>[\s\S]*?<\/title>/gi, "")
      .replace(
        /<meta\b[^>]*(?:name|property)="(?:description|robots|twitter:[^"]+|og:(?:title|description|url|image(?::[^"]+)?))"[^>]*>/gi,
        "",
      )
      .replace("</head>", `${head}\n  </head>`)
      .replace('<div id="root"></div>', `<div id="root">${render(page)}</div>`);
    const directory = page === "home" || page === "not-found" ? "dist" : `dist/${page}`;
    await mkdir(directory, { recursive: true });
    await writeFile(`${directory}/${page === "not-found" ? "404.html" : "index.html"}`, html);
  }
  const robots = site.publicOrigin
    ? `User-agent: *\nAllow: /\nSitemap: ${site.publicOrigin}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";
  await writeFile("dist/robots.txt", robots);
  if (site.publicOrigin) {
    const entries = indexableRoutes
      .map((page) => `<url><loc>${escape(site.publicOrigin + metadata(page).path)}</loc></url>`)
      .join("");
    await writeFile(
      "dist/sitemap.xml",
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`,
    );
  }
  console.log("Pre-rendered ShopSure home, retailer guide, privacy, terms and not-found pages.");
  if (!site.publicOrigin)
    console.log(
      "Public domain not configured: preview remains noindex; canonical URLs and sitemap deferred.",
    );
} finally {
  await rm(temporaryOutput, { recursive: true, force: true });
}
