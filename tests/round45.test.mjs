import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

/**
 * Round 45 — the four additions, pinned where they are decided.
 *
 * The pure rules live in `src/lib/page-settings.ts` and `src/lib/banners.ts`;
 * this file transpiles them and checks the promises the panel makes. The file
 * routes and the sidebar are checked by reading the source, since what matters
 * there is that the same guard is used on both sides.
 */
function load(path, externals = {}) {
  const source = fs.readFileSync(path, "utf8");
  const exported = {};
  new Function(
    "exports",
    "require",
    ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
  )(exported, (id) => externals[id]);
  return exported;
}

const read = (path) => fs.readFileSync(path, "utf8");
const academySource = () => [
  "src/app/[locale]/academy/page.tsx",
  "src/lib/academy/page-model.ts",
  "src/components/pages/AcademyPageView.tsx",
].map(read).join("\n");

const pages = load("src/lib/page-settings.ts", { "@/lib/types": {}, react: {} });
const banners = load("src/lib/banners.ts", { "./types": {}, "./i18n/types": {} });

test("a hero button accepts an anchor, a local path or https — nothing else", () => {
  const { isSafeHeroHref } = pages;
  for (const good of ["#courses", "#works", "/academy", "/academy/pattern-design-foundations", "https://example.com/x"]) {
    assert.equal(isSafeHeroHref(good), true, good);
  }
  for (const bad of ["", "#", "//evil.example", "javascript:alert(1)", "data:text/html,x", "/../secret"]) {
    assert.equal(isSafeHeroHref(bad), false, bad);
  }
});

test("hero copy, the halo switch and both buttons survive a round trip", () => {
  const { resolvePages } = pages;
  const resolved = resolvePages({
    academy: {
      hero: {
        titleFa: "تیتر تازه",
        glow: false,
        primaryCta: { labelFa: "تماشای دوره‌ها", href: "#courses" },
        secondaryCta: { labelFa: "همهٔ کتاب‌ها", href: "/academy" },
      },
    },
  });
  assert.equal(resolved.academy.hero.titleFa, "تیتر تازه");
  assert.equal(resolved.academy.hero.glow, false);
  assert.deepEqual(resolved.academy.hero.primaryCta, { labelFa: "تماشای دوره‌ها", href: "#courses" });
  assert.deepEqual(resolved.academy.hero.secondaryCta, { labelFa: "همهٔ کتاب‌ها", href: "/academy" });

  /* No switch saved = the shipped halo stays on; no copy = the shipped copy. */
  const shipped = resolvePages({});
  assert.equal(shipped.academy.hero.glow, undefined);
  assert.equal(shipped.portfolio.hero.titleFa, undefined);
  assert.deepEqual(shipped.portfolio.hero.primaryCta, {});

  /* An unsafe target is dropped instead of rendered. */
  const unsafe = resolvePages({ portfolio: { hero: { primaryCta: { href: "javascript:alert(1)" } } } });
  assert.equal(unsafe.portfolio.hero.primaryCta.href, undefined);
});

test("the heroes honour the halo switch, and the gallery cover carries its one-line title", () => {
  const academy = academySource();
  assert.match(academy, /heroGlow/);
  assert.match(academy, /primaryCta\.label/);
  assert.match(academy, /secondaryCta\.href/);

  /* The gallery plate is headline-only by design: no CTA copy is rendered. */
  const portfolio = read("src/components/portfolio/PortfolioHero.tsx");
  assert.match(portfolio, /copy\?\.glow !== false/);
  assert.match(portfolio, /copy\?\.titleLine1Fa/);
  assert.match(portfolio, /copy\?\.titleLine2Fa/);
  assert.doesNotMatch(portfolio, /copy\?\.(?:primary|secondary)/);

  const editor = read("src/components/admin/PageHeroManager.tsx");
  assert.match(editor, /هالهٔ نور پشت تیتر/);
  assert.match(editor, /primaryCta/);
  assert.match(editor, /secondaryCta/);
});

