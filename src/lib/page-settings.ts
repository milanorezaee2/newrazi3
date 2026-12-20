import type { CSSProperties } from "react";

/**
 * Page-level settings for the two public pages.
 *
 * Everything here has a default that matches the shipped design, so a document
 * saved before this existed renders exactly as it always did. The admin panel's
 * «مدیریت صفحه‌ها» section is the only writer.
 */

export type PageKey = "portfolio" | "academy";

export interface PageHeroSlide {
  id: string;
  /** Same-origin path or uploaded media URL. */
  src: string;
  captionFa?: string;
  captionEn?: string;
}

export interface PageHeroSettings {
  /** Cinematic sequence; an empty list falls back to the static photograph. */
  slides: PageHeroSlide[];
  /** Auto-advance in milliseconds. 0 keeps the first frame still. */
  intervalMs: number;
  /** Legibility scrim strength, 0–100. Lower = brighter photograph. */
  scrim: number;
  /** Background focal point, expressed as percentages. */
  focusX: number;
  focusY: number;
  /** Optional minimum height; 0 keeps the existing content-driven layout. */
  minHeightMobile: number;
  minHeightDesktop: number;
  /**
   * فیلم هیرو — the clip inside the hero's video frame. Empty means "use the
   * page's built-in film", so a document saved before this existed is unchanged.
   */
  film?: PageHeroFilm;
  /** Optional overrides — empty means "use the built-in copy". */
  eyebrowFa?: string;
  eyebrowEn?: string;
  titleFa?: string;
  titleEn?: string;
  /**
   * The gold second line of the portfolio headline. Kept apart from `titleFa`
   * so saving line one never removes it; the academy hero does not use it.
   */
  titleLine2Fa?: string;
  titleLine2En?: string;
  subtitleFa?: string;
  subtitleEn?: string;
  /**
   * هالهٔ نور — a soft halo behind the headline. Absent means the shipped
   * look: on for both heroes. `false` switches it off without touching text.
   */
  glow?: boolean;
  /** The hero's two buttons; absent fields keep the shipped label/target. */
  primaryCta?: HeroCtaSettings;
  secondaryCta?: HeroCtaSettings;
  /**
   * نمایش متن هیرو — how the headline block enters. Absent means the shipped
   * one (`fade`), so a document saved before this existed looks unchanged.
   */
  textEffect?: HeroTextEffect;
}

/** Entrance styles for the hero's headline block. */
export type HeroTextEffect = "fade" | "rise" | "blur" | "slide" | "reveal" | "none";

export const HERO_TEXT_EFFECTS: { id: HeroTextEffect; labelFa: string; hintFa: string }[] = [
  { id: "fade", labelFa: "محو", hintFa: "ظاهر شدن آرام — پیش‌فرض" },
  { id: "rise", labelFa: "برخاستن", hintFa: "از پایین به بالا" },
  { id: "blur", labelFa: "محوی تدریجی", hintFa: "از تار به شفاف" },
  { id: "slide", labelFa: "ورود از کنار", hintFa: "از سمت راست به جای خود" },
  { id: "reveal", labelFa: "پرده", hintFa: "خط به خط باز می‌شود" },
  { id: "none", labelFa: "بدون افکت", hintFa: "بلا‌فاصله، ثابت" },
];

/**
 * One hero button.
 *
 * `href` is deliberately free text: `#works` scrolls inside the page while
 * `/academy/pattern-design-foundations` opens a real page, and the public hero
 * decides between the two from the value alone.
 */
export interface HeroCtaSettings {
  labelFa?: string;
  labelEn?: string;
  href?: string;
}

/** The clip that plays inside a hero's framed plate. */
export interface PageHeroFilm {
  /** Safe same-origin path under /public or an uploaded /api/media/… URL. */
  src: string;
  /** Frame shown before playback starts. */
  poster?: string;
}

/**
 * What a hero actually plays, built-in film included. The panel edits the same
 * shape, so «the film that is on the page» is always a real, inspectable value —
 * never an invisible hard-coded fallback.
 */
export interface ResolvedHeroFilm {
  src: string;
  poster: string;
  captionFa?: string;
  captionEn?: string;
  /** Shipped film, the featured lesson's preview, or a film saved in the panel. */
  source: "built-in" | "lesson" | "panel";
}

