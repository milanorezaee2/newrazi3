import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

/**
 * The banner engine is pure logic, so it is transpiled and exercised directly.
 * Every rule that decides whether a banner is visible lives there; the tests
 * pin the rules the panel promises.
 */
const source = fs.readFileSync("src/lib/banners.ts", "utf8");
const exports = {};
new Function(
  "exports",
  "require",
  ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText,
)(exports, (id) => (id === "./types" || id === "./i18n/types" ? {} : undefined));

const {
  normalizeBanner,
  normalizeBanners,
  normalizePopup,
  bannerState,
  activeBanners,
  bannerCtaHref,
  bannerCtaLabel,
  toDateInput,
  bannerTab,
  isBar,
  activeBar,
  barStyle,
  popupSettings,
  popupsForPage,
  pageKeyFor,
  pagesServePath,
  floatingPopupFor,
  inlinePopupsFor,
  normalizeEvent,
  popupTemplate,
  eventWhen,
  eventDuration,
  eventSeats,
  eventCountdown,
  eventPreset,
} = exports;

const read = (file) => fs.readFileSync(file, "utf8");

const base = {
  id: "b1",
  title: { fa: "عنوان", en: "Title" },
  text: { fa: "متن", en: "Text" },
  href: "/academy",
  enabled: true,
  placement: "top",
  status: "published",
};

test("a legacy record is upgraded: shop becomes top, enabled becomes a status", () => {
  const legacy = normalizeBanner({ id: "old", title: { fa: "ا", en: "A" }, text: { fa: "ت", en: "T" }, href: "/shop", enabled: true, placement: "shop" });
  assert.equal(legacy.placement, "top", "the retired storefront placement never survives");
  assert.equal(legacy.status, "published");
  const disabled = normalizeBanner({ ...base, enabled: false, status: undefined });
  assert.equal(disabled.status, "paused");
});

test("an invalid date never hides a banner forever", () => {
  const broken = normalizeBanner({ ...base, startsAt: "not-a-date", expiresAt: "??" });
  assert.equal(broken.startsAt, undefined);
  assert.equal(broken.expiresAt, undefined);
  assert.equal(bannerState(broken), "published");
});

test("the schedule decides the state, not the status alone", () => {
  const now = Date.parse("2026-06-10T12:00:00Z");
  assert.equal(bannerState({ ...base, startsAt: "2026-06-01T00:00:00Z" }, now), "published");
  assert.equal(bannerState({ ...base, startsAt: "2026-06-20T00:00:00Z" }, now), "scheduled");
  assert.equal(bannerState({ ...base, expiresAt: "2026-06-01T00:00:00Z" }, now), "expired");
  assert.equal(bannerState({ ...base, status: "paused" }, now), "paused");
  assert.equal(bannerState({ ...base, status: "draft" }, now), "draft");
  assert.equal(bannerState({ ...base, status: "archived" }, now), "archived");
  /* A banner added to the schedule becomes live without a second click. */
  assert.equal(bannerState({ ...base, status: "scheduled", startsAt: "2026-06-01T00:00:00Z" }, now), "published");
});

test("placements only serve their own surface", () => {
  const now = Date.parse("2026-06-10T12:00:00Z");
  const live = (placement, surface) =>
    activeBanners([{ ...base, placement }], surface, { now, limit: 10 }).length;
  assert.equal(live("signup", { scope: "page", path: "/signup" }), 1);
  assert.equal(live("signup", { scope: "page", path: "/academy" }), 0);
  assert.equal(live("academy", { scope: "page", path: "/academy" }), 1);
  assert.equal(live("course", { scope: "course" }), 1);
  assert.equal(live("course", { scope: "page", path: "/academy" }), 0);
  /* Site-wide placements belong to the layout's surface alone, so a page keeps
     its single slot for its own banner. */
  assert.equal(live("top", { scope: "all" }), 1);
  assert.equal(live("footer", { scope: "all" }), 1);
  assert.equal(live("top", { scope: "page", path: "/portfolio" }), 0);
  assert.equal(live("footer", { scope: "page", path: "/portfolio" }), 0);
  assert.equal(live("top", { scope: "course" }), 0);
});

