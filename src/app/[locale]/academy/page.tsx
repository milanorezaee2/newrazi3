import type { Metadata } from "next";
import Image from "@/components/ui/SiteImage";
import Link from "next/link";
import {
  GraduationCap,
  ArrowUpRight,
  Clock,
  Radio,
  Users,
  Layers,
  CheckCircle2,
} from "lucide-react";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Reveal } from "@/components/ui/Reveal";
import { enrichEducation, getSite } from "@/lib/data/queries";
import { getAllReservations } from "@/lib/data/reservations";
import { getSession } from "@/lib/auth";
import { hasGrantedReservation, isFreePrice } from "@/lib/academy-live";
import { academyOverview, lessonMinutes, previewVideoOf } from "@/lib/data/academy";
import { publicEducationItems } from "@/lib/academy/publication";
import { dictionaries } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/i18n/types";
import { faNum, formatDuration, href, t } from "@/lib/utils";
import { AcademyClient, type AcademyClientItem } from "./AcademyClient";
import { AcademyHeroPreview } from "@/components/academy/AcademyHeroPreview";
import { CinematicBackdrop } from "@/components/ui/CinematicBackdrop";
import { VideoGrid, type AcademyVideoEntry } from "@/components/academy/VideoGrid";
import { PagePopups } from "@/components/site/PagePopups";
import { Testimonials } from "@/components/academy/Testimonials";
import { StickyCta } from "@/components/ui/StickyCta";
import { PortfolioCard } from "@/components/cards/PortfolioCard";
import { enrichPortfolio } from "@/lib/data/queries";
import { isPublishedPortfolio, isStudioPortfolio } from "@/lib/artist/portfolio";
import { getCspNonce } from "@/lib/security/nonce";
import { getEditableRouteMetadata } from "@/lib/site-seo";
import {
  heroHeightStyle,
  heroSlides,
  heroTextEffect,
  isSectionVisible,
  localizedCopy,
  resolveHeroFilm,
  resolvePages,
  sectionCopy,
  sectionItems,
} from "@/lib/page-settings";
import type { PageSectionItem } from "@/lib/page-settings";

export const dynamic = "force-dynamic";

/** Ships with the site; an admin-uploaded preview for the featured course wins. */
const BUILT_IN_PREVIEW = "/videos/academy/preview.mp4";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return getEditableRouteMetadata("/academy", locale, dictionaries[locale].nav.education);
}

