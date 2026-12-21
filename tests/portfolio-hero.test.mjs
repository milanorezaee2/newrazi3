import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('studio portfolio uses its own media hero and retains its introduction and works', () => {
  const page = fs.readFileSync('src/components/pages/PortfolioPageView.tsx', 'utf8');
  assert.match(page, /<PortfolioHero\s/);
  assert.match(page, /<PortfolioIntro locale=\{locale\} copy=\{copy\("intro"\)\} profile=\{portfolioProfile\} \/>/);
  assert.match(page, /id="works"/);
  assert.doesNotMatch(page, /<PageHero\s/);
  /* The studio's own cover, not an artist's first portfolio item. */
  assert.match(page, /hero-back\.webp/);
});
test('Vite preview gives the portfolio hero a flow gap without changing production spacing', () => {
  const page = fs.readFileSync('src/components/pages/PortfolioPageView.tsx', 'utf8');
  const hero = fs.readFileSync('src/components/portfolio/PortfolioHero.tsx', 'utf8');
  const app = fs.readFileSync('migration/App.tsx', 'utf8');
  assert.match(page, /previewOnly=\{previewOnly\}/);
  assert.match(app, /<PortfolioPageView[^>]*previewOnly\s*\/>/);
  assert.match(hero, /previewOnly \? \{ marginBlockEnd: "2rem" \} : \{\}/);
});

test('hero media is available in the repository', () => {
  for (const file of ['public/images/hero/hero-back.webp', 'public/videos/academy/preview.mp4', 'public/images/portfolios/pf-process.jpg']) {
    assert.ok(fs.statSync(file).size > 0, file);
  }
});
test('hero player does not autoplay and has error feedback and native controls', () => {
  const player = fs.readFileSync('src/components/portfolio/PortfolioHeroVideo.tsx', 'utf8');
  assert.doesNotMatch(player, /\bautoPlay\b/);
  assert.match(player, /controls=\{/);
  assert.match(player, /playsInline/);
  assert.match(player, /role="alert"/);
  assert.match(player, /onError=/);
});
test('the hero preview plate keeps responsive sizing in explicit CSS for the Vite build', () => {
  const hero = fs.readFileSync('src/components/portfolio/PortfolioHero.tsx', 'utf8');
  const css = fs.readFileSync('src/app/globals.css', 'utf8');
  assert.match(hero, /className="portfolio-hero-video-column"/);
  assert.match(css, /\.portfolio-hero-video-column\s*\{[^}]*width:\s*calc\(100% - min\(96px, 16%\)\)/);
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*?\.portfolio-hero-video-column\s*\{\s*width:\s*max\(70%, calc\(94% - 132px\)\)/);
});

test('the split hero becomes two columns at desktop widths', () => {
  const hero = fs.readFileSync('src/components/portfolio/PortfolioHero.tsx', 'utf8');
  const css = fs.readFileSync('src/app/globals.css', 'utf8');
  assert.match(hero, /className="portfolio-hero-grid"/);
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*?\.portfolio-hero-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1\.02fr\) minmax\(0, 0\.98fr\)/);
});

test('portfolio preview offset changes only the desktop video frame dimensions', () => {
  const hero = fs.readFileSync('src/components/portfolio/PortfolioHero.tsx', 'utf8');
  const player = fs.readFileSync('src/components/portfolio/PortfolioHeroVideo.tsx', 'utf8');
  const css = fs.readFileSync('src/app/globals.css', 'utf8');
  assert.match(hero, /offsetLeft=\{cfg\.videoOffsetLeft\}/);
  assert.doesNotMatch(hero, /style=\{videoOffsetStyle\}/);
  assert.match(player, /className="portfolio-hero-video-frame/);
  assert.match(css, /@media \(min-width: 1280px\)[\s\S]*?width: calc\(100% \+ var\(--portfolio-video-offset\)\)/);
  assert.match(css, /margin-left: calc\(0px - var\(--portfolio-video-offset\)\)/);
});
