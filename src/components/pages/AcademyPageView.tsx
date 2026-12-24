import Image from "@/components/ui/SiteImage";
import Link from "next/link";
import { GraduationCap, ArrowUpRight, Users, CheckCircle2 } from "lucide-react";
import { EditorialSectionHeading } from "@/components/ui/EditorialSectionHeading";
import { Reveal } from "@/components/ui/Reveal";
import { AcademyClient } from "@/app/[locale]/academy/AcademyClient";
import { AcademyHeroPreview } from "@/components/academy/AcademyHeroPreview";
import { CinematicBackdrop } from "@/components/ui/CinematicBackdrop";
import { VideoGrid } from "@/components/academy/VideoGrid";
import { PagePopups } from "@/components/site/PagePopups";
import { Testimonials } from "@/components/academy/Testimonials";
import { StickyCta } from "@/components/ui/StickyCta";
import { PortfolioCard } from "@/components/cards/PortfolioCard";
import { formatDuration, href, t } from "@/lib/utils";
import { lessonMinutes } from "@/lib/academy/overview";
import type { createAcademyPageModel } from "@/lib/academy/page-model";

type Model = ReturnType<typeof createAcademyPageModel>;

/** Presentational academy landing page, shared by Next and the isolated Vite preview. */
export function AcademyPageView({ model, nonce, previewOnly = false }: { model: Model; nonce?: string; previewOnly?: boolean }) {
  const {
    locale, site, d, isFA, banners, pages, academySlides, show, copy, editorialHeading,
    heroEyebrowOverride, heroSubtitleOverride, heroTitleLine1, heroTitleLine2,
    academyHeroHeight, heroGlow, primaryCta, secondaryCta, textEffect, stats, clientItems,
    featured, featuredVideo, worksPreview, heroVideo, heroVideoPoster, heroFilmCaption, galleryEntries,
    liveEvent, n, cats, initialCategory, books, featuredLessons, featuredStats, heroStats,
    perks, trustRows,
    learnRows, processRows, jsonLd,
  } = model;
  return (
    <>
      <script nonce={nonce} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {/* ── Hero ──────────────────────────────────────────────── */}
      <section data-hero className="hero-managed-height relative isolate flex flex-col justify-center overflow-hidden bg-[#0c1018] text-white" style={academyHeroHeight}>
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
          <>
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(68%_60%_at_82%_12%,rgba(201,162,39,0.17)_0%,rgba(12,16,24,0)_62%)]" />
            <div className="pointer-events-none absolute inset-y-0 start-0 w-[48%] bg-[radial-gradient(60%_55%_at_24%_48%,rgba(143,208,196,0.10)_0%,rgba(12,16,24,0)_74%)]" />
          </>
        )}

        <div className="container-x relative z-10 flex flex-1 flex-col justify-center pb-[22px] pt-[calc(var(--header-h-mobile)+1rem)] md:pb-[32px] md:pt-[calc(var(--header-h)+1.5rem)]">
          {/* Rail */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-4 text-[10px] tracking-[0.26em] text-white/40" dir="ltr">
            <span>ROSIE ATELIER — ACADEMY</span>
            <span className="text-[#8fd0c4]/90">01 / SCHOOL</span>
          </div>

          <div className="public-hero-main-grid grid flex-1 items-center gap-8 py-7 md:py-9 lg:grid-cols-12 lg:gap-12">
            {/* Copy */}
            <div className={`relative min-w-0 lg:col-span-5 ${textEffect.wrapper}`}>
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#e4cba4]">
                <GraduationCap className="h-4 w-4" />
                {heroEyebrowOverride || d.nav.education}
              </span>

              <h1 className={`public-hero-title mt-5 text-balance font-display text-[clamp(2.15rem,6.4vw,5rem)] leading-[1.13] tracking-tight text-white ${textEffect.line(0).className}`} style={textEffect.line(0).style}>
                <span className="block">{heroTitleLine1}</span>
                {heroTitleLine2 && <span className="mt-2 block text-[#e4cba4]">{heroTitleLine2}</span>}
              </h1>

              <p
                className={`public-hero-copy mt-5 max-w-[44ch] text-[15px] leading-8 text-white/70 md:text-base ${textEffect.line(1).className}`}
                style={textEffect.line(1).style}
              >
                {heroSubtitleOverride ||
                  (isFA
                    ? "دوره‌های تخصصی طراحی پترن، ورکشاپ‌های زنده و وبینارهای حرفه‌ای — از مبانی تا عرضه بین‌المللی."
                    : "Specialist pattern design courses, live workshops and professional webinars — from foundations to international publishing.")}
              </p>

              <div className="public-hero-actions anim-fade-up mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3" style={{ animationDelay: "160ms" }}>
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
              <div className="relative min-w-0 lg:col-span-7">
                <span aria-hidden className="pointer-events-none absolute -top-8 end-5 z-10 hidden font-display text-[clamp(3rem,7vw,6rem)] leading-none text-white/[0.08] lg:block">01</span>
                <div className="relative rounded-[28px] border border-[#e4cba4]/25 bg-white/[0.035] p-2.5 shadow-[0_42px_100px_-52px_rgba(0,0,0,0.95)] backdrop-blur-[2px] sm:rounded-[32px] sm:p-3">
                  <span aria-hidden className="pointer-events-none absolute -inset-1 -z-10 rounded-[30px] border border-white/[0.07] sm:rounded-[34px]" />
                  <AcademyHeroPreview src={heroVideo} poster={heroVideoPoster} previewOnly={previewOnly}>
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
                    <h2 className="public-card-title mt-4 font-display text-h3 text-white text-balance">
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
          <ul className="mt-3 grid gap-x-8 gap-y-3 border-t border-[#e4cba4]/20 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            {perks.map(({ icon: Icon, label, desc }) => (
              <li key={label} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e4cba4]/20 bg-[#e4cba4]/[0.06]">
                  <Icon className="h-3.5 w-3.5 text-[#e4cba4]" />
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
      {show("trust") && trustRows.length > 0 && (
        <section data-plate className="public-trust-strip border-y border-border bg-background-secondary/60" aria-label={isFA ? "نوار تضمین‌های آکادمی" : "Academy guarantees"}>
          <div className="container-x py-5">
            <div className="flex items-center gap-5">
              <span className="shrink-0 text-label text-accent">{isFA ? "نوار تضمین‌ها" : "Guarantees"}</span>
              <div className="relative flex-1 overflow-hidden">
                <div className="flex w-max animate-[works-marquee_70s_linear_infinite] motion-reduce:animate-none">
                  {Array.from({ length: 8 }, (_, copyIndex) => (
                    <ul key={copyIndex} aria-hidden={copyIndex > 0 || undefined} className="flex">
                      {trustRows.map((row) => (
                        <li key={`${copyIndex}-${row.id}`} className="flex items-center gap-5 whitespace-nowrap pe-5 text-caption text-foreground-secondary">
                          {locale === "fa" ? row.titleFa : row.titleEn || row.titleFa}
                          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rotate-45 bg-accent/50" />
                        </li>
                      ))}
                    </ul>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* The main catalogue is the first substantive section after the hero: webinars, then workshops, then recorded courses. */}
      {show("catalogue") && <div id="courses" className="scroll-mt-[calc(var(--header-h)+1rem)]">
        <EditorialSectionHeading
          {...editorialHeading("catalogue", 1, {
            eyebrowFa: "آکادمی آتلیه رزی",
            eyebrowEn: "Rosie Atelier Academy",
            titleFa: "فهرست دوره‌ها",
            titleEn: "Course catalogue",
          })}
        />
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
          previewOnly={previewOnly}
        />
      </div>}

      {/* ── What you'll learn (3-col feature cards) ───────────── */}
      {show("learn") && learnRows.length > 0 && <>
        <PagePopups banners={banners} locale={locale} section="learn" />
        <EditorialSectionHeading
          {...editorialHeading("learn", 2, {
            eyebrowFa: "چرا آکادمی آتلیه رزی",
            eyebrowEn: "Why Rosie Atelier Academy",
            titleFa: "هر آنچه نیاز داری در یک جا",
            titleEn: "Everything you need in one place",
            descriptionFa: "از آموزش‌های کوتاه ویدیویی تا دوره‌های جامع حرفه‌ای و رویدادهای زنده — ما هر سطحی را پوشش می‌دهیم.",
            descriptionEn: "From short video tutorials to comprehensive professional courses and live events — we cover every level.",
          })}
        />
        <section data-plate className="section-plate container-x px-5 pb-20 pt-10 sm:px-8 md:px-10">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {learnRows.map((card, i) => {
            const title = locale === "fa" ? card.titleFa : card.titleEn || card.titleFa;
            const desc = locale === "fa" ? card.textFa : card.textEn || card.textFa;
            const metric = locale === "fa" ? card.metaFa : card.metaEn || card.metaFa;
            return (
              <Reveal key={card.id} delay={i * 70}>
                <div className="public-card-body flex h-full flex-col gap-4 rounded-xl border border-border bg-surface p-6">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-3xl">{card.icon || "✦"}</span>
                    {metric && (
                      <span className="rounded-full bg-background-secondary px-3 py-1 text-caption text-foreground-secondary tabular">
                        {metric}
                      </span>
                    )}
                  </div>
                  <h3 className="public-card-title font-semibold text-foreground">{title}</h3>
                  {desc && <p className="text-body-sm text-foreground-secondary flex-1">{desc}</p>}
                </div>
              </Reveal>
            );
          })}
        </div>
        </section>
      </>}

      {/* ── Featured course curriculum (real lesson list from the panel) ── */}
      {show("curriculum") && featured && featuredLessons.length > 0 && (
        <>
          <PagePopups banners={banners} locale={locale} section="curriculum" />
          <EditorialSectionHeading
            {...editorialHeading("curriculum", 3, {
              eyebrowFa: "برنامه دوره منتخب",
              eyebrowEn: "Featured curriculum",
              titleFa: t(featured.title, "fa"),
              titleEn: t(featured.title, "en"),
              descriptionFa: t(featured.excerpt, "fa"),
              descriptionEn: t(featured.excerpt, "en"),
            }, {
              href: href(locale, `/academy/${featured.slug}`),
              labelFa: "صفحه دوره",
              labelEn: "Course page",
            })}
          />
          <section data-plate className="section-plate container-x px-5 pb-20 pt-10 sm:px-8 md:px-10">
          <div className="grid gap-3 sm:grid-cols-2">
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
          </section>
        </>
      )}

      {/* ── Lesson videos uploaded in the panel ───────────────── */}
      {show("videos") && galleryEntries.length > 0 && (
        <>
          <PagePopups banners={banners} locale={locale} section="videos" />
          <EditorialSectionHeading
            {...editorialHeading("videos", 4, {
              eyebrowFa: "ویدیوهای آکادمی",
              eyebrowEn: "Academy videos",
              titleFa: "پیش‌نمایش درس‌ها را ببین",
              titleEn: "Watch the lesson previews",
              descriptionFa: "ویدیوهای آپلودشده در پنل آکادمی؛ هر ویدیوی رایگان همین‌جا پخش می‌شود.",
              descriptionEn: "Videos uploaded in the academy panel — every free preview plays right here.",
            })}
          />
          <section data-plate className="section-plate container-x px-5 pb-20 pt-10 sm:px-8 md:px-10">
            {previewOnly ? (
              <div className="mt-8 rounded-xl border border-dashed border-border bg-background-secondary px-5 py-6 text-sm leading-7 text-foreground-secondary">
                {isFA ? "پخش درس‌های ویدیویی در پیش‌نمایش غیرفعال است؛ این فایل‌ها از API محافظت‌شدهٔ آکادمی تحویل می‌شوند." : "Course video playback is disabled in this preview; these files are delivered by the academy's protected API."}
              </div>
            ) : <VideoGrid entries={galleryEntries} poster={featured?.image} />}
          </section>
        </>
      )}

      {/* ── Bridge to the portfolio ───────────────────────────── */}
      {show("portfolio") && worksPreview.length > 0 && (
        <>
          <PagePopups banners={banners} locale={locale} section="portfolio" />
          <EditorialSectionHeading
            {...editorialHeading("portfolio", 5, {
              eyebrowFa: "پورتفولیوی آتلیه",
              eyebrowEn: "Studio portfolio",
              titleFa: "نتیجه‌ی این آموزش‌ها در آثار واقعی",
              titleEn: "Where this training ends up — real work",
              descriptionFa: "پروژه‌های اجراشده‌ی آتلیه: طراحی پترن، ساخت پارچه، ترکیب رنگ و فضاهایی که با همین روش‌ها ساخته شده‌اند.",
              descriptionEn: "Realised studio projects: pattern design, textile making, colour and spaces built with these very methods.",
            }, {
              href: `${href(locale, "/portfolio")}?from=academy`,
              labelFa: "دیدن همه آثار",
              labelEn: "See all works",
            })}
          />
          <section data-plate className="section-plate container-x px-5 pb-20 pt-10 sm:px-8 md:px-10">
          <div className="grid gap-5 md:grid-cols-3">
            {worksPreview.map((work, index) => (
              <Reveal key={work.id} delay={index * 70}>
                <div className="aspect-[4/3]">
                  <PortfolioCard item={work} />
                </div>
              </Reveal>
            ))}
          </div>
          </section>
        </>
      )}

      {/* ── Student quotes (admin-managed; hidden until real ones exist) ── */}
      {show("testimonials") && (
        <>
          <PagePopups banners={banners} locale={locale} section="testimonials" />
          <Testimonials
            testimonials={site.testimonials}
            locale={locale}
            copy={copy("testimonials")}
          />
        </>
      )}

      {/* ── Process steps ─────────────────────────────────────── */}
      {show("process") && processRows.length > 0 && <>
        <PagePopups banners={banners} locale={locale} section="process" />
        <EditorialSectionHeading
          {...editorialHeading("process", 7, {
            eyebrowFa: "چطور کار می‌کند",
            eyebrowEn: "How it works",
            titleFa: "شروع تنها ۳ قدم فاصله دارد",
            titleEn: "Just 3 steps away from learning",
          })}
        />
        <section data-plate className="section-plate container-x px-5 pb-20 pt-10 sm:px-8 md:px-10">
          <div className="grid gap-8 md:grid-cols-3">
            {processRows.map((row, i) => (
              <Reveal key={row.id} delay={i * 100}>
                <div className="flex gap-5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground font-display text-h3">
                    {row.icon || (locale === "fa" ? ["۱", "۲", "۳"][i] : ["1", "2", "3"][i])}
                  </div>
                  <div>
                    <h3 className="public-card-title font-semibold text-foreground">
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
        </section>
      </>}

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