test("only published banners, richest first, capped per surface", () => {
  const now = Date.parse("2026-06-10T12:00:00Z");
  const banners = [
    { ...base, id: "low", priority: 1 },
    { ...base, id: "high", priority: 9 },
    { ...base, id: "scheduled", priority: 99, startsAt: "2027-01-01T00:00:00Z" },
    { ...base, id: "draft", status: "draft" },
  ];
  const shown = activeBanners(banners, { scope: "all" }, { now, limit: 1 });
  assert.deepEqual(shown.map((banner) => banner.id), ["high"]);
  const all = activeBanners(banners, { scope: "all" }, { now, limit: 10 });
  assert.deepEqual(all.map((banner) => banner.id), ["high", "low"]);
});

test("a sign-up call to action works without the admin writing a link", () => {
  const signup = normalizeBanner({ ...base, href: "", cta: { kind: "signup" } });
  assert.equal(bannerCtaHref(signup), "/signup");
  /* A stale record-level href must not hijack the sign-up button. */
  const stale = normalizeBanner({ ...base, href: "/academy", cta: { kind: "signup" } });
  assert.equal(bannerCtaHref(stale), "/signup");
  assert.equal(bannerCtaLabel(signup).fa, "ثبت‌نام رایگان");
  const custom = normalizeBanner({ ...base, cta: { kind: "signup", label: { fa: "بپیوندید", en: "Join" } } });
  assert.equal(bannerCtaLabel(custom).fa, "بپیوندید");
  /* No CTA means no button, and the card itself carries the link. */
  assert.equal(bannerCtaLabel(normalizeBanner({ ...base, cta: { kind: "none" } })).fa, "");
});

