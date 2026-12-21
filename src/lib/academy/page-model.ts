import type { CSSProperties } from "react";
import { Clock, Radio, Users, Layers } from "lucide-react";
import { enrichEducation, enrichPortfolio } from "@/lib/data/enrich";
import { academyOverview, lessonMinutes, previewVideoOf } from "@/lib/academy/overview";
import { hasGrantedReservation, isFreePrice } from "@/lib/academy-live";
import { publicEducationItems } from "@/lib/academy/publication";
import { dictionaries } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/i18n/types";
import { faNum, t } from "@/lib/utils";
import type { AcademyReservation, SiteContent } from "@/lib/types";
import type { SessionUser } from "@/lib/session";
import { isPublishedPortfolio, isStudioPortfolio } from "@/lib/artist/portfolio";
import {
  heroHeightStyle, heroSlides, heroTextEffect, isSectionVisible, localizedCopy,
  resolveHeroFilm, resolvePages, sectionCopy, sectionItems,
} from "@/lib/page-settings";
import type { PageSectionItem } from "@/lib/page-settings";
import type { AcademyClientItem } from "@/app/[locale]/academy/AcademyClient";
import type { AcademyVideoEntry } from "@/components/academy/VideoGrid";

const BUILT_IN_PREVIEW = "/videos/academy/preview.mp4";

