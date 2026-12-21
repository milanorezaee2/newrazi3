import { test } from "node:test";
import assert from "node:assert/strict";
import { isContentPagePath, isKnownPreviewRoute, resolvePreviewRedirect } from "../migration/route-status.mjs";
import { readFileSync } from "node:fs";

const content = {
  categories: [{ slug: "surface-pattern" }],
  portfolios: [{ slug: "public-study", showcase: "site", draftStatus: "published" }],
  education: [{ slug: "sample-webinar", type: "webinar", draftStatus: "published" }, { slug: "sample-course", type: "course", draftStatus: "published" }],
};

test("route status accepts public routes, category paths, admin notices and legacy redirects", () => {
  for (const path of [
    "/", "/start", "/portfolio", "/portfolio/public-study", "/portfolio/category/surface-pattern",
    "/academy", "/academy/sample-course", "/academy/sample-webinar/live", "/academy/sample-webinar/broadcast",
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

test("Vite server redirects match the public URL contract and preserve or drop query strings as required", () => {
  assert.deepEqual(resolvePreviewRedirect("/", "?discipline=botanical&utm_source=legacy"), {
    pathname: "/portfolio/category/botanical", search: "", status: 301, reason: "legacy_category_filter",
  });
  assert.deepEqual(resolvePreviewRedirect("/academy", "?category=surface-pattern"), {
    pathname: "/academy/category/surface-pattern", search: "", status: 301, reason: "legacy_category_filter",
  });
  assert.deepEqual(resolvePreviewRedirect("/fa/academy", "?ref=old"), {
    pathname: "/academy", search: "?ref=old", status: 308, reason: "legacy_locale_prefix",
  });
  assert.deepEqual(resolvePreviewRedirect("/en/admin", "?next=%2Fadmin%2Fen"), {
    pathname: "/admin/en", search: "?next=%2Fadmin%2Fen", status: 307, reason: "legacy_admin_path",
  });
  assert.deepEqual(resolvePreviewRedirect("/admin", "?source=shortcut"), {
    pathname: "/admin/fa", search: "?source=shortcut", status: 307, reason: "admin_short_path",
  });
  assert.deepEqual(resolvePreviewRedirect("/fa/patterns/old", "?keep=1"), {
    pathname: "/academy", search: "?keep=1", status: 301, reason: "retired_section",
  });
  assert.deepEqual(resolvePreviewRedirect("/portfolio/", "?utm=1"), {
    pathname: "/portfolio", search: "?utm=1", status: 308, reason: "trailing_slash",
  });
  assert.deepEqual(resolvePreviewRedirect("/academy", "?category=Pattern%20Design"), {
    pathname: "/academy/category/pattern-design", search: "", status: 301, reason: "legacy_category_filter",
  });
  assert.deepEqual(resolvePreviewRedirect("/academy", "?category=%D9%BE%D8%AA%D8%B1%D9%86"), {
    pathname: "/academy/category/%D9%BE%D8%AA%D8%B1%D9%86", search: "", status: 301, reason: "legacy_category_filter",
  });
  assert.equal(resolvePreviewRedirect("/academy", "?category=category"), null, "reserved filter slugs are not promoted");
});

test("published content visibility and event kind determine whether dynamic pages are real routes", () => {
  const restricted = {
    categories: [{ slug: "surface-pattern" }],
    portfolios: [
      { slug: "draft-work", showcase: "site", draftStatus: "draft" },
      { slug: "artist-work", showcase: "artist", draftStatus: "published" },
    ],
    education: [
      { slug: "draft-class", type: "course", draftStatus: "draft" },
      { slug: "course", type: "course", draftStatus: "published" },
    ],
  };
  for (const path of ["/portfolio/draft-work", "/portfolio/artist-work", "/academy/draft-class", "/academy/course/live", "/academy/course/broadcast"]) {
    assert.equal(isKnownPreviewRoute(path, restricted), false, `${path} must be a true not-found`);
  }
});

test("both Vite servers prerender known preview routes and mark unknown/API paths as 404", () => {
  const config = readFileSync("vite.config.mts", "utf8");
  const routes = readFileSync("migration/vite-http-routes.mjs", "utf8");
  assert.match(config, /createPreviewApiBlocker\(\{ projectRoot, previewSnapshot \}\)/);
  assert.equal((routes.match(/isKnownPreviewRoute\(pathname, previewSnapshot\)/g) ?? []).length, 3);
  assert.equal((routes.match(/if \(isContentPagePath\(pathname\) && !isKnownPreviewRoute/g) ?? []).length, 2);
  assert.match(routes, /const output = path\.join\(projectRoot, "dist\/migration", \.\.\.segments, "index\.html"\)/);
  assert.match(routes, /res\.end\(readFileSync\(output, "utf8"\)\)/);
  assert.equal((routes.match(/res\.statusCode = 404/g) ?? []).length, 4,
    "each server mode returns API JSON 404 and marks unknown page paths 404");
});
