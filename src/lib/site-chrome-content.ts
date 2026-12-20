import type { Localized } from "@/lib/i18n/types";

export interface HeaderNavItem {
  id: string;
  label: Localized;
  href: string;
}

export interface HeaderContent {
  photoLogoSrc: string;
  brandHref: string;
  accountHref: string;
  brandName: string;
  brandStudio: string;
  navigationLabel: Localized;
  menuLabel: Localized;
  closeMenuLabel: Localized;
  loginLabel: Localized;
  accountLabel: Localized;
  signOutLabel: Localized;
  showLogin: boolean;
  links: HeaderNavItem[];
}

const localized = (fa: string, en: string): Localized => ({ fa, en });

export const DEFAULT_HEADER_CONTENT: HeaderContent = {
  photoLogoSrc: "/images/brand/rosy-atelier-lockup-filled.png",
  brandHref: "/portfolio",
  accountHref: "/academy",
  brandName: "Rosy",
  brandStudio: "Atelier",
  navigationLabel: localized("ناوبری اصلی", "Primary navigation"),
  menuLabel: localized("باز کردن منو", "Open menu"),
  closeMenuLabel: localized("بستن منو", "Close menu"),
  loginLabel: localized("ورود", "Sign in"),
  accountLabel: localized("حساب کاربری", "Account"),
  signOutLabel: localized("خروج از حساب", "Sign out"),
  showLogin: true,
  links: [
    { id: "portfolio", label: localized("پورتفولیو", "Portfolio"), href: "/portfolio" },
    { id: "academy", label: localized("آکادمی", "Academy"), href: "/academy" },
  ],
};

export function resolveHeaderContent(saved?: Partial<HeaderContent> | null): HeaderContent {
  const content = saved ?? {};
  const text = (value: Localized | undefined, fallback: Localized): Localized => ({
    fa: value?.fa ?? fallback.fa,
    en: value?.en ?? fallback.en,
  });
  const links = Array.isArray(content.links)
    ? content.links
        .filter((item): item is HeaderNavItem => Boolean(item && typeof item.id === "string"))
        .map((item) => ({
          id: item.id,
          label: text(item.label, localized("", "")),
          href: typeof item.href === "string" ? item.href : "",
        }))
    : DEFAULT_HEADER_CONTENT.links;
  return {
    ...DEFAULT_HEADER_CONTENT,
    ...content,
    navigationLabel: text(content.navigationLabel, DEFAULT_HEADER_CONTENT.navigationLabel),
    menuLabel: text(content.menuLabel, DEFAULT_HEADER_CONTENT.menuLabel),
    closeMenuLabel: text(content.closeMenuLabel, DEFAULT_HEADER_CONTENT.closeMenuLabel),
    loginLabel: text(content.loginLabel, DEFAULT_HEADER_CONTENT.loginLabel),
    accountLabel: text(content.accountLabel, DEFAULT_HEADER_CONTENT.accountLabel),
    signOutLabel: text(content.signOutLabel, DEFAULT_HEADER_CONTENT.signOutLabel),
    photoLogoSrc: typeof content.photoLogoSrc === "string" ? content.photoLogoSrc : DEFAULT_HEADER_CONTENT.photoLogoSrc,
    brandHref: typeof content.brandHref === "string" ? content.brandHref : DEFAULT_HEADER_CONTENT.brandHref,
    accountHref: typeof content.accountHref === "string" ? content.accountHref : DEFAULT_HEADER_CONTENT.accountHref,
    brandName: typeof content.brandName === "string" ? content.brandName : DEFAULT_HEADER_CONTENT.brandName,
    brandStudio: content.brandStudio === "Atelie" ? DEFAULT_HEADER_CONTENT.brandStudio : typeof content.brandStudio === "string" ? content.brandStudio : DEFAULT_HEADER_CONTENT.brandStudio,
    showLogin: typeof content.showLogin === "boolean" ? content.showLogin : DEFAULT_HEADER_CONTENT.showLogin,
    links,
  };
}
