import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

/**
 * «ثبت‌نام در وبینار» must do something real wherever it appears — the top
 * bar, a card, a pop-up — and never point at a session that has ended.
 *
 * The resolution logic is pure, so it is transpiled and exercised directly.
 * The component wiring is checked by reading the files that mount it.
 */
const load = (file) => {
  const exports = {};
  const require = (name) => {
    if (name === "./academy-live") {
      return {
        effectiveLiveStatus: (event, now = Date.now()) => {
          if (!event) return null;
          if (event.status === "cancelled" || event.status === "ended") return event.status;
          const startsAt = Date.parse(event.startsAt);
          const duration = Number.isFinite(event.durationMin) ? Math.max(0, event.durationMin) : 0;
          if (Number.isFinite(startsAt) && startsAt + duration * 60_000 <= now) return "ended";
          return event.status;
        },
      };
    }
    if (name === "./academy/publication") {
      return {
        isPublishedEducation: (item) =>
          (item.draftStatus === undefined || item.draftStatus === "published") &&
          (!item.publishAt || Date.parse(item.publishAt) <= Date.now()),
      };
    }
    return {};
  };
  new Function(
    "exports",
    "require",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
  )(exports, require);
  return exports;
};

const { bannerEventTarget } = load("src/lib/banners.ts");

const session = (id, slug, titleFa, startsAt, extra = {}) => ({
  id,
  slug,
  title: { fa: titleFa, en: titleFa },
  type: "webinar",
  price: { fa: 0, en: 0 },
  liveEvent: { status: "scheduled", startsAt, durationMin: 90 },
  ...extra,
});

const later = "2030-05-01T15:00:00.000Z";
const sooner = "2030-04-01T15:00:00.000Z";
const past = "2020-01-01T15:00:00.000Z";

const items = [
  session("e2", "later-webinar", "وبینار بعدی", later),
  session("e1", "sooner-webinar", "وبینار نزدیک", sooner),
  session("e3", "finished-webinar", "وبینار گذشته", past),
  session("e4", "draft-webinar", "وبینار پیش‌نویس", sooner, { draftStatus: "draft" }),
];

const banner = (cta, event) => ({
  id: "b",
  title: { fa: "وبینار", en: "Webinar" },
  text: { fa: "", en: "" },
  href: "/academy",
  enabled: true,
  placement: "top",
  cta,
  event,
});

test("a registration CTA resolves to a real, still-open session", () => {
  /* A generic «ثبت‌نام در وبینار» takes the soonest open session. */
  const generic = bannerEventTarget(banner({ kind: "webinar" }), items);
  assert.equal(generic.slug, "sooner-webinar", "the next session a visitor can still join");

  /* A pinned session is honoured exactly. */
  assert.equal(bannerEventTarget(banner({ kind: "webinar", eventId: "e2" }), items).slug, "later-webinar");

  /* A course CTA may point at a course path, which is how a course card enrols. */
  const course = session("c1", "pattern-design", "مبانی طراحی", undefined, {
    type: "course",
    liveEvent: null,
  });
  const courseTarget = bannerEventTarget(banner({ kind: "course", href: "/academy/pattern-design" }), [course]);
  assert.equal(courseTarget?.slug, "pattern-design");

  /* A webinar button prefers a webinar, a course button prefers a course,
     even when a scheduled workshop comes first. */
  const mixed = [
    session("w", "workshop-first", "کارگاه", sooner, { type: "workshop" }),
    session("web", "webinar-later", "وبینار", later),
    session("c", "self-paced", "دوره", undefined, { type: "course", liveEvent: null }),
  ];
  assert.equal(bannerEventTarget(banner({ kind: "webinar" }), mixed).slug, "webinar-later");
  assert.equal(bannerEventTarget(banner({ kind: "course" }), mixed).slug, "self-paced");

  /* The announced event's title is matched when no id was stored. */
  const byTitle = bannerEventTarget(
    banner({ kind: "webinar" }, { kind: "webinar", title: { fa: "وبینار بعدی", en: "Next webinar" } }),
    items,
  );
  assert.equal(byTitle.slug, "later-webinar");
});

