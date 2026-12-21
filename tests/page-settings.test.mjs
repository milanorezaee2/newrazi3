import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync("src/lib/page-settings.ts", "utf8");
const exports = {};
new Function(
  "exports",
  ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText,
)(exports);

const {
  DEFAULT_PAGES,
  ACADEMY_SECTIONS,
  PORTFOLIO_SECTIONS,
  resolvePages,
  heroSlides,
  isSectionVisible,
} = exports;

const read = (file) => fs.readFileSync(file, "utf8");
const academySource = () => [
  "src/app/[locale]/academy/page.tsx",
  "src/lib/academy/page-model.ts",
  "src/components/pages/AcademyPageView.tsx",
].map(read).join("\n");

test("an empty document resolves to the shipped defaults", () => {
  const pages = resolvePages(undefined);
  assert.deepEqual(pages.portfolio.hero.slides, DEFAULT_PAGES.portfolio.hero.slides);
  assert.equal(pages.portfolio.hero.intervalMs, 7000);
  assert.equal(pages.academy.hero.intervalMs, 7500);
  assert.equal(pages.portfolio.hero.scrim, 35);
  assert.equal(pages.academy.hero.scrim, 35);
  assert.equal(pages.portfolio.sections.length, PORTFOLIO_SECTIONS.length);
  assert.equal(pages.academy.sections.length, ACADEMY_SECTIONS.length);
  assert.ok(pages.portfolio.sections.every((section) => section.visible));
});

test("a partial document only overrides what it names", () => {
  const pages = resolvePages({
    portfolio: {
      hero: { slides: [{ id: "x", src: "/images/a.jpg" }], intervalMs: 0, scrim: 30 },
      sections: [{ id: "works", visible: false }],
    },
  });
  assert.equal(pages.portfolio.hero.slides.length, 1);
  assert.equal(pages.portfolio.hero.intervalMs, 0);
  assert.equal(pages.portfolio.hero.scrim, 30);
  assert.equal(isSectionVisible(pages, "portfolio", "works"), false);
  /* Sections missing from the stored list keep their default slot, visible. */
  assert.equal(isSectionVisible(pages, "portfolio", "intro"), true);
  assert.equal(pages.portfolio.sections.length, PORTFOLIO_SECTIONS.length);
  /* The other page is untouched. */
  assert.equal(pages.academy.hero.intervalMs, 7500);
});