/**
 * فیلم پیش‌نمایش — a preview film shown at the top of a public page.
 *
 * The shipped pages already play a first-party clip (academy: the featured
 * lesson preview, portfolio: the studio film). An entry here replaces that clip
 * for one page, so switching films never requires a rebuild. An empty list means
 * "keep the built-in clip".
 */
export interface PagePreviewFilm {
  id: string;
  titleFa: string;
  titleEn?: string;
  /** MP4/WebM URL — same-origin path under /public or an uploaded /api/media/… URL. */
  src: string;
  /** Frame shown before playback starts. */
  poster?: string;
  /** Shown as a caption under the player. */
  captionFa?: string;
  captionEn?: string;
  /** Off keeps the film in the library without touching the live page. */
  enabled?: boolean;
}

/** Overrides for one section's heading copy. Every field is optional. */
export interface PageSectionCopy {
  eyebrowFa?: string;
  eyebrowEn?: string;
  titleFa?: string;
  titleEn?: string;
  descriptionFa?: string;
  descriptionEn?: string;
}

/** One editable row inside a section that is built from a hard-coded list. */
export interface PageSectionItem {
  id: string;
  /** Emoji or short glyph shown before the title, when the section uses one. */
  icon?: string;
  titleFa: string;
  titleEn?: string;
  textFa?: string;
  textEn?: string;
  /** Free-form badge: a metric ("۶ دوره"), a step number, a link label. */
  metaFa?: string;
  metaEn?: string;
}

export interface PageSectionSetting {
  id: string;
  visible: boolean;
  /** A shipped section removed from the live page; retained so it can be restored. */
  deleted?: boolean;
  /** Heading overrides; absent fields keep the shipped copy. */
  copy?: PageSectionCopy;
  /**
   * Replaces the section's built-in list. `undefined` keeps the shipped list,
   * an empty array means "this section has no rows".
   */
  items?: PageSectionItem[];
}

export interface PageSettings {
  hero: PageHeroSettings;
  /** فیلم‌های پیش‌نمایش صفحه — اولین فیلمِ فعال روی صفحه پخش می‌شود. */
  previewFilms?: PagePreviewFilm[];
  /** Ordered list; any known section missing from it renders at its default slot. */
  sections: PageSectionSetting[];
}

export type PagesSettings = Record<PageKey, PageSettings>;

export const PORTFOLIO_SECTIONS = [
  { id: "intro", labelFa: "معرفی آتلیه و مدرس", labelEn: "Studio introduction" },
  { id: "works", labelFa: "آثار و پروژه‌ها", labelEn: "Works & projects" },
  { id: "trust", labelFa: "نوار اعتماد (کارفرما و حوزه)", labelEn: "Clients & disciplines strip" },
  { id: "academy", labelFa: "پل آکادمی", labelEn: "Academy bridge" },
  { id: "collaboration", labelFa: "همکاری با آتلیه", labelEn: "Collaboration" },
] as const;

export const ACADEMY_SECTIONS = [
  { id: "categories", labelFa: "نوار دسته‌بندی‌ها", labelEn: "Category strip" },
  { id: "trust", labelFa: "نوار تضمین‌ها", labelEn: "Guarantee strip" },
  { id: "catalogue", labelFa: "فهرست دوره‌ها", labelEn: "Course catalogue" },
  { id: "learn", labelFa: "چه یاد می‌گیرید", labelEn: "What you learn" },
  { id: "curriculum", labelFa: "برنامهٔ درسی دورهٔ شاخص", labelEn: "Featured curriculum" },
  { id: "videos", labelFa: "ویدیوهای درس", labelEn: "Lesson videos" },
  { id: "portfolio", labelFa: "پل پورتفولیو", labelEn: "Portfolio bridge" },
  { id: "testimonials", labelFa: "نقل‌قول هنرجویان", labelEn: "Student quotes" },
  { id: "process", labelFa: "مسیر یادگیری", labelEn: "Learning path" },
] as const;

export const SECTION_LABELS: Record<PageKey, readonly { id: string; labelFa: string; labelEn: string }[]> = {
  portfolio: PORTFOLIO_SECTIONS,
  academy: ACADEMY_SECTIONS,
};