test("date helpers round-trip through the admin input", () => {
  const iso = "2026-07-01T09:30:00.000Z";
  const input = toDateInput(iso);
  assert.match(input, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  const back = exports.normalizeBannerDate(input);
  assert.ok(back && Math.abs(Date.parse(back) - Date.parse(iso)) < 60_000);
  assert.equal(toDateInput(undefined), "");
});

test("the bar is one record, and only a published bar goes live", () => {
  const now = Date.parse("2026-06-10T12:00:00Z");
  const low = { ...base, id: "bar-low", layout: "bar", priority: 1 };
  const high = { ...base, id: "bar-high", layout: "bar", priority: 9 };
  const dialog = { ...base, id: "pop", layout: "modal", priority: 99 };
  assert.equal(activeBar([low, high, dialog], now).id, "bar-high", "highest priority bar wins");
  assert.equal(activeBar([{ ...high, status: "draft" }], now), undefined, "a draft never shows");
  assert.equal(activeBar([{ ...high, startsAt: "2027-01-01T00:00:00Z" }], now), undefined, "a future date stays down");
  assert.equal(activeBar([dialog], now), undefined, "a pop-up is not the bar");
  assert.equal(isBar(dialog), false);
  assert.equal(isBar({ ...base, placement: "footer" }), false, "the bar lives at the top");
});

test("legacy campaign records stay intact but are suppressed from every public banner surface", () => {
  const webinarBar = { ...base, id: "banner-webinar", layout: "bar", placement: "top" };
  const portfolioCard = { ...base, id: "banner-portfolio-campaign", layout: "card", placement: "home" };
  const unrelatedBar = { ...base, id: "new-bar", layout: "bar", placement: "top" };
  const unrelatedCard = { ...base, id: "new-card", layout: "card", placement: "home" };
  const retainedRecords = structuredClone([webinarBar, portfolioCard]);

  assert.equal(activeBar([webinarBar], Date.now()), undefined);
  assert.deepEqual(activeBanners([portfolioCard], { scope: "page", path: "/portfolio" }), []);
  assert.deepEqual(popupsForPage([
    { ...webinarBar, layout: "modal", popup: { page: "any" } },
  ], "portfolio"), []);

  assert.equal(activeBar([webinarBar, unrelatedBar], Date.now()).id, "new-bar");
  assert.deepEqual(activeBanners([portfolioCard, unrelatedCard], { scope: "page", path: "/portfolio" }).map((banner) => banner.id), ["new-card"]);
  assert.deepEqual([webinarBar, portfolioCard], retainedRecords, "suppression must not mutate stored content");
});

test("the bar carries its own behaviour: motion, entrance, audience, dismissal", () => {
  const style = barStyle({ ...base, layout: "bar", bar: { motion: "marquee", audience: "en", dismissible: false, entrance: "fade" } });
  assert.equal(style.motion, "marquee");
  assert.equal(style.entrance, "fade");
  assert.equal(style.audience, "en");
  assert.equal(style.dismissible, false);
  /* Defaults are real: a record with no settings is static, visible, closable. */
  const plain = barStyle(base);
  assert.equal(plain.motion, "static");
  assert.equal(plain.entrance, "slide");
  assert.equal(plain.audience, "all");
  assert.equal(plain.dismissible, true);

  /* The shipped bar renders every motion it offers. */
  const site = read("src/components/site/SiteBar.tsx");
  assert.match(site, /style\.motion === "marquee"/);
  assert.match(site, /style\.motion === "countdown"/);
  assert.match(site, /barStyle\(banner\)/);
  assert.match(site, /rosie:bar-closed:/, "dismissal is remembered");
  assert.match(site, /setInterval/, "the countdown ticks");
  /* One bar, mounted once in the layout, above the header. */
  const layout = read("src/app/[locale]/layout.tsx");
  assert.match(layout, /activeBar\(site\.banners\)/);
  assert.match(layout, /<SiteBarGate /, "the layout mounts the gated bar");
  assert.doesNotMatch(layout, /SiteContentBanner/);
});

test("the bar sits above the header without covering it", () => {
  const bar = read("src/components/site/SiteBar.tsx");
  /* The bar is in the flow and publishes its own height. */
  assert.match(bar, /--announce-h/, "the bar reports its height");
  assert.match(bar, /ResizeObserver/, "and keeps reporting it when it wraps");
  assert.match(bar, /measure\?: boolean/, "the panel preview can opt out");

  const layout = read("src/app/[locale]/layout.tsx");
  const barAt = layout.indexOf("<SiteBarGate ");
  const headerAt = layout.indexOf("<Header ");
  assert.ok(barAt > 0 && headerAt > barAt, "the bar renders before the header");

  /* The header is offset by exactly that height, so the two never overlap. */
  const header = read("src/components/layout/Header.tsx");
  assert.match(header, /top: scrolled \|\| mobile \? 0 : "var\(--announce-h, 0px\)"/);

  /* A fallback height exists before the first measurement. */
  assert.match(read("src/app/globals.css"), /html:has\(\.announce-bar\)/);

  /* The strip is one compact line: no stacked eyebrow block, small padding. */
  assert.doesNotMatch(bar, /py-2\b/, "a 2xl row makes the strip look like a second header");
  assert.match(bar, /leading-\[1\.45\]/);
});

test("a pop-up can sit on any page, in any section, in any corner", () => {
  const popup = { ...base, id: "p1", layout: "modal", popup: { mode: "inline", page: "academy", section: "curriculum", corner: "start" } };
  const settings = popupSettings(popup);
  assert.equal(settings.mode, "inline");
  assert.equal(settings.page, "academy");
  assert.equal(settings.section, "curriculum");
  assert.equal(settings.corner, "start");

  assert.deepEqual(popupsForPage([popup], "academy").map((b) => b.id), ["p1"]);
  assert.deepEqual(popupsForPage([popup], "portfolio"), [], "a page-scoped pop-up stays on its page");
  assert.deepEqual(inlinePopupsFor([popup], "academy", "curriculum").map((b) => b.id), ["p1"]);
  assert.deepEqual(inlinePopupsFor([popup], "academy", "hero"), [], "an inline panel only opens in its section");

  /* `any` means everywhere, and a floating panel is page-level by definition. */
  const everywhere = { ...base, id: "p2", layout: "modal", popup: { mode: "floating", page: "any" } };
  assert.deepEqual(popupsForPage([everywhere], "login").map((b) => b.id), ["p2"]);
  assert.equal(floatingPopupFor([everywhere, popup], "academy").id, "p2");
  assert.equal(floatingPopupFor([popup], "academy"), undefined, "an inline panel never floats");

  /* Only published records are mounted, and the schedule is respected. */
  const now = Date.parse("2026-06-10T12:00:00Z");
  assert.deepEqual(popupsForPage([{ ...everywhere, status: "paused" }], "portfolio", { now }), []);
  /* The panel offers every page and every corner the site honours. */
  for (const page of ["any", "portfolio", "academy", "course", "signup", "login", "start"]) {
    assert.ok(exports.POPUP_PAGES.some((entry) => entry.id === page), `page ${page} is offered`);
  }
  assert.deepEqual(exports.POPUP_CORNERS.map((entry) => entry.id), ["start", "end", "full"]);
});

test("a URL resolves to the page a pop-up names", () => {
  assert.equal(pageKeyFor("/fa"), "portfolio");
  assert.equal(pageKeyFor("/en/portfolio/razieh"), "portfolio");
  assert.equal(pageKeyFor("/fa/academy"), "academy");
  assert.equal(pageKeyFor("/fa/academy/atelier"), "course");
  assert.equal(pageKeyFor("/en/signup"), "signup");
  assert.equal(pageKeyFor("/fa/login"), "login");
  assert.equal(pageKeyFor("/fa/start"), "start");
  assert.equal(pageKeyFor("/fa/unknown"), "any");
  /* The layout cannot see the URL, so a client host mounts the pop-ups. */
  const host = read("src/components/site/PagePopups.tsx");
  assert.match(host, /usePathname/);
  assert.match(host, /pageKeyFor/);
  assert.match(host, /inlinePopupsFor|floatingPopupFor/);
});

test("a bar or pop-up only shows on the pages the panel chose", () => {
  /* Absent / empty / `any` = every page — what records saved before page
     targeting existed keep reading as. */
  assert.equal(pagesServePath(undefined, "/portfolio"), true);
  assert.equal(pagesServePath([], "/academy"), true);
  assert.equal(pagesServePath(["any"], "/login"), true);

  /* Explicit choices; a page owns its own detail URLs. */
  assert.equal(pagesServePath(["portfolio"], "/portfolio"), true);
  assert.equal(pagesServePath(["portfolio"], "/portfolio/deep-work"), true);
  assert.equal(pagesServePath(["portfolio"], "/academy"), false);
  assert.equal(pagesServePath(["academy"], "/academy"), true);
  assert.equal(pagesServePath(["academy"], "/academy/lesson-1"), false, "the academy top page is not a course subpage");
  assert.equal(pagesServePath(["course"], "/academy/lesson-1"), true);
  assert.equal(pagesServePath(["signup"], "/signup"), true);
  assert.equal(pagesServePath(["academy", "course"], "/academy"), true, "several chips at once");
  assert.equal(pagesServePath(["academy", "course"], "/portfolio"), false);

  /* «صفحات فرعی» = any nested detail URL, whatever section owns it. */
  assert.equal(pagesServePath(["subpages"], "/portfolio/a-work"), true);
  assert.equal(pagesServePath(["subpages"], "/academy/lesson-1"), true);
  assert.equal(pagesServePath(["subpages"], "/portfolio"), false);
  assert.equal(pagesServePath(["subpages"], "/academy"), false);

  /* The pop-up resolver honours the multi-select against the real URL. */
  const multi = { ...base, id: "p1", layout: "modal", popup: { mode: "floating", pages: ["academy", "course"] } };
  assert.deepEqual(popupsForPage([multi], "academy", { pathname: "/academy" }).map((b) => b.id), ["p1"]);
  assert.deepEqual(popupsForPage([multi], "course", { pathname: "/academy/lesson-1" }).map((b) => b.id), ["p1"]);
  assert.deepEqual(popupsForPage([multi], "portfolio", { pathname: "/portfolio" }), []);
  /* Without a URL (panel previews) only the resolved key is compared. */
  assert.deepEqual(popupsForPage([multi], "academy").map((b) => b.id), ["p1"]);
  assert.deepEqual(popupsForPage([multi], "portfolio"), []);

  /* A legacy single-anchor record is untouched by the new field. */
  const legacy = { ...base, id: "p2", layout: "modal", popup: { mode: "floating", page: "academy" } };
  assert.deepEqual(popupsForPage([legacy], "academy").map((b) => b.id), ["p2"]);
  assert.deepEqual(popupsForPage([legacy], "portfolio"), []);
  assert.equal(floatingPopupFor([legacy], "academy", { pathname: "/academy" }).id, "p2");

  /* Normalisation keeps unknown keys out and leaves old records byte-identical. */
  assert.equal(normalizeBanner({ ...base, pages: ["portfolio", "nope", "portfolio"] }).pages.join(","), "portfolio");
  assert.equal(normalizeBanner(base).pages, undefined, "a record without pages is untouched");
  assert.deepEqual(popupSettings({ ...base, layout: "modal", popup: { pages: ["course"] } }).pages, ["course"]);

  /* The panel exposes the picker for both tabs, and the site gates the bar. */
  const manager = read("src/components/admin/BannersManager.tsx");
  assert.match(manager, /نمایش در صفحات/, "the bar form offers page targeting");
  assert.match(manager, /<PagesField value=\{banner\.pages \?\? \[\]\}/, "the bar binds the picker");
  assert.match(manager, /<PagesField/, "the pop-up form binds the same picker");
  const siteBar = read("src/components/site/SiteBar.tsx");
  assert.match(siteBar, /export function SiteBarGate/);
  assert.match(siteBar, /pagesServePath\(banner\.pages, pathname\)/);
  const layout = read("src/app/[locale]/layout.tsx");
  assert.match(layout, /<SiteBarGate key=\{bar\.id\}/, "the layout mounts the gated bar");
});

test("a pop-up opens on its trigger and remembers how often it was seen", () => {
  const defaults = popupSettings({ ...base, layout: "modal" });
  assert.equal(defaults.trigger, "click");
  assert.equal(defaults.frequency, "once");
  assert.equal(defaults.position, "center");

  const custom = popupSettings({
    ...base,
    layout: "modal",
    popup: { trigger: "scroll", scrollPercent: 30, frequency: "session", position: "bottom", delayMs: 4000 },
  });
  assert.equal(custom.trigger, "scroll");
  assert.equal(custom.scrollPercent, 30);
  assert.equal(custom.frequency, "session");
  assert.equal(custom.position, "bottom");

  /* Out-of-range and unknown values are repaired, never trusted. */
  const repaired = normalizePopup({ trigger: "hover", scrollPercent: 400, delayMs: -50 });
  assert.equal(repaired.trigger, undefined);
  assert.equal(repaired.scrollPercent, 95);
  assert.equal(repaired.delayMs, 0);
  assert.equal(normalizePopup({}), undefined);

  const site = read("src/components/site/SitePopup.tsx");
  for (const marker of ["setTimeout", 'addEventListener("scroll"', "mouseout", "rosie:popup-seen:", "rosie:popup-session:"]) {
    assert.ok(site.includes(marker), `site implements ${marker}`);
  }
  assert.match(site, /event\.key === "Escape"/, "Escape closes a centred dialog");
});

test("the tab splits cleanly: the bar tab and the pop-up tab", () => {
  assert.equal(bannerTab({ ...base, layout: "bar" }), "bar");
  assert.equal(bannerTab({ ...base, layout: "modal" }), "popup");
  assert.equal(bannerTab(base), "bar", "a legacy record with no layout is the bar");
  assert.deepEqual(exports.BANNER_TABS.map((tab) => tab.id), ["bar", "popup"]);

  /* Both tabs are a sidebar plus one plain form — no numbered wizard. */
  const manager = read("src/components/admin/BannersManager.tsx");
  assert.match(manager, /BANNER_TABS\.map/);
  assert.match(manager, /<aside/);
  assert.match(manager, /useState<"bar" \| "popup">/);
  assert.match(manager, /isBar\(banner\)/);
  assert.match(manager, /BANNER_CTAS/);
  assert.match(manager, /POPUP_PAGES/);
  assert.match(manager, /POPUP_CORNERS/);
  assert.match(manager, /POPUP_SECTIONS/);
  assert.doesNotMatch(manager, /<Step /, "the wizard is gone");
});

test("the shipped set has a bar and a pop-up, with artwork that exists", () => {
  const seed = read("src/lib/data/seed/content.ts");
  assert.match(seed, /layout: "bar"/);
  assert.match(seed, /layout: "modal"/);
  for (const match of seed.matchAll(/image: "(\/images\/[^"]+)"/g)) {
    assert.ok(fs.existsSync(`public${match[1]}`), `${match[1]} exists`);
  }
  const [kept] = normalizeBanners([{ ...base, layout: "modal", image: "/images/x.jpg" }]);
  assert.equal(kept.layout, "modal");
  assert.equal(kept.image, "/images/x.jpg");
  const [fallback] = normalizeBanners([{ ...base, layout: "popup" }]);
  assert.equal(fallback.layout, undefined);
});

