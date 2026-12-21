import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createPortfolioPreviewContent } from "../scripts/migration/create-portfolio-preview-content.mjs";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));

test("Vite is an isolated opt-in migration entry; the current Next app remains the production default", () => {
  assert.equal(pkg.scripts.dev, "node scripts/stackblitz/dev.mjs");
  assert.equal(pkg.scripts.build, "next build");
  assert.equal(pkg.scripts.start, "node dist/.next/standalone/server.js");
  assert.match(pkg.scripts["dev:vite"], /vite .*--host 0\.0\.0\.0/);
  assert.match(pkg.scripts["build:vite"], /vite .*build/);
  assert.ok(existsSync("vite.config.mts"));
  assert.ok(existsSync("migration/index.html"));
  assert.ok(existsSync("migration/main.tsx"));
});

test("the separate Vite preview is explicitly noindex and does not replace production routes", () => {
  const html = readFileSync("migration/index.html", "utf8");
  const app = readFileSync("migration/App.tsx", "utf8");
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(app, /Route path="\/start" element=\{<StartPageView locale="fa" \/>\}/);
  assert.match(app, /Route path="\/portfolio"/);
  assert.match(app, /Route path="\/academy"/);
  assert.doesNotMatch(app, /Route path="\/(?:fa|en)\/portfolio"/);
  assert.match(readFileSync("vite.config.mts", "utf8"), /dist\/migration/);
});

test("the existing portfolio view is shared by Next and Vite without changing live data sourcing", () => {
  const view = readFileSync("src/components/pages/PortfolioPageView.tsx", "utf8");
  const nextPage = readFileSync("src/app/[locale]/portfolio/page.tsx", "utf8");
  const app = readFileSync("migration/App.tsx", "utf8");
  assert.match(nextPage, /getSite\(\)/);
  assert.match(nextPage, /<PortfolioPageView locale=\{locale\} content=\{content\} discipline=\{discipline\} \/>/);
  assert.match(app, /contentSnapshot as SiteContent/);
  assert.match(app, /<PortfolioPageView locale=\{locale\} content=\{PREVIEW_CONTENT\}/);
  for (const section of ["intro", "works", "academy", "collaboration"]) assert.ok(view.includes(`id === "${section}"`));
  assert.match(view, /<PortfolioHero/);
  assert.match(view, /<PortfolioGrid/);
  assert.match(view, /<TrustBar/);
  assert.match(view, /<StickyCta/);
  assert.match(view, /PagePopups/);
});

test("portfolio detail and category paths share the existing presentation and route logic", () => {
  const nextRoute = readFileSync("src/app/[locale]/portfolio/[slug]/page.tsx", "utf8");
  const detailView = readFileSync("src/components/pages/PortfolioDetailView.tsx", "utf8");
  const categoryRoute = readFileSync("src/app/[locale]/portfolio/category/[category]/page.tsx", "utf8");
  const app = readFileSync("migration/App.tsx", "utf8");
  assert.match(nextRoute, /<PortfolioDetailView locale=\{locale\} slug=\{slug\} content=\{content\} work=\{work\} nonce=\{nonce\} \/>/);
  assert.match(nextRoute, /alternates: \{ canonical: `\/portfolio\/\$\{slug\}` \}/);
  assert.match(detailView, /"@type": "CreativeWork"/);
  assert.match(detailView, /<GalleryLightbox images=\{p\.gallery\} \/>/);
  assert.match(detailView, /<CaseStudySection study=\{p\.caseStudy\}/);
  assert.match(detailView, /<ScrollProgress \/>/);
  assert.match(categoryRoute, /categoryPath\("portfolio", found\.slug\)/);
  assert.match(app, /Route path="\/portfolio\/category\/:category"/);
  assert.match(app, /Route path="\/portfolio\/:slug"/);
});

test("academy landing page shares its presentation while keeping production auth and reservation reads in Next", () => {
  const nextRoute = readFileSync("src/app/[locale]/academy/page.tsx", "utf8");
  const model = readFileSync("src/lib/academy/page-model.ts", "utf8");
  const view = readFileSync("src/components/pages/AcademyPageView.tsx", "utf8");
  const app = readFileSync("migration/App.tsx", "utf8");
  assert.match(nextRoute, /getAllReservations\(\)/);
  assert.match(nextRoute, /getSession\(\)/);
  assert.match(nextRoute, /<AcademyPageView model=\{model\} nonce=\{nonce\} \/>/);
  assert.match(app, /Route path="\/academy"/);
  assert.match(app, /reservations: \[\]/);
  assert.match(app, /session: null/);
  for (const section of ["trust", "catalogue", "learn", "curriculum", "videos", "portfolio", "testimonials", "process"]) {
    assert.ok(model.includes(`show(\"${section}\")`) || view.includes(`show(\"${section}\")`), `academy retains ${section} section control`);
  }
  assert.match(model, /academyOverview\(site, reservations\)/);
  assert.match(view, /<AcademyClient/);
  assert.match(view, /<Testimonials/);
});

