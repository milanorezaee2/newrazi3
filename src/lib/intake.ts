/**
 * ورودی‌های سایت — three separate streams, one model.
 *
 * The site has exactly three doors, and they are not the same thing:
 *
 *   1. site account   — someone signed up for the site itself
 *                       (e-mail code, Google, or the sign-up form).
 *   2. workshop       — a seat booked for a workshop (a dated, live event).
 *   3. academy        — an enrolment in a course, or a seat in a webinar.
 *
 * The streams must never be merged or counted together: a visitor who created
 * an account has not booked a seat, and a web visitor is not an academy lead.
 * Everything below is pure so the panel, the API and the tests agree.
 */

import type { AcademyReservation } from "./types";
import type { Localized } from "./i18n/types";

export type IntakeStream = "site" | "workshop" | "academy";

export const INTAKE_STREAMS: {
  id: IntakeStream;
  labelFa: string;
  hintFa: string;
  /** What one row in this stream means. */
  unitFa: string;
}[] = [
  { id: "site", labelFa: "ورودی سایت", hintFa: "حساب‌هایی که در خود سایت ساخته شده‌اند", unitFa: "حساب" },
  { id: "workshop", labelFa: "ورودی ورکشاپ", hintFa: "صندلی‌های رزروشدهٔ کارگاه‌ها", unitFa: "رزرو" },
  { id: "academy", labelFa: "ورودی آکادمی", hintFa: "ثبت‌نام دوره‌ها و وبینارها", unitFa: "ثبت‌نام" },
];

/** A registration row, shaped the same way whatever stream it came from. */
export interface IntakeRow {
  id: string;
  stream: IntakeStream;
  name: string;
  email: string;
  /** The course/workshop/webinar slug, or empty for a site account. */
  itemSlug: string;
  itemTitle: Localized | null;
  /** ISO moment the row was created. */
  createdAt: string;
  /** Session start, when the stream has one. */
  startsAt?: string;
  state: "new" | "confirmed" | "attended" | "cancelled" | "pending";
  /** Payment still owed before access opens. */
  paymentDue: boolean;
  /** Where the visitor came from: bar, popup, portfolio, academy, direct… */
  source: string;
  /** Account role, for site sign-ups. */
  role?: string;
  /** Whether the account was created through an e-mail code rather than a password. */
  method?: string;
  /* ── what the row is for, not who it is ──
     Carried on registrations only; a site account has no item, price or seat. */
  /** Item price in tomans; 0 means free, null means unknown. */
  itemPrice?: number | null;
  /** Seats the session offers, when it has a capacity. */
  capacity?: number | null;
  /** Seats already taken for that session. */
  registered?: number | null;
  /** Who teaches it, as shown on the item. */
  teacherName?: string | null;
}

/**
 * The stream a reservation belongs to.
 *
 * A workshop is its own door; courses and webinars are the academy's. This is
 * the single rule the whole panel and API read, so a webinar can never be
 * counted as a workshop.
 */
export function reservationStream(eventType: AcademyReservation["eventType"]): IntakeStream {
  return eventType === "workshop" ? "workshop" : "academy";
}

/** Everything about how a stream is presented, in one place. */
export const INTAKE_STATE_LABEL: Record<IntakeRow["state"], string> = {
  new: "تازه",
  pending: "در انتظار تأیید",
  confirmed: "تأییدشده",
  attended: "حاضر شد",
  cancelled: "لغوشده",
};

export const INTAKE_SOURCE_LABEL: Record<string, string> = {
  bar: "نوار اعلان",
  popup: "پاپ‌آپ",
  banner: "بنر و کارت",
  portfolio: "پورتفولیو",
  academy: "آکادمی",
  start: "صفحهٔ شروع",
  home: "صفحهٔ اصلی",
  course: "صفحهٔ دوره",
  newsletter: "خبرنامه",
  form: "فرم سایت",
  google: "ورود با گوگل",
  email: "کد ایمیلی",
  direct: "مستقیم",
};

