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
test('the hero is a gallery plate inset in a narrow mat, not a full-bleed cover', () => {
  const hero = fs.readFileSync('src/components/portfolio/PortfolioHero.tsx', 'utf8');
  const css = fs.readFileSync('src/app/globals.css', 'utf8');
  assert.match(hero, /className="portfolio-plate-hero hero-managed-height/);
  assert.match(hero, /className="portfolio-plate-hero__mat"/);
  assert.match(hero, /className="portfolio-plate" data-gallery-plate/);
  /* A hairline of gold/ivory and a fine inner bevel — the gallery mount. */
  assert.match(css, /\.portfolio-plate\s*\{[^}]*border:\s*1px solid color-mix\(in srgb, var\(--plate-gold\) 78%, transparent\)/s);
  assert.match(css, /--plate-gold:\s*#e4cba4/);
  assert.match(css, /\.portfolio-plate::after\s*\{[^}]*border:\s*1px solid rgba\(228, 203, 164, 0\.16\)/s);
  /* The mat is narrow and the plate fills whatever is left. */
  assert.match(css, /\.portfolio-plate-hero\s*\{[^}]*--plate-mat:\s*clamp\(10px, 1\.6vw, 22px\)/s);
  assert.match(css, /\.portfolio-plate-hero__mat\s*\{[^}]*flex:\s*1/s);
});

test('inside the plate there is one line: warm off-white, light, with an italic gold tail', () => {
  const hero = fs.readFileSync('src/components/portfolio/PortfolioHero.tsx', 'utf8');
  const css = fs.readFileSync('src/app/globals.css', 'utf8');
  assert.match(hero, /className=\{`portfolio-plate__title \$\{effect\.wrapper\}`\}/);
  assert.match(hero, /className=\{`portfolio-plate__title-accent \$\{effect\.line\(1\)\.className\}`\}/);
  /* The two stored lines share one line; neither can silently remove the other. */
  assert.match(hero, /fa \? copy\?\.titleLine1Fa : copy\?\.titleLine1En/);
  assert.match(hero, /fa \? copy\?\.titleLine2Fa : copy\?\.titleLine2En/);
  assert.match(css, /\.portfolio-plate__title\s*\{[^}]*color:\s*var\(--plate-ivory\)/s);
  assert.match(css, /--plate-ivory:\s*#f3ebde/);
  assert.match(css, /text-wrap:\s*nowrap/);
  assert.match(css, /html\[lang="fa"\] \.portfolio-plate__title,[\s\S]*?font-family:\s*"iransanse-web"/);
  assert.match(css, /\.portfolio-plate__title-accent\s*\{[^}]*color:\s*var\(--plate-gold\)[^}]*font-style:\s*italic/s);
  /* Persian faces have no true italic; the slant sits on an inner span so the
     headline's entrance animation cannot wipe it. */
  assert.match(hero, /className="portfolio-plate__title-accent-inner"/);
  assert.match(css, /\.portfolio-plate__title-accent-inner\s*\{[^}]*transform:\s*skewX\(-4deg\)/s);
});

test('the preview is a different, smaller print — its own mount, gold line and 3:2 crop', () => {
  const hero = fs.readFileSync('src/components/portfolio/PortfolioHero.tsx', 'utf8');
  const css = fs.readFileSync('src/app/globals.css', 'utf8');
  assert.match(hero, /className="portfolio-plate__preview"/);
  assert.match(hero, /className="portfolio-preview-frame"/);
  assert.match(hero, /className="portfolio-preview-frame__inner"/);
  assert.match(hero, /<PortfolioHeroVideo src=\{video\.src\} poster=\{video\.poster\} locale=\{locale\} \/>/);
  assert.doesNotMatch(hero, /offsetLeft=/);
  /* The print has a shorter crop and square-ish mount, unlike the plate. */
  assert.match(css, /\.portfolio-preview-frame\s*\{[^}]*border:\s*1px solid color-mix\(in srgb, var\(--plate-gold\) 82%, #fff\)/s);
  assert.match(css, /\.portfolio-preview-frame\s*\{[^}]*border-radius:\s*4px/s);
  assert.match(css, /\.portfolio-preview-frame\s*\{[^}]*transform:\s*rotate\(-1\.6deg\)/s);
  assert.match(css, /\.portfolio-preview-frame \.portfolio-hero-video-frame\s*\{[^}]*aspect-ratio:\s*3 \/ 2/s);
  /* The print is mounted on the plate's lower edge, centred on phones and
     anchored to the inline-end from tablet up. */
  assert.match(css, /\.portfolio-plate__preview\s*\{[^}]*position:\s*absolute/s);
  assert.match(css, /@media \(min-width: 768px\)[\s\S]*?\.portfolio-plate__preview\s*\{[^}]*inset-inline-end:/);
  /* Short landscape windows put the print back in flow so the two never meet. */
  assert.match(css, /@media \(max-height: 560px\)[\s\S]*?\.portfolio-plate__preview\s*\{[^}]*position:\s*static/s);
});

test('the gallery plate keeps only the headline; stored eyebrow, subtitle and CTA stay out of the cover', () => {
  const hero = fs.readFileSync('src/components/portfolio/PortfolioHero.tsx', 'utf8');
  assert.doesNotMatch(hero, /copy\?\.eyebrow/);
  assert.doesNotMatch(hero, /copy\?\.subtitle/);
  assert.doesNotMatch(hero, /copy\?\.primary/);
  assert.doesNotMatch(hero, /copy\?\.secondary/);
  /* The halo is still a switch; the sequence and its push are untouched. */
  assert.match(hero, /copy\?\.glow !== false/);
  assert.match(hero, /<CinematicBackdrop/);
  assert.match(hero, /interval=\{intervalMs \?\? 7000\}/);
});
