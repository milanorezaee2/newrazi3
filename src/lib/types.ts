import type { Localized } from "./i18n/types";

export type ID = string;

export interface Category {
  id: ID;
  slug: string;
  name: Localized;
  description: Localized;
  image: string;
  featured: boolean;
  order: number;
}

export interface Space {
  id: ID;
  slug: string;
  name: Localized;
  image: string;
  order: number;
}

export type ArtistStatus = "pending" | "approved" | "rejected";

export interface ArtistServiceItem {
  id: string;
  title: Localized;
  category: "patina" | "custom_pattern" | "canvas_art" | "interior_consulting" | "sculpture_craft" | "other";
  categoryLabel?: Localized;
  description: Localized;
  price: { fa: number; en: number };
  priceUnit?: Localized;
  deliveryTime?: Localized;
  image: string;
  gallery?: string[];
  featured?: boolean;
  active?: boolean;
}

export interface ArtistSubscription {
  planId: "starter" | "pro" | "studio";
  planName: Localized;
  status: "active" | "inactive" | "expired" | "trial";
  validUntil: string;
  autoRenew: boolean;
  badge?: Localized;
}

export interface ClientInquiry {
  id: string;
  artistId: string;
  serviceId?: string;
  serviceTitle?: Localized;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  projectType: string;
  scopeOrDimensions?: string;
  estimatedBudget?: string;
  message: string;
  status: "pending" | "in_discussion" | "accepted" | "completed" | "archived";
  createdAt: string;
}

export interface Artist {
  id: ID;
  slug: string;
  name: Localized;
  profession: Localized;
  bio: Localized;
  avatar: string;
  cover: string;
  location: Localized;
  social: { instagram?: string; behance?: string; website?: string };
  featured: boolean;
  followers: number;
  rating: number;
  reviewsCount: number;
  /** Free-form tags used for filtering and display (e.g. "botanical", "geometric") */
  tags?: string[];
  /** Linked user account id — set when artist registers via /creators/join */
  userId?: ID;
  /** Extra fields captured at signup time */
  signupPhone?: string;
  signupCity?: string;
  signupSpecialty?: string;
  signupPortfolioUrl?: string;
  /** Studio / brand name given by the designer at signup */
  signupStudio?: string;
  /** Years of practice, as declared at signup (free text, 1–60) */
  signupExperience?: string;
  /** Delivery formats the designer said they will upload (format ids) */
  signupFormats?: string[];
  /** Product families the designer works in (family ids) */
  signupFamilies?: string[];
  /** When the seller terms were accepted during registration */
  signupTermsAt?: string;
  /** Admin rejection note, optionally set when status → "rejected" */
  rejectionNote?: string;
  /**
   * Approval status:
   *   "pending"  — newly registered, awaiting admin review
   *   "approved" — visible on the site
   *   "rejected" — hidden; admin can re-approve
   * Seed artists and site-owned artists default to "approved".
   */
  status?: ArtistStatus;
  /** Revenue share percentage (0–100). Default: platform policy. */
  revenueSharePct?: number;
  /** License text the artist's designs are sold under */
  licenseType?: "standard" | "exclusive" | "custom";
  licenseNote?: Localized;
  /** Pro subscription details for exclusive showcase & features */
  subscription?: ArtistSubscription;
  /** Custom services & crafts offered (e.g. patina, wall finishes, bespoke canvas) */
  services?: ArtistServiceItem[];
  /** Direct client inquiries & project leads */
  inquiries?: ClientInquiry[];
  /** Flag whether accepting custom commissions / inquiries */
  acceptsCommissions?: boolean;
  commissionNotice?: Localized;
}

/**
 * Editorial approval state of a pattern.
 *
 *   "draft"         — the artist is still working on it; nobody else sees it.
 *   "pending_review"— submitted by the artist, waiting for an admin decision.
 *   "published"     — visible on the public site.
 *   "rejected"      — the admin declined it; the artist may revise and resubmit.
 *
 * Only "published" patterns reach the public pages. Patterns that predate this
 * field are migrated to "published" so the existing catalogue does not change.
 */
export type PatternStatus = "draft" | "pending_review" | "published" | "rejected";

export interface PatternSpec {
  repeat: Localized;
  dpi: string;
  formats: string;
  colors: number;
  scale: Localized;
}

/**
 * A Spoonflower-style colourway: same design, different colour treatment.
 * Each colourway has its own preview image + brand hex for the swatch dot.
 */
