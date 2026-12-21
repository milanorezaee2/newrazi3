import { createServer } from "vite";
import { readFileSync, mkdirSync, writeFileSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createPortfolioPreviewContent } from "./create-portfolio-preview-content.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "dist/migration");
const manifestFile = path.join(outDir, ".prerender-manifest.json");
const canonicalOrigin = "https://rosieatelier.com";

function safeSlug(value) {
  return typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function collectStaticRoutes(content) {
  const routes = new Set([
    "/", "/portfolio", "/start", "/academy", "/login", "/signup",
    "/admin", "/admin/fa", "/admin/en", "/admin/fa/login", "/admin/en/login",
  ]);
  for (const category of content.categories ?? []) {
    if (!safeSlug(category.slug)) continue;
    routes.add(`/portfolio/category/${category.slug}`);
    routes.add(`/academy/category/${category.slug}`);
  }
  for (const item of content.portfolios ?? []) {
    if (safeSlug(item.slug)) routes.add(`/portfolio/${item.slug}`);
  }
  for (const item of content.education ?? []) {
    if (!safeSlug(item.slug)) continue;
    routes.add(`/academy/${item.slug}`);
    if (item.type === "webinar" || item.type === "workshop") {
      routes.add(`/academy/${item.slug}/live`);
      routes.add(`/academy/${item.slug}/broadcast`);
    }
  }
  return [...routes].sort();
}

function escapeAttribute(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function absoluteUrl(value) {
  if (!value) return "";
  try { return new URL(value, canonicalOrigin).href; }
  catch { return ""; }
}

export function applyPreviewMetadata(template, metadata) {
  const title = escapeAttribute(metadata.title);
  const description = escapeAttribute(metadata.description);
  const canonical = escapeAttribute(absoluteUrl(metadata.canonicalPath));
  const image = escapeAttribute(absoluteUrl(metadata.image));
  let html = template.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);

  const tags = [
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:type" content="${escapeAttribute(metadata.kind)}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    ...(image ? [`<meta property="og:image" content="${image}" />`] : []),
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    ...(image ? [`<meta name="twitter:image" content="${image}" />`] : []),
  ].join("\n    ");
  return html.replace("</head>", `    ${tags}\n  </head>`);
}

function htmlOutputPath(routePath) {
  const decoded = decodeURIComponent(routePath);
  const segments = decoded.split("/").filter(Boolean);
  if (segments.some((segment) => !safeSlug(segment))) throw new Error("unsafe_prerender_route");
  return path.join(outDir, ...segments, "index.html");
}

function removeStaleOutputs(previous, current) {
  const keep = new Set(current);
  for (const route of previous) {
    if (keep.has(route)) continue;
    const target = htmlOutputPath(route);
    const relative = path.relative(outDir, target);
    if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("unsafe_prerender_cleanup_path");
    rmSync(path.dirname(target), { recursive: true, force: true });
  }
}

async function main() {
  if (!existsSync(path.join(outDir, "index.html"))) throw new Error("vite_client_build_missing");
  const content = createPortfolioPreviewContent();
  const routes = collectStaticRoutes(content);
  let previousRoutes = [];
  if (existsSync(manifestFile)) {
    try {
      const parsed = JSON.parse(readFileSync(manifestFile, "utf8"));
      if (Array.isArray(parsed.routes)) previousRoutes = parsed.routes.filter((route) => typeof route === "string" && route.startsWith("/"));
    } catch { /* A corrupt cache manifest is ignored; route outputs are overwritten below. */ }
  }
  removeStaleOutputs(previousRoutes, routes);

  const server = await createServer({
    configFile: path.join(root, "vite.config.mts"),
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  try {
    const [{ render }, metadataModule] = await Promise.all([
      server.ssrLoadModule("/entry-server.tsx"),
      server.ssrLoadModule("/preview-metadata.ts"),
    ]);
    const template = readFileSync(path.join(outDir, "index.html"), "utf8");
    for (const route of routes) {
      const markup = await render(route);
      const metadata = metadataModule.resolvePreviewMetadata(route, content);
      const page = applyPreviewMetadata(template, metadata)
        .replace('<div id="root"></div>', `<div id="root">${markup}</div>`);
      if (!page.includes(`<div id="root">${markup}</div>`)) throw new Error(`prerender_root_missing:${route}`);
      const output = htmlOutputPath(route);
      mkdirSync(path.dirname(output), { recursive: true });
      writeFileSync(output, page);
    }
    const notFoundTemplate = applyPreviewMetadata(template, metadataModule.resolvePreviewMetadata("/not-found", content));
    writeFileSync(path.join(outDir, "404.html"), notFoundTemplate);
    writeFileSync(manifestFile, `${JSON.stringify({ routes }, null, 2)}\n`);
    console.log(`✓ Vite prerendered ${routes.length} public and preview routes (noindex retained).`);
  } finally {
    await server.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error("Vite prerender failed:", error instanceof Error ? error.message : "unknown_error");
    process.exitCode = 1;
  });
}