export function createAcademyPageModel({
  locale, site, category, reservations, session,
}: {
  locale: Locale;
  site: SiteContent;
  category?: string;
  reservations: AcademyReservation[];
  session: SessionUser | null;
}) {
  const d = dictionaries[locale];
  const isFA = locale === "fa";
  /* Inline and floating pop-ups are resolved by page by the host. */
  const banners = site.banners ?? [];
  /* Page control panel: hero sequence, copy overrides and per-section visibility. */
  const pages = resolvePages(site.pages);
  const academySlides = heroSlides(pages, "academy", locale);
  const show = (id: string) => isSectionVisible(pages, "academy", id);
  /** Heading copy for a section: the admin's text, else the shipped line. */
  const copy = (id: string) => sectionCopy(pages, "academy", id);
  const editorialHeading = (
    id: string,
    index: number,
    defaults: { eyebrowFa: string; eyebrowEn: string; titleFa: string; titleEn: string; descriptionFa?: string; descriptionEn?: string },
    action?: { href: string; labelFa: string; labelEn: string },
  ) => {
    const block = copy(id);
    const otherLocale = isFA ? "en" : "fa";
    return {
      locale,
      index,
      eyebrow: localizedCopy(block, "eyebrow", locale, isFA ? defaults.eyebrowFa : defaults.eyebrowEn),
      secondaryEyebrow: localizedCopy(block, "eyebrow", otherLocale, isFA ? defaults.eyebrowEn : defaults.eyebrowFa),
      title: localizedCopy(block, "title", locale, isFA ? defaults.titleFa : defaults.titleEn),
      description: localizedCopy(block, "description", locale, isFA ? defaults.descriptionFa ?? "" : defaults.descriptionEn ?? ""),
      href: action?.href,
      hrefLabel: action ? (isFA ? action.labelFa : action.labelEn) : undefined,
    };
  };
  /* Copy overrides from the panel; empty values keep the built-in headline. */
  const heroEyebrowOverride = (locale === "fa" ? pages.academy.hero.eyebrowFa : pages.academy.hero.eyebrowEn) ?? "";
  const heroTitleOverride = (locale === "fa" ? pages.academy.hero.titleFa : pages.academy.hero.titleEn) ?? "";
  const heroTitleLine2Override = (locale === "fa" ? pages.academy.hero.titleLine2Fa : pages.academy.hero.titleLine2En) ?? "";
  const heroSubtitleOverride = (locale === "fa" ? pages.academy.hero.subtitleFa : pages.academy.hero.subtitleEn) ?? "";
  const heroTitleLine1 = heroTitleOverride || (isFA ? "آکادمی آتلیه رزی" : "Rosie Atelier Academy");
  const heroTitleLine2 = heroTitleLine2Override || (isFA ? "یاد بگیر، بساز، بفروش." : "Learn, Build, Publish.");
  const academyHeroHeight: CSSProperties = {
    ...(heroHeightStyle(pages.academy.hero) ?? {}),
    "--hero-min-height-mobile": pages.academy.hero.minHeightMobile ? `${pages.academy.hero.minHeightMobile}px` : "100svh",
    "--hero-min-height-desktop": pages.academy.hero.minHeightDesktop ? `${pages.academy.hero.minHeightDesktop}px` : "100svh",
  } as CSSProperties;
  const heroGlow = pages.academy.hero.glow !== false;
  /* Button labels and targets from the panel; empty keeps the shipped ones. */
  const heroCta = (which: "primary" | "secondary") => {
    const cta = which === "primary" ? pages.academy.hero.primaryCta : pages.academy.hero.secondaryCta;
    return {
      label: (locale === "fa" ? cta?.labelFa : cta?.labelEn) || "",
      href: cta?.href ?? "",
    };
  };
  const primaryCta = heroCta("primary");
  const secondaryCta = heroCta("secondary");
  /* نمایش متن — one choice, applied to the whole headline block. */
  const textEffect = heroTextEffect(pages.academy.hero.textEffect);
  const publishedEducation = publicEducationItems(site.education);

  const all = publishedEducation.map((e) => enrichEducation(site, e));
  const stats = academyOverview(site, reservations);
  const clientItems: AcademyClientItem[] = all.map((item) => {
    const safeItem = { ...item };
    delete safeItem.videoFiles;
    return { ...safeItem, previewVideoUrl: previewVideoOf(item)?.url };
  });

  const featured = all.find((e) => e.featured && e.type === "course") ?? all[0];

  /* Studio works shown at the end of the academy page — the other public page. */
  const studioWorks = site.portfolios
    .filter((portfolio) => isStudioPortfolio(portfolio) && isPublishedPortfolio(portfolio))
    .map((portfolio) => enrichPortfolio(site, portfolio));
  const worksPreview = [
    ...studioWorks.filter((work) => work.featured),
    ...studioWorks.filter((work) => !work.featured),
  ].slice(0, 3);

  /* Hero preview: the hero film set in «مدیریت صفحه‌ها» (هیرو سینمایی), else a
     film from the preview-film library, else the video uploaded for the featured
     course, else the built-in film. One resolver, so the panel and the page agree. */
  const featuredVideo = previewVideoOf(featured);
  const heroFilm = resolveHeroFilm(pages, "academy", {
    src: featuredVideo?.url ?? BUILT_IN_PREVIEW,
    poster: featured?.image ?? "/images/education/e04.jpg",
    captionFa: featuredVideo ? undefined : "فیلم معرفی آکادمی",
    captionEn: featuredVideo ? undefined : "Academy preview film",
    source: featuredVideo ? "lesson" : "built-in",
  });
  const heroVideo = heroFilm.src;
  const heroVideoPoster = heroFilm.poster;
  const heroFilmCaption = (isFA ? heroFilm.captionFa : heroFilm.captionEn) || null;

  /* Only genuinely public lessons and videos owned by the current viewer appear in the public gallery. */
  const videoEntries: AcademyVideoEntry[] = all.flatMap((item) => {
    const hasCourseAccess = isFreePrice(item.price) || hasGrantedReservation(reservations, item.slug, session);
    return (item.videoFiles ?? []).map((video) => {
      const linkedLesson = item.lessonList?.find((lesson) => lesson.id === video.lessonId);
      const canPlay = video.free === true || linkedLesson?.free === true || hasCourseAccess;
      return {
        video,
        courseSlug: item.slug,
        courseTitle: item.title,
        lessonTitle: linkedLesson?.title,
        canPlay,
        skip: item.id === featured?.id && video.id === featuredVideo?.id,
      };
    });
  });
  const galleryEntries = videoEntries.filter((entry) => entry.canPlay && !entry.skip && entry.video.url !== heroVideo);

  const liveEvent =
    all.find((e) => (e.type === "webinar" || e.type === "workshop") && e.liveEvent?.status === "live") ??
    all
      .filter((e) => (e.type === "webinar" || e.type === "workshop") && e.liveEvent?.status === "scheduled")
      .sort((a, b) => new Date(a.liveEvent!.startsAt).getTime() - new Date(b.liveEvent!.startsAt).getTime())[0] ??
    null;
  const n = (v: number) => (isFA ? faNum(v) : String(v));
  /*
   * The strip lists the categories in use: the linked records plus any heading
   * an admin typed by hand on a session («دستهٔ دلخواه»), which has no record of
   * its own. Typed headings get the id the item carries so the filter matches.
   */
  const typedCategories = publishedEducation
    .filter((e) => !e.categoryId && e.categoryLabel?.fa?.trim())
    .map((e) => ({
      id: `custom:${e.slug}`,
      slug: e.slug,
      name: { fa: e.categoryLabel!.fa.trim(), en: e.categoryLabel!.en?.trim() || e.categoryLabel!.fa.trim() },
      description: { fa: "", en: "" },
      image: "",
      featured: false,
      order: 999,
    }));
  const cats = [
    ...site.categories.filter((c) => publishedEducation.some((e) => e.categoryId === c.id)),
    ...typedCategories,
  ];
  /* The category strip links to `/academy?category=<slug>` — resolve it so the grid opens filtered. */
  const initialCategory = category
    ? cats.find((c) => c.slug === category)?.id ?? "all"
    : "all";
  const eventCount = stats.workshops + stats.webinars;

  /* کتابخانه — the shelf. Storage keys never leave the server. */
  const books = (site.library ?? [])
    .filter((book) => book.published !== false && book.storageKey)
    .sort((a, b) => (b.order ?? 0) - (a.order ?? 0))
    .map((book) => {
      const rest = { ...book };
      Reflect.deleteProperty(rest, "storageKey");
      return rest;
    });

  const featuredLessons = (featured?.lessonList ?? []).slice(0, 8);
  const featuredStats = featured ? stats.bySlug[featured.slug] : undefined;

  /* Hero facts — every number is computed from published content and real registrations. */
  const heroStats = [
    { value: n(stats.courses), label: isFA ? "دوره" : "Courses" },
    { value: n(stats.lessons), label: isFA ? "درس" : "Lessons" },
    { value: n(Math.round(stats.minutes / 60)), label: isFA ? "ساعت آموزش" : "Hours" },
    ...(stats.students > 0 ? [{ value: n(stats.students), label: isFA ? "دانشجو" : "Students" }] : []),
  ];

  const perks = [
    {
      icon: Layers,
      label: isFA ? `${n(stats.lessons)} درس` : `${n(stats.lessons)} lessons`,
      desc: isFA ? "درس‌های ساختارمند با تمرین عملی" : "Structured lessons with exercises",
    },
    {
      icon: Clock,
      label: isFA ? `${n(Math.round(stats.minutes / 60))} ساعت آموزش` : `${n(Math.round(stats.minutes / 60))} hours`,
      desc: isFA ? "مدت اعلام‌شده درس‌های دوره‌های منتشرشده" : "Published course lesson duration",
    },
    {
      icon: Radio,
      label: isFA ? `${n(eventCount)} رویداد زنده` : `${n(eventCount)} live events`,
      desc: isFA ? "ورکشاپ و وبینار با ظرفیت محدود" : "Workshops & webinars, limited seats",
    },
    {
      icon: Users,
      label: isFA ? `${n(stats.instructors)} مدرس` : `${n(stats.instructors)} instructors`,
      desc: isFA ? "مدرسان و متخصصان آکادمی" : "Academy instructors & specialists",
    },
  ];

  const whyCards = [
    {
      emoji: "🎓",
      title: isFA ? "دوره‌های جامع" : "Comprehensive Courses",
      desc: isFA
        ? "دوره‌های ساختارمند با درس‌های مرحله‌به‌مرحله و تمرین‌های عملی."
        : "Structured courses with step-by-step lessons and practical exercises.",
      metric: isFA ? `${n(stats.courses)} دوره` : `${n(stats.courses)} courses`,
    },
    {
      emoji: "🎥",
      title: isFA ? "ورکشاپ‌های زنده" : "Live Workshops",
      desc: isFA
        ? "جلسات تعاملی آنلاین با مدرس، امکان پرسش و پاسخ مستقیم و تمرین در لحظه."
        : "Interactive online sessions with the instructor, live Q&A and real-time exercises.",
      metric: isFA ? `${n(stats.workshops)} ورکشاپ` : `${n(stats.workshops)} workshops`,
    },
    {
      emoji: "📡",
      title: isFA ? "وبینارهای تخصصی" : "Expert Webinars",
      desc: isFA
        ? "وبینارهای کوتاه با متخصصان صنعت — برای به‌روز ماندن با آخرین ترندها و تکنیک‌ها."
        : "Short webinars with industry experts — stay updated with the latest trends.",
      metric: isFA ? `${n(stats.webinars)} وبینار` : `${n(stats.webinars)} webinars`,
    },
    {
      emoji: "📹",
      title: isFA ? "آموزش‌های ویدیویی" : "Video Tutorials",
      desc: isFA
        ? "آموزش‌های کوتاه و تمرکز‌دار که یک مهارت خاص را عمیق آموزش می‌دهند."
        : "Short, focused tutorials that teach one specific skill in depth.",
      metric: isFA ? `${n(stats.lessons)} درس` : `${n(stats.lessons)} lessons`,
    },
    {
      emoji: "🗺️",
      title: isFA ? "مسیر یادگیری" : "Learning Paths",
      desc: isFA
        ? "برنامه‌ریزی شده از صفر تا حرفه‌ای — مجموعه‌ای از دوره‌ها در کنار هم."
        : "Planned from zero to professional — a curated set of courses together.",
      metric: isFA ? `${n(stats.categories)} دسته‌بندی` : `${n(stats.categories)} categories`,
    },
    {
      emoji: "🏆",
      title: isFA ? "پروژه‌های عملی" : "Real Projects",
      desc: isFA
        ? "هر دوره با یک پروژه واقعی پایان می‌یابد که می‌توانی در پورتفولیوی خود استفاده کنی."
        : "Every course ends with a real project you can add to your portfolio.",
      metric: isFA ? `${n(Math.round(stats.minutes / 60))} ساعت` : `${n(Math.round(stats.minutes / 60))} h`,
    },
  ];

  /* ── Panel-editable rows (saved rows win; nothing saved = shipped rows) ── */

  const freePreview =
    stats.freeVideos > 0
      ? { fa: `${n(stats.freeVideos)} پیش‌نمایش درس رایگان`, en: `${n(stats.freeVideos)} free lesson previews` }
      : { fa: "پخش امن ویدیو پس از بارگذاری در پنل", en: "Secure video playback after upload" };

  /** Trust strip promises. */
  const trustRows = sectionItems<PageSectionItem>(pages, "academy", "trust", [
    { id: "g1", titleFa: "ثبت‌نام آنلاین با پیگیری در پنل", titleEn: "Online enrollment tracked in the panel" },
    { id: "g2", titleFa: "ظرفیت محدود رویدادهای زنده", titleEn: "Limited seats on live events" },
    { id: "g3", titleFa: freePreview.fa, titleEn: freePreview.en },
    { id: "g4", titleFa: "پشتیبانی از طریق صفحه تماس", titleEn: "Support through the contact page" },
  ]) as PageSectionItem[];

  /** «چرا این آکادمی» cards — the live counters are the shipped badges. */
  const learnRows = sectionItems<PageSectionItem>(
    pages,
    "academy",
    "learn",
    whyCards.map((card, index) => ({
      id: `learn-${index + 1}`,
      icon: card.emoji,
      titleFa: card.title,
      titleEn: card.title,
      textFa: card.desc,
      textEn: card.desc,
      metaFa: card.metric,
      metaEn: card.metric,
    })),
  ) as PageSectionItem[];

  /** «مسیر یادگیری» steps. */
  const processRows = sectionItems<PageSectionItem>(pages, "academy", "process", [
    {
      id: "step-1",
      icon: isFA ? "۱" : "1",
      titleFa: "دوره را انتخاب کن",
      titleEn: "Choose a course",
      textFa: "از بین دوره‌ها، ورکشاپ‌ها و وبینارها آنچه به نیازت می‌خورد را پیدا کن.",
      textEn: "Find what fits your needs from courses, workshops and webinars.",
    },
    {
      id: "step-2",
      icon: isFA ? "۲" : "2",
      titleFa: "ثبت‌نام کن",
      titleEn: "Enroll",
      textFa: "فرم ثبت‌نام را پر کن؛ ثبت‌نامت همان لحظه در پنل آکادمی ذخیره می‌شود.",
      textEn: "Fill in the form — your registration is stored in the academy panel instantly.",
    },
    {
      id: "step-3",
      icon: isFA ? "۳" : "3",
      titleFa: "یاد بگیر و بساز",
      titleEn: "Learn & build",
      textFa: "درس‌ها را دنبال کن، پروژه عملی بساز و از پیش‌نمایش‌های رایگان شروع کن.",
      textEn: "Follow the lessons, build the project and start from the free previews.",
    },
  ]) as PageSectionItem[];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: d.brand,
    url: `https://rosieatelier.com/academy`,
    description: isFA
      ? "دوره‌ها، ورکشاپ‌ها و وبینارهای آکادمی آتلیه رزی برای طراحی پترن و سطح."
      : "Rosie Atelier Academy courses, workshops and webinars for pattern and surface design.",
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: isFA ? "دوره‌های آکادمی" : "Academy courses",
      itemListElement: all.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": item.type === "course" ? "Course" : "Event",
          name: t(item.title, locale),
          description: t(item.excerpt, locale),
          url: `https://rosieatelier.com/academy/${item.slug}`,
          timeRequired: `PT${lessonMinutes(item)}M`,
          ...(item.type === "course" && item.author
            ? { provider: { "@type": "Person", name: t(item.author.name, locale) } }
            : {}),
          ...(item.price && item.price[locale] > 0
            ? {
                offers: {
                  "@type": "Offer",
                  price: item.price[locale],
                  priceCurrency: locale === "fa" ? "IRR" : "USD",
                  availability: "https://schema.org/InStock",
                },
              }
            : {}),
        },
      })),
    },
  };
  return {
    locale, site, d, isFA, banners, pages, academySlides, show, copy, editorialHeading,
    heroEyebrowOverride, heroSubtitleOverride, heroTitleLine1, heroTitleLine2,
    academyHeroHeight, heroGlow, primaryCta, secondaryCta, textEffect, stats,
    clientItems, featured, featuredVideo, worksPreview, heroVideo, heroVideoPoster, heroFilmCaption,
    galleryEntries, liveEvent, n, cats, initialCategory, books, featuredLessons,
    featuredStats, heroStats, perks, trustRows,
    learnRows, processRows, jsonLd,
  };
}