export interface Colorway {
  id: ID;
  name: Localized;
  /** Swatch colour shown as a circle on cards */
  hex: string;
  /** Preview image for this colourway (pattern / wallpaper / fabric photo) */
  image: string;
  /** Optional extra gallery frames for this colourway */
  gallery?: string[];
  isDefault?: boolean;
}

export interface Pattern {
  id: ID;
  sku: string;
  slug: string;
  title: Localized;
  description: Localized;
  image: string;
  gallery: string[];
  categoryId: ID;
  spaceIds: ID[];
  artistId: ID | null; // null → site-owned pattern
  /**
   * Editorial approval state. Only "published" patterns are shown publicly.
   * Site-owned patterns and migrated legacy records are "published".
   */
  status?: PatternStatus;
  /** Admin rejection note, shown to the artist when status is "rejected" */
  rejectionNote?: string;
  /** When the pattern was submitted for review / last status change */
  submittedAt?: string;
  price: { fa: number; en: number };
  specs: PatternSpec;
  /** Accent colours inside the design (legacy / detail strip) */
  palette: string[];
  /**
   * Available colourways (Spoonflower-style). When present, cards show circular
   * swatches and the main image switches with the selected colourway.
   */
  colorways?: Colorway[];
  tags: string[];
  featured: boolean;
  trending: boolean;
  bestSeller: boolean;
  isNew: boolean;
  createdAt: string;
  likes: number;
}

export interface ColorOption {
  id: ID;
  name: Localized;
  hex: string;
  image: string;
  stock: number;
}

export interface ProductSpec {
  label: Localized;
  value: Localized;
}

export interface Product {
  id: ID;
  sku: string;
  slug: string;
  title: Localized;
  description: Localized;
  categoryId: ID;
  /**
   * Product family (see `lib/data/families.ts`) — the real surface the product is
   * made for: wallpaper, home fabric, curtain, cushion, bedspread, tablecloth,
   * upholstery fabric or wall art. Optional: products created before the taxonomy
   * exist are grouped under «سایر محصولات» in the shop.
   */
  familyId?: ID | null;
  patternId: ID | null;
  artistId: ID | null; // null → site-owned
  price: { fa: number; en: number };
  compareAt?: { fa: number; en: number };
  colors: ColorOption[];
  sizes: Localized[];
  specs: ProductSpec[];
  materials: Localized;
  featured: boolean;
  bestSeller: boolean;
  isNew: boolean;
  order: number;
}

export interface PortfolioBlock {
  type: "text" | "image" | "quote" | "pair";
  text?: Localized;
  image?: string;
  images?: string[];
  caption?: Localized;
}

export type DraftStatus = "draft" | "pending_review" | "published" | "rejected";

/** One step of the case study: what was done and why (admin-authored, bilingual). */
export interface CaseStudyStep {
  title: Localized;
  text: Localized;
  /** Optional supporting image from the work's gallery or an uploaded file. */
  image?: string;
}

/** A measured result shown as a big number next to a short label. */
export interface CaseStudyMetric {
  label: Localized;
  value: string;
}

/**
 * Case-study layer of a portfolio work: problem → process → outcome → tools.
 * Everything is optional so legacy records keep rendering as a plain gallery.
 */
export interface CaseStudy {
  problem?: Localized;
  process?: CaseStudyStep[];
  outcome?: Localized;
  outcomeMetrics?: CaseStudyMetric[];
  /** Free-form tool/material names, shown as chips. */
  tools?: string[];
}

/** Admin-authored student quote. Only rendered when an admin adds one. */
export interface Testimonial {
  id: ID;
  /** Person's display name. */
  name: string;
  /** Course/workshop they attended, used for the sub-line. */
  course?: Localized;
  quote: Localized;
  /** 1–5, optional. */
  rating?: number;
  /** Academy slug the quote belongs to; empty means "shown on the academy page". */
  educationSlug?: string;
  featured?: boolean;
}

