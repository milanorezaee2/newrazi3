import Image from "@/components/ui/SiteImage";
import Link from "next/link";
import { Clock, Layers, Signal, Users } from "lucide-react";
import { EducationCard } from "@/components/cards/EducationCard";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Badge } from "@/components/ui/Badge";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Reveal } from "@/components/ui/Reveal";
import { CourseProgressSidebar } from "@/components/academy/CourseProgressSidebar";
import { Testimonials } from "@/components/academy/Testimonials";
import { StickyCta } from "@/components/ui/StickyCta";
import { EnrollForm } from "@/components/academy/EnrollForm";
import { SiteBanner } from "@/components/site/SiteBanner";
import { PagePopups } from "@/components/site/PagePopups";
import { PortfolioCard } from "@/components/cards/PortfolioCard";
import { VideoGrid } from "@/components/academy/VideoGrid";
import { formatDuration, formatPrice, href, t, faNum, priceLabel } from "@/lib/utils";
import type { createAcademyDetailModel } from "@/lib/academy/detail-model";

type Model = ReturnType<typeof createAcademyDetailModel>;

function PersonChip({ name, photo, label, href }: { name: string; photo?: string; label: string; href?: string }) {
  const content = (
    <span className="inline-flex items-center gap-2">
      <span className="relative h-8 w-8 overflow-hidden rounded-full border border-white/20 bg-white/10">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="h-full w-full object-cover" />
        ) : null}
      </span>
      {label}: {name}
    </span>
  );
  return href ? <Link href={href} className="inline-flex items-center gap-2 hover:text-[#0f6d61]">{content}</Link> : content;
}