test("the hero headline has an entrance effect the panel can pick", () => {
  assert.deepEqual(pages.HERO_TEXT_EFFECTS.map((entry) => entry.id), ["fade", "rise", "blur", "slide", "reveal", "none"]);
  /* Absent keeps the shipped look; a saved choice survives; nonsense is dropped. */
  assert.equal(pages.resolvePages({}).academy.hero.textEffect, undefined);
  assert.equal(pages.resolvePages({ academy: { hero: { textEffect: "reveal" } } }).academy.hero.textEffect, "reveal");
  assert.equal(pages.resolvePages({ academy: { hero: { textEffect: "explode" } } }).academy.hero.textEffect, undefined);
  /* Both heroes render it through the one helper. */
  assert.match(academySource(), /heroTextEffect\(pages\.academy\.hero\.textEffect\)/);
  assert.match(read("src/components/portfolio/PortfolioHero.tsx"), /heroTextEffect\(copy\?\.effect\)/);
  assert.match(read("src/components/admin/PageHeroManager.tsx"), /HERO_TEXT_EFFECTS\.map/);
});

test("the category is optional free text, not a required dropdown", () => {
  const manager = read("src/components/admin/AcademyManager.tsx");
  /* The save path no longer refuses an unnamed category. */
  assert.doesNotMatch(manager, /برای ذخیره، دسته‌بندی را بنویسید/);
});

test("ten social slots, each switched on with its own link", () => {
  const contact = load("src/lib/contact.ts", { "@/lib/types": {} });
  assert.equal(contact.SOCIAL_NETWORKS.length, 10);
  assert.deepEqual(
    contact.SOCIAL_NETWORKS.map((entry) => entry.network),
    ["whatsapp", "telegram", "instagram", "youtube", "linkedin", "facebook", "pinterest", "x", "aparat", "website"],
  );

  /* Nothing is published until a link exists, and a handle becomes a real URL. */
  const blank = contact.DEFAULT_SOCIALS[2];
  assert.equal(contact.isSocialLive(blank), false);
  const live = contact.socialHref({ ...blank, value: "rosie.atelier", enabled: true });
  assert.equal(live, "https://instagram.com/rosie.atelier");
  assert.equal(contact.isSocialLive({ ...blank, value: "", enabled: true }), false);

  /* A saved document keeps its own rows; the panel still gets all ten back. */
  const resolved = contact.resolveSocials({ socials: [{ network: "youtube", value: "@r", enabled: true, order: 0 }] });
  assert.equal(resolved.length, 10);
  assert.equal(resolved[0].network, "youtube");
  assert.equal(resolved[0].enabled, true);

  /* The panel draws ten switches, the glass strip and the footer read the same list. */
  const manager = read("src/components/admin/SocialMediaManager.tsx");
  assert.match(manager, /resolveSocials\(contact\)/);
  assert.match(manager, /SOCIAL_NETWORKS\.find/);
  assert.match(manager, /از ۱۰ فعال/);
  const bar = read("src/components/contact/SocialBar.tsx");
  assert.match(bar, /resolveSocials\(contact\)\.filter\(isSocialLive\)/);
  assert.match(bar, /socialHref\(row\)/);
  const footer = read("src/components/layout/Footer.tsx");
  assert.doesNotMatch(footer, /NEXT_PUBLIC_INSTAGRAM_URL/, "no hard-coded social links");
  assert.match(footer, /resolveSocials\(contact\)/);
});