/** Reservation → intake row, for the two registration streams. */
export function reservationRow(reservation: AcademyReservation): IntakeRow {
  const paymentDue = reservation.paymentRequired === true && reservation.accessGranted !== true;
  const state: IntakeRow["state"] =
    reservation.status === "cancelled"
      ? "cancelled"
      : reservation.status === "attended"
        ? "attended"
        : paymentDue
          ? "pending"
          : "confirmed";
  return {
    id: reservation.id,
    stream: reservationStream(reservation.eventType),
    name: reservation.name,
    email: reservation.email,
    itemSlug: reservation.eventSlug,
    itemTitle: reservation.eventTitle,
    createdAt: reservation.createdAt,
    startsAt: reservation.startsAt,
    state,
    paymentDue,
    source: reservation.source?.trim() || "direct",
    role: undefined,
    method: undefined,
  };
}

/** A site account → intake row. Accounts never carry a course or a seat. */
export interface SiteAccountInput {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  method?: string;
  source?: string;
}

export function accountRow(account: SiteAccountInput): IntakeRow {
  return {
    id: account.id,
    stream: "site",
    name: account.name,
    email: account.email,
    itemSlug: "",
    itemTitle: null,
    createdAt: account.createdAt,
    state: "confirmed",
    paymentDue: false,
    source: account.source?.trim() || account.method || "form",
    role: account.role,
    method: account.method,
  };
}

/** What each stream is worth knowing about, as small counters. */
export interface IntakeSummary {
  stream: IntakeStream;
  total: number;
  /** Registered in the last seven days. */
  week: number;
  /** Payment or confirmation still pending. */
  pending: number;
  /** Cancelled rows are reported but never counted as live. */
  cancelled: number;
}

export function summarize(rows: IntakeRow[], now: Date | number = Date.now()): IntakeSummary[] {
  const nowMs = typeof now === "number" ? now : now.getTime();
  const weekAgo = nowMs - 7 * 24 * 60 * 60 * 1000;
  return INTAKE_STREAMS.map(({ id }) => {
    const mine = rows.filter((row) => row.stream === id);
    return {
      stream: id,
      total: mine.filter((row) => row.state !== "cancelled").length,
      week: mine.filter((row) => row.state !== "cancelled" && Date.parse(row.createdAt) >= weekAgo).length,
      pending: mine.filter((row) => row.state === "pending").length,
      cancelled: mine.filter((row) => row.state === "cancelled").length,
    };
  });
}

/**
 * Group rows by the item they belong to — one card per course, workshop or
 * webinar, so an operator sees «this session has 12 seats, 3 unpaid».
 */
export function byItem(rows: IntakeRow[]): {
  slug: string;
  title: Localized | null;
  stream: IntakeStream;
  startsAt?: string;
  total: number;
  pending: number;
}[] {
  const map = new Map<string, { slug: string; title: Localized | null; stream: IntakeStream; startsAt?: string; total: number; pending: number }>();
  for (const row of rows) {
    if (row.stream === "site" || !row.itemSlug || row.state === "cancelled") continue;
    const key = `${row.stream}:${row.itemSlug}`;
    const entry = map.get(key) ?? { slug: row.itemSlug, title: row.itemTitle, stream: row.stream, startsAt: row.startsAt, total: 0, pending: 0 };
    entry.total += 1;
    if (row.state === "pending") entry.pending += 1;
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/** Free-text search across a stream: name, e-mail, item, source. */
export function matches(row: IntakeRow, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const title = row.itemTitle ? `${row.itemTitle.fa ?? ""} ${row.itemTitle.en ?? ""}` : "";
  return [row.name, row.email, row.itemSlug, title, INTAKE_SOURCE_LABEL[row.source] ?? row.source]
    .join(" ")
    .toLowerCase()
    .includes(q);
}

/** A CSV an operator can open in Excel — one stream at a time, never mixed. */
export function toCsv(rows: IntakeRow[]): string {
  const head = ["شناسه", "نام", "ایمیل", "آیتم", "وضعیت", "منبع", "تاریخ ثبت"];
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const lines = rows.map((row) =>
    [
      row.id,
      row.name,
      row.email,
      row.itemTitle?.fa || row.itemSlug || (row.stream === "site" ? "حساب سایت" : ""),
      INTAKE_STATE_LABEL[row.state],
      INTAKE_SOURCE_LABEL[row.source] ?? row.source,
      row.createdAt,
    ]
      .map((value) => cell(String(value)))
      .join(","),
  );
  return [head.map(cell).join(","), ...lines].join("\n");
}
