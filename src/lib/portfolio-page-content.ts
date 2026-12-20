import type { Localized } from "@/lib/i18n/types";
import { RAZIEH_PROFILE } from "@/lib/razieh-profile";
import { isSafeHeroHref } from "@/lib/page-settings";
import { contentHref } from "@/lib/utils";

/** Deep writable view of the shipped profile, suitable for immutable CMS drafts. */
type MutableDeep<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends readonly (infer U)[]
        ? MutableDeep<U>[]
        : T extends object
          ? { -readonly [K in keyof T]: MutableDeep<T[K]> }
          : T;

export type PortfolioProfileContent = MutableDeep<typeof RAZIEH_PROFILE> & {
  portraitSrc: string;
  aboutTitle: Localized;
  latinRole: Localized;
  ctaStartHref: string;
  stickyCta: {
    label: Localized;
    primaryLabel: Localized;
    primaryHref: string;
    secondaryLabel: Localized;
    secondaryHref: string;
    watchId: string;
  };
};

const L = (fa: string, en: string): Localized => ({ fa, en });

/** Render only a reviewed CMS destination; malformed/legacy values use a safe fallback. */
export function portfolioContentHref(locale: "fa" | "en", value: string, fallback: string, allowMailto = false): string {
  const candidate = typeof value === "string" ? value.trim() : "";
  const safeMailto = allowMailto && /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(candidate);
  return contentHref(locale, isSafeHeroHref(candidate) || safeMailto ? candidate : fallback);
}

/** Current live portfolio introduction, kept as the safe fallback for old CMS documents. */
export const DEFAULT_PORTFOLIO_PROFILE: PortfolioProfileContent = {
  ...RAZIEH_PROFILE,
  portraitSrc: "/images/portraits/razieh-founder.jpg",
  aboutTitle: L("دربارهٔ راضیه", "About Razieh"),
  latinRole: L("طراح پترن", "Pattern Designer"),
  ctaStartHref: "/start",
  stickyCta: {
    label: L("از دیدن آثار به یادگیری برسید", "From the work to the craft"),
    primaryLabel: L("دوره‌های آکادمی", "Academy courses"),
    primaryHref: "/academy?from=portfolio",
    secondaryLabel: L("درخواست همکاری", "Start a project"),
    secondaryHref: "/start?from=portfolio",
    watchId: "works",
  },
};

export interface FooterContent {
  invitationEyebrow: Localized;
  invitationTitle: Localized;
  invitationText: Localized;
  primaryLabel: Localized;
  primaryHref: string;
  secondaryLabel: Localized;
  secondaryHref: string;
  brandDescription: Localized;
  logoSrc: string;
  trustHeading: Localized;
  trustMarkTitle: Localized;
  trustMarkDescription: Localized;
  permitsTitle: Localized;
  permitsDescription: Localized;
  wordmark: string;
  signatureName: Localized;
  signatureRole: Localized;
  location: Localized;
  studioColumnTitle: Localized;
  worksColumnTitle: Localized;
  academyColumnTitle: Localized;
  contactColumnTitle: Localized;
  studioPortfolioLabel: Localized;
  studioStartLabel: Localized;
  signInLabel: Localized;
  allWorksLabel: Localized;
  allCoursesLabel: Localized;
  eventsLabel: Localized;
}

/** Existing live footer wording and artwork references; no credentials are asserted. */
export const DEFAULT_FOOTER_CONTENT: FooterContent = {
  invitationEyebrow: L("آتلیه · آکادمی", "Studio · Academy"),
  invitationTitle: L("بیایید یک سطح تازه بسازیم.", "Let's make a new surface."),
  invitationText: L("طرح سفارشی، همکاری با برند، یا یادگیری طراحی پترن — یک پیام کافی است.", "A bespoke design, a brand collaboration, or learning pattern design — one message is enough."),
  primaryLabel: L("شروع همکاری", "Start a project"),
  primaryHref: "/start",
  secondaryLabel: L("دیدن آکادمی", "Visit the academy"),
  secondaryHref: "/academy",
  brandDescription: L("آتلیه و آکادمی رزی — طراحی پترن و پارچه، اجرا روی سطح، و آموزش آن؛ از اسکیس تا انتشار.", "The Rosie studio and academy — pattern and textile design, realised on surfaces, and the teaching of it, from sketch to publication."),
  logoSrc: "/images/brand/rosy-atelier-lockup-filled.png",
  trustHeading: L("نمادها و مجوزها", "Trust marks & licences"),
  trustMarkTitle: L("نماد اعتماد الکترونیکی · اینماد", "eNAMAD electronic trust mark"),
  trustMarkDescription: L("محل درج نماد و شناسهٔ رسمی", "Official badge and verification ID placement"),
  permitsTitle: L("مجوزها و گواهی‌های دیگر", "Other permits & certificates"),
  permitsDescription: L("محل نمایش مدارک رسمی کسب‌وکار", "Business permit display area"),
  wordmark: "Rosy Atelie",
  signatureName: L("راضیه خیری‌پور", "Razieh Kheiripour"),
  signatureRole: L("بنیان‌گذار آتلیه رزی · طراح پترن", "Founder, Rosie Atelier · Pattern designer"),
  location: L("تهران · ساخت آتلیه رزی", "Tehran · Made at Rosie Atelier"),
  studioColumnTitle: L("آتلیه", "Studio"),
  worksColumnTitle: L("آثار", "Works"),
  academyColumnTitle: L("آکادمی", "Academy"),
  contactColumnTitle: L("ارتباط", "Contact"),
  studioPortfolioLabel: L("پورتفولیو", "Portfolio"),
  studioStartLabel: L("شروع همکاری", "Start a project"),
  signInLabel: L("ورود / ثبت‌نام", "Sign in"),
  allWorksLabel: L("همهٔ پروژه‌ها", "All projects"),
  allCoursesLabel: L("همهٔ دوره‌ها", "All courses"),
  eventsLabel: L("کارگاه‌ها و وبینارها", "Workshops & webinars"),
};
