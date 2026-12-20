import type {
  Banner,
  BannerBarEntrance,
  BannerBarMotion,
  BannerBarStyle,
  BannerCtaKind,
  BannerEvent,
  BannerEventKind,
  BannerOrnament,
  BannerLayout,
  BannerPageKey,
  BannerPanelCorner,
  BannerPlacement,
  PopupDirection,
  PopupMotif,
  BannerPopup,
  BannerPopupMode,
  BannerStatus,
  BannerTemplate,
  BannerTheme,
  DraftStatus,
  LiveEventConfig,
} from "./types";
import type { Locale, Localized } from "./i18n/types";
import { effectiveLiveStatus } from "./academy-live";
import { isPublishedEducation } from "./academy/publication";

/**
 * The little an academy item needs to be a registration target. Kept structural
 * so the banner layer never imports the whole content model.
 */
export interface AcademyPickerItem {
  id: string;
  slug: string;
  title: Localized;
  type: string;
  price?: { fa: number; en: number };
  draftStatus?: DraftStatus;
  publishAt?: string;
  liveEvent?: Pick<LiveEventConfig, "status" | "startsAt" | "durationMin"> | null;
}

/* ══════════════════════════════════════════════════════════════
   The two things this tab manages
   ══════════════════════════════════════════════════════════════
   1. the site-wide bar under the header  (layout = bar)
   2. a pop-up you can anchor anywhere    (layout = modal)
   ══════════════════════════════════════════════════════════════ */

export const BANNER_TABS: { id: "bar" | "popup"; labelFa: string; hintFa: string }[] = [
  { id: "bar", labelFa: "نوار بالای سایت", hintFa: "یک نوار زیر هدر، در همهٔ صفحه‌ها" },
  { id: "popup", labelFa: "پاپ‌آپ", hintFa: "پنلی که هر جا و هر جهت بخواهید باز می‌شود" },
];

/** The bar's look. Every option is rendered by the site, none is decorative. */
export const BAR_MOTIONS: { id: BannerBarMotion; labelFa: string; hintFa: string }[] = [
  { id: "static", labelFa: "ثابت", hintFa: "متن آرام و خوانا" },
  { id: "marquee", labelFa: "روان", hintFa: "متن آرام حرکت می‌کند" },
  { id: "countdown", labelFa: "شمارش معکوس", hintFa: "زمان باقی‌مانده تا یک موعد" },
];

export const BAR_ENTRANCES: { id: BannerBarEntrance; labelFa: string }[] = [
  { id: "slide", labelFa: "از بالا" },
  { id: "fade", labelFa: "محو" },
  { id: "none", labelFa: "بدون حرکت" },
];

export const BAR_AUDIENCES: { id: "all" | "fa" | "en"; labelFa: string }[] = [
  { id: "all", labelFa: "همهٔ زبان‌ها" },
  { id: "fa", labelFa: "فقط فارسی" },
  { id: "en", labelFa: "فقط انگلیسی" },
];

export const BANNER_THEMES: {
  id: BannerTheme;
  labelFa: string;
  swatch: string;
  glow: string;
  ink: string;
  onDark: boolean;
}[] = [
  { id: "ink", labelFa: "شبانه", swatch: "#1e2230", glow: "#3c4358", ink: "#ffffff", onDark: true },
  { id: "gold", labelFa: "طلایی", swatch: "#a87d28", glow: "#d9b163", ink: "#ffffff", onDark: true },
  { id: "forest", labelFa: "زیتونی", swatch: "#5c6b3f", glow: "#93a06d", ink: "#ffffff", onDark: true },
  { id: "indigo", labelFa: "نیلی", swatch: "#3f4f8f", glow: "#7b8ac4", ink: "#ffffff", onDark: true },
  { id: "paper", labelFa: "کاغذی", swatch: "#f7f3ea", glow: "#e6dcc7", ink: "#2b2a26", onDark: false },
];

export const BANNER_CTAS: { kind: BannerCtaKind; labelFa: string }[] = [
  { kind: "none", labelFa: "بدون دکمه" },
  { kind: "link", labelFa: "لینک" },
  { kind: "signup", labelFa: "ثبت‌نام" },
  { kind: "course", labelFa: "دوره" },
  { kind: "webinar", labelFa: "وبینار" },
];

/* ── the session a banner announces ── */

export const EVENT_KINDS: { id: BannerEventKind; labelFa: string; hintFa: string }[] = [
  { id: "workshop", labelFa: "کارگاه", hintFa: "کلاس عملی با ظرفیت محدود" },
  { id: "webinar", labelFa: "وبینار", hintFa: "نشست آنلاین و رایگان" },
];

/** Labels the bar and the pop-ups use for each kind. */
export const EVENT_KIND_LABEL: Record<BannerEventKind, Localized> = {
  workshop: { fa: "کارگاه", en: "Workshop" },
  webinar: { fa: "وبینار", en: "Webinar" },
};

/** Durations offered in the panel (minutes). */
export const EVENT_DURATIONS: { value: number; labelFa: string }[] = [
  { value: 60, labelFa: "۱ ساعت" },
  { value: 90, labelFa: "۱ ساعت و نیم" },
  { value: 120, labelFa: "۲ ساعت" },
  { value: 180, labelFa: "۳ ساعت" },
  { value: 360, labelFa: "۶ ساعت" },
];