export interface Portfolio {
  /** Public placement. Legacy CMS records default to site; artist submissions stay in artist portfolios. */
  showcase?: "site" | "artist";
  id: ID;
  slug: string;
  title: Localized;
  subtitle: Localized;
  intro: Localized;
  story: PortfolioBlock[];
  cover: string;
  gallery: string[];
  artistId: ID | null;
  patternIds: ID[];
  productIds: ID[];
  client: Localized;
  location: Localized;
  year: number;
  scope: Localized;
  categoryId: ID;
  featured: boolean;
  isProject: boolean;
  size: "hero" | "tall" | "wide" | "square";
  /**
   * Self-service publishing workflow:
   *   draft           → saved by artist, not submitted
   *   pending_review  → submitted by artist, awaiting admin
   *   published       → approved and live on site
   *   rejected        → admin rejected (with optional rejectionNote)
   */
  draftStatus?: DraftStatus;
  rejectionNote?: string;
  /** Structured case study rendered between the intro and the story blocks. */
  caseStudy?: CaseStudy;
  /**
   * Optional release time (ISO string). A future value keeps the work out of
   * every public surface until the moment arrives — see isPublishedPortfolio.
   */
  publishAt?: string;
}

/**
 * Three distinct content types for the Academy:
 *   course   — pre-recorded instructional videos (uploaded by admin)
 *   workshop — can be online (live session link) or offline (in-person)
 *   webinar  — always online, streamed via device camera/mic
 */
export type EducationType = "course" | "workshop" | "webinar";
export type Difficulty = "beginner" | "intermediate" | "advanced";

export type ReservationStatus = "reserved" | "cancelled" | "attended";

export interface AcademyReservation {
  id: ID;
  eventSlug: string;
  /** "course" entries are self-paced enrollments; workshop/webinar entries are live-event seats. */
  eventType: "course" | "workshop" | "webinar";
  eventTitle: Localized;
  startsAt: string;
  userId?: ID;
  name: string;
  email: string;
  createdAt: string;
  status: ReservationStatus;
  /** Whether payment confirmation is required before access may be granted. */
  paymentRequired?: boolean;
  /** Whether an administrator or a free enrolment has granted protected course/live access. */
  accessGranted?: boolean;
  reminderSentAt?: string;
  /** Where the enrollment came from (?from=…): portfolio, academy, direct, … */
  source?: string;
}

export type LiveEventStatus = "scheduled" | "live" | "ended" | "cancelled";

/** A single uploaded video file for a course lesson */
export interface CourseVideoFile {
  id: string;
  title: Localized;
  /** Same-origin access-controlled stream endpoint. */
  url: string;
  /** File size in bytes */
  sizeBytes?: number;
  /** Duration in seconds */
  durationSec?: number;
  /** Stable association with an item in the course curriculum. */
  lessonId?: string;
  /** Public preview flag. Videos are private by default when this is absent. */
  free?: boolean;
  /** Upload timestamp ISO string */
  uploadedAt: string;
  /** Private object-store key; server-only and stripped before public serialization. */
  storageKey?: string;
}

export interface LessonItem {
  id: string;
  title: Localized;
  durationMin: number;
  free?: boolean;
}

/** Webinar live-stream configuration. External services must provide the HLS output; this app does not ingest RTMP. */
export interface WebinarStreamConfig {
  /** "camera" uses browser WebRTC P2P; "external" proxies HLS from a separately configured service. */
  source: "camera" | "external";
  /** Legacy metadata only. RTMP ingest/conversion is not implemented by this application. */
  rtmpUrl?: string;
  /** Public HTTPS HLS playback URL provided by the external service (when source = "external"). */
  hlsUrl?: string;
  /** Whether chat is enabled during the webinar */
  chatEnabled?: boolean;
  /** Whether Q&A panel is enabled */
  qaEnabled?: boolean;
  /** Max simultaneous viewers (0 = unlimited) */
  maxViewers?: number;
}

/**
 * Live / event configuration — shared by workshops and webinars.
 * For workshops: isOnline=false means in-person (no meetLink required).
 * For webinars: always online, uses webinarStream config.
 */
export interface LiveEventConfig {
  /** ISO datetime string of the event start */
  startsAt: string;
  /** Duration in minutes */
  durationMin: number;
  /** Maximum number of participants (0 = unlimited) */
  capacity: number;
  /** Current registered participants count */
  registeredCount: number;
  /**
   * Whether this event is online (true) or offline/in-person (false).
   * Webinars are always online. Workshops can be either.
   */
  isOnline: boolean;
  /** Online meeting link (Zoom, Google Meet, etc.) — required when isOnline=true for workshops */
  meetLink?: string;
  /** Platform label shown to users (e.g. "Zoom", "Google Meet") */
  platform?: string;
  /** Physical venue address — used when isOnline=false */
  venue?: Localized;
  /** Current status of the live event */
  status: LiveEventStatus;
  /** Recording URL or uploaded video URL — available after the event ends */
  recordingUrl?: string;
  /** Whether the recording is downloadable by registered users */
  recordingDownloadable?: boolean;
  /** Whether the recording is publicly available (not just for registrants) */
  recordingPublic?: boolean;
  /** @deprecated Use instructorName / hostName. Kept for backward compatibility. */
  hostName?: Localized;
  /** @deprecated Use instructorNameCustom / hostNameCustom. */
  hostNameCustom?: boolean;

