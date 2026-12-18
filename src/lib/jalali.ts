/**
 * Jalali (Solar Hijri) calendar helpers.
 *
 * The admin panel is a Persian workplace, so dates are typed and read in the
 * Iranian calendar; the content itself keeps storing ISO strings, so nothing
 * downstream changes. Conversion is the standard arithmetic between the
 * Jalali and Gregorian civil calendars (the 33-year rule with the historical
 * break years), verified against `Intl` in tests/jalali.test.mjs.
 */

const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

const div = (a: number, b: number) => Math.trunc(a / b);
const mod = (a: number, b: number) => a - Math.trunc(a / b) * b;

/** March day on which the Jalali year starts, and whether it is a leap year. */
function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;

  if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error(`invalid jalali year ${jy}`);

  for (let i = 1; i < bl; i += 1) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;

  return { leap, gy, march };
}

/** Gregorian → Julian day number. */
function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

/** Julian day number → Gregorian. */
function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

export interface JalaliDate {
  jy: number;
  jm: number;
  jd: number;
}

export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  const jdn = g2d(gy, gm, gd);
  const gregorianYear = d2g(jdn).gy;
  let jy = gregorianYear - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gregorianYear, 3, r.march);
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export function toGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  const r = jalCal(jy);
  return d2g(g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1);
}

/** Number of days in a Jalali month. */
export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return jalCal(jy).leap === 0 ? 30 : 29;
}

/* ── formatting and parsing ───────────────────────────────────────── */

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Latin digits → Persian digits. */
export const toFaDigits = (value: string | number) =>
  String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);

/** Persian/Arabic digits → Latin digits. */
export const toLatinDigits = (value: string) =>
  value
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

const pad = (n: number) => String(n).padStart(2, "0");

export interface JalaliParts {
  jy: number;
  jm: number;
  jd: number;
  hours: number;
  minutes: number;
}

/** Parse an ISO string into Jalali parts, in the browser's timezone. */
export function isoToJalali(iso?: string): JalaliParts | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const { jy, jm, jd } = toJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return { jy, jm, jd, hours: date.getHours(), minutes: date.getMinutes() };
}

/** Jalali parts → ISO string (midnight when no time is given). */
export function jalaliToIso(parts: JalaliParts, withTime = true): string {
  const { gy, gm, gd } = toGregorian(parts.jy, parts.jm, parts.jd);
  const date = new Date(gy, gm - 1, gd, withTime ? parts.hours : 0, withTime ? parts.minutes : 0, 0, 0);
  return date.toISOString();
}

/** `۱۴۰۴/۰۹/۱۸` and, when asked, ` — ۱۶:۳۰`. */
export function formatJalali(iso?: string, withTime = true): string {
  const parts = isoToJalali(iso);
  if (!parts) return "";
  const date = toFaDigits(`${parts.jy}/${pad(parts.jm)}/${pad(parts.jd)}`);
  return withTime ? `${date} — ${toFaDigits(`${pad(parts.hours)}:${pad(parts.minutes)}`)}` : date;
}

/**
 * Parse free typing: `1404/9/18`, `۱۴۰۴/۰۹/۱۸`, `1404-09-18 16:30`, `18/9/1404`.
 * Returns null when the text is not a complete, valid Jalali date.
 */
export function parseJalaliInput(input: string): JalaliParts | null {
  const text = toLatinDigits(input).trim();
  const numbers = text.match(/\d+/g);
  if (!numbers || numbers.length < 3) return null;

  const [a, b, c] = numbers.map(Number);
  /* Accept day-first typing too: the year is whichever number is ≥ 1000. */
  let jy: number, jm: number, jd: number;
  if (a >= 1000) {
    [jy, jm, jd] = [a, b, c];
  } else if (c >= 1000) {
    [jd, jm, jy] = [a, b, c];
  } else {
    return null;
  }

  if (jy < 1200 || jy > 1700) return null;
  if (jm < 1 || jm > 12) return null;
  if (jd < 1 || jd > jalaliMonthLength(jy, jm)) return null;

  let hours = 0;
  let minutes = 0;
  const time = text.match(/(\d{1,2})\s*:\s*(\d{1,2})/);
  if (time) {
    hours = Number(time[1]);
    minutes = Number(time[2]);
    if (hours > 23 || minutes > 59) return null;
  }

  return { jy, jm, jd, hours, minutes };
}

/** Today at the given hour, as Jalali parts. */
export function jalaliToday(hours = 16, minutes = 0): JalaliParts {
  const now = new Date();
  const { jy, jm, jd } = toJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
  return { jy, jm, jd, hours, minutes };
}

/** A Jalali date shifted by whole days. */
export function jalaliAddDays(parts: JalaliParts, days: number): JalaliParts {
  const { gy, gm, gd } = toGregorian(parts.jy, parts.jm, parts.jd);
  const date = new Date(gy, gm - 1, gd + days, parts.hours, parts.minutes, 0, 0);
  const next = toJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return { ...next, hours: date.getHours(), minutes: date.getMinutes() };
}

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];