/**
 * Composed frames for a pop-up. Each one is a real layout, not a colour swap:
 *   announce  — a slim note: eyebrow, title, one line, button
 *   event     — a session card: kind, date + time, seats, button
 *   split     — artwork on one side, copy on the other
 *   poster    — a full-bleed image with the copy laid over it
 *   coupon    — a ticket with a dashed edge and a code
 *   countdown — a countdown to the session, in days / hours / minutes
 */
export const POPUP_TEMPLATES: {
  id: BannerTemplate;
  labelFa: string;
  hintFa: string;
  /** Best first pick for a session vs a plain announcement. */
  forEvent: boolean;
}[] = [
  { id: "announce", labelFa: "اعلان ساده", hintFa: "خط بالای عنوان، متن و دکمه", forEvent: false },
  { id: "event", labelFa: "کارت رویداد", hintFa: "نوع، تاریخ و ساعت، ظرفیت", forEvent: true },
  { id: "split", labelFa: "تصویر و متن", hintFa: "عکس یک طرف، متن طرف دیگر", forEvent: true },
  { id: "poster", labelFa: "پوستر", hintFa: "عکس تمام‌قد با نوشته روی آن", forEvent: true },
  { id: "coupon", labelFa: "بلیت / کد", hintFa: "لبه‌های بریده و یک کد", forEvent: false },
  { id: "countdown", labelFa: "شمارش معکوس", hintFa: "روز، ساعت و دقیقه تا شروع", forEvent: true },
  /* ── قالب‌های انیمیشنی: همان محتوا، یک طبقهٔ متحرک ── */
  { id: "petal", labelFa: "گلبرگ", hintFa: "گلبرگ‌های شناور در کادر", forEvent: true },
  { id: "starfall", labelFa: "ستاره‌باران", hintFa: "ستاره‌هایی که آرام می‌بارند", forEvent: true },
  { id: "sunrise", labelFa: "خورشید", hintFa: "خورشید و هالهٔ گرم بالای کادر", forEvent: false },
  { id: "confetti", labelFa: "میوه و کاغذرنگی", hintFa: "تکه‌های رنگی در حرکت", forEvent: true },
  { id: "dandelion", labelFa: "قاصدک", hintFa: "دانه‌های قاصدک در باد", forEvent: false },
];

/** The frames whose ornament layer actually moves. */
export const ANIMATED_TEMPLATES: BannerTemplate[] = ["petal", "starfall", "sunrise", "confetti", "dandelion"];

export function isAnimatedTemplate(template: BannerTemplate | undefined): boolean {
  return Boolean(template && ANIMATED_TEMPLATES.includes(template));
}

/** What may move inside an animated frame. */
export const POPUP_MOTIFS: { id: PopupMotif; labelFa: string }[] = [
  { id: "petal", labelFa: "گلبرگ" },
  { id: "dandelion", labelFa: "قاصدک" },
  { id: "star", labelFa: "ستاره" },
  { id: "sun", labelFa: "خورشید" },
  { id: "fruit", labelFa: "میوه" },
  { id: "spark", labelFa: "جرقه" },
  { id: "circle", labelFa: "دایره" },
];

export const POPUP_DIRECTIONS: { id: PopupDirection; labelFa: string }[] = [
  { id: "ltr", labelFa: "چپ به راست" },
  { id: "rtl", labelFa: "راست به چپ" },
  { id: "down", labelFa: "بالا به پایین" },
  { id: "up", labelFa: "پایین به بالا" },
];

/** One motif with the frame's own default when the panel has not chosen. */
export const TEMPLATE_MOTIF: Record<string, PopupMotif> = {
  petal: "petal",
  starfall: "star",
  sunrise: "sun",
  confetti: "fruit",
  dandelion: "dandelion",
};

export const TEMPLATE_DIRECTION: Record<string, PopupDirection> = {
  petal: "down",
  starfall: "down",
  sunrise: "up",
  confetti: "down",
  dandelion: "ltr",
};

const MOTIFS: PopupMotif[] = ["petal", "dandelion", "star", "sun", "fruit", "spark", "circle"];
const DIRECTIONS: PopupDirection[] = ["ltr", "rtl", "down", "up"];

function normalizeOrnament(raw: unknown): BannerOrnament | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const source = raw as Record<string, unknown>;
  const motif = MOTIFS.includes(source.motif as PopupMotif) ? (source.motif as PopupMotif) : undefined;
  const direction = DIRECTIONS.includes(source.direction as PopupDirection)
    ? (source.direction as PopupDirection)
    : undefined;
  const ornament: BannerOrnament = {
    ...(motif ? { motif } : {}),
    ...(direction ? { direction } : {}),
    spread: source.spread === "group" ? "group" : "mixed",
    /* A 0 would mean "no motion", which is `enabled:false`, not a speed. */
    density: Math.min(24, Math.max(4, Math.round(Number(source.density) || 12))),
    speed: Math.min(10, Math.max(2, Math.round(Number(source.speed) || 6))),
    enabled: source.enabled !== false,
  };
  return ornament;
}

/* ── a session in the panel's words ── */

const FA_MONTHS = [
  "ژانویه", "فوریه", "مارس", "آوریل", "مه", "ژوئن",
  "ژوئیه", "اوت", "سپتامبر", "اکتبر", "نوامبر", "دسامبر",
];

const two = (value: number) => String(value).padStart(2, "0");

