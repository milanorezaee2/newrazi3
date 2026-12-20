import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('studio portfolio uses its own media hero and retains its introduction and works', () => {
  const page = fs.readFileSync('src/app/[locale]/portfolio/page.tsx', 'utf8');
  assert.match(page, /<PortfolioHero\s/);
  assert.match(page, /<PortfolioIntro locale=\{locale\} copy=\{copy\("intro"\)\} profile=\{portfolioProfile\} \/>/);
  assert.match(page, /id="works"/);
  assert.doesNotMatch(page, /<PageHero\s/);
  /* The studio's own cover, not an artist's first portfolio item. */
  assert.match(page, /hero-back\.webp/);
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
test('the hero preview plate is a large anchor, not a small inset', () => {
  const hero = fs.readFileSync('src/components/portfolio/PortfolioHero.tsx', 'utf8');
  /* Its own width rule: a wide share of the column on desktop, a thin side
     margin on phones. Resizing the card must not touch the copy around it. */
  assert.match(hero, /lg:w-\[max\((\d+)%/, 'the plate has a desktop width of its own');
  const desktop = Number(hero.match(/lg:w-\[max\((\d+)%/)[1]);
  assert.ok(desktop >= 70, `desktop plate width is ${desktop}%, expected a larger anchor`);
  assert.match(hero, /w-\[calc\(100%-min\(\d+px,\d+%\)\)\]/);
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