test("the panel can explain itself: why a banner is or is not live", () => {
  const { bannerWhy } = exports;
  const now = Date.parse("2026-06-10T12:00:00Z");
  assert.match(bannerWhy({ ...base, status: "draft" }, now), /پیش‌نویس/);
  assert.match(bannerWhy({ ...base, status: "paused" }, now), /متوقف/);
  assert.match(bannerWhy({ ...base, startsAt: "2026-07-01T00:00:00Z" }, now), /از /);
  assert.match(bannerWhy({ ...base, expiresAt: "2026-07-01T00:00:00Z" }, now), /تا /);
  assert.match(bannerWhy(base, now), /همین حالا/);
});

test("a bar and a pop-up can both announce a workshop or a webinar", () => {
  const session = { kind: "webinar", title: { fa: "نشست", en: "Session" }, sessionAt: "2026-06-10T17:30:00Z", durationMinutes: 90, seatsLeft: 12 };
  /* The session survives a round-trip through normalisation. */
  const repaired = normalizeEvent(session);
  assert.equal(repaired.kind, "webinar");
  assert.equal(repaired.sessionAt, "2026-06-10T17:30:00.000Z");
  assert.equal(repaired.durationMinutes, 90);
  assert.equal(repaired.seatsLeft, 12);
  /* Unknown kinds fall back to a workshop, absurd numbers are clipped. */
  assert.equal(normalizeEvent({ ...session, kind: "party" }).kind, "workshop");
  assert.equal(normalizeEvent({ ...session, durationMinutes: 9999 }).durationMinutes, 1440);
  assert.equal(normalizeEvent({ kind: "webinar" }), undefined, "a session without a time or title is nothing");

  /* The panel's words are the site's words. */
  assert.match(eventWhen(repaired, "fa"), /·/);
  assert.match(eventWhen(repaired, "fa"), /[۰-۹]/);
  assert.match(eventWhen(repaired, "en"), /2026|Jun|10/);
  assert.equal(eventDuration(repaired, "fa"), "۱ ساعت و ۳۰ دقیقه");
  assert.equal(eventSeats(repaired, "fa"), "۱۲ صندلی باقی مانده");
  assert.match(eventSeats({ ...repaired, seatsLeft: 0 }, "fa"), /تکمیل/);

  /* Countdown blocks, and nothing once the session has begun. */
  const now = Date.parse("2026-06-09T17:30:00Z");
  assert.deepEqual(eventCountdown(repaired, now), { days: 1, hours: 0, minutes: 0 });
  assert.equal(eventCountdown(repaired, Date.parse("2026-06-11T00:00:00Z")), null);

  /* A preset is a worked example, not an empty form. */
  const webinar = eventPreset("webinar");
  assert.equal(webinar.event.kind, "webinar");
  assert.ok(webinar.event.sessionAt);
  assert.equal(webinar.template, "countdown");
});

