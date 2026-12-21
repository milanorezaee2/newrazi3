import { academyOverview } from "@/lib/academy/overview";
import { isPublishedPortfolio } from "@/lib/artist/portfolio";
import { activeBanners } from "@/lib/banners";
import { enrichEducation, enrichPortfolio } from "@/lib/data/enrich";
import type { EnrichedEducation } from "@/lib/data/enrich";
import { dictionaries } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/i18n/types";
import type { AcademyReservation, EducationItem, SiteContent } from "@/lib/types";
import type { SessionUser } from "@/lib/session";
import { hasGrantedReservation, isFreePrice } from "@/lib/academy-live";
import { publicEducationItems } from "@/lib/academy/publication";
import { href, t } from "@/lib/utils";
import type { AcademyVideoEntry } from "@/components/academy/VideoGrid";

export function createAcademyDetailModel({ locale, site, raw, reservations, session }: {
  locale: Locale;
  site: SiteContent;
  raw: EducationItem;
  reservations: AcademyReservation[];
  session: SessionUser | null;
}) {
  const d = dictionaries[locale];
  const e = enrichEducation(site, raw);
  const stats = academyOverview(site, reservations).bySlug[e.slug];
  const courseHasAccess = e.type !== "course"
    || isFreePrice(e.price)
    || hasGrantedReservation(reservations, e.slug, session);
  const courseVideos: AcademyVideoEntry[] = (e.videoFiles ?? []).map((video) => {
    const linkedLesson = e.lessonList?.find((lesson) => lesson.id === video.lessonId);
    return {
      video,
      courseSlug: e.slug,
      courseTitle: e.title,
      lessonTitle: linkedLesson?.title,
      canPlay: video.free === true || linkedLesson?.free === true || courseHasAccess,
    };
  });
  // Resolved instructor/host names (may come from custom entry or selected artist)
  const enriched = e as EnrichedEducation & {
    instructor?: { name: string; photo?: string } | null;
    host?: { name: string; photo?: string } | null;
  };
  const instructorName = enriched.instructor?.name;
  const instructorPhoto = enriched.instructor?.photo;
  const hostName = enriched.host?.name;
  const hostPhoto = enriched.host?.photo;
  const eventHost = instructorName && instructorName.trim() ? instructorName : null;

  // Helper to render a person chip with avatar
  const related = publicEducationItems(site.education)
    .filter((x) => x.id !== e.id && (x.categoryId === e.categoryId || x.authorId === e.authorId))
    .slice(0, 3)
    .map((x) => enrichEducation(site, x));
  const paragraphs = t(e.body, locale).split(/\n\n+/);

  // JSON-LD for Course/Article
  const jsonLd = e.type === "course"
    ? {
        "@context": "https://schema.org",
        "@type": "Course",
        name: t(e.title, locale),
        description: t(e.excerpt, locale),
        image: e.image,
        url: `https://rosieatelier.com/academy/${e.slug}`,
        timeRequired: `PT${e.durationMin}M`,
        ...(e.author ? {
          instructor: {
            "@type": "Person",
            name: t(e.author.name, locale),
            url: `https://rosieatelier.com/portfolio`,
          },
        } : {}),
        ...(e.price ? {
          offers: {
            "@type": "Offer",
            price: locale === "fa" ? e.price.fa : e.price.en,
            priceCurrency: locale === "fa" ? "IRR" : "USD",
            availability: "https://schema.org/InStock",
          },
        } : {}),
      }
    : {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: t(e.title, locale),
        description: t(e.excerpt, locale),
        image: e.image,
        url: `https://rosieatelier.com/academy/${e.slug}`,
        datePublished: e.publishedAt,
        ...(eventHost || e.author ? {
          author: {
            "@type": "Person",
            name: eventHost ?? t(e.author!.name, locale),
          },
        } : {}),
      };

  /* Live events get Event markup rather than Article — schedule, seats and host. */
  const eventLd = e.liveEvent
    ? {
        "@context": "https://schema.org",
        "@type": "Event",
        name: t(e.title, locale),
        description: t(e.excerpt, locale),
        image: e.image,
        url: `https://rosieatelier.com/academy/${e.slug}`,
        startDate: e.liveEvent.startsAt,
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode:
          e.type === "webinar" || e.liveEvent.isOnline
            ? "https://schema.org/OnlineEventAttendanceMode"
            : "https://schema.org/OfflineEventAttendanceMode",
        ...(e.liveEvent.capacity
          ? {
              maximumAttendeeCapacity: e.liveEvent.capacity,
              offers: {
                "@type": "Offer",
                price: e.price ? (locale === "fa" ? e.price.fa : e.price.en) : 0,
                priceCurrency: locale === "fa" ? "IRR" : "USD",
                availability: "https://schema.org/InStock",
                url: `https://rosieatelier.com/academy/${e.slug}`,
              },
            }
          : {}),
        ...(eventHost || e.author
          ? { performer: { "@type": "Person", name: eventHost ?? t(e.author!.name, locale) } }
          : {}),
        organizer: { "@type": "Organization", name: "Rosie Atelier", url: "https://rosieatelier.com" },
      }
    : null;

  /**
   * Works from the studio in the same discipline — the honest proof that the
   * technique taught here is actually applied in real projects.
   */
  const disciplineWorks = site.portfolios
    .filter(isPublishedPortfolio)
    .filter((work) => work.categoryId === e.categoryId || work.patternIds.some((id) => e.patternIds.includes(id)))
    .slice(0, 3)
    .map((work) => enrichPortfolio(site, work));

  const breadcrumb = [
    { label: d.nav.home, href: href(locale, "/") },
    { label: d.nav.education, href: href(locale, "/academy") },
    { label: t(e.title, locale) },
  ];

  const hasLessonList = e.lessonList && e.lessonList.length > 0;
  /* Course placement: webinars and intakes announced on every course page. */
  const courseBanners = activeBanners(site.banners, { scope: "course" }, { limit: 1 });
  return {
    locale, site, d, e, stats, courseHasAccess, courseVideos, instructorName, instructorPhoto,
    hostName, hostPhoto, eventHost, related, paragraphs, jsonLd, eventLd, disciplineWorks,
    breadcrumb, hasLessonList, courseBanners,
  };
}
