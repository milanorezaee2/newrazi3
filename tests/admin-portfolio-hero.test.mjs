import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(path, 'utf8');

test('portfolio hero admin preview mirrors the live composition and uses its current CMS values', () => {
  const manager = read('src/components/admin/PageHeroManager.tsx');
  const pages = read('src/components/admin/PagesManager.tsx');
  assert.match(pages, /portfolioSettings=\{data\.portfolioHero \?\? defaultPortfolioHero\}/);
  assert.match(manager, /<CinematicBackdrop/);
  assert.match(manager, /selectedIndex=\{portfolioPreviewFrameIndex\}/);
  assert.match(manager, /<PortfolioHeroVideo/);
  assert.match(manager, /portfolioSettings\?\.videoOffsetLeft/);
  assert.match(manager, /portfolioTitleLine1/);
  assert.match(manager, /portfolioTitleLine2/);
  assert.match(manager, /portfolioSubtitle/);
  assert.match(manager, /hero\.primaryCta\?\.labelFa/);
  assert.match(manager, /hero\.secondaryCta\?\.labelFa/);
});

test('portfolio hero copy exposes clear-to-default controls without changing stored defaults', () => {
  const manager = read('src/components/admin/PageHeroManager.tsx');
  assert.match(manager, /بازنشانی همهٔ متن‌ها/);
  assert.match(manager, /حذف متن سفارشی و بازگشت به پیش‌فرض/);
  assert.match(manager, /patch\(\{ eyebrowFa: "", titleFa: "", titleLine2Fa: "", subtitleFa: "" \}\)/);
  assert.match(manager, /onClick=\{\(\) => setCta\(\{ \.\.\.cta, labelFa: "", href: "" \}\)\}/);
});

test('portfolio hero frame art supports adding, replacing, reordering, previewing and confirmed removal', () => {
  const manager = read('src/components/admin/PageHeroManager.tsx');
  const backdrop = read('src/components/ui/CinematicBackdrop.tsx');
  assert.match(manager, /onClick=\{\(\) => setPicking\(-1\)\}/);
  assert.match(manager, /onClick=\{\(\) => addSlide\(\)\}/);
  assert.match(manager, /جایگزینی تصویر/);
  assert.match(manager, /moveSlide\(index, -1\)/);
  assert.match(manager, /moveSlide\(index, 1\)/);
  assert.match(manager, /window\.confirm\(`فریم \$\{index \+ 1\} حذف شود؟[^`]*`\)/);
  assert.match(manager, /setPreview\(picking\)/);
  assert.match(backdrop, /selectedIndex\?: number/);
  assert.match(backdrop, /onSelect\?: \(index: number\) => void/);
});