/** «چهارشنبه ۲۱ مرداد · ۲۱:۰۰» — the session moment, short. */
export function eventWhen(event: BannerEvent | undefined, locale: Locale = "fa"): string {
  const ms = event?.sessionAt ? Date.parse(event.sessionAt) : NaN;
  if (Number.isNaN(ms)) return "";
  const date = new Date(ms);
  if (locale === "en") {
    return date.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }
  const weekday = WEEKDAYS.find((day) => day.value === date.getDay())?.labelFa ?? "";
  const hour = date.getHours();
  const clock = `${faNumber(((hour + 11) % 12) + 1)}:${faNumber(two(date.getMinutes()))} ${hour < 12 ? "صبح" : "شب"}`;
  return `${weekday} ${faNumber(String(date.getDate()))} ${FA_MONTHS[date.getMonth()]} · ${clock}`;
}

/** Persian digits for a short string. */
export function faNumber(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

/** «۲ ساعت» for the session length. */
export function eventDuration(event: BannerEvent | undefined, locale: Locale = "fa"): string {
  const minutes = event?.durationMinutes;
  if (!minutes || minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (locale === "en") {
    return [hours ? `${hours}h` : "", rest ? `${rest}m` : ""].filter(Boolean).join(" ");
  }
  if (!hours) return `${faNumber(rest)} دقیقه`;
  if (!rest) return `${faNumber(hours)} ساعت`;
  return `${faNumber(hours)} ساعت و ${faNumber(rest)} دقیقه`;
}

/** «۵ صندلی باقی مانده» for the seats pill. */
export function eventSeats(event: BannerEvent | undefined, locale: Locale = "fa"): string {
  const seats = event?.seatsLeft;
  if (seats === undefined || seats === null) return "";
  if (seats <= 0) return locale === "fa" ? "ظرفیت تکمیل" : "Fully booked";
  return locale === "fa" ? `${faNumber(seats)} صندلی باقی مانده` : `${seats} seats left`;
}

/** Split a remaining time into days / hours / minutes for the countdown frame. */
export function eventCountdown(event: BannerEvent | undefined, now: Date | number = Date.now()) {
  const ms = event?.sessionAt ? Date.parse(event.sessionAt) - nowMs(now) : NaN;
  if (Number.isNaN(ms) || ms <= 0) return null;
  const totalMinutes = Math.floor(ms / 60_000);
  return {
    days: Math.floor(totalMinutes / 1440),
    hours: Math.floor((totalMinutes % 1440) / 60),
    minutes: totalMinutes % 60,
  };
}

/* ── pop-up: where it lives and how it opens ── */

export const POPUP_MODES: { id: BannerPopupMode; labelFa: string; hintFa: string }[] = [
  { id: "floating", labelFa: "شناور", hintFa: "دکمه‌ای در گوشهٔ صفحه آن را باز می‌کند" },
  { id: "inline", labelFa: "داخل صفحه", hintFa: "همان‌جا در بخشی از صفحه می‌نشیند" },
];

export const POPUP_PAGES: { id: BannerPageKey; labelFa: string }[] = [
  { id: "any", labelFa: "همهٔ صفحه‌ها" },
  { id: "portfolio", labelFa: "پورتفولیو" },
  { id: "academy", labelFa: "آکادمی" },
  { id: "course", labelFa: "صفحهٔ دوره" },
  { id: "subpages", labelFa: "صفحات فرعی" },
  { id: "signup", labelFa: "ثبت‌نام" },
  { id: "login", labelFa: "ورود" },
  { id: "start", labelFa: "درخواست همکاری" },
];

/** Sections a pop-up can be pinned to, per page. */
export const POPUP_SECTIONS: Record<BannerPageKey, { id: string; labelFa: string }[]> = {
  any: [{ id: "any", labelFa: "کل صفحه (بدون بخش)" }],
  portfolio: [
    { id: "any", labelFa: "کل صفحه" },
    { id: "intro", labelFa: "معرفی" },
    { id: "works", labelFa: "آثار و پروژه‌ها" },
    { id: "trust", labelFa: "نوار اعتماد" },
    { id: "academy", labelFa: "پل آکادمی" },
    { id: "collaboration", labelFa: "همکاری" },
  ],
  academy: [
    { id: "any", labelFa: "کل صفحه" },
    { id: "categories", labelFa: "دسته‌بندی‌ها" },
    { id: "catalogue", labelFa: "فهرست دوره‌ها" },
    { id: "learn", labelFa: "چه یاد می‌گیرید" },
    { id: "curriculum", labelFa: "برنامهٔ درسی" },
    { id: "videos", labelFa: "ویدیوها" },
    { id: "portfolio", labelFa: "پل پورتفولیو" },
    { id: "testimonials", labelFa: "نظر هنرجویان" },
    { id: "process", labelFa: "مسیر شروع" },
  ],
  course: [
    { id: "any", labelFa: "کل صفحه" },
    { id: "hero", labelFa: "هدر دوره" },
    { id: "enroll", labelFa: "فرم ثبت‌نام" },
    { id: "curriculum", labelFa: "سرفصل‌ها" },
  ],
  subpages: [{ id: "any", labelFa: "کل صفحه" }],
  signup: [{ id: "any", labelFa: "کل صفحه" }],
  login: [{ id: "any", labelFa: "کل صفحه" }],
  start: [{ id: "any", labelFa: "کل صفحه" }],
};

export const POPUP_CORNERS: { id: BannerPanelCorner; labelFa: string }[] = [
  { id: "start", labelFa: "سمت راست/شروع" },
  { id: "end", labelFa: "سمت چپ/پایان" },
  { id: "full", labelFa: "تمام عرض" },
];

export const POPUP_TRIGGERS: { id: NonNullable<BannerPopup["trigger"]>; labelFa: string; hintFa: string }[] = [
  { id: "click", labelFa: "با یک دکمه", hintFa: "بازدیدکننده بازش می‌کند" },
  { id: "load", labelFa: "بعد از باز شدن صفحه", hintFa: "با تأخیر کوتاه" },
  { id: "scroll", labelFa: "با اسکرول", hintFa: "وقتی بخشی از صفحه دیده شد" },
  { id: "exit", labelFa: "قصد خروج", hintFa: "وقتی نشانگر به بالای صفحه می‌رود" },
];

export const POPUP_FREQUENCIES: { id: NonNullable<BannerPopup["frequency"]>; labelFa: string }[] = [
  { id: "once", labelFa: "یک‌بار برای همیشه" },
  { id: "session", labelFa: "یک‌بار در هر بازدید" },
  { id: "always", labelFa: "هر بار" },
];

export const POPUP_POSITIONS: { id: NonNullable<BannerPopup["position"]>; labelFa: string }[] = [
  { id: "center", labelFa: "وسط صفحه" },
  { id: "bottom", labelFa: "پایین صفحه" },
];

/** A ready-made starting point for a workshop or a webinar. */
export function eventPreset(kind: BannerEventKind): Partial<Banner> {
  const start = new Date(Date.now() + 7 * 86_400_000);
  start.setMinutes(0, 0, 0);
  start.setHours(19);
  return {
    event: {
      kind,
      title: kind === "webinar" ? { fa: "وبینار زنده", en: "Live webinar" } : { fa: "کارگاه عملی", en: "Hands-on workshop" },
      sessionAt: start.toISOString(),
      durationMinutes: kind === "webinar" ? 90 : 180,
      location: kind === "webinar" ? { fa: "آنلاین، در زوم", en: "Online, on Zoom" } : { fa: "استودیو آتلیه رزی", en: "Rosie Atelier studio" },
    },
    theme: kind === "webinar" ? "ink" : "forest",
    template: kind === "webinar" ? "countdown" : "event",
    eyebrow: { fa: kind === "webinar" ? "نشست آنلاین" : "ظرفیت محدود", en: kind === "webinar" ? "Online session" : "Limited seats" },
    cta: { kind: kind === "webinar" ? "webinar" : "course", label: { fa: "ثبت‌نام", en: "Register" } },
  };
}

/** Defaults shared by the panel and the site. */
export const POPUP_DEFAULTS: Required<BannerPopup> = {
  mode: "floating",
  page: "any",
  pages: [],
  section: "any",
  corner: "end",
  trigger: "click",
  delayMs: 1200,
  scrollPercent: 40,
  frequency: "once",
  position: "center",
};

/** Where a banner's button goes when it has no link of its own. */
export const PLACEMENT_SURFACE: Record<BannerPlacement, "bar" | "card" | "footer"> = {
  top: "bar",
  footer: "footer",
  home: "card",
  academy: "card",
  course: "bar",
  signup: "bar",
  login: "bar",
};

export type BannerSurface =
  | { scope: "all" }
  | { scope: "page"; path: string }
  | { scope: "course" };

/**
 * These legacy campaign records are retained verbatim in the content store and
 * admin panel, but are intentionally no longer served to public visitors.
 * Keeping this as a presentation rule avoids mutating seed, snapshot, or live
 * content (including Redis-backed installations).
 */
const PUBLICLY_SUPPRESSED_BANNER_IDS = new Set([
  "banner-webinar",
  "banner-portfolio-campaign",
]);

function isPubliclySuppressedBanner(banner: Banner): boolean {
  return PUBLICLY_SUPPRESSED_BANNER_IDS.has(banner.id);
}

/** Sub-pages a placement covers; `top` covers everything below it. */
const PLACEMENT_MATCH: Record<BannerPlacement, string[]> = {
  top: [],
  home: ["/portfolio"],
  academy: ["/academy"],
  course: ["/academy/*"],
  signup: ["/signup"],
  login: ["/login"],
  footer: [],
};

/** Is this banner meant for the given surface? */
export function bannerServes(banner: Banner, surface: BannerSurface): boolean {
  const placement = banner.placement ?? "top";
  /* Site-wide surfaces are rendered once by the layout, so a page-level query
     never returns them — otherwise the bar would win the page's one slot. */
  if (placement === "top" || placement === "footer") return surface.scope === "all";
  if (surface.scope === "course") return placement === "course";
  if (surface.scope === "all") return false;
  const paths = PLACEMENT_MATCH[placement] ?? [];
  return paths.some((pattern) =>
    pattern.endsWith("/*")
      ? surface.path.startsWith(pattern.slice(0, -1))
      : surface.path === pattern || surface.path === `${pattern}/`,
  );
}

const nowMs = (now: Date | number) => (typeof now === "number" ? now : now.getTime());

const parse = (value?: string): number | null => {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
};

export type BannerState = "published" | "scheduled" | "expired" | "paused" | "draft" | "archived";

/** The visible state of a banner at a moment in time, schedule included. */
export function bannerState(banner: Banner, now: Date | number = Date.now()): BannerState {
  switch (banner.status) {
    case "draft":
      return "draft";
    case "archived":
      return "archived";
    case "paused":
      return "paused";
    case "scheduled": {
      const starts = parse(banner.startsAt);
      return starts !== null && starts <= nowMs(now) ? "published" : "scheduled";
    }
    default: {
      const starts = parse(banner.startsAt);
      const ends = parse(banner.expiresAt);
      /* `expiresAt` is inclusive to the minute the admin typed: a bar set to
         end at 21:00 is still up at 21:00:30, and gone a minute later. */
      if (ends !== null && nowMs(now) >= ends + 59_999) return "expired";
      if (starts !== null && starts > nowMs(now)) return "scheduled";
      return "published";
    }
  }
}

/** Banners to render on a surface, richest first, at most `limit`. */
export function activeBanners(
  banners: Banner[] | undefined,
  surface: BannerSurface,
  options: { now?: Date | number; limit?: number } = {},
): Banner[] {
  const now = options.now ?? Date.now();
  const limit = options.limit ?? 1;
  return (banners ?? [])
    .filter((banner) => !isPubliclySuppressedBanner(banner))
    .filter((banner) => bannerState(banner, now) === "published")
    .filter((banner) => (banner.layout ?? "bar") !== "modal")
    .filter((banner) => bannerServes(banner, surface))
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    .slice(0, Math.max(0, limit));
}

/** Which panel tab a record belongs to. */
export function bannerTab(banner: Banner): "bar" | "popup" {
  return (banner.layout ?? "bar") === "modal" ? "popup" : "bar";
}

/** Is this record the site-wide bar? Bars must sit at `placement: top`. */
export function isBar(banner: Banner): boolean {
  return bannerTab(banner) === "bar" && (banner.placement ?? "top") === "top";
}

/** The live site-wide bar (highest priority wins). */
export function activeBar(banners: Banner[] | undefined, now: Date | number = Date.now()): Banner | undefined {
  return (banners ?? [])
    .filter((banner) => !isPubliclySuppressedBanner(banner))
    .filter(isBar)
    .filter((banner) => bannerState(banner, now) === "published")
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))[0];
}