  /** ── مدرس (instructor) — هم انتخاب از لیست، هم ورود دستی + عکس ── */
  /** Whether to use a custom instructor entry instead of selecting from existing artists */
  instructorNameCustom?: boolean;
  /** Selected instructor artist id (when instructorNameCustom is false) */
  instructorId?: ID;
  /** Custom instructor name (when instructorNameCustom is true). Farsi-only string. */
  instructorName?: string;
  /** Instructor photo URL (optional — uploaded via image picker) */
  instructorPhoto?: string;

  /** ── میزبان (host) — هم انتخاب از لیست، هم ورود دستی + عکس ── */
  hostCustom?: boolean;
  /** Selected host artist id (when hostCustom is false) */
  hostId?: ID;
  /** Custom host name (when hostCustom is true). Farsi-only string. */
  hostNameFa?: string;
  /** Host photo URL (optional) */
  hostPhoto?: string;

  /** Whether registration/enrollment is currently open */
  registrationOpen?: boolean;
  /** Certificate issued after attendance */
  certificateEnabled?: boolean;
  /** Tags / topics covered in the event */
  tags?: string[];
  /** Webinar-specific stream config (only relevant for type="webinar") */
  webinarStream?: WebinarStreamConfig;
}

export interface EducationItem {
  id: ID;
  slug: string;
  type: EducationType;
  /**
   * A teacher who is not in the studio's list. Filled only when the content is
   * owned/taught by someone other than the studio's own teacher; the public
   * page falls back to this name when no instructor artist is set.
   */
  ownerName?: string;
  title: Localized;
  excerpt: Localized;
  body: Localized;
  image: string;
  authorId: ID;
  difficulty: Difficulty;
  durationMin: number;
  lessons: number;
  /** Detailed lesson list — when present, replaces the auto-generated numbered list */
  lessonList?: LessonItem[];
  /**
   * Uploaded video files for courses.
   * Each entry = one lesson video. Only relevant for type="course".
   */
  videoFiles?: CourseVideoFile[];
  price?: { fa: number; en: number };
  /**
   * Where a paid seat is paid. Optional: a priced item without a link keeps the
   * old "we will arrange payment" flow, while a link turns the registration into
   * a real checkout step.
   */
  paymentUrl?: string;
  /** One line beside the price («پرداخت اقساطی»، «شامل فایلهای دوره»). */
  paymentNote?: Localized;
  /**
   * دستهٔ دلخواه — a category the admin typed instead of picking one from the
   * shipped list. When set it wins over `categoryId`, so a workshop can be filed
   * under a heading that did not exist when the site was built.
   */
  categoryLabel?: Localized;
  categoryId: ID;
  patternIds: ID[];
  productIds: ID[];
  featured: boolean;
  popular: boolean;
  publishedAt: string;
  /** Live event configuration — required for type "workshop" or "webinar" */
  liveEvent?: LiveEventConfig;
  /** Same draft/publish workflow as Portfolio */
  draftStatus?: DraftStatus;
  rejectionNote?: string;
  /** Optional release time (ISO string); future values stay public-invisible. */
  publishAt?: string;
}

export interface Story {
  id: ID;
  slug: string;
  artistId: ID;
  title: Localized;
  excerpt: Localized;
  body: Localized;
  image: string;
  publishedAt: string;
}

export interface Collection {
  id: ID;
  slug: string;
  title: Localized;
  description: Localized;
  cover: string;
  patternIds: ID[];
  productIds: ID[];
}

export type HomeSectionKey =
  | "hero"
  | "discovery"
  | "trending"
  | "bestSellers"
  | "newPatterns"
  | "artists"
  | "portfolios"
  | "styles"
  | "spaces"
  | "exclusive"
  | "projects"
  | "education"
  | "b2b"
  | "custom"
  | "stories"
  | "newsletter";

export interface HomeSection {
  key: HomeSectionKey;
  enabled: boolean;
  order: number;
}

/**
 * Where a banner may appear. `top` is the site-wide bar; the rest are page slots.
 * The storefront's `shop` is retired and normalized away on read.
 */
