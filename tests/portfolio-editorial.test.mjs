import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");

test("portfolio profile and shared footer are saved through page management", () => {
  const pages = read("src/components/admin/PagesManager.tsx");
  const editor = read("src/components/admin/PortfolioEditorialManager.tsx");
  const admin = read("src/components/admin/AdminApp.tsx");
  assert.match(pages, /<PortfolioEditorialManager/);
  assert.match(pages, /onProfileChange=\{\(portfolioProfile\) => update\(\{ portfolioProfile \}\)\}/);
  assert.match(pages, /onFooterChange=\{\(footerContent\) => update\(\{ footerContent \}\)\}/);
  assert.match(admin, /openAdminSection=\{setSection\}/);
  for (const label of ["بیانیه و متن معرفی", "حاشیه‌نویسی‌ها و آمار", "مسیر حرفه‌ای و در یک نگاه", "پل آکادمی، همکاری و نوار چسبان", "فوتر مشترک سایت"]) {
    assert.ok(editor.includes(label), `editor covers ${label}`);
  }
  assert.match(editor, /فارسی/);
  assert.match(editor, /English/);
  assert.match(editor, /<MediaPicker/);
});

test("portfolio consumes saved introduction and sticky CTA while retaining shipped fallback copy", () => {
  const page = read("src/components/pages/PortfolioPageView.tsx");
  const intro = read("src/components/portfolio/PortfolioIntro.tsx");
  assert.match(page, /content\.portfolioProfile \?\? DEFAULT_PORTFOLIO_PROFILE/);
  assert.match(page, /profile=\{portfolioProfile\}/);
  assert.match(intro, /DEFAULT_PORTFOLIO_PROFILE/);
  assert.match(page, /portfolioProfile\.stickyCta\.primaryLabel\[locale\]/);
  assert.match(page, /portfolioContentHref\(locale, portfolioProfile\.stickyCta\.secondaryHref/);
});

test("portfolio editorial columns use explicit responsive CSS in the Vite build", () => {
  const intro = read("src/components/portfolio/PortfolioIntro.tsx");
  const css = read("src/app/globals.css");
  assert.match(intro, /portfolio-intro-spread/);
  assert.match(intro, /portfolio-profile-reading-grid/);
  assert.match(css, /\.portfolio-intro-spread\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) 348px/);
  assert.match(css, /\.portfolio-profile-reading-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 640px\) minmax\(0, 1fr\)/);
});

test("footer settings are read by the global layout and dynamic manager data stays linked", () => {
  const layout = read("src/app/[locale]/layout.tsx");
  const footer = read("src/components/layout/Footer.tsx");
  const editor = read("src/components/admin/PortfolioEditorialManager.tsx");
  assert.match(layout, /settings=\{site\.footerContent\}/);
  assert.match(footer, /resolveFooterContent\(settings\)/);
  assert.match(footer, /resolveFooterContent/);
  assert.match(editor, /رفتن به مدیر مربوط/);
  assert.match(editor, /onOpenManager\?\.\(source\.id\)/);
  assert.match(editor, /"portfolios"/);
  assert.match(editor, /"education"/);
  assert.match(editor, /"contact"/);
  assert.match(footer, /portfolioCategories/);
  assert.match(footer, /academyCategories/);
  assert.match(footer, /liveChannels\(contact, "footer"\)/);
});