/** Bar behaviour with defaults filled in. */
export function barStyle(banner: Banner): Required<Pick<BannerBarStyle, "motion" | "entrance" | "dismissible" | "audience">> & Pick<BannerBarStyle, "countdownTo" | "countdownLabel"> {
  const bar = banner.bar ?? {};
  return {
    motion: bar.motion ?? "static",
    entrance: bar.entrance ?? "slide",
    dismissible: bar.dismissible ?? banner.dismissible !== false,
    audience: bar.audience ?? "all",
    countdownTo: bar.countdownTo,
    countdownLabel: bar.countdownLabel,
  };
}

/** Pop-up behaviour with defaults filled in. */
export function popupSettings(banner: Banner): Required<BannerPopup> {
  const popup = banner.popup ?? {};
  return {
    mode: popup.mode ?? POPUP_DEFAULTS.mode,
    page: popup.page ?? POPUP_DEFAULTS.page,
    pages: Array.isArray(popup.pages) ? popup.pages : [],
    section: popup.section ?? POPUP_DEFAULTS.section,
    corner: popup.corner ?? POPUP_DEFAULTS.corner,
    trigger: popup.trigger ?? POPUP_DEFAULTS.trigger,
    delayMs: popup.delayMs ?? POPUP_DEFAULTS.delayMs,
    scrollPercent: popup.scrollPercent ?? POPUP_DEFAULTS.scrollPercent,
    frequency: popup.frequency ?? POPUP_DEFAULTS.frequency,
    position: popup.position ?? POPUP_DEFAULTS.position,
  };
}