test("a pop-up wears one of the professional templates", () => {
  const ids = exports.POPUP_TEMPLATES.map((entry) => entry.id);
  assert.deepEqual(ids, [
    "announce", "event", "split", "poster", "coupon", "countdown",
    /* the animated set — each one draws a moving ornament layer */
    "petal", "starfall", "sunrise", "confetti", "dandelion",
  ]);
  /* Every animated frame draws the ornament canvas, and the panel edits it. */
  for (const id of exports.ANIMATED_TEMPLATES) {
    assert.ok(exports.TEMPLATE_MOTIF[id], `${id} has a default motif`);
    assert.ok(exports.TEMPLATE_DIRECTION[id], `${id} has a default direction`);
  }
  assert.match(read("src/components/site/PopupFrame.tsx"), /<PopupOrnaments/);
  assert.match(read("src/components/admin/BannersManager.tsx"), /POPUP_MOTIFS\.map/);
  assert.match(read("src/components/admin/BannersManager.tsx"), /POPUP_DIRECTIONS\.map/);

  /* The ornament layer is really positioned in the frame — without it the
     glyphs render as one giant static shape instead of a moving group. */
  const css = read("src/app/globals.css");
  assert.match(css, /\.popup-ornament \{\n  position: absolute;/, "the glyphs are positioned");
  assert.match(css, /animation-name: popup-fall-ltr/, "each direction has its own travel");
  assert.match(css, /left: calc\(var\(--popup-offset, 50%\) \+ 4%\)/, "travel and sway are frame-relative");

  /* The panel previews with the real frame: sticky live view + one real
     miniature of every template card. */
  const admin = read("src/components/admin/BannersManager.tsx");
  assert.match(admin, /sticky top-\[68px\]/, "the live preview stays in view while editing");
  assert.match(
    admin,
    /<PopupFrame banner=\{banner\} locale=\{locale\} template=\{entry\.id\} \/>/,
    "each card shows its real frame",
  );
  /* Every template is a real frame in the renderer. */
  const frame = read("src/components/site/PopupFrame.tsx");
  for (const id of ids) assert.ok(frame.includes(`"${id}"`), `the frame renders ${id}`);
  /* The default follows the record: a session gets the event frame. */
  assert.equal(popupTemplate({ ...base, layout: "modal" }), "announce");
  assert.equal(popupTemplate({ ...base, layout: "modal", event: { kind: "webinar", sessionAt: "2027-01-01T00:00:00Z" } }), "event");
  assert.equal(popupTemplate({ ...base, layout: "modal", template: "poster", event: { kind: "webinar" } }), "poster");

  /* The panel previews the same frame the site mounts, and the site mounts it. */
  const manager = read("src/components/admin/BannersManager.tsx");
  assert.match(manager, /<PopupFrame /, "the preview is the real frame");
  assert.match(manager, /POPUP_TEMPLATES\.map/);
  assert.match(read("src/components/site/SitePopup.tsx"), /<PopupFrame /);
  /* A coupon carries a code; the panel edits it. */
  assert.match(frame, /banner\.code/);
  assert.match(manager, /code: change\.target\.value\.toUpperCase\(\)/);
});

test("the admin owns when a bar runs and when it ends", () => {
  const manager = read("src/components/admin/BannersManager.tsx");
  /* Both ends of the window are date + time, not just a day. */
  assert.equal((manager.match(/type="datetime-local"/g) || []).length >= 3, true);
  assert.match(manager, /تا شروع رویداد/, "the session is one click away as an end time");
  assert.match(manager, /schedulePresets/);
  /* The session time itself is set by the admin. */
  assert.match(manager, /patchEvent\(\{ sessionAt/);
  assert.match(manager, /eventPreset\(entry\.id\)/);
  /* The bar's countdown follows the session unless told otherwise. */
  const bar = read("src/components/site/SiteBar.tsx");
  assert.match(bar, /const deadline = banner\.event\?\.sessionAt \?\? style\.countdownTo/);

  /* The end of the window is inclusive to the minute that was typed. */
  const ends = "2026-06-10T21:00:00.000Z";
  assert.equal(bannerState({ ...base, expiresAt: ends }, Date.parse("2026-06-10T21:00:30Z")), "published");
  assert.equal(bannerState({ ...base, expiresAt: ends }, Date.parse("2026-06-10T21:01:00Z")), "expired");
});