/** Shared presentation for course, workshop and webinar detail pages. */
export function AcademyDetailView({ model, nonce, previewOnly = false }: { model: Model; nonce?: string; previewOnly?: boolean }) {
  const {
    locale, site, d, e, stats, courseHasAccess, courseVideos, instructorName, instructorPhoto,
    hostName, hostPhoto, eventHost, related, paragraphs, jsonLd, eventLd, disciplineWorks,
    breadcrumb, hasLessonList, courseBanners,
  } = model;
  return (
    <article>
      {/* JSON-LD */}
      <script
        nonce={nonce}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {eventLd && (
        <script
          nonce={nonce}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(eventLd) }}
        />
      )}

      {courseBanners.filter((banner) => (banner.layout ?? "bar") !== "modal").map((banner) => (
        <SiteBanner key={banner.id} banner={banner} locale={locale} surface={banner.layout === "card" ? "card" : "bar"} />
      ))}

      {/* Hero */}
      <section data-hero className="relative isolate h-[58svh] min-h-[400px] overflow-hidden bg-[#0d1117] text-white md:h-[70svh] md:min-h-[480px]">
        <Image src={e.image} alt="" fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0d13]/95 via-[#0a0d13]/40 to-[#0a0d13]/30" />
        <div className="container-x relative flex h-full flex-col justify-end pb-12 pt-[calc(var(--header-h))]">
          <Breadcrumb items={breadcrumb} locale={locale} className="mb-6 text-white/60 [&_a]:text-white/60 [&_a:hover]:text-white [&_.text-foreground]:text-white [&_.text-foreground-secondary]:text-white/60 [&_.text-border]:text-white/25" />
          <div className="anim-blur-in flex flex-wrap gap-2">
            <Badge tone="glass">{d.common[e.type]}</Badge>
            {e.category && <Badge tone="glass">{t(e.category.name, locale)}</Badge>}
            <Badge tone="glass">{d.common[e.difficulty]}</Badge>
          </div>
          <h1 className="public-page-title anim-blur-in mt-4 max-w-4xl font-display text-h1 text-balance" style={{ animationDelay: "100ms" }}>
            {t(e.title, locale)}
          </h1>
          <div className="anim-fade-up mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-caption text-white/75" style={{ animationDelay: "200ms" }}>
            {(e.type === "webinar" || e.type === "workshop") ? (
              <>
                {instructorName ? (
                  <PersonChip
                    name={instructorName}
                    photo={instructorPhoto}
                    label="مدرس"
                    /* The instructor is the studio's designer — link to the work itself. */
                    href={`${href(locale, "/portfolio")}?from=academy`}
                  />
                ) : null}
                {hostName ? (
                  <PersonChip
                    name={hostName}
                    photo={hostPhoto}
                    label="میزبان"
                  />
                ) : null}
              </>
            ) : eventHost ? (
              <span className="inline-flex items-center gap-2">
                {d.common.author}: {eventHost}
              </span>
            ) : e.author && (
              <span className="inline-flex items-center gap-2">
                <span className="relative h-8 w-8 overflow-hidden rounded-full">
                  <Image src={e.author.avatar} alt="" fill sizes="32px" className="object-cover" />
                </span>
                {d.common.author}: {t(e.author.name, locale)}
              </span>
            )}
            <span className="inline-flex items-center gap-1"><Signal className="h-3.5 w-3.5" />{d.common[e.difficulty]}</span>
            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{formatDuration(e.durationMin, locale, d.common)}</span>
            {e.lessons > 1 && (
              <span className="inline-flex items-center gap-1">
                <Layers className="h-3.5 w-3.5" />
                {locale === "fa" ? faNum(stats?.lessons ?? e.lessons) : stats?.lessons ?? e.lessons} {d.common.lessons}
              </span>
            )}
            {(stats?.enrollments ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 tabular">
                <Users className="h-3.5 w-3.5" />
                {locale === "fa"
                  ? `${faNum(stats!.enrollments)} ثبت‌نام`
                  : `${stats!.enrollments} enrolled`}
              </span>
            )}
          </div>
        </div>
      </section>

      <PagePopups banners={site.banners ?? []} locale={locale} section="hero" />

      {/* Main content + sidebar */}
      <section data-plate className="section-plate container-x my-8 px-5 py-12 sm:px-8 md:px-10">
        <div className="public-course-layout grid gap-12 lg:grid-cols-12">
          {/* Article body */}
          <div className="public-course-article lg:col-span-8">
            <Reveal>
              <p className="public-lead font-display text-h3 leading-relaxed text-foreground text-balance">{t(e.excerpt, locale)}</p>
            </Reveal>
            <Reveal className="prose-ra mt-10" delay={80}>
              {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            </Reveal>

            <PagePopups banners={site.banners ?? []} locale={locale} section="curriculum" />
          </div>

          {/* Sticky sidebar */}
          <aside className="public-course-sidebar lg:col-span-4">
            <div className="public-card-body rounded-xl border border-border p-5 lg:sticky lg:top-[calc(var(--header-h-compact)+1.5rem)] space-y-5">
              {/* Price / enroll CTA */}
              {e.price && (
                <div className="rounded-lg bg-background-secondary px-4 py-3">
                  <span className="text-h4 font-semibold tabular text-foreground">
                    {formatPrice(e.price, locale)}
                  </span>
                </div>
              )}
              {e.liveEvent?.isOnline && (e.type === "workshop" || e.type === "webinar") && (
                <Link
                  href={href(locale, `/academy/${e.slug}/live`)}
                  className="inline-flex w-full items-center justify-center rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:border-accent hover:text-accent transition-colors"
                >
                  {locale === "fa" ? "صفحه ورود به رویداد" : "Event access page"}
                </Link>
              )}

              {/* Real registration — stored in the academy panel */}
              <div id="enroll" className="scroll-mt-28">
                <EnrollForm
                  item={{
                    slug: e.slug,
                    title: e.title,
                    type: e.type,
                    price: e.price,
                    paymentLabel: priceLabel(e.price, locale) ?? undefined,
                    paymentNote: (locale === "fa" ? e.paymentNote?.fa : e.paymentNote?.en) || undefined,
                  }}
                  compact
                  previewOnly={previewOnly}
                />
              </div>

              <PagePopups banners={site.banners ?? []} locale={locale} section="enroll" />

              {stats?.capacity ? (
                <p className="text-caption text-foreground-secondary tabular">
                  {locale === "fa"
                    ? `${faNum(stats.enrollments)} صندلی از ${faNum(stats.capacity)} رزرو شده`
                    : `${stats.enrollments} of ${stats.capacity} seats taken`}
                </p>
              ) : null}

              {/* Curriculum summary — lessons, total time, free previews */}
              {hasLessonList && (
                <dl className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-background-secondary text-center rtl:divide-x-reverse">
                  {[
                    [locale === "fa" ? faNum(e.lessonList!.length) : e.lessonList!.length, locale === "fa" ? "درس" : "Lessons"],
                    [formatDuration(e.lessonList!.reduce((sum, lesson) => sum + (lesson.durationMin || 0), 0) || e.durationMin, locale, d.common), locale === "fa" ? "زمان کل" : "Total time"],
                    [locale === "fa" ? faNum(e.lessonList!.filter((lesson) => lesson.free).length) : e.lessonList!.filter((lesson) => lesson.free).length, locale === "fa" ? "پیش‌نمایش رایگان" : "Free previews"],
                  ].map(([value, title]) => (
                    <div key={String(title)} className="px-2 py-3">
                      <dt className="text-caption text-muted">{title}</dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {/* Progress + lesson list (if lessonList present, full detail; else simple bar) */}
              {hasLessonList ? (
                <CourseProgressSidebar
                  courseId={e.id}
                  lessons={e.lessonList!}
                  totalMin={e.durationMin}
                  locale={locale}
                  canAccess={courseHasAccess}
                  videos={courseVideos.map((entry) => ({ id: entry.video.id, lessonId: entry.video.lessonId, canPlay: entry.canPlay === true }))}
                  dict={{ progress: d.common.progress, lessons: d.common.lessons, minutes: d.common.minutes, hours: d.common.hours, free: locale === "fa" ? "رایگان" : "Free" }}
                />
              ) : (
                <>
                  <div>
                    <p className="text-label text-muted">{d.common.progress}</p>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-background-secondary">
                      <div className="h-full w-0 bg-accent" />
                    </div>
                    <p className="mt-2 text-caption text-foreground-secondary tabular">
                      {locale === "fa" ? "۰٪ تکمیل شده" : "0% complete"}
                    </p>
                  </div>
                  {e.lessons > 1 && (
                    <ol className="space-y-2 text-sm">
                      {Array.from({ length: Math.min(e.lessons, 8) }).map((_, i) => (
                        <li key={i} className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-background-secondary text-caption tabular">
                            {locale === "fa" ? faNum(i + 1) : i + 1}
                          </span>
                          <span className="truncate text-foreground-secondary">
                            {locale === "fa" ? `درس ${faNum(i + 1)}` : `Lesson ${i + 1}`}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              )}

              {/* Author */}
              {e.author && (
                <div className="flex items-center gap-3 border-t border-border pt-4 group">
                  <span className="relative h-12 w-12 overflow-hidden rounded-full">
                    <Image src={e.author.avatar} alt="" fill sizes="48px" className="object-cover" />
                  </span>
                  <span>
                    <span className="block font-medium">{t(e.author.name, locale)}</span>
                    <span className="block text-caption text-foreground-secondary">{t(e.author.profession, locale)}</span>
                  </span>
                </div>
              )}
            </div>
          </aside>
        </div>
      </section>

      {e.type === "course" && (
        <section id="course-videos" data-plate className="section-plate container-x my-8 px-5 py-10 sm:px-8 md:px-10">
          {courseVideos.length > 0 ? (
            <>
              <SectionHeader
                eyebrow={d.nav.education}
                title={locale === "fa" ? "درس‌های ویدیویی دوره" : "Course video lessons"}
                description={locale === "fa"
                  ? "ویدیوهای این دوره با کنترل دسترسی؛ درس‌های قفل‌شده پس از ثبت‌نام و تأیید پرداخت باز می‌شوند."
                  : "Access-controlled course videos. Locked lessons open after enrolment and payment approval."}
              />
              {previewOnly ? (
                <div className="mt-8 rounded-xl border border-dashed border-border bg-background-secondary px-5 py-6 text-sm leading-7 text-foreground-secondary">
                  {locale === "fa"
                    ? "پخش ویدئو در این پیش‌نمایش غیرفعال است؛ فایل‌های دوره فقط پس از انتقال امن و بررسی دسترسی در سامانهٔ اصلی پخش می‌شوند."
                    : "Video playback is disabled in this preview. Course files will only play in the production app after secure API and entitlement migration."}
                </div>
              ) : <VideoGrid entries={courseVideos} poster={e.image} />}
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-background-secondary px-5 py-6 text-sm text-foreground-secondary">
              {locale === "fa"
                ? "ویدئوی درسی هنوز برای این دوره بارگذاری نشده است. فهرست درس‌ها فقط برنامه درسی را نشان می‌دهد؛ پخش پس از بارگذاری فایل واقعی فعال می‌شود."
                : "No lesson video has been uploaded for this course yet. The lesson list is a curriculum outline; playback becomes available after a real video is uploaded."}
            </div>
          )}
        </section>
      )}

      {disciplineWorks.length > 0 && (
        <section data-plate className="public-narrow-plate section-plate mx-auto my-10 max-w-[min(100%-2rem,1200px)] px-5 py-12 sm:px-8">
          <div className="container-x section-y">
            <SectionHeader
              eyebrow={locale === "fa" ? "اثبات کاربرد" : "Applied proof"}
              title={locale === "fa" ? "همین تکنیک، در پروژه‌های واقعی" : "The same technique, in real projects"}
              href={`${href(locale, "/portfolio")}?from=academy`}
              hrefLabel={d.nav.viewAll}
            />
            <div className="grid gap-6 md:grid-cols-3">
              {disciplineWorks.map((work, i) => (
                <Reveal key={work.id} delay={i * 70}>
                  <PortfolioCard item={work} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <Testimonials
        testimonials={site.testimonials}
        locale={locale}
        slug={e.slug}
        className="container-x section-y"
      />

      {related.length > 0 && (
        /* Stays on the plain page surface: the proof band above may be hidden
           when no related work exists, and two adjacent dark bands read as one. */
        <section data-plate className="section-plate container-x my-8 border-t border-border px-5 py-12 sm:px-8 md:px-10">
          <SectionHeader eyebrow={d.nav.education} title={d.common.relatedTutorials} href={href(locale, "/academy")} hrefLabel={d.nav.viewAll} />
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((x, i) => <Reveal key={x.id} delay={i * 70}><EducationCard item={x} /></Reveal>)}
          </div>
        </section>
      )}

      <StickyCta
        label={t(e.title, locale)}
        primary={{
          label: locale === "fa" ? "دیدن آثار آتلیه" : "See the studio's work",
          href: `${href(locale, "/portfolio")}?from=academy`,
        }}
        secondary={{
          label: locale === "fa" ? "سؤالی دارید؟" : "Ask a question",
          href: "mailto:hello@rosieatelier.com",
          external: true,
        }}
      />
    </article>
  );
}