export type BannerPlacement = "top" | "home" | "academy" | "course" | "signup" | "login" | "footer";

/** Palette of a banner; the site maps each id to its own colours. */
export type BannerTheme = "ink" | "gold" | "forest" | "indigo" | "paper";

/** What the banner's button does — «ثبت‌نام کاربر» is a first-class kind. */
export type BannerCtaKind = "none" | "link" | "signup" | "course" | "webinar";

/**
 * How the record is presented.
 *  bar   — the site-wide strip under the header
 *  card  — a composed panel inside a page
 *  modal — a pop-up (floating or inline)
 */
export type BannerLayout = "bar" | "card" | "modal";

/**
 * How the site-wide bar behaves.
 *  static    — a plain line under the header
 *  marquee   — the text scrolls continuously
 *  countdown — the bar carries a countdown to `countdownTo`
 */
export type BannerBarMotion = "static" | "marquee" | "countdown";

/** Entrance animation of the bar. */
export type BannerBarEntrance = "slide" | "fade" | "none";

export interface BannerBarStyle {
  /** Default: static. */
  motion?: BannerBarMotion;
  /** ISO deadline for the countdown; ignored by the other motions. */
  countdownTo?: string;
  /** Persian label shown before the remaining time. */
  countdownLabel?: string;
  /** Default: slide. */
  entrance?: BannerBarEntrance;
  /** Default: true. */
  dismissible?: boolean;
  /** Locale-sensitive copy on one side; default: site-wide. */
  audience?: "all" | "fa" | "en";
}

/**
 * A live event a banner is announcing — a workshop or a webinar.
 *
 * The event carries its own time, so the bar and the pop-ups can say
 * «چهارشنبه ۲۱:۰۰» and count down to the session itself, independently of how
 * long the banner stays on the site.
 */
export type BannerEventKind = "workshop" | "webinar";

export interface BannerEvent {
  kind: BannerEventKind;
  /** Title of the session, e.g. «کارگاه طراحی پترن». */
  title?: Localized;
  /** ISO moment the session starts. */
  sessionAt?: string;
  /** Session length in minutes; used for «۲ ساعت» labels. */
  durationMinutes?: number;
  /** Persian label of how one joins, e.g. «آنلاین در زوم». */
  location?: Localized;
  /** Seats left, shown as a pill. */
  seatsLeft?: number;
}

/** The composed frame a pop-up is drawn in. */
export type BannerTemplate =
  | "announce"
  | "event"
  | "split"
  | "poster"
  | "coupon"
  | "countdown"
  /* ── the animated set: same record, a moving ornament in the frame ── */
  | "petal"
  | "starfall"
  | "sunrise"
  | "confetti"
  | "dandelion";

/** The moving elements the animated frames draw. */
export type PopupMotif = "petal" | "dandelion" | "star" | "sun" | "fruit" | "spark" | "circle";

/** Which way the motif travels. `grouped` = one cluster, mixed = scattered. */
export type PopupMotion = "group" | "mixed";

/** Travel direction of the motif. */
export type PopupDirection = "ltr" | "rtl" | "down" | "up";

/**
 * The animated ornament layer of a pop-up.
 *
 * Absent means «no ornament», so every record saved before this existed looks
 * exactly as it did. The panel writes it in one small block: what moves, which
 * way, and whether it travels alone or as a cluster.
 */
export interface BannerOrnament {
  motif?: PopupMotif;
  direction?: PopupDirection;
  spread?: PopupMotion;
  /** Elements on screen: 4–24. */
  density?: number;
  /** 0–10 — seconds for one full pass; higher is calmer. */
  speed?: number;
  /** Not paused, just paused by the visitor's own motion preference. */
  enabled?: boolean;
}

/**
 * Where a pop-up is anchored.
 *  floating — a button that opens the pop-up on demand
 *  inline   — drops into the page at a named spot, in flow
 */
export type BannerPopupMode = "floating" | "inline";

/** Which edge of the screen the floating panel sits against. */
export type BannerPanelCorner = "start" | "end" | "full";