/** The shipped defaults — identical to what the pages render today. */
export const DEFAULT_PAGES: PagesSettings = {
  portfolio: {
    hero: {
      slides: [
        { id: "pf-1", src: "/images/portfolios/hero-01.jpg", captionFa: "مجموعهٔ مسکونی", captionEn: "Residential" },
        { id: "pf-2", src: "/images/portfolios/pf-bedroom.jpg", captionFa: "کاغذدیواری سفارشی", captionEn: "Bespoke wallpaper" },
        { id: "pf-3", src: "/images/portfolios/hero-02.jpg", captionFa: "پارچه و پرده", captionEn: "Textile & drapery" },
        { id: "pf-4", src: "/images/portfolios/hero-03.jpg", captionFa: "میز طراحی", captionEn: "The drawing table" },
      ],
      intervalMs: 7000,
      scrim: 35,
      focusX: 50,
      focusY: 50,
      minHeightMobile: 0,
      minHeightDesktop: 0,
      eyebrowFa: "",
      eyebrowEn: "",
      titleFa: "",
      titleEn: "",
      subtitleFa: "",
      subtitleEn: "",
    },
    previewFilms: [],
    sections: PORTFOLIO_SECTIONS.map((section) => ({ id: section.id, visible: true })),
  },
  academy: {
    hero: {
      slides: [
        { id: "ac-1", src: "/images/education/e04.jpg", captionFa: "نقش و تزئین", captionEn: "Ornament" },
        { id: "ac-2", src: "/images/portfolios/razieh-textile-process.jpg", captionFa: "کارگاه ساخت", captionEn: "In the making" },
        { id: "ac-3", src: "/images/education/e02.jpg", captionFa: "مطالعهٔ تکرار", captionEn: "Repeat study" },
        { id: "ac-4", src: "/images/hero/hero-preview-02.jpg", captionFa: "رنگ‌بندی نهایی", captionEn: "Colourway" },
      ],
      intervalMs: 7500,
      scrim: 35,
      focusX: 50,
      focusY: 50,
      minHeightMobile: 0,
      minHeightDesktop: 0,
      eyebrowFa: "",
      eyebrowEn: "",
      titleFa: "",
      titleEn: "",
      subtitleFa: "",
      subtitleEn: "",
    },
    previewFilms: [],
    /* The guarantee strip ships hidden; the panel can switch it back on. */
    sections: ACADEMY_SECTIONS.map((section) => ({ id: section.id, visible: section.id !== "trust" })),
  },
};

function clampScrim(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(90, Math.max(10, Math.round(value)));
}

function boundedNumber(value: unknown, fallback: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(0, Math.round(value)));
}

function clampInterval(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(20000, Math.max(0, Math.round(value)));
}

function normalizeText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function normalizeSlides(slides: unknown, fallback: PageHeroSlide[]): PageHeroSlide[] {
  if (!Array.isArray(slides)) return fallback;
  const seen = new Set<string>();
  const normalized: PageHeroSlide[] = [];
  slides.forEach((raw, index) => {
    if (!raw || typeof raw !== "object") return;
    const slide = raw as Partial<PageHeroSlide>;
    const src = typeof slide.src === "string" ? slide.src.trim() : "";
    if (!src) return;
    let id = typeof slide.id === "string" && slide.id.trim() ? slide.id.trim() : `slide-${index + 1}`;
    if (seen.has(id)) id = `${id}-${index + 1}`;
    seen.add(id);
    normalized.push({
      id,
      src,
      ...(normalizeText(slide.captionFa) ? { captionFa: normalizeText(slide.captionFa) } : {}),
      ...(normalizeText(slide.captionEn) ? { captionEn: normalizeText(slide.captionEn) } : {}),
    });
  });
  /* An explicitly emptied list means "static photograph", and is respected. */
  return Array.isArray(slides) ? normalized : fallback;
}

/** Film URLs must be same-origin (a path) or an uploaded media URL — never a remote host. */
export function isSafeFilmSource(value: string): boolean {
  if (!value) return false;
  if (value.startsWith("//")) return false;
  if (value.startsWith("/")) return !value.includes("\\") && !value.includes("..");
  return /^https:\/\/\S+$/i.test(value);
}

