import { test } from "node:test";
import assert from "node:assert/strict";
import { isContentPagePath, isKnownPreviewRoute } from "../migration/route-status.mjs";
import { readFileSync } from "node:fs";

const content = {
  categories: [{ slug: "surface-pattern" }],
  portfolios: [{ slug: "public-study" }],
  education: [{ slug: "sample-webinar", type: "webinar" }, { slug: "sample-course", type: "course" }],
};

test("route status accepts public routes, category paths, admin notices and legacy redirects", () => {
  for (const path of [
    "/", "/start", "/portfolio", "/portfolio/public-study", "/portfolio/category/surface-pattern",
    "/academy", "/academy/sample-course", "/academy/sample-course/live", "/academy/sample-webinar/broadcast",
    "/academy/category/surface-pattern", "/login", "/signup", "/admin/fa", "/admin/fa/login",
    "/fa/portfolio", "/en/academy/sample-course", "/fa/patterns", "/en/about",
  ]) assert.equal(isKnownPreviewRoute(path, content), true, `${path} is a valid preview path`);
});

test("only invalid paths that match a real content route become HTTP 404; generic unported paths stay notices", () => {
  for (const path of ["/portfolio/missing", "/portfolio/category/missing", "/academy/category/missing", "/fa/academy/missing"]) {
    assert.equal(isContentPagePath(path), true, `${path} is a content-route candidate`);
  }
  for (const path of ["/unported-page", "/unknown", "/api/auth/session", "/images/missing.png"]) {
    assert.equal(isContentPagePath(path), false, `${path} is not a content-route candidate`);
  }
});

test("route status returns not-found for unknown items and invalid category/broadcast paths", () => {
  for (const path of [
    "/missing", "/portfolio/missing", "/portfolio/category/missing", "/academy/missing",
    "/academy/category/missing", "/academy/sample-course/broadcast", "/academy/sample-webinar/unknown",
  ]) assert.equal(isKnownPreviewRoute(path, content), false, `${path} must be a 404`);
});

test("both Vite servers prerender known preview routes and mark unknown/API paths as 404", () => {
  const config = readFileSync("vite.config.mts", "utf8");
  assert.equal((config.match(/isKnownPreviewRoute\(pathname, previewSnapshot\)/g) ?? []).length, 3);
  assert.equal((config.match(/if \(isContentPagePath\(pathname\) && !isKnownPreviewRoute/g) ?? []).length, 2);
  assert.match(config, /const output = path\.join\(projectRoot, "dist\/migration", \.\.\.segments, "index\.html"\)/);
  assert.match(config, /res\.end\(readFileSync\(output, "utf8"\)\)/);
  assert.equal((config.match(/res\.statusCode = 404/g) ?? []).length, 4,
    "each server mode returns API JSON 404 and marks unknown page paths 404");
});
