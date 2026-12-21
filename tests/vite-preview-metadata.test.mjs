import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("migration/preview-metadata.ts", "utf8");
const exports = {};
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
new Function("exports", compiled)(exports);
const { resolvePreviewMetadata } = exports;
const localized = (fa, en = fa) => ({ fa, en });
const content = {
  seo: [{ path: "/portfolio", title: localized("عنوان تنظیم‌شده", "Saved title"), description: localized("توضیح تنظیم‌شده") }],
  categories: [{ slug: "patterns", name: localized("پترن"), description: localized("دستهٔ پترن"), image: "/images/category.jpg" }],
  portfolios: [{ slug: "published-work", showcase: "site", draftStatus: "published", title: localized("اثر منتشرشده"), intro: localized("شرح اثر"), cover: "/images/work.jpg" }],
  education: [{ slug: "course-one", draftStatus: "published", type: "course", title: localized("دورهٔ نمونه"), excerpt: localized("شرح دوره"), image: "/images/course.jpg" }],
};

test("route metadata follows the sanitized snapshot, route defaults and public-item fields", () => {
  assert.deepEqual(resolvePreviewMetadata("/portfolio", content), {
    title: "عنوان تنظیم‌شده", description: "توضیح تنظیم‌شده", canonicalPath: "/portfolio", kind: "website",
  });
  assert.deepEqual(resolvePreviewMetadata("/portfolio/category/patterns", content), {
    title: "پترن — پورتفولیو — آتلیه رزی", description: "دستهٔ پترن", canonicalPath: "/portfolio/category/patterns",
    image: "/images/category.jpg", kind: "website",
  });
  assert.deepEqual(resolvePreviewMetadata("/portfolio/published-work", content), {
    title: "اثر منتشرشده", description: "شرح اثر", canonicalPath: "/portfolio/published-work", image: "/images/work.jpg", kind: "article",
  });
  assert.equal(resolvePreviewMetadata("/academy/course-one/live", content).title, "دورهٔ نمونه");
});

test("missing or unpublished item/category paths resolve to the shared branded not-found state", () => {
  assert.equal(resolvePreviewMetadata("/portfolio/missing", content).notFound, true);
  assert.equal(resolvePreviewMetadata("/portfolio/category/missing", content).notFound, true);
  assert.equal(resolvePreviewMetadata("/academy/category/missing", content).notFound, true);
  assert.equal(resolvePreviewMetadata("/academy/private", {
    ...content, education: [{ slug: "private", draftStatus: "draft", title: localized("پیش‌نویس") }],
  }).notFound, true);
  assert.equal(resolvePreviewMetadata("/portfolio/artist-only", {
    ...content, portfolios: [{ slug: "artist-only", showcase: "artist", draftStatus: "published", title: localized("خصوصی") }],
  }).notFound, true);
});

test("Vite updates route metadata without removing noindex and keeps PWA registration disabled", () => {
  const app = readFileSync("migration/App.tsx", "utf8");
  const html = readFileSync("migration/index.html", "utf8");
  assert.match(app, /<PreviewDocumentMetadata metadata=\{metadata\} \/>/);
  for (const tag of ["description", "og:title", "og:description", "og:type", "og:url", "og:image", "twitter:card", "twitter:title", "twitter:description", "twitter:image"]) {
    assert.ok(app.includes(tag), `metadata adapter handles ${tag}`);
  }
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.doesNotMatch(readFileSync("migration/main.tsx", "utf8") + app, /serviceWorker\.register/);
});