function normalizePreviewFilms(films: unknown): PagePreviewFilm[] {
  if (!Array.isArray(films)) return [];
  const seen = new Set<string>();
  const normalized: PagePreviewFilm[] = [];
  films.forEach((raw, index) => {
    if (!raw || typeof raw !== "object") return;
    const film = raw as Partial<PagePreviewFilm>;
    const src = typeof film.src === "string" ? film.src.trim() : "";
    if (!src || !isSafeFilmSource(src)) return;
    let id = typeof film.id === "string" && film.id.trim() ? film.id.trim() : `film-${index + 1}`;
    if (seen.has(id)) id = `${id}-${index + 1}`;
    seen.add(id);
    const titleFa = normalizeText(film.titleFa) ?? `فیلم پیش‌نمایش ${index + 1}`;
    normalized.push({
      id,
      titleFa,
      ...(normalizeText(film.titleEn) ? { titleEn: normalizeText(film.titleEn) } : {}),
      src,
      ...(normalizeText(film.poster) ? { poster: normalizeText(film.poster) } : {}),
      ...(normalizeText(film.captionFa) ? { captionFa: normalizeText(film.captionFa) } : {}),
      ...(normalizeText(film.captionEn) ? { captionEn: normalizeText(film.captionEn) } : {}),
      enabled: film.enabled !== false,
    });
  });
  return normalized;
}

function normalizeCopy(raw: unknown): PageSectionCopy | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const source = raw as Record<string, unknown>;
  const copy: PageSectionCopy = {};
  const keys: (keyof PageSectionCopy)[] = [
    "eyebrowFa", "eyebrowEn", "titleFa", "titleEn", "descriptionFa", "descriptionEn",
  ];
  for (const key of keys) {
    const value = normalizeText(source[key]);
    if (value) copy[key] = value;
  }
  return Object.keys(copy).length > 0 ? copy : undefined;
}

function normalizeItems(raw: unknown): PageSectionItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const items: PageSectionItem[] = [];
  raw.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return;
    const item = entry as Partial<PageSectionItem> & { title?: string };
    const titleFa = normalizeText(item.titleFa) ?? normalizeText(item.title);
    if (!titleFa) return;
    let id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : `item-${index + 1}`;
    if (seen.has(id)) id = `${id}-${index + 1}`;
    seen.add(id);
    items.push({
      id,
      titleFa,
      ...(normalizeText(item.titleEn) ? { titleEn: normalizeText(item.titleEn) } : {}),
      ...(normalizeText(item.icon) ? { icon: normalizeText(item.icon) } : {}),
      ...(normalizeText(item.textFa) ? { textFa: normalizeText(item.textFa) } : {}),
      ...(normalizeText(item.textEn) ? { textEn: normalizeText(item.textEn) } : {}),
      ...(normalizeText(item.metaFa) ? { metaFa: normalizeText(item.metaFa) } : {}),
      ...(normalizeText(item.metaEn) ? { metaEn: normalizeText(item.metaEn) } : {}),
    });
  });
  return items;
}

function normalizeSections(
  sections: unknown,
  vocabulary: readonly { id: string }[],
  fallback: PageSectionSetting[],
): PageSectionSetting[] {
  const known = new Set(vocabulary.map((section) => section.id));
  const seen = new Set<string>();
  const ordered: PageSectionSetting[] = [];
  if (Array.isArray(sections)) {
    for (const raw of sections) {
      if (!raw || typeof raw !== "object") continue;
      const entry = raw as Partial<PageSectionSetting>;
      const id = typeof entry.id === "string" ? entry.id : "";
      if (!known.has(id) || seen.has(id)) continue;
      seen.add(id);
      const copy = normalizeCopy(entry.copy);
      const items = normalizeItems(entry.items);
      ordered.push({
        id,
        visible: entry.visible !== false,
        ...(entry.deleted === true ? { deleted: true } : {}),
        ...(copy ? { copy } : {}),
        ...(items ? { items } : {}),
      });
    }
  }
  /* Sections added after the document was saved keep their default slot. */
  for (const fallbackSection of fallback) {
    if (!seen.has(fallbackSection.id)) ordered.push({ ...fallbackSection });
  }
  return ordered;
}

function normalizeHeroFilm(raw: unknown): PageHeroFilm | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const source = raw as Partial<PageHeroFilm>;
  const src = normalizeText(source.src);
  /* An empty or unsafe source means "keep the shipped film". */
  if (!src || !isSafeFilmSource(src)) return undefined;
  const poster = normalizeText(source.poster);
  return { src, ...(poster ? { poster } : {}) };
}

/**
 * The classes a hero's headline block wears for the chosen entrance.
 *
 * Returns a wrapper class and a per-line delay, so «پرده» can stagger its two
 * lines while every other effect animates the block as a whole. All of them
 * are the site's existing keyframes and all of them stop under
 * `prefers-reduced-motion`, because the animations do.
 */
