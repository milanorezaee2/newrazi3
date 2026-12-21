import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("migration/App.tsx", "utf8");
const routeContract = JSON.parse(readFileSync("docs/route-contract.json", "utf8"));
const routePatterns = [
  ["/", /<Route path="\/" element=\{<RootPreview \/>} \/>/],
  ["/academy", /<Route path="\/academy" element=\{<AcademyPreview \/>} \/>/],
  ["/academy/:slug", /<Route path="\/academy\/:slug" element=\{<AcademyDetailPreview \/>} \/>/],
  ["/academy/:slug/live", /<Route path="\/academy\/:slug\/live" element=\{<AcademyLivePreview \/>} \/>/],
  ["/academy/:slug/broadcast", /<Route path="\/academy\/:slug\/broadcast" element=\{<BroadcastPreviewNotice \/>} \/>/],
  ["/academy/category/:category", /<Route path="\/academy\/category\/:category" element=\{<AcademyPreview \/>} \/>/],
  ["/portfolio", /<Route path="\/portfolio" element=\{<PortfolioPreview locale="fa" \/>} \/>/],
  ["/portfolio/:slug", /<Route path="\/portfolio\/:slug" element=\{<PortfolioDetailPreview \/>} \/>/],
  ["/portfolio/category/:category", /<Route path="\/portfolio\/category\/:category" element=\{<PortfolioPreview locale="fa" \/>} \/>/],
  ["/start", /<Route path="\/start" element=\{<StartPageView locale="fa" \/>} \/>/],
  ["/login", /<Route path="\/login" element=\{STAGING_API_ENABLED \? <StagingAuthPage mode="login" \/> : <AuthPreviewNotice mode="login" \/>} \/>/],
  ["/signup", /<Route path="\/signup" element=\{STAGING_API_ENABLED \? <StagingAuthPage mode="signup" \/> : <AuthPreviewNotice mode="signup" \/>} \/>/],
];

test("every contracted Next public page route is implemented or deliberately blocked in Vite", () => {
  const contracted = new Set(routeContract.filter((route) => route.kind === "page").map((route) => route.path));
  for (const [path, pattern] of routePatterns) {
    assert.ok(contracted.has(path), `route contract includes ${path}`);
    assert.match(app, pattern, `Vite handles ${path}`);
  }
  assert.match(app, /<Route path="\/admin\/\*" element=\{<AdminPreviewNotice \/>} \/>/,
    "admin and admin-login paths are deliberately blocked by the read-only notice");
});

test("category routes reproduce the Next breadcrumb and collection-page markup while sharing the real catalogue views", () => {
  assert.match(app, /function PortfolioPreview[\s\S]*<Breadcrumb locale=\{locale\} items=\{/);
  assert.match(app, /function PortfolioPreview[\s\S]*"@type": "CollectionPage"[\s\S]*numberOfItems: works\.length/);
  assert.match(app, /function AcademyPreview[\s\S]*<Breadcrumb locale=\{locale\} items=\{/);
  assert.match(app, /function AcademyPreview[\s\S]*"@type": "CollectionPage"/);
  assert.match(app, /<PortfolioPageView locale=\{locale\} content=\{PREVIEW_CONTENT\} discipline=\{category \?\? searchParams\.get\("discipline"\)/);
  assert.match(app, /createAcademyPageModel\(\{[\s\S]*category: category \?\? searchParams\.get\("category"\)/);
  assert.match(app, /function RootPreview\(\)[\s\S]*return <PortfolioPreview locale="fa" \/>/,
    "the clean root URL internally renders the portfolio instead of changing the browser URL");
});

test("invalid public slugs and category paths use the branded not-found view while unported routes remain explicit notices", () => {
  assert.match(app, /if \(category && !PREVIEW_CONTENT\.categories\.some\(\(entry\) => entry\.slug === category\)\) return <NotFoundView \/>/);
  assert.match(app, /const work = PREVIEW_CONTENT\.portfolios\.find\(\(item\) => item\.slug === slug && isStudioPortfolio\(item\) && isPublishedPortfolio\(item\)\)/);
  assert.match(app, /const raw = publicEducationItems\(PREVIEW_CONTENT\.education\)\.find/);
  assert.match(app, /if \(!target\) return <MigrationNotice \/>/);
});