test("the category is typed, not picked from a dropdown", () => {
  const manager = read("src/components/admin/AcademyManager.tsx");
  /* The only category control is a free-text input with a suggestion list. */
  assert.match(manager, /academy-category-suggestions/);
  assert.match(manager, /set\("categoryLabel"/);
  assert.doesNotMatch(manager, /<Select value=\{form\.categoryId\}/);

  /* A typed heading reaches the page as a real category. */
  const enrich = read("src/lib/data/enrich.ts");
  assert.match(enrich, /typedCategory\(e\) \?\? categoryOf/);

  /* …and the sidebar strip and the filter both know its key. */
  assert.match(academySource(), /typedCategories/);
  assert.match(read("src/app/[locale]/academy/AcademyClient.tsx"), /custom:\$\{item\.slug\}/);

  const types = read("src/lib/types.ts");
  assert.match(types, /categoryLabel\?: Localized;/);
});

test("the animated frames exist and every one carries a motif layer", () => {
  const ids = banners.POPUP_TEMPLATES.map((entry) => entry.id);
  for (const id of ["petal", "starfall", "sunrise", "confetti", "dandelion"]) {
    assert.ok(ids.includes(id), `template ${id}`);
    assert.ok(banners.isAnimatedTemplate(id));
    assert.ok(banners.TEMPLATE_MOTIF[id], `default motif for ${id}`);
    assert.ok(banners.TEMPLATE_DIRECTION[id], `default direction for ${id}`);
  }
  assert.equal(banners.isAnimatedTemplate("poster"), false);

  /* Four travel directions, both arrangements, six motifs. */
  assert.deepEqual(banners.POPUP_DIRECTIONS.map((entry) => entry.id), ["ltr", "rtl", "down", "up"]);
  assert.ok(banners.POPUP_MOTIFS.length >= 6);

  /* The record normalises what the panel writes and refuses nonsense. */
  const saved = banners.normalizeBanner({
    id: "b1",
    title: { fa: "ت", en: "t" },
    text: { fa: "م", en: "m" },
    href: "/academy",
    enabled: true,
    placement: "academy",
    layout: "modal",
    template: "starfall",
    ornament: { motif: "star", direction: "rtl", spread: "group", density: 99, speed: 0 },
  });
  assert.equal(saved.ornament.motif, "star");
  assert.equal(saved.ornament.direction, "rtl");
  assert.equal(saved.ornament.spread, "group");
  assert.equal(saved.ornament.density, 24, "density is bounded");
  /* A missing speed falls back to the calm default, never to "no motion". */
  assert.equal(saved.ornament.speed, 6);

  /* The renderer draws them and the panel edits them. */
  const frame = read("src/components/site/PopupFrame.tsx");
  assert.match(frame, /<PopupOrnaments/);
  assert.match(frame, /frame === "petal"/);
  const manager = read("src/components/admin/BannersManager.tsx");
  assert.match(manager, /POPUP_MOTIFS\.map/);
  assert.match(manager, /POPUP_DIRECTIONS\.map/);
  assert.match(manager, /دسته‌ای/);
});

test("the library keeps a book's file behind one access check", () => {
  const access = read("src/lib/academy/library-access.ts");
  const download = read("src/app/api/academy/library/[slug]/file/route.ts");
  const status = read("src/app/api/academy/library/route.ts");

  assert.match(access, /isFreeBook/);
  assert.match(access, /accessGranted === true/);
  /* Both routes ask the same question, and the file is never public. */
  assert.match(status, /resolveBookAccess/);
  assert.match(download, /resolveBookAccess/);
  assert.match(download, /payment_required/);
  assert.match(download, /sign_in_required/);
  assert.doesNotMatch(download, /\.storageKey\b.*href/);

  const library = read("src/lib/academy/library.ts");
  /* A real file signature is required, and the key is namespaced private. */
  assert.match(library, /private\/library\//);
  assert.match(library, /matchesSignature/);
  for (const ext of ["pdf", "doc", "docx", "odt", "rtf", "epub", "txt"]) {
    assert.ok(library.includes(`ext: "${ext}"`), `${ext} is supported`);
  }

  /* The page ships the shelf without storage keys, and the panel owns it. */
  assert.match(academySource(), /site\.library/);
  assert.match(read("src/components/academy/LibrarySidebar.tsx"), /api\/academy\/library/);
  const manager = read("src/components/admin/LibraryManager.tsx");
  assert.match(manager, /api\/admin\/library/);
  assert.match(manager, /قیمت \(تومان\) — خالی = رایگان/);
  assert.match(read("src/components/admin/PagesManager.tsx"), /LibraryManager/);
  assert.match(read("src/components/admin/AdminApp.tsx"), /<PagesManager[\s\S]{0,240}save=\{save\}/, "the panel hands its save to the pages workspace");

  /* The admin upload route refuses an unsigned-in caller and a fake file. */
  const upload = read("src/app/api/admin/library/route.ts");
  assert.match(upload, /getAdminSession/);
  assert.match(upload, /invalid_file_data/);
});