export function heroTextEffect(effect: HeroTextEffect | undefined): {
  wrapper: string;
  line: (index: number) => { className: string; style?: CSSProperties };
} {
  const line = (index: number, stagger: boolean) => ({
    className: stagger ? "anim-fade-up" : "",
    style: stagger ? { animationDelay: `${120 + index * 120}ms` } : undefined,
  });
  switch (effect) {
    case "rise":
      return { wrapper: "anim-fade-up", line: () => ({ className: "" }) };
    case "blur":
      return { wrapper: "anim-blur-in", line: () => ({ className: "" }) };
    case "slide":
      return { wrapper: "anim-slide-up", line: () => ({ className: "" }) };
    case "reveal":
      return { wrapper: "", line: (index) => line(index, true) };
    case "none":
      return { wrapper: "", line: () => ({ className: "" }) };
    case "fade":
    default:
      return { wrapper: "anim-blur-in", line: () => ({ className: "" }) };
  }
}

/** A hero button: only the fields the admin actually filled in are kept. *//** A hero button: only the fields the admin actually filled in are kept. */
function normalizeCta(raw: unknown): HeroCtaSettings {
  if (!raw || typeof raw !== "object") return {};
  const source = raw as Record<string, unknown>;
  const cta: HeroCtaSettings = {};
  const labelFa = normalizeText(source.labelFa);
  const labelEn = normalizeText(source.labelEn);
  const hrefValue = normalizeText(source.href);
  if (labelFa) cta.labelFa = labelFa.slice(0, 60);
  if (labelEn) cta.labelEn = labelEn.slice(0, 60);
  /* `#anchor`, `/path` or https — anything else is dropped, never rendered. */
  if (hrefValue && isSafeHeroHref(hrefValue)) cta.href = hrefValue.slice(0, 400);
  return cta;
}

/** Where a hero button may point: an in-page anchor, a local path, or https. */
export function isSafeHeroHref(value: string): boolean {
  const hrefValue = value.trim();
  if (!hrefValue) return false;
  if (hrefValue.startsWith("#")) return hrefValue.length > 1;
  if (hrefValue.startsWith("/")) return !hrefValue.startsWith("//") && !hrefValue.includes("\\") && !hrefValue.includes("..");
  return /^https:\/\/\S+$/i.test(hrefValue);
}

function normalizePage(page: unknown, defaults: PageSettings, vocabulary: readonly { id: string }[]): PageSettings {
  const raw = (page && typeof page === "object" ? page : {}) as Partial<PageSettings>;
  const hero = (raw.hero && typeof raw.hero === "object" ? raw.hero : {}) as Partial<PageHeroSettings>;
  return {
    hero: {
      slides: normalizeSlides(hero.slides, defaults.hero.slides),
      intervalMs: clampInterval(hero.intervalMs, defaults.hero.intervalMs),
      scrim: clampScrim(hero.scrim, defaults.hero.scrim),
      focusX: boundedNumber(hero.focusX, defaults.hero.focusX, 100),
      focusY: boundedNumber(hero.focusY, defaults.hero.focusY, 100),
      minHeightMobile: boundedNumber(hero.minHeightMobile, defaults.hero.minHeightMobile, 2200),
      minHeightDesktop: boundedNumber(hero.minHeightDesktop, defaults.hero.minHeightDesktop, 2200),
      film: normalizeHeroFilm(hero.film),
      eyebrowFa: normalizeText(hero.eyebrowFa),
      eyebrowEn: normalizeText(hero.eyebrowEn),
      titleFa: normalizeText(hero.titleFa),
      titleEn: normalizeText(hero.titleEn),
      titleLine2Fa: normalizeText(hero.titleLine2Fa),
      titleLine2En: normalizeText(hero.titleLine2En),
      subtitleFa: normalizeText(hero.subtitleFa),
      subtitleEn: normalizeText(hero.subtitleEn),
      /* Off is the only value worth storing; absent keeps the shipped glow. */
      ...(hero.glow === false ? { glow: false } : {}),
      primaryCta: normalizeCta(hero.primaryCta),
      secondaryCta: normalizeCta(hero.secondaryCta),
      ...(HERO_TEXT_EFFECTS.some((entry) => entry.id === hero.textEffect)
        ? { textEffect: hero.textEffect as HeroTextEffect }
        : {}),
    },
    previewFilms: normalizePreviewFilms(raw.previewFilms),
    sections: normalizeSections(raw.sections, vocabulary, defaults.sections),
  };
}