test("an ended, cancelled, draft or pinned-to-nothing session never enrols", () => {
  /* Nothing was announced and nothing open exists. */
  assert.equal(bannerEventTarget(banner({ kind: "webinar" }), []), undefined);
  assert.equal(
    bannerEventTarget(banner({ kind: "webinar" }), [session("x", "old", "قدیمی", past)]),
    undefined,
    "an ended session is not a registration target",
  );
  assert.equal(
    bannerEventTarget(banner({ kind: "webinar" }), [session("x", "draft", "پیش‌نویس", sooner, { draftStatus: "draft" })]),
    undefined,
    "an unpublished session is not a registration target",
  );
  assert.equal(
    bannerEventTarget(banner({ kind: "webinar" }), [session("x", "cancelled", "لغو", sooner, { liveEvent: { status: "cancelled", startsAt: sooner, durationMin: 60 } })]),
    undefined,
  );

  /* Pinned to one session that is gone: no silent swap to another one. */
  const pinned = bannerEventTarget(banner({ kind: "webinar", eventId: "e3" }), items);
  assert.equal(pinned, undefined, "the admin's choice is never replaced");

  /* A plain link CTA is not a registration at all. */
  assert.equal(bannerEventTarget(banner({ kind: "link", href: "/portfolio" }), items), undefined);
});

test("every surface that shows a CTA opens the same real registration", () => {
  const bar = fs.readFileSync("src/components/site/SiteBar.tsx", "utf8");
  const card = fs.readFileSync("src/components/site/SiteBanner.tsx", "utf8");
  const popup = fs.readFileSync("src/components/site/PopupFrame.tsx", "utf8");
  for (const [name, source] of [["bar", bar], ["card", card], ["popup", popup]]) {
    assert.match(source, /useEnroll\(\)/, `${name} asks the provider what its button does`);
    assert.match(source, /registersInPlace/, `${name} renders an in-place registration`);
    assert.match(source, /aria-haspopup="dialog"/, `${name} announces the dialog`);
  }

  /* The dialog posts to the real enrollment endpoint through EnrollForm. */
  const provider = fs.readFileSync("src/components/academy/EnrollProvider.tsx", "utf8");
  assert.match(provider, /EventEnrollDialog/);
  assert.match(provider, /bannerEventTarget/);
  const dialog = fs.readFileSync("src/components/academy/EventEnrollDialog.tsx", "utf8");
  assert.match(dialog, /<EnrollForm/);
  assert.match(dialog, /role="dialog"/);
  const form = fs.readFileSync("src/components/academy/EnrollForm.tsx", "utf8");
  assert.match(form, /\/api\/academy\/enroll/);

  /* The bar, a pop-up and a campaign card are all attributable entry points. */
  const route = fs.readFileSync("src/app/api/academy/enroll/route.ts", "utf8");
  for (const source of ["bar", "popup", "banner"]) {
    assert.match(route, new RegExp(`"${source}"`), `${source} enrolments are attributable`);
  }

  /* The provider is mounted once, by the layout, above the bar and the pop-ups. */
  const layout = fs.readFileSync("src/app/[locale]/layout.tsx", "utf8");
  assert.match(layout, /<EnrollProvider items=\{enrollItems\}/);
  assert.ok(layout.indexOf("<EnrollProvider") < layout.indexOf("<SiteBarGate "), "the provider wraps the bar");

  /* A CTA can no longer be a dead link to the catalogue when a session exists. */
  const admin = fs.readFileSync("src/components/admin/BannersManager.tsx", "utf8");
  assert.match(admin, /bannerEventTarget/, "the panel states where the button really goes");
  assert.match(admin, /ثبت‌نام برای کدام رویداد/);
});
