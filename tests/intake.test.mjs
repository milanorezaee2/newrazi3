import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

/**
 * The site has three entrances — a site account, a workshop seat, an academy
 * enrolment — and they must never be merged into one list. The rules are pure,
 * so they are transpiled and exercised directly; the panel wiring is checked by
 * reading the files that mount it.
 */
const load = (file) => {
  const exports = {};
  new Function(
    "exports",
    "require",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
  )(exports, () => ({}));
  return exports;
};

const intake = load("src/lib/intake.ts");
const { reservationStream, reservationRow, accountRow, summarize, byItem, matches, toCsv, INTAKE_STREAMS } = intake;

const reservation = (overrides = {}) => ({
  id: "res-1",
  eventSlug: "workshop-botanical",
  eventType: "workshop",
  eventTitle: { fa: "ورکشاپ تکرار گیاهی", en: "Botanical workshop" },
  startsAt: "2030-04-01T16:00:00.000Z",
  name: "مریم",
  email: "maryam@example.com",
  createdAt: "2030-03-20T10:00:00.000Z",
  status: "reserved",
  ...overrides,
});

test("a workshop is its own stream; courses and webinars are the academy's", () => {
  assert.equal(reservationStream("workshop"), "workshop");
  assert.equal(reservationStream("webinar"), "academy");
  assert.equal(reservationStream("course"), "academy");
  /* Exactly three entrances, and each one is named in Persian. */
  assert.deepEqual(INTAKE_STREAMS.map((entry) => entry.id), ["site", "workshop", "academy"]);
  for (const entry of INTAKE_STREAMS) assert.match(entry.labelFa, /ورودی/);
});

test("a row knows its stream, state, source and payment state", () => {
  const paid = reservationRow(reservation({ paymentRequired: true, accessGranted: false, source: "bar" }));
  assert.equal(paid.stream, "workshop");
  assert.equal(paid.state, "pending", "a paid seat without approval is pending, not confirmed");
  assert.equal(paid.paymentDue, true);
  assert.equal(paid.source, "bar");

  const free = reservationRow(reservation({ paymentRequired: false }));
  assert.equal(free.state, "confirmed");
  assert.equal(free.paymentDue, false);

  const cancelled = reservationRow(reservation({ status: "cancelled" }));
  assert.equal(cancelled.state, "cancelled");
  assert.equal(reservationRow(reservation({ status: "attended" })).state, "attended");

  /* A site account is not a registration: no item, no session, no money. */
  const account = accountRow({ id: "usr-1", name: "سارا", email: "sara@example.com", role: "user", createdAt: "2030-03-21T10:00:00.000Z", method: "google" });
  assert.equal(account.stream, "site");
  assert.equal(account.itemSlug, "");
  assert.equal(account.itemTitle, null);
  assert.equal(account.startsAt, undefined);
  assert.equal(account.paymentDue, false);
  assert.equal(account.source, "google");
});

test("streams are counted separately and never share a total", () => {
  const rows = [
    accountRow({ id: "u1", name: "سارا", email: "sara@example.com", role: "user", createdAt: "2030-03-21T10:00:00.000Z" }),
    reservationRow(reservation({ id: "r1" })),
    reservationRow(reservation({ id: "r2", eventType: "webinar", eventSlug: "webinar-1" })),
    reservationRow(reservation({ id: "r3", eventType: "course", eventSlug: "course-1" })),
    reservationRow(reservation({ id: "r4", status: "cancelled" })),
  ];
  const summary = summarize(rows, Date.parse("2030-03-25T00:00:00Z"));
  const byStream = Object.fromEntries(summary.map((entry) => [entry.stream, entry]));
  assert.equal(byStream.site.total, 1);
  assert.equal(byStream.workshop.total, 1, "the cancelled workshop seat is not counted");
  assert.equal(byStream.workshop.cancelled, 1);
  assert.equal(byStream.academy.total, 2, "a webinar and a course both live in the academy stream");

  /* One card per session, and the streams stay apart there too. */
  const groups = byItem(rows);
  assert.deepEqual(
    groups.map((group) => `${group.stream}:${group.slug}`).sort(),
    ["academy:course-1", "academy:webinar-1", "workshop:workshop-botanical"],
  );
});

