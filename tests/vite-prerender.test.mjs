import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectStaticRoutes, applyPreviewMetadata } from "../scripts/migration/prerender-vite.mjs";
import { createPortfolioPreviewContent } from "../scripts/migration/create-portfolio-preview-content.mjs";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const routeMiddleware = readFileSync("migration/vite-http-routes.mjs", "utf8");
const clientEntry = readFileSync("migration/main.tsx", "utf8");

test("Vite build prerenders the public route inventory and hydrates it in the browser", () => {
  const content = createPortfolioPreviewContent();
  const routes = collectStaticRoutes(content);
  assert.ok(routes.includes("/"));
  assert.ok(routes.includes("/portfolio"));
  assert.ok(routes.includes("/academy"));
  for (const route of ["/admin/fa", "/admin/en", "/admin/fa/login", "/admin/en/login"]) {
    assert.ok(routes.includes(route), `${route} is prerendered as a stable protected-entry page`);
  }
  for (const item of content.portfolios) assert.ok(routes.includes(`/portfolio/${item.slug}`));
  for (const item of content.education) assert.ok(routes.includes(`/academy/${item.slug}`));
  assert.match(pkg.scripts["build:vite"], /vite --config vite\.config\.mts build && node scripts\/migration\/prerender-vite\.mjs/);
  assert.match(clientEntry, /if \(root\.hasChildNodes\(\)\) hydrateRoot\(root, app\)/);
  assert.match(routeMiddleware, /dist\/migration\/404\.html/);
});

test("prerendered metadata is escaped, canonical, social-ready, and remains noindex", () => {
  const source = '<!doctype html><html><head><meta name="robots" content="noindex, nofollow" /><title>Old</title></head><body><div id="root"></div></body></html>';
  const html = applyPreviewMetadata(source, {
    title: 'Project "A" <B>',
    description: "Preview & safety",
    canonicalPath: "/portfolio/a",
    image: "/images/work.jpg",
    kind: "article",
  });
  assert.match(html, /<title>Project &quot;A&quot; &lt;B&gt;<\/title>/);
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /rel="canonical" href="https:\/\/rosieatelier\.com\/portfolio\/a"/);
  assert.match(html, /property="og:image" content="https:\/\/rosieatelier\.com\/images\/work\.jpg"/);
  assert.match(html, /name="description" content="Preview &amp; safety"/);
});