export interface BannerPopup {
  /**
   * Anchor of the pop-up. Default `floating`; `inline` places it in flow at
   * `page` + `section`, which is how a panel lives inside any page section.
   */
  mode?: BannerPopupMode;
  /** Page the pop-up belongs to. `any` = every page. */
  page?: BannerPageKey;
  /**
   * Pages the pop-up shows on — the panel's multi-select. When present and
   * non-empty it wins over the single `page` anchor above.
   */
  pages?: BannerPageKey[];
  /** Section it sits in (inline mode) or the section that opens it. */
  section?: string;
  /** Placement direction of the panel. Default `end`. */
  corner?: BannerPanelCorner;
  /** Default: opens on a button, or with the section in inline mode. */
  trigger?: "click" | "load" | "scroll" | "exit";
  /** Milliseconds to wait when `trigger = "load"` (default 1200). */
  delayMs?: number;
  /** Scroll depth that opens it when `trigger = "scroll"` (default 40). */
  scrollPercent?: number;
  /** Default: once per visitor. */
  frequency?: "once" | "session" | "always";
  /** Default: centred. */
  position?: "center" | "bottom";
}

/** Pages a pop-up or the site-wide bar can be attached to. `subpages` = any nested detail page. */
export type BannerPageKey = "any" | "portfolio" | "academy" | "course" | "subpages" | "signup" | "login" | "start";

/** WordPress-style publishing state; the schedule is applied on top of it. */
export type BannerStatus = "draft" | "scheduled" | "published" | "paused" | "archived";

export interface BannerCta {
  kind: BannerCtaKind;
  label?: Localized;
  href?: string;
  /** Course to enrol in (`cta.kind = "course"`). */
  courseId?: ID;
  /** Webinar/event to register for (`cta.kind = "webinar"`). */
  eventId?: ID;
}

export interface Banner {
  id: ID;
  title: Localized;
  text: Localized;
  href: string;
  enabled: boolean;
  placement: BannerPlacement;
  /** Publishing state. Absent on legacy records — read through `bannerState`. */
  status?: BannerStatus;
  theme?: BannerTheme;
  /** Small line above the title, e.g. «فصل جدید». */
  eyebrow?: Localized;
  /** Short pill next to the title, e.g. «۱۲ صندلی باقی مانده». */
  badge?: Localized;
  /** ISO start of the display window. */
  startsAt?: string;
  /** ISO end of the display window. */
  expiresAt?: string;
  /** Weekdays the banner is allowed to show (0 = Sunday … 6 = Saturday). */
  weekdays?: number[];
  /** Higher wins when several banners share a placement. */
  priority?: number;
  /** Whether the visitor may close the banner. */
  dismissible?: boolean;
  /** Presentation: slim bar, composed card or a floating dialog. */
  layout?: BannerLayout;
  /** Bar behaviour: motion, countdown, entrance, audience. */
  bar?: BannerBarStyle;
  /** Campaign artwork; falls back to a plain themed panel when empty. */
  image?: string;
  /** Pop-up behaviour; only read when `layout = "modal"`. */
  popup?: BannerPopup;
  /** Pages the site-wide bar shows on; absent/empty/`any` = every page. */
  pages?: BannerPageKey[];
  /** Live session the record announces (workshop or webinar). */
  event?: BannerEvent;
  /** Composed frame; only read when `layout = "modal"`. Default: `announce`. */
  template?: BannerTemplate;
  /** Promo code shown by the `coupon` frame. */
  code?: string;
  /** Ornament layer of the animated frames (hala / petals / stars …). */
  ornament?: BannerOrnament;
  cta?: BannerCta;
}

/**
 * نوار اعلان بالای سایت (announcement bar) — مستقل از رویدادهای آکادمی.
 * چهار نوع ثابت وجود دارد: وبینار، حراجی، سفارشی (custom) و غیرفعال.
 *
 * - `kind = "webinar"`:  نوار مخصوص وبینار / رویداد آموزشی با تایمر شمارش معکوس اختیاری
 * - `kind = "sale"`:     نوار حراجی / تخفیف ویژه
 * - `kind = "custom"`:   نوار آزاد برای هر اطلاعیه دیگری
 *
 * هر نوار دارای یک لینک کلیک‌پذیر `href` است که کاربر را به صفحه مورد نظر هدایت می‌کند.
 */
/**
 * انواع نوار اعلان:
 *   webinar      — نوار تبلیغ وبینار با متن دلخواه
 *   sale         — نوار حراجی / تخفیف
 *   custom       — نوار آزاد برای هر پیامی
 *   live-webinar — نوار ویژه وبینار زنده: فقط زمانی نمایش داده می‌شود که
 *                  یک رویداد آکادمی با status="live" وجود داشته باشد.
 *                  نام رویداد به صورت خودکار از آکادمی گرفته می‌شود،
 *                  ولی پیام پیشوند، دکمه CTA و رنگ‌ها قابل ویرایش هستند.
 */