/** Always returns a complete, ordered settings object. Never throws. */
export function resolvePages(pages?: Partial<PagesSettings> | null): PagesSettings {
  const source = (pages ?? {}) as Partial<PagesSettings>;
  return {
    portfolio: normalizePage(source.portfolio, DEFAULT_PAGES.portfolio, PORTFOLIO_SECTIONS),
    academy: normalizePage(source.academy, DEFAULT_PAGES.academy, ACADEMY_SECTIONS),
  };
}

/** The preview film currently active for a page, or null when none is configured. */
export function activePreviewFilm(pages: PagesSettings, page: PageKey): PagePreviewFilm | null {
  const films = pages[page].previewFilms ?? [];
  return films.find((film) => film.enabled !== false && film.src) ?? null;
}

/**
 * The film a hero renders, in priority order:
 *   1. the film saved in «مدیریت صفحه‌ها» → هیرو سینمایی
 *   2. a preview film from the «فیلم‌های پیش‌نمایش» library
 *   3. the page's built-in clip (academy: the featured lesson's free preview)
 *
 * `floor` is that built-in clip and its poster; it is always shown when nothing
 * is configured, so the hero never ends up without its video frame.
 */
export function resolveHeroFilm(
  pages: PagesSettings,
  page: PageKey,
  floor: { src: string; poster: string; captionFa?: string; captionEn?: string; source?: "built-in" | "lesson" },
): ResolvedHeroFilm {
  const heroFilm = pages[page].hero.film;
  if (heroFilm?.src) {
    return { src: heroFilm.src, poster: heroFilm.poster ?? floor.poster, source: "panel" };
  }
  const libraryFilm = activePreviewFilm(pages, page);
  if (libraryFilm) {
    return {
      src: libraryFilm.src,
      poster: libraryFilm.poster ?? floor.poster,
      captionFa: libraryFilm.captionFa,
      captionEn: libraryFilm.captionEn,
      source: "panel",
    };
  }
  return { src: floor.src, poster: floor.poster, captionFa: floor.captionFa, captionEn: floor.captionEn, source: floor.source ?? "built-in" };
}

/** Heading overrides for one section (never throws, always returns an object). */
export function sectionCopy(pages: PagesSettings, page: PageKey, id: string): PageSectionCopy {
  return pages[page].sections.find((section) => section.id === id)?.copy ?? {};
}

/**
 * The list a section should render: the admin's rows when they exist, the
 * shipped rows otherwise, and an empty array when the admin deliberately
 * emptied the list.
 */
export function sectionItems<T>(
  pages: PagesSettings,
  page: PageKey,
  id: string,
  builtIn: readonly T[],
): (T | PageSectionItem)[] {
  const configured = pages[page].sections.find((section) => section.id === id)?.items;
  return configured === undefined ? [...builtIn] : configured;
}

/** Pick a localized string from a copy block, falling back to the shipped text. */
export function localizedCopy(
  copy: PageSectionCopy,
  field: "eyebrow" | "title" | "description",
  locale: "fa" | "en",
  fallback: string,
): string {
  const key = `${field}${locale === "fa" ? "Fa" : "En"}` as keyof PageSectionCopy;
  return copy[key] ?? fallback;
}

/** Visibility map for a page's sections, in render order. */
export function sectionState(pages: PagesSettings, page: PageKey): { id: string; visible: boolean }[] {
  return pages[page].sections;
}

export function isSectionVisible(pages: PagesSettings, page: PageKey, id: string): boolean {
  const section = pages[page].sections.find((entry) => entry.id === id);
  return section?.visible !== false && section?.deleted !== true;
}

/** Slides for the backdrop, localized captions, ready for `<CinematicBackdrop>`. */
export function heroSlides(pages: PagesSettings, page: PageKey, locale: "fa" | "en") {
  return pages[page].hero.slides.map((slide) => ({
    src: slide.src,
    caption: (locale === "fa" ? slide.captionFa : slide.captionEn) ?? slide.captionFa ?? slide.captionEn,
  }));
}

/** The hero can grow to a configured minimum without ever clipping its content. */
export function heroHeightStyle(hero: PageHeroSettings): CSSProperties | undefined {
  if (!hero.minHeightMobile && !hero.minHeightDesktop) return undefined;
  return {
    "--hero-min-height-mobile": `${hero.minHeightMobile}px`,
    "--hero-min-height-desktop": `${hero.minHeightDesktop}px`,
  } as CSSProperties;
}