test("academy detail routes share the page while Next retains real session and reservation data", () => {
  const route = readFileSync("src/app/[locale]/academy/[slug]/page.tsx", "utf8");
  const model = readFileSync("src/lib/academy/detail-model.ts", "utf8");
  const view = readFileSync("src/components/pages/AcademyDetailView.tsx", "utf8");
  const app = readFileSync("migration/App.tsx", "utf8");
  assert.match(route, /getAllReservations\(\)/);
  assert.match(route, /getSession\(\)/);
  assert.match(route, /alternates: \{ canonical: `\/academy\/\$\{slug\}` \}/);
  assert.match(route, /<AcademyDetailView model=\{model\} nonce=\{nonce\} \/>/);
  assert.match(model, /hasGrantedReservation\(reservations, e\.slug, session\)/);
  assert.match(view, /<EnrollForm/);
  assert.match(view, /<CourseProgressSidebar/);
  assert.match(view, /<VideoGrid/);
  assert.match(app, /Route path="\/academy\/:slug"/);
});

test("portfolio preview generation keeps public listing content while omitting private CMS fields", () => {
  // Use the tracked deploy snapshot so this contract also runs in a clean
  // checkout where owner-controlled local backups are intentionally absent.
  const preview = createPortfolioPreviewContent("deploy/content.json");
  assert.ok(preview.portfolios.length > 0);
  assert.ok(preview.categories.length > 0);
  assert.ok(preview.education.length > 0);
  assert.ok(preview.contact, "the sanitized projection includes public contact settings");
  // The tracked deploy snapshot predates the newer local-only chrome settings.
  // Verify any settings that exist are preserved, but do not require ignored local
  // backups just to run this projection contract in CI or a fresh checkout.
  const sourceDocument = JSON.parse(readFileSync("deploy/content.json", "utf8"));
  const source = sourceDocument.data ?? sourceDocument;
  assert.deepEqual(preview.headerContent, source.headerContent ?? null);
  assert.deepEqual(preview.footerContent, source.footerContent ?? null);
  assert.deepEqual(preview.seo.map((entry) => entry.path), preview.seo.map((entry) => entry.path).filter((path) => ["/portfolio", "/academy", "/start"].includes(path)),
    "only the public route SEO fields are included in the projection");
  if (preview.headerContent && preview.footerContent) {
    assert.equal(preview.headerContent.photoLogoSrc, "/images/brand/rosy-atelier-lockup-filled.png");
    assert.equal(preview.footerContent.logoSrc, "/images/brand/rosy-atelier-lockup-filled.png");
    for (const imagePath of [preview.headerContent.photoLogoSrc, preview.footerContent.logoSrc]) {
      assert.ok(existsSync(`public${imagePath}`), `chrome image resolves locally: ${imagePath}`);
    }
  }
  const serialized = JSON.stringify(preview);
  for (const privateField of ["meetLink", "recordingUrl", "serviceRoleKey", "passwordHash", "financialConfig"]) {
    assert.ok(!serialized.includes(`\"${privateField}\"`), `preview excludes ${privateField}`);
  }
  for (const book of preview.library) assert.equal(book.storageKey, "preview-file-available", "no real library storage key enters the preview projection");
});

test("the existing Start page content is shared verbatim between Next and the Vite route", () => {
  const view = readFileSync("src/components/pages/StartPageView.tsx", "utf8");
  const nextPage = readFileSync("src/app/[locale]/start/page.tsx", "utf8");
  assert.match(nextPage, /<StartPageView locale=\{locale\} \/>/);
  assert.match(nextPage, /getEditableRouteMetadata\("\/start"/);
  for (const content of [
    "یاد بگیرید، بسازید، یا همکاری کنید.",
    "Learn it, commission it, or both.",
    "در آکادمی یاد بگیرید",
    "آثار آتلیه را ببینید",
    "سفارش و همکاری",
    "hello@rosieatelier.com",
    "?from=start",
  ]) assert.ok(view.includes(content), `shared start page retains ${content}`);
});