export type AnnouncementBarKind = "live-webinar" | "webinar" | "sale" | "custom";

/**
 * نوع انیمیشن ورود نوار اعلان به صفحه.
 *   slide-down  — از بالا به پایین اسلاید می‌شود (پیش‌فرض)
 *   fade        — محو می‌شود
 *   blur-in     — از حالت تار به واضح
 *   bounce      — اسلاید با اثر bounce
 */
export type AnnouncementBarTransition = "slide-down" | "fade" | "blur-in" | "bounce";
export type AnnouncementBarDirection = "rtl" | "ltr";
export type AnnouncementBarMotion = "animated" | "soft" | "static";

export interface AnnouncementBarConfig {
  id: ID;
  kind: AnnouncementBarKind;
  enabled: boolean;
  /** متن نوار به دو زبان — برای live-webinar این متن قبل از نام رویداد نمایش داده می‌شود */
  message: Localized;
  /** لینک مقصد هنگام کلیک روی نوار — برای live-webinar می‌توان خالی گذاشت (لینک رویداد خودکار می‌شود) */
  href: string;
  /** برچسب دکمه CTA */
  ctaLabel?: Localized;
  /** رنگ پس‌زمینه (CSS) — اگر خالی باشد از رنگ پیش‌فرض نوع استفاده می‌شود */
  bgColor?: string;
  /** رنگ متن (CSS) */
  textColor?: string;
  /** نوع انیمیشن ورود نوار */
  transition?: AnnouncementBarTransition;
  /** جهت ورود مستقل از زبان صفحه */
  direction?: AnnouncementBarDirection;
  /** شدت حرکت: کامل، نرم یا بدون حرکت */
  motion?: AnnouncementBarMotion;
  /**
   * تاریخ پایان نمایش (ISO string اختیاری).
   * اگر تنظیم شود، نوار بعد از این زمان به صورت خودکار پنهان می‌شود.
   * برای live-webinar این فیلد نادیده گرفته می‌شود (خودکار بعد از پایان رویداد پنهان می‌شود).
   */
  expiresAt?: string;
}

export interface SeoMeta {
  path: string;
  title: Localized;
  description: Localized;
}

export interface HeroContent {
  eyebrow: Localized;
  titleA: Localized;
  titleB: Localized;
  description: Localized;
  image: string;
  images?: string[];
  video?: string;
  ctaHref: string;
  cta2Href: string;
  featuredPatternIds: ID[];
  /** اگر true باشد تصاویر پس‌زمینه به صورت اسلایدر خودکار (تایمر) نمایش داده می‌شوند */
  sliderMode?: boolean;
  /** اگر false باشد افکت پارالاکس اسکرول غیرفعال می‌شود */
  parallaxEnabled?: boolean;
  /** اگر false باشد انیمیشن‌های تعاملی (hover/scroll) غیرفعال می‌شوند */
  interactiveEnabled?: boolean;
}

export interface FinancialConfig {
  /** Default platform commission percentage (e.g. 30%) */
  defaultCommissionPct: number;
  /** Default artist share percentage (e.g. 70%) */
  defaultArtistSharePct: number;
  /** Commission on direct artist custom projects (e.g. 0% for Pro) */
  directCommissionPct: number;
  /** Subscription Pricing */
  subscriptionPricing: {
    proMonthly: { fa: number; en: number };
    proAnnual: { fa: number; en: number };
    studioMonthly: { fa: number; en: number };
    studioAnnual: { fa: number; en: number };
  };
  /** Minimum payout thresholds */
  minPayoutFa: number;
  minPayoutEn: number;
  /** VAT tax percentage */
  vatPct: number;
  /** Affiliate commission % */
  affiliateCommissionPct: number;
  /** Free shipping minimum order total */
  freeShippingThresholdFa: number;
}

/** تنظیمات ظاهری و محتوایی هیرو صفحه پورتفولیو */
export interface PortfolioHeroSettings {
  /** کارت مدرس: نمایش یا پنهان */
  instructorCardVisible: boolean;
  /** استایل کارت: glass | solid | invisible */
  instructorCardStyle: "glass" | "solid" | "invisible";
  /** تصویر مدرس: گرد یا مربع‌گوش */
  instructorAvatarShape: "circle" | "rounded";
  /** اندازه محتوای کارت: sm | md */
  instructorCardSize: "sm" | "md";
  /** مقدار کشش کادر ویدئو از سمت چپ (پیکسل) */
  videoOffsetLeft: number;
  /** متن سردبیری هیرو — فارسی */
  eyebrowFa: string;
  eyebrowEn: string;
  /** تیتر اصلی */
  titleLine1Fa: string;
  titleLine1En: string;
  titleLine2Fa: string;
  titleLine2En: string;
  /** توضیحات زیر تیتر */
  descFa: string;
  descEn: string;
}