test("slide ids stay unique and empty sources are dropped", () => {
  const pages = resolvePages({
    academy: {
      hero: {
        slides: [
          { id: "same", src: "/images/a.jpg" },
          { id: "same", src: "/images/b.jpg" },
          { id: "", src: "   " },
        ],
      },
    },
  });
  const ids = pages.academy.hero.slides.map((slide) => slide.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(pages.academy.hero.slides.length, 2);
});

test("scrim and interval are clamped to sane values", () => {
  const pages = resolvePages({
    portfolio: { hero: { scrim: 500, intervalMs: 999999, slides: [] } },
  });
  assert.equal(pages.portfolio.hero.scrim, 90);
  assert.equal(pages.portfolio.hero.intervalMs, 20000);

  const low = resolvePages({ portfolio: { hero: { scrim: -20, intervalMs: -5, slides: [] } } });
  assert.equal(low.portfolio.hero.scrim, 10);
  assert.equal(low.portfolio.hero.intervalMs, 0);
});

test("an explicitly emptied sequence is respected (static hero)", () => {
  const pages = resolvePages({ portfolio: { hero: { slides: [] } } });
  assert.deepEqual(pages.portfolio.hero.slides, []);
});

test("unknown or duplicated section ids are dropped, order is kept", () => {
  const pages = resolvePages({
    academy: {
      sections: [
        { id: "process", visible: true },
        { id: "nope", visible: true },
        { id: "process", visible: false },
        { id: "catalogue", visible: false },
      ],
    },
  });
  const ids = pages.academy.sections.map((section) => section.id);
  assert.equal(ids[0], "process");
  assert.equal(ids[1], "catalogue");
  assert.equal(ids.filter((id) => id === "process").length, 1);
  assert.equal(ids.includes("nope"), false);
  assert.equal(pages.academy.sections.length, ACADEMY_SECTIONS.length);
});

test("a removed portfolio section stays off the live page and can be restored without losing its settings", () => {
  const pages = resolvePages({
    portfolio: {
      sections: [
        { id: "intro", visible: false, deleted: true, copy: { titleFa: "عنوان ویرایش‌شده" } },
      ],
    },
  });
  const intro = pages.portfolio.sections.find((section) => section.id === "intro");
  assert.equal(intro.deleted, true);
  assert.equal(intro.copy.titleFa, "عنوان ویرایش‌شده");
  assert.equal(isSectionVisible(pages, "portfolio", "intro"), false);
  const restored = { ...intro, deleted: false, visible: true };
  assert.equal(isSectionVisible(resolvePages({ portfolio: { sections: [restored] } }), "portfolio", "intro"), true);
  assert.equal(pages.portfolio.sections.length, PORTFOLIO_SECTIONS.length);
});

test("hero slides localize their captions", () => {
  const pages = resolvePages(undefined);
  const fa = heroSlides(pages, "portfolio", "fa");
  const en = heroSlides(pages, "portfolio", "en");
  assert.equal(fa[0].src, "/images/portfolios/hero-01.jpg");
  assert.ok(fa[0].caption && en[0].caption);
  assert.notEqual(fa[0].caption, en[0].caption);
});

test("both public pages read the panel settings", () => {
  const portfolio = read("src/components/pages/PortfolioPageView.tsx");
  assert.match(portfolio, /resolvePages\(content\.pages\)/);
  assert.match(portfolio, /heroSlides\(pages, "portfolio", locale\)/);
  assert.match(portfolio, /isSectionVisible\(pages, "portfolio", "trust"\)/);

  const academy = academySource();
  assert.match(academy, /resolvePages\(site\.pages\)/);
  assert.match(academy, /heroSlides\(pages, "academy", locale\)/);
  assert.match(academy, /isSectionVisible\(pages, "academy", id\)/);
});

test("the admin panel owns both pages and their hero sequences", () => {
  const manager = read("src/components/admin/PagesManager.tsx");
  assert.match(manager, /const PAGES: \{/, "the two pages are declared once, in the panel rail");
  assert.match(manager, /portfolio/);
  assert.match(manager, /academy/);
  assert.match(manager, /PageHeroManager/);
  /* Section order, visibility and copy now live in the dedicated editor. */
  assert.match(manager, /<PageSectionsEditor/);
  const editor = read("src/components/admin/PageSectionsEditor.tsx");
  /* Order + visibility controls are the editor's «move» and eye toggle. */
  assert.match(editor, /const move = \(id: string, direction/);
  assert.match(editor, /visible: !section.visible/);

  const app = read("src/components/admin/AdminApp.tsx");
  assert.match(app, /id: "pages"/);
  assert.match(app, /<PagesManager/);
  assert.doesNotMatch(app, /id: "portfolioPage"|id: "academyPage"/);
  assert.match(manager, /const \[page, setPage\] = useState<PageKey>/);
  assert.match(manager, /PAGES\.map\(\(entry\)/);
  assert.match(manager, /tabsFor\(entry\.id\)\.map/);
});

test("the media library endpoint is admin-only and cannot escape public/", () => {
  const route = read("src/app/api/admin/media-library/route.ts");
  assert.match(route, /getAdminSession/);
  assert.match(route, /status: 401/);
  assert.match(route, /process\.cwd\(\), "public"/);
  assert.match(route, /IMAGE_EXTENSIONS/);
});

test("storage normalizes pages so a saved document is always complete", () => {
  const store = read("src/lib/data/store.ts");
  assert.match(store, /pages: resolvePages\(normalized\.pages\)/);
});

test("slide paths are validated at the admin boundary", () => {
  const validation = read("src/lib/admin-content-validation.ts");
  assert.match(validation, /pages\.\$\{pageKey\}\.hero\.slides/);
  assert.match(validation, /same-origin image path/);
});

test("legacy hero settings preserve the existing framing and automatic height", () => {
  const pages = resolvePages({ portfolio: { hero: { scrim: 60, intervalMs: 0 } } });
  assert.equal(pages.portfolio.hero.scrim, 60);
  assert.equal(pages.portfolio.hero.intervalMs, 0);
  for (const page of [pages.portfolio, pages.academy]) {
    assert.equal(page.hero.focusX, 50);
    assert.equal(page.hero.focusY, 50);
    assert.equal(page.hero.minHeightMobile, 0);
    assert.equal(page.hero.minHeightDesktop, 0);
    assert.equal(exports.heroHeightStyle(page.hero), undefined);
  }
});

test("hero framing and safe minimum heights survive normalization and are bounded", () => {
  const pages = resolvePages({
    portfolio: { hero: { focusX: 17, focusY: 83, minHeightMobile: 600, minHeightDesktop: 900 } },
    academy: { hero: { focusX: -4, focusY: 500, minHeightMobile: -1, minHeightDesktop: 10000 } },
  });
  assert.deepEqual(
    [pages.portfolio.hero.focusX, pages.portfolio.hero.focusY, pages.portfolio.hero.minHeightMobile, pages.portfolio.hero.minHeightDesktop],
    [17, 83, 600, 900],
  );
  assert.deepEqual(exports.heroHeightStyle(pages.portfolio.hero), {
    "--hero-min-height-mobile": "600px",
    "--hero-min-height-desktop": "900px",
  });
  assert.deepEqual(
    [pages.academy.hero.focusX, pages.academy.hero.focusY, pages.academy.hero.minHeightMobile, pages.academy.hero.minHeightDesktop],
    [0, 100, 0, 2200],
  );
  const roundtrip = resolvePages(JSON.parse(JSON.stringify(pages)));
  assert.deepEqual(roundtrip.portfolio.hero, pages.portfolio.hero);
});

test("both hero renderers use the saved controls and zero disables automatic rotation", () => {
  const portfolio = read("src/components/portfolio/PortfolioHero.tsx");
  const portfolioPage = read("src/components/pages/PortfolioPageView.tsx");
  const academy = academySource();
  const backdrop = read("src/components/ui/CinematicBackdrop.tsx");
  const editor = read("src/components/admin/PageHeroManager.tsx");
  assert.match(portfolioPage, /heroControls=\{pages\.portfolio\.hero\}/);
  assert.match(portfolio, /heroHeightStyle\(heroControls\)/);
  assert.match(portfolio, /focusX=\{heroControls\.focusX\}/);
  assert.match(portfolio, /interval=\{intervalMs \?\? 7000\}/);
  /* The headline is two lines: saving one never deletes the gold line. */
  assert.match(portfolio, /fa \? copy\?\.titleLine1Fa : copy\?\.titleLine1En/);
  assert.match(portfolio, /fa \? copy\?\.titleLine2Fa : copy\?\.titleLine2En/);
  assert.match(academy, /heroHeightStyle\(pages\.academy\.hero\)/);
  assert.match(academy, /focusY=\{pages\.academy\.hero\.focusY\}/);
  assert.match(academy, /interval=\{pages\.academy\.hero\.intervalMs\}/);
  assert.match(backdrop, /interval <= 0/);
  assert.match(backdrop, /objectPosition/);
  assert.match(editor, /minHeightMobile/);
  assert.match(editor, /minHeightDesktop/);
  assert.match(editor, /focusX/);
  assert.match(editor, /focusY/);
});

test("preview films default to none and never break the shipped clip", () => {
  const pages = resolvePages(undefined);
  assert.deepEqual(pages.portfolio.previewFilms, []);
  assert.deepEqual(pages.academy.previewFilms, []);
  assert.equal(exports.activePreviewFilm(pages, "portfolio"), null);
  assert.equal(exports.activePreviewFilm(pages, "academy"), null);
});

test("a page preview film is normalized, ordered and resolved to the first enabled one", () => {
  const pages = resolvePages({
    academy: {
      previewFilms: [
        { id: "off", titleFa: "خاموش", src: "/videos/a.mp4", enabled: false },
        { id: "on", titleFa: "روشن", src: "/videos/b.mp4", enabled: true, poster: "/images/education/e04.jpg", captionFa: "کارگاه" },
      ],
    },
  });
  assert.equal(pages.academy.previewFilms.length, 2);
  assert.equal(pages.academy.previewFilms[0].enabled, false);
  const live = exports.activePreviewFilm(pages, "academy");
  assert.equal(live.id, "on");
  assert.equal(live.src, "/videos/b.mp4");
  assert.equal(live.poster, "/images/education/e04.jpg");
  assert.equal(exports.activePreviewFilm(pages, "portfolio"), null, "the other page is untouched");
});

test("unsafe or empty film sources are dropped instead of being rendered", () => {
  const pages = resolvePages({
    portfolio: {
      previewFilms: [
        { id: "remote", titleFa: "بیرونی", src: "http://example.com/a.mp4" },
        { id: "protocol", titleFa: "پروتکل‌نسبی", src: "//cdn.example.com/a.mp4" },
        { id: "traversal", titleFa: "پیمایش", src: "/videos/../../secret.mp4" },
        { id: "empty", titleFa: "خالی", src: "   " },
        { id: "ok", titleFa: "درست", src: "/videos/academy/preview.mp4" },
        { id: "upload", titleFa: "آپلود", src: "https://media.example.com/film.mp4" },
      ],
    },
  });
  assert.deepEqual(pages.portfolio.previewFilms.map((film) => film.id), ["ok", "upload"]);
});

test("both heroes resolve their film through the same chain and keep a built-in one", () => {
  const academy = academySource();
  assert.match(academy, /resolveHeroFilm\(pages, "academy"/);
  assert.match(academy, /featuredVideo\?\.url \?\? BUILT_IN_PREVIEW/, "the featured lesson is the academy floor");
  assert.match(academy, /const heroVideo = heroFilm\.src/);

  const portfolio = read("src/components/pages/PortfolioPageView.tsx");
  assert.match(portfolio, /resolveHeroFilm\(pages, "portfolio"/);
  assert.match(portfolio, /"\/videos\/academy\/preview\.mp4"/, "the built-in studio film stays the floor");
  assert.match(portfolio, /src: heroFilm\.src/, "the hero frame plays the resolved film");

  /* No page keeps its own private precedence chain any more. */
  assert.doesNotMatch(academy, /activePreviewFilm\(pages/);
  assert.doesNotMatch(portfolio, /activePreviewFilm\(pages/);

  const manager = read("src/components/admin/PagesManager.tsx");
  assert.match(manager, /PagePreviewFilmsEditor/);
  /* The film that plays is editable from both tabs, and both write hero.film. */
  assert.match(manager, /<HeroFilmEditor/);
  assert.match(manager, /liveFilm/);
  assert.match(read("src/components/admin/PageHeroManager.tsx"), /<HeroFilmEditor/);
});

test("every section ships a blueprint and each page renders the ones it lists", async () => {
  const blueprint = await import("../src/lib/page-section-content.ts");
  for (const [page, vocabulary] of [["portfolio", exports.PORTFOLIO_SECTIONS], ["academy", exports.ACADEMY_SECTIONS]]) {
    const entries = blueprint.SECTION_BLUEPRINTS[page];
    assert.deepEqual(
      entries.map((entry) => entry.id),
      vocabulary.map((section) => section.id),
      `${page} sections must be listed in the order the page renders them`,
    );
    for (const entry of entries) {
      assert.ok(entry.noteFa.length > 10, `${page}/${entry.id} explains what it controls`);
      assert.ok(["copy", "copy+list", "toggle"].includes(entry.kind));
      if (entry.kind === "toggle") assert.equal(entry.fields.length, 0, `${entry.id} has no free text`);
      if (entry.kind === "copy+list") assert.ok((entry.items ?? []).length > 0, `${entry.id} ships rows`);
    }
  }
  /* Trust rows are titles only; learn cards carry an icon, title, text and a badge. */
  assert.deepEqual(blueprint.blueprintFor("academy", "trust").rowFields, ["title"]);
  assert.ok(blueprint.blueprintFor("academy", "learn").rowFields.includes("meta"));
});

test("section copy and rows fall back to the shipped defaults and survive a round trip", () => {
  const custom = resolvePages({
    academy: {
      sections: [
        { id: "learn", visible: true, copy: { titleFa: "عنوان تازه", titleEn: "" }, items: [{ id: "r1", titleFa: "ردیف", titleEn: "Row" }] },
        { id: "process", visible: false, items: [] },
      ],
    },
  });

  /* Overridden copy is used; an empty string means "still shipped text". */
  assert.equal(exports.localizedCopy(exports.sectionCopy(custom, "academy", "learn"), "title", "fa", "پیش‌فرض"), "عنوان تازه");
  assert.equal(exports.localizedCopy(exports.sectionCopy(custom, "academy", "learn"), "title", "en", "Default"), "Default");
  assert.equal(exports.localizedCopy(exports.sectionCopy(custom, "academy", "learn"), "eyebrow", "fa", "پیش‌فرض"), "پیش‌فرض");

  /* Admin rows replace the shipped list; an empty list is honoured, not ignored. */
  assert.deepEqual(exports.sectionItems(custom, "academy", "learn", [{ titleFa: "built-in" }]).map((row) => row.id), ["r1"]);
  assert.deepEqual(exports.sectionItems(custom, "academy", "process", [{ titleFa: "built-in" }]), []);
  assert.equal(exports.sectionItems(custom, "academy", "videos", [{ titleFa: "built-in" }]).length, 1);
  assert.equal(custom.academy.sections.find((section) => section.id === "process").visible, false);
});

test("the public pages read section copy and rows from the panel settings", () => {
  const academy = academySource();
  assert.match(academy, /sectionCopy\(pages, "academy", id\)/);
  /* The shipped rows are passed as the fallback, so an empty saved list stays empty. */
  for (const id of ["learn", "process", "trust"]) {
    assert.match(
      academy,
      new RegExp(`sectionItems<PageSectionItem>\\(\\s*pages,\\s*"academy",\\s*"${id}",`),
      `${id} reads its rows from the panel`,
    );
  }
  assert.match(academy, /trustRows\.length > 0/);
  assert.match(academy, /learnRows\.length > 0/);
  assert.match(academy, /processRows\.length > 0/);
  /* The hard-coded cards only seed the fallback; rendering goes through the rows. */
  assert.match(academy, /\{learnRows\.map/);
  assert.match(academy, /\{processRows\.map/);
  assert.match(academy, /\{trustRows\.map/);

  const portfolio = read("src/components/pages/PortfolioPageView.tsx");
  assert.match(portfolio, /sectionCopy\(pages, "portfolio", id\)/);
  assert.match(portfolio, /localizedCopy\(copy\("works"\)/);
  assert.match(portfolio, /copy=\{copy\("intro"\)\}/);
  assert.match(portfolio, /copy=\{copy\("collaboration"\)\}/);

  const intro = read("src/components/portfolio/PortfolioIntro.tsx");
  assert.match(intro, /localizedCopy\(copy, "title", locale, t\(p\.name, locale\)\)/);
  /* The founder's portrait, stats and bio stay CMS-profile-driven with the shipped profile as fallback. */
  assert.match(intro, /DEFAULT_PORTFOLIO_PROFILE/);
  assert.match(portfolio, /profile=\{portfolioProfile\}/);
});

test("portfolio and academy tabs share one page manager while retaining their original editors", () => {
  const manager = read("src/components/admin/PagesManager.tsx");
  const app = read("src/components/admin/AdminApp.tsx");
  const nav = read("src/components/admin/MobileAdminNav.tsx");

  assert.match(manager, /const PAGES: \{/);
  assert.match(manager, /const \[page, setPage\] = useState<PageKey>/);
  assert.match(manager, /tabsFor\(entry\.id\)\.map/);
  assert.match(manager, /onClick=\{\(\) => open\(entry\.id, item\.id\)\}/);
  assert.match(manager, /id: "style"|label: "ظاهر و مدرس"/);
  assert.match(manager, /id: "books"|label: "کتاب‌ها"/);
  assert.match(manager, /tab === "hero" &&/);
  assert.match(manager, /tab === "films" &&/);
  assert.match(manager, /tab === "sections" &&/);
  assert.match(manager, /<PortfolioHeroManager/);
  assert.match(manager, /<PagePreviewFilmsEditor/);
  assert.match(manager, /<PortfolioEditorialManager/);

  assert.match(app, /id: "pages"/);
  assert.match(app, /section === "pages"/);
  assert.match(app, /<PagesManager/);
  assert.doesNotMatch(app, /id: "portfolioPage"|id: "academyPage"/);
  assert.match(nav, /id: "education", label: "آکادمی"/);
  assert.match(nav, /id: "portfolios", label: "پورتفولیو"/);
  assert.doesNotMatch(nav, /portfolioPage|academyPage/);
});

test("the pages editor exposes every section with its visibility, order and content", () => {
  const editor = read("src/components/admin/PageSectionsEditor.tsx");
  assert.match(editor, /SECTION_LABELS\[page\]/);
  assert.match(editor, /blueprintFor\(page, section\.id\)/);
  assert.match(editor, /<CopyFields/);
  assert.match(editor, /<ItemFields/);
  assert.match(editor, /onAdd|addItem/);
  assert.match(editor, /onRemove/);
  assert.match(editor, /copy: undefined, items: undefined/);
  assert.doesNotMatch(editor, /حذف سکشن|افزودن دوبارهٔ سکشن حذف‌شده/);

  const portfolioPage = read("src/components/pages/PortfolioPageView.tsx");
  assert.match(portfolioPage, /!section\.deleted/);
  assert.doesNotMatch(portfolioPage, /customSection/);

  const manager = read("src/components/admin/PagesManager.tsx");
  const editorial = read("src/components/admin/PortfolioEditorialManager.tsx");
  assert.match(manager, /<PortfolioExactPreview \/>/);
  assert.match(editorial, /sourceCounts/);
  assert.match(editorial, /"portfolios"/);
  assert.match(editorial, /"education"/);
  assert.match(editorial, /"contact"/);
  assert.match(manager, /<PageSectionsEditor/);
  assert.match(manager, /writeSections/);
});

test("hero film: panel choice wins, library film is second, built-in is always the floor", () => {
  const floor = { src: "/videos/academy/preview.mp4", poster: "/images/portfolios/pf-process.jpg" };

  /* Nothing configured → the page's own film, so the frame is never empty. */
  const empty = resolvePages(undefined);
  const a = exports.resolveHeroFilm(empty, "portfolio", floor);
  assert.equal(a.src, floor.src);
  assert.equal(a.poster, floor.poster);
  assert.equal(a.source, "built-in");

  /* A library film beats the floor… */
  const withLibrary = resolvePages({
    portfolio: { previewFilms: [{ id: "f1", titleFa: "کتابخانه", src: "/videos/lib.mp4", poster: "/images/lib.jpg" }] },
  });
  const b = exports.resolveHeroFilm(withLibrary, "portfolio", floor);
  assert.equal(b.src, "/videos/lib.mp4");
  assert.equal(b.poster, "/images/lib.jpg");
  assert.equal(b.source, "panel");

  /* …and the hero's own film beats both, keeping the floor's poster when none is set. */
  const withHeroFilm = resolvePages({
    portfolio: {
      hero: { film: { src: "/videos/hero.mp4" } },
      previewFilms: [{ id: "f1", titleFa: "کتابخانه", src: "/videos/lib.mp4" }],
    },
  });
  const c = exports.resolveHeroFilm(withHeroFilm, "portfolio", floor);
  assert.equal(c.src, "/videos/hero.mp4");
  assert.equal(c.poster, floor.poster);
  assert.equal(c.source, "panel");

  /* Unsafe and empty hero sources are dropped, falling back to the floor. */
  const unsafe = resolvePages({ academy: { hero: { film: { src: "http://evil.example/x.mp4" } } } });
  assert.equal(exports.resolveHeroFilm(unsafe, "academy", floor).src, floor.src);
  const blank = resolvePages({ academy: { hero: { film: { src: "   " } } } });
  assert.equal(exports.resolveHeroFilm(blank, "academy", floor).src, floor.src);

  /* The academy floor can be the featured lesson, and that label survives. */
  const lesson = exports.resolveHeroFilm(empty, "academy", { src: "/api/media/lesson.mp4", poster: "/images/education/e04.jpg", source: "lesson" });
  assert.equal(lesson.source, "lesson");
});

test("the hero film survives a save/load round trip and does not disturb older documents", () => {
  const saved = exports.resolvePages({
    academy: { hero: { film: { src: "/videos/hero.mp4", poster: "/images/poster.jpg" } } },
  });
  assert.deepEqual(saved.academy.hero.film, { src: "/videos/hero.mp4", poster: "/images/poster.jpg" });
  /* An empty poster is simply absent — never an empty string on the page. */
  const noPoster = exports.resolvePages({ academy: { hero: { film: { src: "/videos/x.mp4", poster: "  " } } } });
  assert.deepEqual(noPoster.academy.hero.film, { src: "/videos/x.mp4" });
  /* A document written before hero films existed keeps an undefined film. */
  assert.equal(exports.resolvePages({ portfolio: { hero: {} } }).portfolio.hero.film, undefined);
});

test("misleading controls are gone: one text editor, honest fields, guarded toggles", () => {
  const style = read("src/components/admin/PortfolioHeroManager.tsx");
  const hero = read("src/components/admin/PageHeroManager.tsx");
  const sections = read("src/components/admin/PageSectionsEditor.tsx");
  const content = read("src/lib/page-section-content.ts");

  /* «ظاهر و مدرس» no longer edits the hero copy — only the hero tab does. */
  assert.doesNotMatch(style, /label: "محتوای متنی"/);
  assert.doesNotMatch(style, /settings\.titleLine1Fa/);
  assert.match(hero, /page === "portfolio" \? \([\s\S]*?<Field label="تیتر — خط دوم سبزآبی">/);

  /* The curriculum section only owns its eyebrow; the course keeps its name. */
  const curriculum = content.slice(content.indexOf('id: "curriculum"'), content.indexOf('id: "videos"'));
  assert.match(curriculum, /fields: \["eyebrow"\]/);
  const academy = academySource();
  assert.match(academy, /titleFa: t\(featured\.title, "fa"\)/);
  assert.match(academy, /titleEn: t\(featured\.title, "en"\)/);
  assert.doesNotMatch(academy, /localizedCopy\(copy\("curriculum"\), "title"/);

  /* Hiding the catalogue asks first, and shows how many cards it hides. */
  assert.match(content, /dangerousOff:/);
  assert.match(sections, /if \(section\.visible && blueprint\.dangerousOff && !confirm\(blueprint\.dangerousOff\)\) return;/);
  assert.match(sections, /liveCards/);

  /* Toggle-only rows are not expandable; the dead explanation is gone. */
  assert.match(sections, /const expandable = blueprint\.kind !== "toggle"/);
  assert.match(sections, /disabled=\{!expandable\}/);
  assert.doesNotMatch(sections, /این بخش متن آزاد ندارد/);

  /* One customisation signal: the per-field badge; the row badge and the
     third summary count are gone. */
  assert.doesNotMatch(sections, /سفارشی‌شده/);
  assert.doesNotMatch(sections, /بخش با متن سفارشی/);

  /* Portfolio frames show no captions on the page, so the panel stops asking. */
  assert.match(hero, /page === "academy" && \(\s*<div className="mt-1\.5">/);
});

test("hero headline lines are stored separately and the gold line survives", () => {
  const pages = exports.resolvePages({
    portfolio: { hero: { titleFa: "خط اول", titleLine2Fa: "خط طلایی" } },
  });
  assert.equal(pages.portfolio.hero.titleFa, "خط اول");
  assert.equal(pages.portfolio.hero.titleLine2Fa, "خط طلایی");
  /* Saving only line one keeps line two — the old bug dropped it on the page. */
  const afterLineOne = exports.resolvePages({ portfolio: { hero: { titleFa: "فقط خط اول" } } });
  assert.equal(afterLineOne.portfolio.hero.titleLine2Fa, undefined, "absent, so the page's default gold line renders");
  const portfolio = read("src/components/portfolio/PortfolioHero.tsx");
  assert.match(portfolio, /const titleLine2 = .*copy\?\.titleLine2Fa.*\|\| .*cfg\.titleLine2Fa/);
});

test("the admin panel is a Persian-only workspace with no URL boxes to type into", () => {
  const admin = ["AcademyManager", "AdminApp", "BannersManager", "HeroFilmEditor", "PageHeroManager", "PagePreviewFilmsEditor", "PageSectionsEditor", "PortfoliosManager", "TestimonialsEditor"];
  for (const file of admin) {
    const source = read(`src/components/admin/${file}.tsx`);
    /* No English-language input label or English placeholder survives. */
    assert.doesNotMatch(source, /\(انگلیسی\)|\(English\)|English…|English caption|placeholder="English"/, `${file} has no English input`);
  }
  /* The shared bilingual widgets now render the Persian half only. */
  for (const file of ["AcademyManager", "PortfoliosManager", "AdminApp"]) {
    const source = read(`src/components/admin/${file}.tsx`);
    const block = source.slice(source.indexOf("function LocalizedField("));
    assert.match(block.slice(0, 900), /dir="rtl"/, `${file} keeps the Persian field`);
    assert.doesNotMatch(block.slice(0, 900), /dir="ltr"/, `${file} drops the English field`);
  }

  /* Media is chosen, never typed: every image/video box has an uploader and the
     raw path inputs are gone. */
  const portfolios = read("src/components/admin/PortfoliosManager.tsx");
  assert.doesNotMatch(portfolios, /تصویر کاور \(آدرس URL\)/);
  assert.doesNotMatch(portfolios, /گالری \(هر آدرس در یک خط\)/);
  assert.doesNotMatch(portfolios, /تصویر دسته‌بندی \(آدرس فایل یا URL\)/);
  assert.match(portfolios, /MediaUploadControl[\s\S]{0,80}multiple/, "gallery uploads several files");
  const academy = read("src/components/admin/AcademyManager.tsx");
  assert.doesNotMatch(academy, /تصویر شاخص \(URL\)/);
  assert.match(academy, /MediaUploadControl[\s\S]{0,60}onUploaded=\{\(image\) => set\("image", image\)\}/);
  const hero = read("src/components/admin/PageHeroManager.tsx");
  assert.doesNotMatch(hero, /updateSlide\(index, \{ src: event\.target\.value \}\)/);
  const film = read("src/components/admin/HeroFilmEditor.tsx");
  assert.doesNotMatch(film, /onChange\(\{ src: event\.target\.value \}\)/);
  assert.doesNotMatch(film, /onChange\(\{ poster: event\.target\.value \}\)/);

  /* The course has one price; the English page reads the same number. */
  assert.doesNotMatch(academy, /قیمت دوره \(USD\)/);
});
