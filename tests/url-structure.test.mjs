import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

/**
 * The URL system is pure logic: slugs, paths, canonicals, breadcrumbs, and the
 * redirects that keep old links alive. It is transpiled and exercised directly,
 * because a broken address is a broken search result.
 */
const source = fs.readFileSync("src/lib/seo/urls.ts", "utf8");
const exports = {};
new Function(
  "exports",
  "require",
  ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText,
)(exports, () => ({}));

const { cleanSlug, slugFromTitle, uniqueSlug, itemPath, categoryPath, url, breadcrumbLd, legacyFilterTarget, collectionAlternates, duplicateSlugs } = exports;
const read = (file) => fs.readFileSync(file, "utf8");

test("a slug is latin, lowercase and readable", () => {
  assert.equal(cleanSlug("  Pattern Design: Foundations  "), "pattern-design-foundations");
  assert.equal(cleanSlug("UI / UX"), "ui-ux");
  assert.equal(cleanSlug("Café — Narenjestan"), "cafe-narenjestan");
  /* Persian digits and Arabic letters are made consistent, not dropped. */
  assert.equal(cleanSlug("دوره ۲"), "دوره-2");
  assert.equal(cleanSlug("طراحي"), cleanSlug("طراحی"));
  /* Slashes, question marks and percent signs can never enter a path. */
  for (const hostile of ["a/b", "a?b", "a#b", "a%b", "a\\b"]) {
    assert.doesNotMatch(cleanSlug(hostile), /[/?#%\\]/);
  }
  /* Reserved words cannot take a route that already exists. */
  assert.equal(cleanSlug("admin"), "");
  assert.equal(cleanSlug("academy"), "");
});

test("a title yields the English slug first, so both languages share one address", () => {
  assert.equal(slugFromTitle({ fa: "مبانی طراحی پترن", en: "Pattern Design Foundations" }), "pattern-design-foundations");
  /* With no English title the Persian one is used; never an empty path. */
  assert.equal(slugFromTitle({ fa: "مبانی طراحی", en: "" }), "مبانی-طراحی");
  assert.equal(slugFromTitle({ fa: "", en: "" }), "item");
  /* Two items can never claim one address. */
  assert.equal(uniqueSlug("design", ["design"]), "design-2");
  assert.equal(uniqueSlug("design", ["design", "design-2"]), "design-3");
});

test("every address is one clean shape, with no language prefix", () => {
  assert.equal(url("fa", "/academy"), "/academy");
  assert.equal(url("fa", ""), "/");
  /* The locale argument is kept for the day the site goes bilingual again, but
     it must never leak into a public address today. */
  assert.equal(url("en", ""), "/");
  assert.equal(url("en", "/academy"), "/academy");
  assert.equal(url("fa", itemPath("academy", "pattern-design")), "/academy/pattern-design");
  assert.equal(url("en", itemPath("portfolio", "penthouse-elaheye")), "/portfolio/penthouse-elaheye");
  /* A category is a path, never a query string. */
  assert.equal(url("fa", categoryPath("academy", "botanical")), "/academy/category/botanical");
  assert.equal(url("fa", categoryPath("portfolio", "botanical")), "/portfolio/category/botanical");
  /* Trailing slashes and double slashes are normalized away. */
  assert.equal(url("fa", "/academy/"), "/academy");
  for (const path of ["/academy", itemPath("portfolio", "x"), categoryPath("academy", "y")]) {
    assert.doesNotMatch(url("fa", path), /^\/(fa|en)(\/|$)/, `${path} carries no locale prefix`);
  }
});

test("the middleware strips a language prefix and rewrites clean paths internally", () => {
  const middleware = read("src/middleware.ts");
  /* /fa/... and /en/... are old addresses: a permanent redirect to the clean one. */
  assert.match(middleware, /\(fa\|en\)/, "a language prefix is recognised");
  assert.match(middleware, /pathname\.slice\(prefixed\[0\]\.length\)/, "and removed from the path");
  assert.match(middleware, /NextResponse\.redirect\(url, 308\)/);
  /* Everything else is served by the internal [locale] tree. */
  assert.match(middleware, /`\/\$\{DEFAULT_LOCALE\}\$\{/);
  /* `href()` used by every component builds the same prefix-free address. */
  const utils = read("src/lib/utils.ts");
  assert.doesNotMatch(utils, /return `\/\$\{locale\}\$\{/, "href must not prefix the locale");
});

test("old filter links are redirected to the real category path", () => {
  assert.equal(legacyFilterTarget("/academy", new URLSearchParams("category=botanical")), "/academy/category/botanical");
  assert.equal(legacyFilterTarget("/portfolio", new URLSearchParams("discipline=floral")), "/portfolio/category/floral");
  /* Addresses from the bilingual era still forward correctly. */
  assert.equal(legacyFilterTarget("/fa/academy", new URLSearchParams("category=botanical")), "/academy/category/botanical");
  assert.equal(legacyFilterTarget("/en/portfolio", new URLSearchParams("discipline=floral")), "/portfolio/category/floral");
  /* Nothing to move when there is no filter, or the page has no categories. */
  assert.equal(legacyFilterTarget("/academy", new URLSearchParams("")), null);
  assert.equal(legacyFilterTarget("/start", new URLSearchParams("category=x")), null);
  const middleware = read("src/middleware.ts");
  assert.match(middleware, /legacyFilterTarget/);
  assert.match(middleware, /NextResponse\.redirect\(filterUrl, 301\)/);
});

test("a category page declares itself, one canonical, and its trail", () => {
  const alternates = collectionAlternates("academy", "fa", "botanical");
  assert.equal(alternates.canonical, "/academy/category/botanical");
  /* No hreflang: an alternate pointing at a page the site does not serve is a bug. */
  assert.equal(alternates.languages, undefined);

  const ld = breadcrumbLd(
    [{ label: "خانه", path: "/" }, { label: "آکادمی", path: "/academy" }, { label: "گیاهی" }],
    "fa",
  );
  assert.equal(ld["@type"], "BreadcrumbList");
  assert.equal(ld.itemListElement.length, 3);
  assert.equal(ld.itemListElement[0].position, 1);
  /* The current page has no link, which is what Google expects for the last crumb. */
  assert.equal(ld.itemListElement[2].item, undefined);
  assert.match(ld.itemListElement[0].item, /\/$/);
  assert.doesNotMatch(ld.itemListElement[0].item, /\/(fa|en)\/?$/);
});

test("both category routes are real pages, not filters", () => {
  for (const [collection, file] of [
    ["academy", "src/app/[locale]/academy/category/[category]/page.tsx"],
    ["portfolio", "src/app/[locale]/portfolio/category/[category]/page.tsx"],
  ]) {
    assert.ok(fs.existsSync(file), `${file} exists`);
    const page = read(file);
    assert.match(page, /generateMetadata/);
    assert.match(page, /alternates/);
    assert.match(page, /BreadcrumbList|breadcrumbLd/);
    assert.match(page, /notFound\(\)/, "an unknown slug is a 404");
    assert.match(page, new RegExp(`categoryPath\\("${collection}"`));
  }
  /* The old query-string wiring is gone from the grid and the panel. */
  assert.doesNotMatch(read("src/components/portfolio/PortfolioGrid.tsx"), /params\.set\("discipline"/);
  assert.match(read("src/app/[locale]/academy/AcademyClient.tsx"), /categoryPath\("academy"/);
});

test("the sitemap lists every public address exactly once", () => {
  const sitemap = read("src/app/sitemap.ts");
  /* One clean URL per page: no locale loop, no hreflang pair. */
  assert.doesNotMatch(sitemap, /LOCALES/);
  assert.doesNotMatch(sitemap, /alternates: \{/);
  assert.doesNotMatch(sitemap, /x-default/);
  assert.match(sitemap, /URL_BUILDERS\.url\("fa", path\)/);
  assert.match(sitemap, /STATIC_PAGES/);
  assert.match(sitemap, /categoryPath\("academy"/);
  assert.match(sitemap, /categoryPath\("portfolio"/);
  /* Private routes never appear. */
  assert.doesNotMatch(sitemap, /\/login|\/signup|\/admin/);
});

test("the panel cannot save a duplicate slug", () => {
  assert.deepEqual(duplicateSlugs([{ slug: "a" }, { slug: "A" }, { slug: "b" }]), ["a"]);
  const academy = read("src/components/admin/AcademyManager.tsx");
  const portfolios = read("src/components/admin/PortfoliosManager.tsx");
  for (const panel of [academy, portfolios]) {
    assert.match(panel, /cleanSlug/);
    assert.match(panel, /duplicateSlugs/);
  }
  /* A portfolio slug is latin: the English title leads, the Persian one is a last resort. */
  assert.match(portfolios, /cleanSlug\(form\.title\.en\) \|\|/);
});
