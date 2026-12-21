import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const read = (file) => fs.readFileSync(file, "utf8");
const exists = (file) => fs.existsSync(file);

/* The OG URL builder is dependency-free, so it can be executed directly. */
const ogSource = read("src/lib/seo/og-url.ts");
const ogExports = {};
new Function(
  "exports",
  ts.transpileModule(ogSource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText,
)(ogExports);
const { ogImageUrl } = ogExports;

test("the start page is the single extra entry point and offers both real paths", () => {
  assert.ok(exists("src/app/[locale]/start/page.tsx"), "the start page exists");
  const page = read("src/components/pages/StartPageView.tsx");
  const route = read("src/app/[locale]/start/page.tsx");
  assert.match(route, /<StartPageView locale=\{locale\} \/>/);
  assert.match(page, /\/academy"\)\}\?from=start/);
  assert.match(page, /\/portfolio"\)\}\?from=start/);
  assert.match(page, /mailto:/);
  /* Enquiries are attributed, not anonymous. */
  assert.match(page, /from=start/);

  const sitemap = read("src/app/sitemap.ts");
  assert.match(sitemap, /"\/start"/);
});

test("the footer links the two public pages plus the start page", () => {
  const footer = read("src/components/layout/Footer.tsx");
  /* Portfolio leads, the academy follows — the order the site works in. */
  assert.ok(
    footer.indexOf('href(locale, "/portfolio")') < footer.indexOf('href(locale, "/academy")'),
    "the portfolio door comes before the academy door",
  );
  assert.match(footer, /href\(locale, "\/start"\)/);
  /* The panel owns its palette rather than borrowing the page's. */
  assert.match(footer, /site-footer__lattice/, "the footer has its own backdrop layer");
  assert.match(footer, /site-footer__wordmark/, "and its own closing engraving");
  /* Doors are real: each group also links the categories it actually holds. */
  assert.match(footer, /\/category\//);
  assert.match(footer, /#courses/, "the workshops anchor points at the catalogue");
});

test("per-item OG cards are rendered server-side and stay a same-origin path", () => {
  const route = read("src/app/og/route.ts");
  assert.match(route, /src\.startsWith\("\/"\) && !src\.startsWith\("\/\/"\)/, "absolute URLs are rejected");
  assert.match(route, /renderOgImage/);
  assert.match(route, /Cache-Control/);

  const renderer = read("src/lib/seo/og-image.ts");
  assert.match(renderer, /sharp\(/);
  assert.match(renderer, /1200/);
  assert.match(renderer, /630/);

  /**
   * Latin-only text: librsvg's glyph coverage for Persian is unreliable, so the
   * card never bakes Persian titles into pixels.
   */
  assert.match(renderer, /\[\\u0000-\\u007F\]|\\x20-\\x7E/);
});

test("ogImageUrl encodes every parameter and omits empty ones", () => {
  const url = ogImageUrl({ src: "/images/portfolios/pf-1.jpg", title: "Penthouse Elaheye", eyebrow: "Portfolio" });
  assert.match(url, /^\/og\?/);
  const params = new URLSearchParams(url.slice(url.indexOf("?") + 1));
  assert.equal(params.get("src"), "/images/portfolios/pf-1.jpg");
  assert.equal(params.get("title"), "Penthouse Elaheye");
  assert.equal(params.get("eyebrow"), "Portfolio");

  const bare = ogImageUrl({ title: "Only a title" });
  assert.equal(new URLSearchParams(bare.slice(bare.indexOf("?") + 1)).get("src"), null);
});

test("detail pages declare their own canonical and their own social card", () => {
  for (const file of ["src/app/[locale]/portfolio/[slug]/page.tsx", "src/app/[locale]/academy/[slug]/page.tsx"]) {
    const page = read(file);
    assert.match(page, /canonical: `\/(portfolio|academy)\/\$\{slug\}`/, `${file} declares a prefix-free canonical`);
    assert.doesNotMatch(page, /languages: \{ fa:/, `${file} must not advertise a second language`);
    assert.match(page, /ogImageUrl\(/, `${file} uses a per-item OG card`);
  }
});

test("structured data covers the work, the course, the event and the person", () => {
  assert.match(read("src/components/pages/PortfolioDetailView.tsx"), /"@type": "CreativeWork"/);
  assert.match(read("src/lib/academy/detail-model.ts"), /"@type": "Course"/);
  assert.match(read("src/lib/academy/detail-model.ts"), /"@type": "Event"/);
  assert.match(read("src/components/pages/StartPageView.tsx"), /"@type": "Person"/);
  assert.match(read("src/components/ui/Breadcrumb.tsx"), /BreadcrumbList/);
});

test("portfolio listing filters by discipline through the URL", () => {
  const page = read("src/components/pages/PortfolioPageView.tsx");
  const route = read("src/app/[locale]/portfolio/page.tsx");
  assert.match(route, /searchParams/);
  assert.match(page, /initialDiscipline/);

  /* A category is a page of its own: `/portfolio/category/<slug>`, not a query. */
  const grid = read("src/components/portfolio/PortfolioGrid.tsx");
  assert.match(grid, /\/category\//);
  assert.match(grid, /router\.replace/);
  assert.doesNotMatch(grid, /params\.set\("discipline"/);
});

test("case studies and trust facts are rendered from content, not hard-coded", () => {
  const caseStudy = read("src/components/portfolio/CaseStudySection.tsx");
  assert.match(caseStudy, /study\.problem/);
  assert.match(caseStudy, /outcomeMetrics/);
  assert.match(caseStudy, /tools/);

  const trust = read("src/components/portfolio/TrustBar.tsx");
  assert.doesNotMatch(trust, /"۱۲\+"|"120\+"/, "no invented headline numbers");
});

test("student quotes stay hidden until an admin adds real ones", () => {
  const component = read("src/components/academy/Testimonials.tsx");
  assert.match(component, /if \(!all\.length\) return null;/);
  const editor = read("src/components/admin/TestimonialsEditor.tsx");
  assert.match(editor, /update\(\{ testimonials \}\)|onChange\(/);
  assert.match(read("src/components/admin/AcademyManager.tsx"), /TestimonialsEditor/);
});

test("enrolment captures the entry point for attribution", () => {
  const route = read("src/app/api/academy/enroll/route.ts");
  assert.match(route, /ATTRIBUTION_SOURCES/);
  assert.match(route, /source,/);

  const form = read("src/components/academy/EnrollForm.tsx");
  assert.match(form, /new URLSearchParams\(window\.location\.search\)\.get\("from"\)/);

  const reservations = read("src/lib/data/reservations.ts");
  assert.match(reservations, /source\?: string/);
});

test("both editors can schedule a publish time", () => {
  for (const file of ["src/components/admin/PortfoliosManager.tsx", "src/components/admin/AcademyManager.tsx"]) {
    const editor = read(file);
    /* The academy schedules in the Iranian calendar now; the portfolio still
       uses the native control. Either way a schedule exists and is written. */
    assert.match(
      editor,
      /type="datetime-local"|JalaliDateInput/,
      `${file} exposes a schedule input`,
    );
    assert.match(editor, /publishAt/, `${file} writes publishAt`);
  }
});

test("cross-links carry the attribution parameter both ways", () => {
  assert.match(read("src/components/pages/PortfolioPageView.tsx"), /from=portfolio/);
  assert.match(read("src/components/pages/AcademyPageView.tsx"), /from=academy/);
  assert.match(read("src/components/pages/PortfolioDetailView.tsx"), /from=portfolio/);
  assert.match(read("src/components/pages/AcademyDetailView.tsx"), /from=academy/);
});

test("the sticky call to action is dismissible and does not cover a viewed section", () => {
  const cta = read("src/components/ui/StickyCta.tsx");
  assert.match(cta, /sessionStorage/);
  assert.match(cta, /watchId/);
  assert.match(cta, /revealAfter/);
});

test("the site is one light palette, with a single jade accent", () => {
  const css = read("src/app/globals.css");

  /* Pigments exist once, as named tokens, and are what the UI reads. */
  assert.match(css, /--p-ink-900: #13293b/);
  assert.match(css, /--p-jade-700: #0f6d61/);
  assert.match(css, /--accent: var\(--p-jade-700\)/);
  assert.match(css, /--primary: var\(--p-ink-900\)/);

  /* Warm ivory ground, tinted neutrals — never a blue-grey dashboard. */
  assert.match(css, /--background: var\(--p-paper\)/);
  assert.match(css, /--border: #e7e1d6/);
  assert.match(css, /--muted: #69767f/, "muted clears 4.5:1 on the paper");

  /* There is no second theme: no dark token block, no dark-only overrides. */
  assert.doesNotMatch(css, /:root\[data-theme="dark"\]/, "the dark theme is retired");
  assert.doesNotMatch(css, /html\[data-theme="dark"\]/);

  /* The footer panel is light too, and keeps its own tokens. */
  const footer = css.slice(css.indexOf(".site-footer {"));
  assert.match(footer, /--ft-ground: #e8e0cf/);
  assert.match(footer, /--ft-accent: #0f6d61/);
  assert.doesNotMatch(footer.slice(0, 1400), /#0b1119|#070b11/, "the ink panel is gone");

  /* Every pigment is exposed to Tailwind so components never hard-code hexes. */
  for (const token of ["green", "green-soft", "gold", "gold-soft", "teal", "teal-soft"]) {
    assert.ok(css.includes(`--color-${token}:`), `${token} is a usable utility colour`);
  }
});

test("the theme switch is gone, and nothing renders one", () => {
  const provider = read("src/components/providers/AppProviders.tsx");
  assert.match(provider, /const theme: Theme = "light"/, "one theme, by design");
  assert.doesNotMatch(provider, /localStorage\.setItem\("ra-theme"/, "no stored mode");

  for (const file of ["src/components/layout/Header.tsx", "src/components/layout/Footer.tsx"]) {
    const source = read(file);
    assert.doesNotMatch(source, /dict\.nav\.theme/, `${file} shows no theme control`);
    assert.doesNotMatch(source, /useTheme/, `${file} does not read a theme`);
  }

  for (const file of ["src/app/[locale]/layout.tsx", "src/app/admin/[locale]/layout.tsx"]) {
    assert.doesNotMatch(read(file), /ra-theme|data-theme/, `${file} no longer paints a theme`);
  }
});

test("no public surface is dark any more — heroes, sub-pages and lists are paper", () => {
  /*
   * The two main heroes are the owner's exception: their photographs stay at
   * full strength (the ivory veil turned them into a white blur), so they are
   * checked separately below. Every ordinary surface stays on paper.
   */
  const files = [
    "src/components/portfolio/PortfolioHeroVideo.tsx",
    "src/components/academy/VideoGrid.tsx",
    "src/components/site/SiteBar.tsx",
    "src/components/site/PopupFrame.tsx",
  ];
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /#0d1117|#0c1018|#0d1512|#0a0d13|#0f141c|#141921|#171c1a/, `${file} keeps no dark ground`);
    /* Legacy brand hexes are replaced by the palette's accent. */
    assert.doesNotMatch(source, /#e4cba4|#d6bc8e|#8c6820|#b1842c/, `${file} uses the jade accent, not the old gold`);
  }

  /*
   * Exception, by the owner's decision: the two main heroes (/portfolio and
   * /academy) and the seven detail pages (project, course, workshop, webinar)
   * keep their original photographic heroes. Their images must stay at full
   * strength — the ivory veil made them unreadable — so the type sits on a dark
   * scrim instead of a light film.
   */
  const photographic = [
    "src/components/pages/AcademyDetailView.tsx",
    "src/components/pages/PortfolioDetailView.tsx",
    "src/components/pages/AcademyPageView.tsx",
    "src/components/portfolio/PortfolioHero.tsx",
  ];
  for (const file of photographic) {
    const page = read(file);
    assert.match(page, /text-white/, `${file} writes on the photograph`);
    assert.doesNotMatch(page, /#fdfbf7\]\/\d\d/, `${file} lays no ivory film on the photograph`);
  }

  /*
   * The header writes white over a photograph and turns solid on scroll. The
   * only dark value it may carry is the translucent shade behind that white
   * type — never a solid dark bar.
   */
  const header = read("src/components/layout/Header.tsx");
  assert.doesNotMatch(header, /bg-\[#(?:0a0d13|0d1512|0c1018|0d1117)\]"(?![^"]*\/\d)/, "the header has no solid dark plate");
  assert.match(header, /bg-gradient-to-b from-\[#0a0d13\]\/45/, "its shade is a gradient, not a fill");

  /* The cinematic backdrop keeps the photographic scrim: dark, feathered. */
  const backdrop = read("src/components/ui/CinematicBackdrop.tsx");
  assert.match(backdrop, /scrim = "light"/);
  assert.match(backdrop, /bg-\[#0d1512\]\/60/);
  assert.doesNotMatch(backdrop, /#fdfbf7\]\/\d\d/, "the backdrop lays no ivory veil on the photographs");
});

test("the header stays white for the whole hero and turns solid past it", () => {
  const header = read("src/components/layout/Header.tsx");

  /* The tone is driven by the cover's own bottom edge, not by a scroll offset. */
  assert.match(header, /document\.querySelector\("\[data-hero\]"\)/, "the switch reads the hero itself");
  assert.match(header, /const heroBottom = hero\.getBoundingClientRect\(\)\.bottom \+ window\.scrollY;/, "measured against the viewport");
  assert.match(header, /setHeroBelow\(heroBottom > threshold \+ 1\);/, "white while any of the cover is behind the bar");
  assert.match(header, /const overPhoto = heroBelow && !mobile;/, "the tone no longer depends on a 24px scroll");
  assert.doesNotMatch(header, /setScrolled\(window\.scrollY > 24\)[^\n]*\n[^\n]*transparent/, "no early switch on a scroll threshold");

  /* Custom managed lockups stay intact; the default lockup animates in photo or paper tone. */
  assert.match(header, /overPhoto && headerCopy\.photoLogoSrc !== DEFAULT_HEADER_CONTENT\.photoLogoSrc/);
  assert.match(header, /<SiteImage src=\{headerCopy\.photoLogoSrc\}/, "custom uploaded lockups remain usable on the hero");
  assert.match(header, /<Logo\s+motion\s+tone=\{overPhoto \? "photo" : "paper"\}/, "the default lockup animates on both hero and paper headers");
  assert.match(header, /overPhoto \? "border-b border-transparent bg-transparent"/);
  assert.match(header, /from-\[#0a0d13\]\/45 via-\[#0a0d13\]\/18 to-transparent/);

  /* Once the cover has passed it is the site's own solid bar again. */
  assert.match(header, /glass border-b border-border\/70 shadow-\[0_1px_0_0_var\(--border\)\]/);

  /* Every page-opening cover is marked, so the measurement finds it. */
  for (const file of [
    "src/components/portfolio/PortfolioHero.tsx",
    "src/components/pages/AcademyPageView.tsx",
    "src/components/pages/PortfolioDetailView.tsx",
    "src/components/pages/AcademyDetailView.tsx",
  ]) {
    assert.match(read(file), /data-hero/, `${file} marks its cover`);
  }

  /*
   * The lockup carries a matching pair of tones: white name and pale-jade
   * studio half on a photograph, ink and jade on paper. The colours are set
   * inline by the component, so no cascade can swallow them.
   */
  const logo = read("src/components/layout/Logo.tsx");
  assert.match(logo, /tone\?: "paper" \| "photo"/);
  assert.match(logo, /photo: \{ ink: "#ffffff", jade: "#8fd0c4" \}/, "the photographic tone is white and pale jade");
  assert.match(logo, /<span className="atelier-logo__name" style=\{\{ color: palette\.ink \}\}>\{motion \? glyphs\(name, 0\) : name\}<\/span>/, "the managed brand name takes the tone directly and can reveal by glyph");
  assert.match(logo, /<span className="atelier-logo__studio" style=\{\{ color: palette\.jade \}\}>\{motion \? glyphs\(studio, Array\.from\(name\)\.length\) : studio\}<\/span>/, "the studio name follows the same reveal");
  assert.match(logo, /fill: tone === "photo" \? "#a9e0d6"/, "the crest turns pale jade");

  /* The tone change rides the header's own 300ms ramp. */
  const css = read("src/app/globals.css");
  assert.match(css, /\.atelier-logo__name,\n\.atelier-logo__studio \{\n\s*transition: color 300ms/, "the wordmark changes tone smoothly");
});

test("every content section is a raised plate with a hover, never a hero", () => {
  const css = read("src/app/globals.css");

  /* One plate utility: the faintest step of grey, a hairline, and a lift. */
  assert.match(css, /@utility section-plate \{/, "the plate is a single utility");
  assert.match(css, /background: color-mix\(in srgb, var\(--p-paper-2\) 55%, #f4f4f3\)/, "the plate is a near-white grey");
  assert.match(css, /border-radius: 1\.5rem/, "with a soft edge");
  assert.match(css, /@media \(hover: hover\) and \(prefers-reduced-motion: no-preference\) \{\s*\n\s*\.section-plate:hover \{/, "and a hover that respects reduced motion");
  assert.match(css, /\.section-plate:hover::before \{/, "the hover touches the plate, not the copy");
  assert.match(css, /translate: 0 -2px/, "the plate lifts by two pixels");

  /* The plate is the lowest grey in the palette, not a coloured block. */
  const plate = css.slice(css.indexOf("@utility section-plate"), css.indexOf("@utility vignette"));
  assert.doesNotMatch(plate, /#(?:0f6d61|128275|13293b)/, "the plate carries no accent fill");

  /* Every page marks its content sections, and no hero is plated. */
  const pages = [
    "src/components/pages/PortfolioPageView.tsx",
    "src/components/pages/PortfolioDetailView.tsx",
    "src/components/pages/AcademyPageView.tsx",
    "src/components/pages/AcademyDetailView.tsx",
    "src/app/[locale]/academy/AcademyClient.tsx",
    "src/components/pages/StartPageView.tsx",
    "src/components/portfolio/PortfolioIntro.tsx",
    "src/components/portfolio/TrustBar.tsx",
    "src/components/portfolio/CaseStudySection.tsx",
    "src/components/academy/Testimonials.tsx",
  ];
  for (const file of pages) {
    const page = read(file);
    assert.match(page, /data-plate/, `${file} marks its sections`);
    assert.doesNotMatch(page, /<section data-hero[^>]*data-plate/, `${file} never plates a hero`);
    assert.doesNotMatch(page, /<section data-plate[^>]*bg-\[#0d1117\]/, `${file} never plates a photograph`);
  }
});

test("no banner sits above the academy hero", () => {
  const page = read("src/components/pages/AcademyPageView.tsx");
  /* The page opens with its hero: no banner, no bar, no card before it. */
  assert.doesNotMatch(page, /<SiteBanner/, "the academy renders no site banner");
  assert.doesNotMatch(page, /activeBanners\(/, "nothing is resolved to sit above the hero");
  const heroIndex = page.indexOf('hero-managed-height');
  assert.ok(heroIndex > 0, "the hero is still the first section");
  assert.ok(page.indexOf("<PagePopups") > heroIndex, "pop-ups stay below the hero, in their sections");
});