/**
 * Pop-ups that belong to a page (and optionally a section).
 *
 * `page` is resolved from the panel's page key, so one record can live on every
 * page or on exactly one. Section filtering happens for inline panels only —
 * a floating pop-up is page-level by definition.
 */
export function popupsForPage(
  banners: Banner[] | undefined,
  page: BannerPageKey,
  options: { now?: Date | number; section?: string; pathname?: string } = {},
): Banner[] {
  const now = options.now ?? Date.now();
  return (banners ?? [])
    .filter((banner) => !isPubliclySuppressedBanner(banner))
    .filter((banner) => bannerTab(banner) === "popup")
    .filter((banner) => bannerState(banner, now) === "published")
    .filter((banner) => {
      const settings = popupSettings(banner);
      /* The multi-select wins when present; without a URL only the resolved
         key can be compared, which is what the panel previews do. */
      if (settings.pages.length > 0) {
        return options.pathname
          ? pagesServePath(settings.pages, options.pathname)
          : settings.pages.includes("any") || settings.pages.includes(page);
      }
      return settings.page === "any" || settings.page === page;
    })
    .filter((banner) => {
      const settings = popupSettings(banner);
      if (!options.section) return true;
      return settings.mode !== "inline" || settings.section === "any" || settings.section === options.section;
    })
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}

/**
 * The page key for a URL, used to match a pop-up's own `page` setting.
 * `/fa/portfolio/razieh` and `/fa/portfolio` both read as `portfolio`.
 */
export function pageKeyFor(pathname: string): BannerPageKey {
  const path = pathname.replace(/^\/(fa|en)(?=\/|$)/, "").replace(/\/$/, "");
  if (path === "" || path === "/portfolio") return "portfolio";
  if (path.startsWith("/portfolio")) return "portfolio";
  if (path === "/academy" || path === "/academy/") return "academy";
  if (path.startsWith("/academy/")) return "course";
  if (path.startsWith("/signup")) return "signup";
  if (path.startsWith("/login")) return "login";
  if (path.startsWith("/start")) return "start";
  return "any";
}

/**
 * Does this URL satisfy the chosen page keys? An absent list, an empty list or
 * `any` means every page — the behaviour records saved before page targeting
 * existed keep. `subpages` matches any nested detail URL (work pages, lessons).
 */
