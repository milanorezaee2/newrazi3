import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

/**
 * The panel types and reads dates in the Iranian calendar while the content
 * keeps storing ISO strings. The conversion is checked against the platform's
 * own Persian calendar (`Intl`), so the two can never drift silently.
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

const jalali = load("src/lib/jalali.ts");
const {
  toJalali,
  toGregorian,
  jalaliMonthLength,
  formatJalali,
  parseJalaliInput,
  toFaDigits,
  toLatinDigits,
  jalaliAddDays,
  jalaliToday,
  JALALI_MONTHS,
} = jalali;

/* Intl's short format is locale-formatted; compare the numbers it reports. */
const intlJalali = (gy, gm, gd) => {
  const parts = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "UTC",
  }).formatToParts(new Date(Date.UTC(gy, gm - 1, gd)));
  const get = (type) => parts.find((part) => part.type === type)?.value ?? "";
  const num = (value) => Number(toLatinDigits(value.replace(/[^0-9۰-۹]/g, "")));
  return `${num(get("year"))}/${num(get("month"))}/${num(get("day"))}`;
};

test("gregorian dates convert to the same Jalali date Intl reports", () => {
  const days = [
    [2026, 3, 20],
    [2026, 3, 21], // نوروز ۱۴۰۵
    [2025, 1, 1],
    [2024, 3, 20],
    [2026, 12, 9],
    [1979, 2, 11],
    [2000, 1, 1],
    [2030, 4, 1],
    [2026, 6, 21],
    [2026, 9, 23],
  ];
  for (const [gy, gm, gd] of days) {
    const j = toJalali(gy, gm, gd);
    assert.equal(`${j.jy}/${j.jm}/${j.jd}`, intlJalali(gy, gm, gd), `${gy}-${gm}-${gd}`);
  }
});

test("every day of forty years survives a round trip", () => {
  let checked = 0;
  for (let jy = 1390; jy < 1430; jy += 1) {
    for (let jm = 1; jm <= 12; jm += 1) {
      const length = jalaliMonthLength(jy, jm);
      for (const jd of [1, length]) {
        const g = toGregorian(jy, jm, jd);
        const back = toJalali(g.gy, g.gm, g.gd);
        assert.deepEqual(back, { jy, jm, jd }, `${jy}/${jm}/${jd}`);
        checked += 1;
      }
    }
  }
  assert.ok(checked > 900);
});

test("month lengths follow the calendar, and esfand is 29 in a common year", () => {
  for (let jm = 1; jm <= 6; jm += 1) assert.equal(jalaliMonthLength(1404, jm), 31);
  for (let jm = 7; jm <= 11; jm += 1) assert.equal(jalaliMonthLength(1404, jm), 30);
  /* 1403 is a leap year, 1404 is not. */
  assert.equal(jalaliMonthLength(1403, 12), 30);
  assert.equal(jalaliMonthLength(1404, 12), 29);
  assert.deepEqual(JALALI_MONTHS.slice(0, 3), ["فروردین", "اردیبهشت", "خرداد"]);
});

test("a date can be typed the way a Persian speaker types it", () => {
  const persian = parseJalaliInput("۱۴۰۵/۰۹/۱۸");
  assert.deepEqual(persian, { jy: 1405, jm: 9, jd: 18, hours: 0, minutes: 0 });

  /* Latin digits, dashes, and day-first all mean the same day. */
  for (const typedText of ["1405/9/18", "1405-09-18", "18/9/1405"]) {
    const parsed = parseJalaliInput(typedText);
    assert.equal(`${parsed.jy}/${parsed.jm}/${parsed.jd}`, "1405/9/18", typedText);
  }

  /* A time can ride along. */
  const withTime = parseJalaliInput("1405/09/18 16:30");
  assert.deepEqual([withTime.hours, withTime.minutes], [16, 30]);

  /* Impossibilities are rejected, not coerced. */
  assert.equal(parseJalaliInput("1404/12/30"), null, "1404 has no 30 esfand");
  assert.equal(parseJalaliInput("1405/13/01"), null);
  assert.equal(parseJalaliInput("hello"), null);
  assert.equal(parseJalaliInput("1405/09"), null);
});

test("display is Persian, and day maths stays in the Iranian calendar", () => {
  assert.equal(toFaDigits("1405/09/18"), "۱۴۰۵/۰۹/۱۸");
  const iso = new Date(2026, 11, 9, 10, 30).toISOString();
  assert.match(formatJalali(iso, true), /۱۴۰۵\/۰۹\/۱۸/);
  assert.match(formatJalali(iso, true), /۱۰:۳۰/);

  const today = jalaliToday(16, 0);
  const week = jalaliAddDays(today, 7);
  const back = jalaliAddDays(week, -7);
  assert.deepEqual(back, today);

  /* The panel offers the calendar everywhere it schedules. */
  const manager = fs.readFileSync("src/components/admin/AcademyManager.tsx", "utf8");
  assert.match(manager, /JalaliDateInput/);
  assert.doesNotMatch(manager, /type="datetime-local"/, "the academy no longer schedules in the Gregorian picker");
  const input = fs.readFileSync("src/components/admin/JalaliDateInput.tsx", "utf8");
  assert.match(input, /JALALI_MONTHS/);
  assert.match(input, /parseJalaliInput/);
  assert.match(input, /امروز/);
});