test("search stays inside the stream it was given", () => {
  const workshop = reservationRow(reservation());
  const account = accountRow({ id: "u1", name: "سارا", email: "sara@example.com", role: "user", createdAt: "2030-03-21T10:00:00.000Z" });
  assert.equal(matches(workshop, "ورکشاپ"), true);
  assert.equal(matches(workshop, "مریم"), true);
  assert.equal(matches(workshop, "sara@example.com"), false, "another stream's row never matches");
  assert.equal(matches(account, "سارا"), true);
  assert.equal(matches(account, "نوار اعلان"), false);
});

test("the CSV export is per stream and safe to open in Excel", () => {
  const csv = toCsv([reservationRow(reservation({ name: 'سارا "نوایی"', email: "s@example.com" }))]);
  const [head, row] = csv.split("\n");
  assert.match(head, /"نام"/);
  assert.equal(row.split(",").length, 7);
  assert.match(row, /""نوایی""/, "quotes are escaped, not broken");
});

test("the panel exposes the three streams as three lists with no 'all' tab", () => {
  const panel = fs.readFileSync("src/components/admin/IntakePanel.tsx", "utf8");
  assert.match(panel, /INTAKE_STREAMS\.map/, "one card per stream");
  assert.match(panel, /payload\?\.streams\[stream\]/, "rows come from the selected stream only");
  /* The redesign keeps the structure crisp: a stream pulse, a source funnel,
     an expandable board and a seats rail. */
  assert.match(panel, /SourceFunnel/, "the funnel explains where rows came from");
  assert.match(panel, /aria-expanded/, "rows expand instead of opening a modal");
  /* The three streams are a vertical rail, and every tab of the console that
     used to be a horizontal strip now lives in the same rail. */
  assert.match(panel, /<TabRail/, "the stream cards announce the selection");
  assert.match(panel, /role="tablist"|TabRail/, "tabs are a list of sections");
  assert.match(panel, /setInterval/, "the console refreshes itself");
  /* Automation is real, and it never touches the site-account stream. */
  assert.match(panel, /\/api\/admin\/reservations/);
  assert.match(panel, /withCsrf/);
  assert.match(panel, /row\.stream === "site"\s*\)\s*return/, "accounts have no seat to confirm");
  assert.doesNotMatch(panel, /"all"\s*:\s*"همهٔ ورودی/, "there is no merged list");
  /* The filters are states, not streams: a stream tab cannot be filtered away. */
  assert.match(panel, /stateFilter/);

  /* One API, three lists, computed on the server from the same model. */
  const route = fs.readFileSync("src/app/api/admin/intake/route.ts", "utf8");
  assert.match(route, /reservationRow/);
  assert.match(route, /const streams = \{\n\s+site:/, "the response carries three named lists");
  assert.match(route, /users\b/, "accounts come from the user store");
  assert.match(route, /reservations\b/, "registrations come from the reservation store");

  /* Both navigation surfaces offer it. */
  const app = fs.readFileSync("src/components/admin/AdminApp.tsx", "utf8");
  assert.match(app, /id: "intake"/);
  assert.match(app, /<IntakePanel/);
  const mobile = fs.readFileSync("src/components/admin/MobileAdminNav.tsx", "utf8");
  assert.match(mobile, /id: "intake"/);
});

test("a new registration notifies the stream it belongs to", () => {
  const route = fs.readFileSync("src/app/api/academy/enroll/route.ts", "utf8");
  assert.match(route, /reservationStream/);
  assert.match(route, /section=intake&stream=\$\{stream\}/, "the push opens the right list");
  assert.match(route, /رزرو ورکشاپ/);
  assert.match(route, /ثبت‌نام آکادمی/);
});

test("the schedule is asked once, in the info step", () => {
  const manager = fs.readFileSync("src/components/admin/AcademyManager.tsx", "utf8");
  const drawer = manager.slice(manager.indexOf("function ItemDrawer("), manager.indexOf("ITEM CARD"));

  /* One component, used by the info step for both dated types. */
  assert.match(manager, /function ScheduleFields\(/);
  const infoStep = drawer.slice(drawer.indexOf('{tab === "info" && ('), drawer.indexOf("تنظیمات بیشتر"));
  assert.match(infoStep, /<ScheduleFields/, "the info step owns the schedule");
  assert.match(infoStep, /زمان و ظرفیت|ScheduleFields/);
  assert.match(infoStep, /form\.liveEvent &&/, "only a dated workshop/webinar is asked for a time");

  /* It carries the whole photographed block: both dates, duration, capacity,
     the registration switch and the filled-seats meter. */
  const schedule = manager.slice(manager.indexOf("function ScheduleFields("), manager.indexOf("function SectionBox("));
  for (const needle of ["JalaliDateInput", "مدت", "ظرفیت", "ثبت‌نام باز", "ثبت‌نام‌شده", "durationMin", "capacity", "registrationOpen"]) {
    assert.ok(schedule.includes(needle), `schedule block keeps ${needle}`);
  }
});

test("the item dialog is three short steps, and hides what the type cannot use", () => {
  const manager = fs.readFileSync("src/components/admin/AcademyManager.tsx", "utf8");
  const drawer = manager.slice(manager.indexOf("function ItemDrawer("), manager.indexOf("ITEM CARD"));

  /* Steps, not a single scroll: one rail with the fields behind it. */
  assert.match(drawer, /<TabRail/);
  assert.match(drawer, /id: "info"/);
  /* The content step exists only for a course, the event step only for a dated
     workshop or webinar — a course never shows live-event settings and an
     event never shows lessons. */
  assert.match(drawer, /\.\.\.\(isCourse\s*\?\s*\[\{/);
  assert.match(drawer, /\.\.\.\(isLiveEvent\s*\?\s*\[\{/);
  assert.match(drawer, /tab === "content" && isCourse/);
  assert.match(drawer, /tab === "event" && isLiveEvent/);

  /* The first step stays small: only the fields every type needs are visible,
     the rest lives behind one «تنظیمات بیشتر» disclosure. */
  const infoStep = drawer.slice(drawer.indexOf('{tab === "info" && ('), drawer.indexOf("تنظیمات بیشتر"));
  assert.match(infoStep, /عنوان|title/, "the first step is the essentials");
  assert.ok(infoStep.length < 8000, "the visible part of the first step stays short");
  /* No wall of fields: the step keeps its sections countable. */
  assert.ok((infoStep.match(/<FaField/g) ?? []).length <= 3, "two text fields, not ten");
  assert.doesNotMatch(infoStep, /LessonListEditor|VideoUploadPanel|WorkshopEventSection/);
  const advanced = drawer.slice(drawer.indexOf("تنظیمات بیشتر"), drawer.indexOf('{tab === "content"'));
  assert.match(advanced, /توضیح کامل|اسلاگ/, "everything optional waits in the disclosure");
});

test("the event step keeps only its essentials open", () => {
  const manager = fs.readFileSync("src/components/admin/AcademyManager.tsx", "utf8");
  const workshop = manager.slice(manager.indexOf("function WorkshopEventSection("), manager.indexOf("function WebinarEventSection("));
  const webinar = manager.slice(
    manager.indexOf("function WebinarEventSection("),
    manager.indexOf("DEFAULT_COURSE_LIVE"),
  );

  for (const [name, section] of [["workshop", workshop], ["webinar", webinar]]) {
    /* Time, seats and registration have moved to the «اطلاعات» step: the
       event step must not ask for them a second time. */
    assert.doesNotMatch(section, /زمان و ظرفیت/, `${name}: no schedule block left in the event step`);
    assert.doesNotMatch(section, /JalaliDateInput|durationMin|capacity/, `${name}: no date or capacity field`);
  }

  for (const [name, section] of [["workshop", workshop], ["webinar", webinar]]) {
    /* The teacher is set once, in the «اطلاعات» step, so the event step has
       no instructor or host section at all. */
    assert.doesNotMatch(section, /مدرس و میزبان/, `${name}: no duplicated instructor block`);
    assert.doesNotMatch(section, /PersonPicker/, `${name}: the second picker is gone`);
    /* No leftover "everything in one box" heading. */
    assert.doesNotMatch(section, /تنظیمات برگزاری و زمان‌بندی|تنظیمات وبینار زنده و زمان‌بندی انتشار/);
  }

  /* The primitive itself must be a real disclosure, keyboard-openable. */
  const box = manager.slice(manager.indexOf("function SectionBox("), manager.indexOf("function LessonListEditor("));
  assert.match(box, /<details/);
  assert.match(box, /group-open:rotate-180/);
});

test("what the registration is for travels with the row", () => {
  /* Price, seats and teacher live on the registration rows only — a site
     account has no session, so it carries none of them. */
  const route = fs.readFileSync("src/app/api/admin/intake/route.ts", "utf8");
  assert.match(route, /itemPrice/);
  assert.match(route, /seatsTaken/, "seats come from the reservations themselves");
  assert.match(route, /teacherName/);
  assert.match(route, /artistById/, "the teacher is resolved from the item's instructor/author");

  const model = fs.readFileSync("src/lib/intake.ts", "utf8");
  assert.match(model, /itemPrice\?: number \| null/, "the row model declares the fields");
  assert.match(model, /capacity\?: number \| null/);
  assert.match(model, /teacherName\?: string \| null/);

  /* And the default view of the panel shows them without expanding a row. */
  const panel = fs.readFileSync("src/components/admin/IntakePanel.tsx", "utf8");
  assert.match(panel, /row\.itemPrice === 0/, "free is written as «رایگان», not ۰ تومان");
  assert.match(panel, /صندلی/, "the seats are visible in the row");
  assert.match(panel, /row\.teacherName/);
});

test("the teacher box is her name, unlocked only by a tick", () => {
  const manager = fs.readFileSync("src/components/admin/AcademyManager.tsx", "utf8");
  const ownerBox = manager.slice(
    manager.indexOf("function OwnerPicker("),
    manager.indexOf("function ScheduleFields("),
  );

  /* The box is «مدرس» — not «صاحب محتوا» — and nothing is picked from a list. */
  assert.match(ownerBox, /\/> مدرس/, "the label is «مدرس»");
  assert.doesNotMatch(ownerBox, /صاحب محتوا/);
  assert.doesNotMatch(ownerBox, /<option key=\{artist\.id\}/, "no list of teachers");
  assert.doesNotMatch(ownerBox, /پیش‌فرض/, "no «پیش‌فرض» label");
  assert.doesNotMatch(ownerBox, /نحوهٔ انتخاب صاحب محتوا/, "no pick/write switch");

  /* Her name is the box's value, and it greys out when another is named. */
  assert.match(ownerBox, /\{studioName\}/);
  assert.match(ownerBox, /غیرفعال/, "her name is marked disabled once another is named");

  /* A checkbox is the only way to another teacher, and it opens one line. */
  assert.match(ownerBox, /type="checkbox"/);
  assert.match(ownerBox, /مدرس دیگری است/);
  assert.match(ownerBox, /\{named && \(/, "the name line appears only after the tick");
  assert.match(ownerBox, /onOtherName\(event\.target\.value\)/);

  /* Unticking hands the content back to her, so the box always has a teacher. */
  assert.match(manager, /if \(!event\.target\.checked\) onOtherName\(""\)/);
  assert.match(manager, /set\("authorId", named \? "" : STUDIO_OWNER_ID\)/);
  assert.match(manager, /instructorId: named \? undefined : STUDIO_OWNER_ID/);

  /* The old duplicated instructor/host fields stay deleted. */
  assert.doesNotMatch(manager, /مدرس و میزبان/);
  assert.doesNotMatch(manager, /hostId|hostCustom|hostNameFa|hostPhoto/);
  assert.doesNotMatch(manager, /instructorPhoto|onToggleCustom/);
});