export function pagesServePath(pages: BannerPageKey[] | undefined, pathname: string): boolean {
  if (!Array.isArray(pages) || pages.length === 0 || pages.includes("any")) return true;
  const resolved = pageKeyFor(pathname);
  const depth = pathname.replace(/^\/(fa|en)(?=\/|$)/, "").split("/").filter(Boolean).length;
  return pages.some((key) => key === resolved || (key === "subpages" && depth >= 2));
}

/** The single floating pop-up for a page, if any. */
export function floatingPopupFor(
  banners: Banner[] | undefined,
  page: BannerPageKey,
  options: { now?: Date | number; pathname?: string } = {},
): Banner | undefined {
  const now = options.now ?? Date.now();
  return popupsForPage(banners, page, { now, pathname: options.pathname }).find(
    (banner) => popupSettings(banner).mode === "floating",
  );
}

/** Inline pop-ups for a page, optionally narrowed to one section. */
export function inlinePopupsFor(
  banners: Banner[] | undefined,
  page: BannerPageKey,
  section?: string,
  options: { now?: Date | number; pathname?: string } = {},
): Banner[] {
  const now = options.now ?? Date.now();
  return popupsForPage(banners, page, { now, section, pathname: options.pathname }).filter(
    (banner) => popupSettings(banner).mode === "inline",
  );
}

/** The frame a pop-up is drawn in, with a sane default per kind. */
export function popupTemplate(banner: Banner): BannerTemplate {
  if (banner.template) return banner.template;
  return banner.event ? "event" : "announce";
}

/** CTA destination for a banner, falling back to the sign-up page. */
export function bannerCtaHref(banner: Banner): string {
  /* A «ثبت‌نام» button always means the sign-up page: a stale record-level
     `href` (left over from another CTA kind) must never hijack it. */
  if (banner.cta?.kind === "signup") return banner.cta.href?.trim() || "/signup";
  return banner.cta?.href?.trim() || banner.href?.trim() || "";
}

/**
 * The event a banner's call to action points at.
 *
 * A webinar/workshop CTA is only "real" when it lands on a page where the
 * visitor can actually register. So the record is matched, in order, by:
 *
 *   1. the course/event id the panel stored (`cta.courseId`, `cta.eventId`),
 *   2. an explicit `href` shaped like a course path (`/academy/<slug>`),
 *   3. the announce-d event itself, matched by slug or by its title,
 *   4. the soonest open webinar/workshop (what a generic «ثبت‌نام در وبینار»
 *      button means when the campaign names no specific session).
 *
 * Only published items with an event that has not ended or been cancelled are
 * returned, so a CTA can never point at a page that refuses the registration.
 */
