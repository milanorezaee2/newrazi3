import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("migration/App.tsx", "utf8");
const nextLayout = readFileSync("src/app/[locale]/layout.tsx", "utf8");

test("Vite header and footer read the same sanitized saved settings as the Next layout", () => {
  assert.match(app, /const bar = activeBar\(PREVIEW_CONTENT\.banners\)/);
  assert.match(app, /<a href="#main" className="sr-only focus:not-sr-only[^"]*">پرش به محتوا<\/a>/);
  assert.match(app, /\{bar && <SiteBarGate banner=\{bar\} locale="fa" \/>\}/);
  assert.ok(app.indexOf('href="#main"') < app.indexOf("<SiteBarGate"), "keyboard skip link precedes the announcement and fixed header");
  assert.match(app, /<Header settings=\{PREVIEW_CONTENT\.headerContent\} \/>/);
  assert.ok(app.indexOf("<SiteBarGate") < app.indexOf("<Header settings="), "announcement bar sits before the fixed header");
  assert.match(app, /activeBanners\(PREVIEW_CONTENT\.banners, \{ scope: "all" \}, \{ limit: 20 \}\)/);
  assert.match(app, /banner\.placement === "footer"/);
  assert.match(app, /<SiteBanner key=\{banner\.id\} banner=\{banner\} locale="fa" surface="footer" \/>/);
  assert.ok(app.indexOf("<SiteBanner key=") < app.indexOf("<Footer"), "footer banner precedes the footer itself");
  assert.match(app, /<EnrollProvider items=\{PREVIEW_CONTENT\.education\} locale="fa" previewOnly=\{previewOnly\}>/);
  assert.match(app, /settings=\{PREVIEW_CONTENT\.footerContent\}/);
  assert.match(app, /contact=\{PREVIEW_CONTENT\.contact\}/);
  assert.match(app, /portfolioCategories=\{footerCategories\.portfolio\}/);
  assert.match(app, /academyCategories=\{footerCategories\.academy\}/);
  assert.match(app, /<SocialBar contact=\{PREVIEW_CONTENT\.contact\} \/>/);
  assert.match(app, /<ScrollHint \/>/);
  assert.match(nextLayout, /<ScrollHint \/>/);
  assert.match(app, /publicEducationItems\(PREVIEW_CONTENT\.education\)/);
  assert.match(app, /isStudioPortfolio\(item\) && isPublishedPortfolio\(item\)/);

  assert.match(nextLayout, /<Header key="header" settings=\{site\.headerContent\} \/>/);
  assert.match(nextLayout, /settings=\{site\.footerContent\}/);
  assert.match(nextLayout, /contact=\{site\.contact\}/);
  assert.match(nextLayout, /const footerPortfolioCategories = site\.categories/);
  assert.match(nextLayout, /const footerAcademyCategories = site\.categories/);
  assert.match(nextLayout, /portfolioCategories=\{footerPortfolioCategories\}/);
  assert.match(nextLayout, /academyCategories=\{footerAcademyCategories\}/);
  assert.match(nextLayout, /<PublicPwaRegister \/>/);
  assert.doesNotMatch(app, /PublicPwaRegister|PublicPwaInstallPrompt|serviceWorker\.register/,
    "the isolated Vite preview must not install a service worker on its preview origin");
});