/** Also rendered by the category route; one implementation, two URLs. */
export default async function AcademyPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ category?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const nonce = await getCspNonce();
  const site = await getSite();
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
  /* Copy overrides from the panel; empty values keep the built-in headline. */
  const heroEyebrowOverride = (locale === "fa" ? pages.academy.hero.eyebrowFa : pages.academy.hero.eyebrowEn) ?? "";
  const heroTitleOverride = (locale === "fa" ? pages.academy.hero.titleFa : pages.academy.hero.titleEn) ?? "";
  const heroSubtitleOverride = (locale === "fa" ? pages.academy.hero.subtitleFa : pages.academy.hero.subtitleEn) ?? "";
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

  const [all, reservations, session] = await Promise.all([
    Promise.resolve(publishedEducation.map((e) => enrichEducation(site, e))),
    getAllReservations(),
    getSession(),
  ]);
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
  const initialCategory = query.category
    ? cats.find((c) => c.slug === query.category)?.id ?? "all"
    : "all";
  const eventCount = stats.workshops + stats.webinars;

  /* کتابخانه — the shelf. Storage keys never leave the server. */
  const books = (site.library ?? [])
    .filter((book) => book.published !== false && book.storageKey)
    .sort((a, b) => (b.order ?? 0) - (a.order ?? 0))
    .map(({ storageKey: _storageKey, ...rest }) => rest);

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

  return (
    <>
      <script nonce={nonce} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {/* ── Hero ──────────────────────────────────────────────── */}
      <section data-hero className="hero-managed-height relative isolate overflow-hidden bg-[#0c1018] text-white" style={heroHeightStyle(pages.academy.hero)}>
        {/* Four frames from the school's own material: ornament, the making,
            a repeat study, and a finished colourway. */}
        <CinematicBackdrop
          slides={academySlides.length ? academySlides : [{ src: "/images/education/e04.jpg" }]}
          scrim="light"
          tint={pages.academy.hero.scrim}
          focusX={pages.academy.hero.focusX}
          focusY={pages.academy.hero.focusY}
          priority
          interval={pages.academy.hero.intervalMs}
        />
        {/* هاله — the panel can switch it off; on is the shipped look. */}
        {heroGlow && (
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(75%_55%_at_80%_0%,rgba(201,162,39,0.16)_0%,rgba(12,16,24,0)_60%)]" />
        )}

        <div className="container-x relative z-10 pb-[30px] pt-[calc(var(--header-h-mobile)+1.5rem)] md:pb-[46px] md:pt-[calc(var(--header-h)+2.25rem)]">
          {/* Rail */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-4 text-[10px] tracking-[0.26em] text-white/40" dir="ltr">
            <span>ROSIE ATELIER — ACADEMY</span>
            <span className="text-[#8fd0c4]/90">01 / SCHOOL</span>
          </div>

          <div className="grid scale-[0.97] gap-10 py-[8px] md:py-[20px] lg:grid-cols-12 lg:items-center lg:gap-14">
            {/* Copy */}
            <div className={`min-w-0 lg:col-span-5 ${textEffect.wrapper}`}>
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8fd0c4]">
                <GraduationCap className="h-3.5 w-3.5" />
                {heroEyebrowOverride || d.nav.education}
              </span>

              <h1 className={`mt-5 font-display text-[clamp(2rem,6.6vw,4.1rem)] leading-[1.16] text-white ${textEffect.line(0).className}`} style={textEffect.line(0).style}>
                {heroTitleOverride ? (
                  heroTitleOverride
                ) : isFA ? (
                  <>
                    آکادمی آتلیه رزی
                    <span className="mt-1 block text-[#8fd0c4]">یاد بگیر، بساز، بفروش.</span>
                  </>
                ) : (
                  <>
                    Rosie Atelier Academy
                    <span className="mt-1 block text-[#8fd0c4]">Learn, Build, Publish.</span>
                  </>
                )}
              </h1>

              <p
                className={`mt-5 max-w-[44ch] text-[15px] leading-8 text-white/70 md:text-base ${textEffect.line(1).className}`}
                style={textEffect.line(1).style}
              >
                {heroSubtitleOverride ||
                  (isFA
                    ? "دوره‌های تخصصی طراحی پترن، ورکشاپ‌های زنده و وبینارهای حرفه‌ای — از مبانی تا عرضه بین‌المللی."
                    : "Specialist pattern design courses, live workshops and professional webinars — from foundations to international publishing.")}
              </p>

              <div className="anim-fade-up mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3" style={{ animationDelay: "160ms" }}>
                <a
                  href={primaryCta.href || "#courses"}
                  className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#0f6d61] px-7 text-sm font-semibold text-white shadow-[0_14px_34px_-18px_rgba(15,109,97,0.85)] transition-colors hover:bg-[#128275] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  {primaryCta.label || (isFA ? "شروع یادگیری" : "Start learning")}
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 rtl-flip" aria-hidden />
                </a>
                {(featured || secondaryCta.label) && (
                  <Link
                    href={secondaryCta.href || (featured ? href(locale, `/academy/${featured.slug}`) : "#courses")}
                    className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full border border-white/20 px-6 text-sm text-white/85 transition-colors hover:border-white/40 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  >
                    {secondaryCta.label || (isFA ? "دورهٔ شاخص" : "Featured course")}
                  </Link>
                )}
              </div>

              {/* Numbers, ruled like an editorial index */}
              <dl className="anim-fade-up mt-9 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/12 pt-5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4" style={{ animationDelay: "220ms" }}>
                {heroStats.map((stat) => (
                  <div key={stat.label} className="min-w-0">
                    <dt className="text-[10px] uppercase tracking-[0.2em] text-white/40">{stat.label}</dt>
                    <dd className="mt-1 font-display text-h3 tabular-nums leading-none text-white">{stat.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Featured preview plate */}
            {featured && (
              <div className="min-w-0 lg:col-span-7">
                <div className="relative rounded-[26px] border border-white/12 bg-white/[0.04] p-2.5 shadow-[0_40px_90px_-50px_rgba(0,0,0,0.95)] backdrop-blur-[2px]">
                  <AcademyHeroPreview src={heroVideo} poster={heroVideoPoster}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0f6d61] px-3 py-1 text-[11px] font-semibold text-white">
                        {heroFilmCaption
                          ? heroFilmCaption
                          : featuredVideo
                            ? `${isFA ? "پیش‌نمایش درس رایگان" : "Free lesson preview"} · ${d.common[featured.type]}`
                            : isFA ? "فیلم معرفی آکادمی" : "Academy preview film"}
                      </span>
                      {featured.category && (
                        <span className="rounded-full border border-white/20 px-3 py-1 text-[11px] text-white/70 backdrop-blur-sm">
                          {t(featured.category.name, locale)}
                        </span>
                      )}
                      {(featuredStats?.enrollments ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1 text-[11px] text-white/70 backdrop-blur-sm">
                          <Users className="h-3 w-3" />
                          {isFA
                            ? `${n(featuredStats!.enrollments)} ثبت‌نام`
                            : `${n(featuredStats!.enrollments)} enrolled`}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-4 font-display text-h3 text-white text-balance">
                      <Link href={href(locale, `/academy/${featured.slug}`)} className="hover:text-white/90">
                        {t(featured.title, locale)}
                      </Link>
                    </h2>
                    <p className="mt-2 max-w-lg text-body-sm leading-7 text-white/65 line-clamp-2">
                      {t(featured.excerpt, locale)}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4">
                      <Link
                        href={href(locale, `/academy/${featured.slug}`)}
                        className="inline-flex items-center gap-2 text-sm font-medium text-white transition-colors hover:text-[#8fd0c4]"
                      >
                        {isFA ? "مشاهده دوره" : "View course"}
                        <ArrowUpRight className="h-4 w-4 rtl-flip arrow-shift" />
                      </Link>
                      <span className="text-caption text-white/45 tabular">
                        {n(featuredStats?.lessons ?? 0)} {isFA ? "درس" : "lessons"} ·{" "}
                        {formatDuration(lessonMinutes(featured), locale, d.common)}
                      </span>
                      {featured.author && (
                        <span className="ms-auto inline-flex items-center gap-2 text-caption text-white/50">
                          <span className="relative h-6 w-6 overflow-hidden rounded-full border border-white/20">
                            <Image src={featured.author.avatar} alt="" fill sizes="24px" className="object-cover" />
                          </span>
                          {t(featured.author.name, locale)}
                        </span>
                      )}
                    </div>
                  </AcademyHeroPreview>
                </div>
              </div>
            )}
          </div>

          {/* Slim fact rail — replaces the chip grid the hero used to carry */}
          <ul className="mt-2 grid gap-x-8 gap-y-3 border-t border-white/12 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            {perks.map(({ icon: Icon, label, desc }) => (
              <li key={label} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                  <Icon className="h-3.5 w-3.5 text-[#8fd0c4]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-white/90">{label}</span>
                  <span className="block text-[11px] leading-5 text-white/45">{desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── What you get trust bar — only what the academy actually provides ── */}
      {show("trust") && trustRows.length > 0 && <div className="bg-accent text-white">
        <div className="container-x">
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-3 py-4 text-sm">
            {trustRows.map((row) => (
              <span key={row.id} className="font-medium">
                ✓ {locale === "fa" ? row.titleFa : row.titleEn || row.titleFa}
              </span>
            ))}
          </div>
        </div>
      </div>}

      {/* The main catalogue is the first substantive section after the hero: webinars, then workshops, then recorded courses. */}
      {show("catalogue") && <div id="courses" className="scroll-mt-[calc(var(--header-h)+1rem)]">
      <PagePopups banners={banners} locale={locale} section="catalogue" />
      <PagePopups banners={banners} locale={locale} section="categories" />
      <AcademyClient
        items={clientItems}
        liveEvent={liveEvent}
        categories={cats}
        initialCategory={initialCategory}
        showCategories={show("categories")}
        stats={{ courses: stats.courses, lessons: stats.lessons, minutes: stats.minutes, instructors: stats.instructors, enrollments: stats.enrollments, students: stats.students }}
        itemStats={stats.bySlug}
        instructorStats={stats.instructorStats}
        books={books}
      />
      </div>}

      {/* ── What you'll learn (3-col feature cards) ───────────── */}
      {show("learn") && learnRows.length > 0 && <section data-plate className="section-plate container-x px-5 py-16 sm:px-8 md:px-10">
        <PagePopups banners={banners} locale={locale} section="learn" />
        <SectionHeader
          eyebrow={localizedCopy(copy("learn"), "eyebrow", locale, isFA ? "چرا آکادمی آتلیه رزی" : "Why Rosie Atelier Academy")}
          title={localizedCopy(copy("learn"), "title", locale, isFA ? "هر آنچه نیاز داری در یک جا" : "Everything you need in one place")}
          description={localizedCopy(
            copy("learn"),
            "description",
            locale,
            isFA
              ? "از آموزش‌های کوتاه ویدیویی تا دوره‌های جامع حرفه‌ای و رویدادهای زنده — ما هر سطحی را پوشش می‌دهیم."
              : "From short video tutorials to comprehensive professional courses and live events — we cover every level.",
          )}
          align="center"
        />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {learnRows.map((card, i) => {
            const title = locale === "fa" ? card.titleFa : card.titleEn || card.titleFa;
            const desc = locale === "fa" ? card.textFa : card.textEn || card.textFa;
            const metric = locale === "fa" ? card.metaFa : card.metaEn || card.metaFa;
            return (
              <Reveal key={card.id} delay={i * 70}>
                <div className="flex h-full flex-col gap-4 rounded-xl border border-border bg-surface p-6">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-3xl">{card.icon || "✦"}</span>
                    {metric && (
                      <span className="rounded-full bg-background-secondary px-3 py-1 text-caption text-foreground-secondary tabular">
                        {metric}
                      </span>
                    )}
                  </div>
                  <h3 className="font-semibold text-foreground">{title}</h3>
                  {desc && <p className="text-body-sm text-foreground-secondary flex-1">{desc}</p>}
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>}

      {/* ── Featured course curriculum (real lesson list from the panel) ── */}
      {show("curriculum") && featured && featuredLessons.length > 0 && (
        <section data-plate className="section-plate mx-auto my-10 max-w-[min(100%-2rem,1200px)] px-5 py-12 sm:px-8">
          <div className="container-x py-16">
            <PagePopups banners={banners} locale={locale} section="curriculum" />
            {/*
              Only the eyebrow belongs to this section. The title and description
              are the featured course's own name and excerpt — one source of
              truth, edited in «آکادمی → دوره‌ها», never silently overridden here.
            */}
            <SectionHeader
              eyebrow={localizedCopy(copy("curriculum"), "eyebrow", locale, isFA ? "برنامه دوره منتخب" : "Featured curriculum")}
              title={t(featured.title, locale)}
              description={t(featured.excerpt, locale)}
              href={href(locale, `/academy/${featured.slug}`)}
              hrefLabel={isFA ? "صفحه دوره" : "Course page"}
            />
            <div className="mt-10 grid gap-3 sm:grid-cols-2">
              {featuredLessons.map((lesson, index) => (
                <Reveal key={lesson.id} delay={index * 40}>
                  <div className="flex items-center gap-4 rounded-xl border border-border bg-surface px-4 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background-secondary font-display text-body-sm tabular">
                      {n(index + 1)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{t(lesson.title, locale)}</span>
                      <span className="block text-caption text-foreground-secondary tabular">
                        {formatDuration(lesson.durationMin ?? 0, locale, d.common)}
                      </span>
                    </span>
                    {lesson.free && (
                      <span className="shrink-0 rounded-full bg-success/10 px-2.5 py-1 text-caption font-medium text-success">
                        {isFA ? "پیش‌نمایش" : "Preview"}
                      </span>
                    )}
                  </div>
                </Reveal>
              ))}
            </div>
            <p className="mt-4 text-caption text-muted tabular">
              {isFA
                ? `${n(featuredLessons.length)} درس نخست از ${n(featuredStats?.lessons ?? 0)} درس — مجموع ${formatDuration(lessonMinutes(featured), locale, d.common)}`
                : `First ${n(featuredLessons.length)} of ${n(featuredStats?.lessons ?? 0)} lessons — ${formatDuration(lessonMinutes(featured), locale, d.common)} total`}
            </p>
          </div>
        </section>
      )}

      {/* ── Lesson videos uploaded in the panel ───────────────── */}
      {show("videos") && galleryEntries.length > 0 && (
        <section data-plate className="section-plate container-x px-5 py-16 sm:px-8 md:px-10">
          <PagePopups banners={banners} locale={locale} section="videos" />
          <SectionHeader
            eyebrow={localizedCopy(copy("videos"), "eyebrow", locale, isFA ? "ویدیوهای آکادمی" : "Academy videos")}
            title={localizedCopy(copy("videos"), "title", locale, isFA ? "پیش‌نمایش درس‌ها را ببین" : "Watch the lesson previews")}
            description={localizedCopy(
              copy("videos"),
              "description",
              locale,
              isFA
                ? "ویدیوهای آپلودشده در پنل آکادمی؛ هر ویدیوی رایگان همین‌جا پخش می‌شود."
                : "Videos uploaded in the academy panel — every free preview plays right here.",
            )}
          />
          <VideoGrid entries={galleryEntries} poster={featured?.image} />
        </section>
      )}

      {/* ── Bridge to the portfolio ───────────────────────────── */}
      {show("portfolio") && worksPreview.length > 0 && (
        <section data-plate className="section-plate container-x px-5 py-16 sm:px-8 md:px-10">
          <PagePopups banners={banners} locale={locale} section="portfolio" />
          <SectionHeader
            eyebrow={localizedCopy(copy("portfolio"), "eyebrow", locale, isFA ? "پورتفولیوی آتلیه" : "Studio portfolio")}
            title={localizedCopy(copy("portfolio"), "title", locale, isFA ? "نتیجه‌ی این آموزش‌ها در آثار واقعی" : "Where this training ends up — real work")}
            description={localizedCopy(
              copy("portfolio"),
              "description",
              locale,
              isFA
                ? "پروژه‌های اجراشده‌ی آتلیه: طراحی پترن، ساخت پارچه، ترکیب رنگ و فضاهایی که با همین روش‌ها ساخته شده‌اند."
                : "Realised studio projects: pattern design, textile making, colour and spaces built with these very methods.",
            )}
            href={`${href(locale, "/portfolio")}?from=academy`}
            hrefLabel={isFA ? "دیدن همه آثار" : "See all works"}
          />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {worksPreview.map((work, index) => (
              <Reveal key={work.id} delay={index * 70}>
                <div className="aspect-[4/3]">
                  <PortfolioCard item={work} />
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ── Student quotes (admin-managed; hidden until real ones exist) ── */}
      {show("testimonials") && (
        <>
          <PagePopups banners={banners} locale={locale} section="testimonials" />
          <Testimonials
            testimonials={site.testimonials}
            locale={locale}
            className="container-x py-16"
            copy={copy("testimonials")}
          />
        </>
      )}

      {/* ── Process steps ─────────────────────────────────────── */}
      {show("process") && processRows.length > 0 && <section data-plate className="section-plate mx-auto my-10 max-w-[min(100%-2rem,1200px)] px-5 py-12 sm:px-8">
        <div className="container-x py-16">
          <PagePopups banners={banners} locale={locale} section="process" />
          <SectionHeader
            eyebrow={localizedCopy(copy("process"), "eyebrow", locale, isFA ? "چطور کار می‌کند" : "How it works")}
            title={localizedCopy(copy("process"), "title", locale, isFA ? "شروع تنها ۳ قدم فاصله دارد" : "Just 3 steps away from learning")}
            description={localizedCopy(copy("process"), "description", locale, "")}
          />
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {processRows.map((row, i) => (
              <Reveal key={row.id} delay={i * 100}>
                <div className="flex gap-5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground font-display text-h3">
                    {row.icon || (locale === "fa" ? ["۱", "۲", "۳"][i] : ["1", "2", "3"][i])}
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">
                      {locale === "fa" ? row.titleFa : row.titleEn || row.titleFa}
                    </h3>
                    <p className="mt-1 text-body-sm text-foreground-secondary">
                      {locale === "fa" ? row.textFa : row.textEn || row.textFa}
                    </p>
                    <span className="mt-2 flex items-center gap-1 text-caption text-muted">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      {isFA ? "آنلاین و بدون تماس تلفنی" : "Online, no phone calls"}
                    </span>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>}

      <StickyCta
        label={isFA ? "از آموزش به آثار واقعی" : "From the course to real work"}
        primary={{
          label: isFA ? "دیدن آثار آتلیه" : "See the studio's work",
          href: `${href(locale, "/portfolio")}?from=academy`,
        }}
        secondary={{
          label: isFA ? "درخواست همکاری" : "Start a project",
          href: `${href(locale, "/start")}?from=academy`,
        }}
      />
    </>
  );
}