export function bannerEventTarget(
  banner: Banner,
  items: AcademyPickerItem[] | undefined,
  now: Date | number = Date.now(),
): AcademyPickerItem | undefined {
  const kind = banner.cta?.kind;
  /* A webinar button registers for a session; a course button may also enrol
     in a self-paced course, which has no schedule to be late for. */
  const wantsSession = kind === "webinar";
  const wantsCourse = kind === "course";
  if (!wantsSession && !wantsCourse) return undefined;

  const open = (items ?? []).filter((item) => {
    if (!isPublishedEducation(item)) return false;
    if (wantsSession && item.type !== "webinar" && item.type !== "workshop") return false;
    if (wantsCourse && item.type !== "course" && item.type !== "webinar" && item.type !== "workshop") return false;
    const status = effectiveLiveStatus(item.liveEvent, Number(now));
    return status === null || status === "scheduled" || status === "live";
  });
  if (!open.length) return undefined;

  /*
   * An explicit choice is honoured or refused, never swapped: if the admin
   * pinned this button to one session, registering the visitor for a different
   * one would be worse than showing no form at all.
   */
  const ids = [banner.cta?.courseId, banner.cta?.eventId].filter(Boolean) as string[];
  if (ids.length) {
    return ids.map((id) => open.find((item) => item.id === id)).find(Boolean);
  }

  const path = banner.cta?.href?.trim() ?? "";
  const fromPath = path.match(/^\/academy\/([^/?#]+)/);
  if (fromPath) {
    const slug = decodeURIComponent(fromPath[1]);
    return open.find((item) => item.slug === slug);
  }

  const eventTitle = banner.event?.title;
  const wanted = [eventTitle?.fa, eventTitle?.en].filter(Boolean).map((value) => value!.trim());
  if (wanted.length) {
    const titled = open.filter((item) => wanted.includes(item.title.fa.trim()) || wanted.includes(item.title.en.trim()));
    if (titled.length) return titled[0];
  }

  /*
   * Soonest session first: the next thing a visitor can still join. A webinar
   * button prefers real webinars over workshops on the same day, and a course
   * button prefers courses, because that is what the button promised.
   */
  const preference = (item: AcademyPickerItem) =>
    kind === "webinar" ? (item.type === "webinar" ? 0 : 1) : item.type === "course" ? 0 : 1;
  return [...open].sort((a, b) => {
    const byKind = preference(a) - preference(b);
    if (byKind !== 0) return byKind;
    const at = Date.parse(a.liveEvent?.startsAt ?? "") || Number.MAX_SAFE_INTEGER;
    const bt = Date.parse(b.liveEvent?.startsAt ?? "") || Number.MAX_SAFE_INTEGER;
    return at - bt;
  })[0];
}

/** The label a CTA button shows; the admin's label wins, then the defaults. */
export function bannerCtaLabel(banner: Banner): Localized {
  const custom = banner.cta?.label;
  if (custom && (custom.fa?.trim() || custom.en?.trim())) return custom;
  switch (banner.cta?.kind) {
    case "signup":
      return { fa: "ثبت‌نام رایگان", en: "Create account" };
    case "course":
      return { fa: "ثبت‌نام در دوره", en: "Enrol now" };
    case "webinar":
      return { fa: "ثبت‌نام در وبینار", en: "Save my seat" };
    case "link":
      return { fa: "بیشتر بدانید", en: "Learn more" };
    default:
      return { fa: "", en: "" };
  }
}

/** Why this banner is (not) visible, in the panel's words. */
export function bannerWhy(banner: Banner, now: Date | number = Date.now()): string {
  const state = bannerState(banner, now);
  if (state === "draft") return "پیش‌نویس است؛ هنوز منتشر نشده.";
  if (state === "archived") return "بایگانی شده و روی سایت نمی‌آید.";
  if (state === "paused") return "متوقف شده؛ روی سایت دیده نمی‌شود.";
  const starts = parse(banner.startsAt);
  if (state === "scheduled" && starts !== null) {
    return `از ${new Date(starts).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" })} روی سایت می‌آید.`;
  }
  const ends = parse(banner.expiresAt);
  if (ends !== null && ends > nowMs(now)) {
    return `تا ${new Date(ends).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" })} روی سایت می‌ماند.`;
  }
  return "همین حالا روی سایت دیده می‌شود.";
}

/** Weekday labels in the Persian calendar week (Saturday first). */
export const WEEKDAYS: { value: number; labelFa: string }[] = [
  { value: 6, labelFa: "شنبه" },
  { value: 0, labelFa: "یکشنبه" },
  { value: 1, labelFa: "دوشنبه" },
  { value: 2, labelFa: "سه‌شنبه" },
  { value: 3, labelFa: "چهارشنبه" },
  { value: 4, labelFa: "پنجشنبه" },
  { value: 5, labelFa: "جمعه" },
];

/** `datetime-local` value for an ISO string, in the admin's timezone. */
export function toDateInput(iso?: string): string {
  const ms = parse(iso);
  if (ms === null) return "";
  const date = new Date(ms);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/* ══════════════════════════════════════════════════════════════
   Normalisation — every stored record is repaired on read
   ══════════════════════════════════════════════════════════════ */

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

const normalizeLocalized = (value: unknown): Localized | undefined => {
  if (typeof value === "string") {
    const trimmed = text(value);
    return trimmed ? { fa: trimmed, en: trimmed } : undefined;
  }
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const fa = text(record.fa);
  const en = text(record.en);
  if (!fa && !en) return undefined;
  return { fa: fa ?? en ?? "", en: en ?? fa ?? "" };
};

/** ISO string from a date input value, or undefined when empty/invalid. */
export function normalizeBannerDate(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? undefined : new Date(ms).toISOString();
}

const PLACEMENT_IDS: BannerPlacement[] = ["top", "home", "academy", "course", "signup", "login", "footer"];

/** Placement options, in the order an operator thinks about them. */
export const BANNER_PLACEMENTS: { id: BannerPlacement; labelFa: string; hintFa: string }[] = [
  { id: "top", labelFa: "نوار بالای سایت", hintFa: "همهٔ صفحه‌ها" },
  { id: "home", labelFa: "صفحهٔ پورتفولیو", hintFa: "کارت داخل صفحه" },
  { id: "academy", labelFa: "صفحهٔ آکادمی", hintFa: "کارت داخل صفحه" },
  { id: "course", labelFa: "صفحهٔ دوره", hintFa: "بالای محتوا" },
  { id: "signup", labelFa: "ثبت‌نام", hintFa: "بالای فرم" },
  { id: "login", labelFa: "ورود", hintFa: "بالای فرم" },
  { id: "footer", labelFa: "بالای فوتر", hintFa: "پایان صفحه" },
];

/** Repair bar settings; unknown values fall back to the defaults. */
export function normalizeBar(input: unknown): BannerBarStyle | undefined {
  if (!input || typeof input !== "object") return undefined;
  const raw = input as Record<string, unknown>;
  const bar: BannerBarStyle = {
    motion: BAR_MOTIONS.some((entry) => entry.id === raw.motion) ? (raw.motion as BannerBarMotion) : undefined,
    entrance: BAR_ENTRANCES.some((entry) => entry.id === raw.entrance) ? (raw.entrance as BannerBarEntrance) : undefined,
    audience: BAR_AUDIENCES.some((entry) => entry.id === raw.audience)
      ? (raw.audience as BannerBarStyle["audience"])
      : undefined,
    dismissible: typeof raw.dismissible === "boolean" ? raw.dismissible : undefined,
    countdownTo: normalizeBannerDate(raw.countdownTo),
    countdownLabel: text(raw.countdownLabel),
  };
  return Object.values(bar).some((value) => value !== undefined) ? bar : undefined;
}

/** Repair pop-up settings; unknown values fall back to the defaults. */
/**
 * Unknown keys are dropped and duplicates collapsed; an empty result reads as
 * «every page», so a record saved before this field existed keeps its behaviour.
 */
function normalizePageKeys(value: unknown): BannerPageKey[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const keys = value.filter((key): key is BannerPageKey => POPUP_PAGES.some((entry) => entry.id === key));
  return keys.length > 0 ? Array.from(new Set(keys)) : undefined;
}

export function normalizePopup(input: unknown): BannerPopup | undefined {
  if (!input || typeof input !== "object") return undefined;
  const raw = input as Record<string, unknown>;
  const delayMs = Number(raw.delayMs);
  const scrollPercent = Number(raw.scrollPercent);
  const popup: BannerPopup = {
    mode: POPUP_MODES.some((entry) => entry.id === raw.mode) ? (raw.mode as BannerPopup["mode"]) : undefined,
    page: POPUP_PAGES.some((entry) => entry.id === raw.page) ? (raw.page as BannerPageKey) : undefined,
    pages: normalizePageKeys(raw.pages),
    section: text(raw.section),
    corner: POPUP_CORNERS.some((entry) => entry.id === raw.corner) ? (raw.corner as BannerPanelCorner) : undefined,
    trigger: POPUP_TRIGGERS.some((entry) => entry.id === raw.trigger) ? (raw.trigger as BannerPopup["trigger"]) : undefined,
    frequency: POPUP_FREQUENCIES.some((entry) => entry.id === raw.frequency)
      ? (raw.frequency as BannerPopup["frequency"])
      : undefined,
    position: POPUP_POSITIONS.some((entry) => entry.id === raw.position)
      ? (raw.position as BannerPopup["position"])
      : undefined,
    delayMs: Number.isFinite(delayMs) ? Math.min(Math.max(delayMs, 0), 30_000) : undefined,
    scrollPercent: Number.isFinite(scrollPercent) ? Math.min(Math.max(scrollPercent, 5), 95) : undefined,
  };
  return Object.values(popup).some((value) => value !== undefined) ? popup : undefined;
}

/** Repair a session block; an unknown kind falls back to `workshop`. */
export function normalizeEvent(input: unknown): BannerEvent | undefined {
  if (!input || typeof input !== "object") return undefined;
  const raw = input as Record<string, unknown>;
  const seats = Number(raw.seatsLeft);
  const minutes = Number(raw.durationMinutes);
  const event: BannerEvent = {
    kind: EVENT_KINDS.some((entry) => entry.id === raw.kind) ? (raw.kind as BannerEventKind) : "workshop",
    title: normalizeLocalized(raw.title),
    sessionAt: normalizeBannerDate(raw.sessionAt),
    durationMinutes: Number.isFinite(minutes) && minutes > 0 ? Math.min(minutes, 1440) : undefined,
    location: normalizeLocalized(raw.location),
    seatsLeft: Number.isFinite(seats) && seats >= 0 ? Math.floor(seats) : undefined,
  };
  return event.sessionAt || event.title ? event : undefined;
}

/**
 * Repair one stored banner. Unknown fields are dropped, legacy shapes are
 * upgraded, and an invalid date never becomes a permanently hidden banner.
 */
export function normalizeBanner(input: unknown, index = 0): Banner {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const status = raw.status;
  const ctaRaw = (raw.cta && typeof raw.cta === "object" ? raw.cta : {}) as Record<string, unknown>;
  const ctaKind = BANNER_CTAS.some((entry) => entry.kind === ctaRaw.kind)
    ? (ctaRaw.kind as NonNullable<Banner["cta"]>["kind"])
    : undefined;
  return {
    id: text(raw.id) ?? `banner-${index + 1}`,
    title: normalizeLocalized(raw.title) ?? { fa: "", en: "" },
    text: normalizeLocalized(raw.text) ?? { fa: "", en: "" },
    href: typeof raw.href === "string" ? raw.href.trim() : "",
    enabled: raw.enabled !== false,
    placement: PLACEMENT_IDS.includes(raw.placement as BannerPlacement) ? (raw.placement as BannerPlacement) : "top",
    status: ["draft", "scheduled", "published", "paused", "archived"].includes(String(status))
      ? (status as BannerStatus)
      : raw.enabled === false
        ? "paused"
        : "published",
    theme: BANNER_THEMES.some((entry) => entry.id === raw.theme) ? (raw.theme as BannerTheme) : undefined,
    eyebrow: normalizeLocalized(raw.eyebrow),
    badge: normalizeLocalized(raw.badge),
    startsAt: normalizeBannerDate(raw.startsAt),
    expiresAt: normalizeBannerDate(raw.expiresAt),
    weekdays: Array.isArray(raw.weekdays)
      ? Array.from(
          new Set(
            raw.weekdays
              .map((day) => Number(day))
              .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6),
          ),
        ).sort()
      : undefined,
    priority: Number.isFinite(Number(raw.priority)) ? Number(raw.priority) : 0,
    dismissible: raw.dismissible !== false,
    layout: ["bar", "card", "modal"].includes(String(raw.layout)) ? (raw.layout as BannerLayout) : undefined,
    image: text(raw.image),
    bar: normalizeBar(raw.bar),
    popup: normalizePopup(raw.popup),
    pages: normalizePageKeys(raw.pages),
    event: normalizeEvent(raw.event),
    template: POPUP_TEMPLATES.some((entry) => entry.id === raw.template)
      ? (raw.template as BannerTemplate)
      : undefined,
    code: text(raw.code),
    ornament: normalizeOrnament(raw.ornament),
    cta: ctaKind
      ? {
          kind: ctaKind,
          label: normalizeLocalized(ctaRaw.label),
          href: typeof ctaRaw.href === "string" ? ctaRaw.href.trim() : undefined,
          courseId: typeof ctaRaw.courseId === "string" ? ctaRaw.courseId : undefined,
          eventId: typeof ctaRaw.eventId === "string" ? ctaRaw.eventId : undefined,
        }
      : undefined,
  };
}

/** Normalize a whole banner collection (persisted documents and requests). */
export function normalizeBanners(input: unknown): Banner[] {
  return Array.isArray(input) ? input.map((entry, index) => normalizeBanner(entry, index)) : [];
}
