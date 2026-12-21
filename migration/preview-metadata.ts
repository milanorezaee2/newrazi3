import type { SiteContent } from "@/lib/types";

export interface PreviewMetadata {
  title: string;
  description: string;
  canonicalPath: string;
  image?: string;
  kind: "website" | "article";
  notFound?: boolean;
}

const DEFAULTS: Record<string, { title: string; description: string }> = {
  "/portfolio": {
    title: "پورتفولیو — آتلیه رزی",
    description: "آثار منتخب و روایت‌های طراحی راضیه خیری‌پور: پترن، پارچه، رنگ و فضا.",
  },
  "/start": {
    title: "شروع همکاری — آتلیه رزی",
    description: "یاد بگیرید، اثر سفارش دهید یا برای همکاری پیام بفرستید.",
  },
  "/academy": {
    title: "آکادمی — آتلیه رزی",
    description: "آموزش طراحی پترن از مبانی تا کاغذدیواری و پارچه؛ دوره‌ها، کارگاه‌ها و رویدادهای زنده.",
  },
};

function text(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object") {
    const localized = value as { fa?: unknown; en?: unknown };
    return (typeof localized.fa === "string" ? localized.fa : typeof localized.en === "string" ? localized.en : "").trim();
  }
  return "";
}

function published(item: { draftStatus?: string; publishAt?: string }): boolean {
  if (item.draftStatus !== undefined && item.draftStatus !== "published") return false;
  if (!item.publishAt) return true;
  const date = Date.parse(item.publishAt);
  return Number.isNaN(date) || date <= Date.now();
}

function studioWork(item: { showcase?: string; draftStatus?: string }): boolean {
  return item.showcase === "site" || (item.showcase !== "artist" && item.draftStatus === undefined);
}

function localizedSeo(content: SiteContent, path: string): { title: string; description: string } {
  const stored = content.seo?.find((entry) => entry.path === path);
  const fallback = DEFAULTS[path] ?? { title: "آتلیه رزی", description: "پیش‌نمایش فنی سایت آتلیه رزی." };
  return {
    title: text(stored?.title) || fallback.title,
    description: text(stored?.description) || fallback.description,
  };
}

function notFoundMetadata(path: string): PreviewMetadata {
  return {
    title: "این صفحه پیدا نشد — آتلیه رزی",
    description: "صفحه‌ای با این نشانی در نسخهٔ فعلی سایت پیدا نشد.",
    canonicalPath: path,
    kind: "website",
    notFound: true,
  };
}

/** Resolve browser metadata from the sanitized preview snapshot, without enabling indexing. */
export function resolvePreviewMetadata(pathname: string, content: SiteContent): PreviewMetadata {
  let path = pathname || "/";
  try { path = decodeURIComponent(path); } catch { /* Keep malformed paths visible to the not-found state. */ }
  if (path.length > 1) path = path.replace(/\/+$/, "");
  if (path === "/") path = "/portfolio";

  if (path === "/start" || path === "/portfolio" || path === "/academy") {
    const seo = localizedSeo(content, path);
    return { ...seo, canonicalPath: path, kind: "website" };
  }

  const categoryMatch = path.match(/^\/(academy|portfolio)\/category\/([^/]+)$/);
  if (categoryMatch) {
    const [, section, slug] = categoryMatch;
    const category = content.categories.find((entry) => entry.slug === slug);
    if (!category) return notFoundMetadata(path);
    const sectionLabel = section === "academy" ? "آکادمی" : "پورتفولیو";
    const name = text(category.name) || slug;
    return {
      title: `${name} — ${sectionLabel} — آتلیه رزی`,
      description: text(category.description) || `${name}، ${sectionLabel} آتلیه رزی.`,
      canonicalPath: path,
      ...(category.image ? { image: category.image } : {}),
      kind: "website",
    };
  }

  const portfolioMatch = path.match(/^\/portfolio\/([^/]+)$/);
  if (portfolioMatch) {
    const slug = portfolioMatch[1];
    const work = content.portfolios.find((item) => item.slug === slug && studioWork(item) && published(item));
    if (!work) return notFoundMetadata(path);
    return {
      title: text(work.title) || slug,
      description: text(work.intro),
      canonicalPath: path,
      ...(work.cover ? { image: work.cover } : {}),
      kind: "article",
    };
  }

  const academyMatch = path.match(/^\/academy\/([^/]+)(?:\/(live|broadcast))?$/);
  if (academyMatch) {
    const [, slug, suffix] = academyMatch;
    const item = content.education.find((entry) => entry.slug === slug && published(entry));
    if (!item || (suffix === "broadcast" && item.type !== "webinar" && item.type !== "workshop")) return notFoundMetadata(path);
    return {
      title: text(item.title) || slug,
      description: text(item.excerpt),
      canonicalPath: suffix ? `/academy/${slug}` : path,
      ...(item.image ? { image: item.image } : {}),
      kind: "article",
    };
  }

  if (path === "/login" || path === "/signup") {
    const title = path === "/login" ? "ورود در پیش‌نمایش فعال نیست" : "ثبت‌نام در پیش‌نمایش فعال نیست";
    return { title, description: "احراز هویت در این پیش‌نمایش فعال نیست.", canonicalPath: path, kind: "website" };
  }
  if (path === "/admin" || path.startsWith("/admin/")) {
    return { title: "پنل مدیریت در پیش‌نمایش فعال نیست", description: "ابزارهای مدیریت در این محیط اجرا نمی‌شوند.", canonicalPath: "/admin", kind: "website" };
  }
  return notFoundMetadata(path);
}