/**
 * کتابخانهٔ آکادمی — a book the studio lends or sells.
 *
 * The file lives in the private object store, never in `public/`: a free book is
 * downloadable by anyone, a priced one only after the studio confirms payment,
 * and an unregistered visitor never receives the bytes.
 */
export interface LibraryBook {
  id: ID;
  slug: string;
  title: Localized;
  /** A short paragraph for the shelf. */
  description: Localized;
  /** Optional shelf image; a plain panel is drawn when empty. */
  cover?: string;
  /** Displayed author — defaults to the studio's own teacher. */
  author?: string;
  /** Free unless a positive price is set. */
  price?: { fa: number; en: number };
  /** Same shape as a course's checkout link. */
  paymentUrl?: string;
  /** Short label of the format: «PDF»، «Word»، … */
  format: string;
  /** The stored file's extension, e.g. `pdf`. */
  ext: string;
  /** Size in bytes, shown as «۲٫۴ مگابایت». */
  sizeBytes: number;
  /** Object key inside the private store. Never sent to a browser. */
  storageKey: string;
  /** Original upload name, offered on download. */
  fileName: string;
  /** On the shelf. */
  published: boolean;
  /** Ordering inside the shelf; higher first. */
  order: number;
  createdAt: string;
}

export interface SiteContent {
  /** Admin-managed product-family taxonomy shared by the shop and marketplace. */
  productFamilies: import("@/lib/data/families").ProductFamily[];
  categories: Category[];
  spaces: Space[];
  artists: Artist[];
  patterns: Pattern[];
  products: Product[];
  portfolios: Portfolio[];
  /** Portfolio-only categories; legacy works may still reference `categories`. */
  portfolioCategories?: Category[];
  /** One-time content migration markers used to avoid re-seeding removed editorial entries. */
  siteMigrations?: string[];
  education: EducationItem[];
  stories: Story[];
  collections: Collection[];
  homeSections: HomeSection[];
  banners: Banner[];
  seo: SeoMeta[];
  hero: HeroContent;
  /** نوارهای اعلان قابل تنظیم از پنل ادمین */
  announcementBars: AnnouncementBarConfig[];
  /** تنظیمات جامع مالی و کمیسیون‌های پلتفرم */
  financialConfig?: FinancialConfig;
  /** تنظیمات هیرو صفحه پورتفولیو */
  portfolioHero?: PortfolioHeroSettings;
  /** متن، تصویر و ریزبخش‌های معرفی صفحهٔ پورتفولیو؛ نبودن این فیلد یعنی مقادیر فعلی پروفایل. */
  portfolioProfile?: import("@/lib/portfolio-page-content").PortfolioProfileContent;
  /** تنظیمات قابل ویرایش هدر مشترک سایت. */
  headerContent?: import("@/lib/site-chrome-content").HeaderContent;
  /** محتوای فوتر مشترک سایت؛ لینک‌های قدیمی از دسته‌ها پر می‌شوند مگر ستون‌های سفارشی ذخیره شوند. */
  footerContent?: import("@/lib/portfolio-page-content").FooterContent;
  /** نظرات هنرجویان — فقط وقتی مدیر آکادمی چیزی اضافه کند نمایش داده می‌شود */
  testimonials?: Testimonial[];
  /** کنترل صفحه‌ها (هیرو سینمایی و ترتیب/نمایش بخش‌ها) — فقط از پنل مدیریت */
  pages?: Partial<import("@/lib/page-settings").PagesSettings>;
  /** کانال‌های ارتباطی و شبکه‌های اجتماعی — از تب «ارتباط با ما» در پنل */
  contact?: import("@/lib/contact").ContactSettings;
  /** درگاه پرداخت استودیو — اختیاری؛ اگر خالی باشد، لینک پرداخت هر آیتم استفاده می‌شود */
  payment?: { gatewayUrl?: string };
  /** کتابخانهٔ آکادمی — کتاب‌های رایگان و فروشی. خالی = بخش کتابخانه دیده نمی‌شود. */
  library?: LibraryBook[];
}

export type CollectionKey = Exclude<keyof SiteContent, "hero">;
