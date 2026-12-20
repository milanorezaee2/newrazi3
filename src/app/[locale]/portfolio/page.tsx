import { isStudioPortfolio, isPublishedPortfolio } from "@/lib/artist/portfolio";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Fragment, Suspense } from "react";
import { PortfolioHero } from "@/components/portfolio/PortfolioHero";
import { SiteBanner } from "@/components/site/SiteBanner";
import { PagePopups } from "@/components/site/PagePopups";
import { activeBanners } from "@/lib/banners";
import { PortfolioGrid } from "@/components/portfolio/PortfolioGrid";
import { TrustBar } from "@/components/portfolio/TrustBar";
import { PortfolioCollaboration, PortfolioIntro } from "@/components/portfolio/PortfolioIntro";
import { Reveal } from "@/components/ui/Reveal";
import { EducationCard } from "@/components/cards/EducationCard";
import { publicEducationItems } from "@/lib/academy/publication";
import { enrichEducation, enrichPortfolio, getSite } from "@/lib/data/queries";
import { dictionaries } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/i18n/types";
import { getUsedPortfolioCategories } from "@/lib/portfolio-categories";
import { getEditableRouteMetadata } from "@/lib/site-seo";
import { DEFAULT_PORTFOLIO_PROFILE, portfolioContentHref } from "@/lib/portfolio-page-content";
import { StickyCta } from "@/components/ui/StickyCta";
import { href } from "@/lib/utils";
import {
  heroSlides,
  isSectionVisible,
  localizedCopy,
  resolveHeroFilm,
  resolvePages,
  sectionCopy,
} from "@/lib/page-settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return getEditableRouteMetadata("/portfolio", locale, dictionaries[locale].nav.portfolio);
}

export default async function PortfolioPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ discipline?: string }>;
}) {
  const { locale } = await params;
  const { discipline } = await searchParams;
  const content = await getSite();
  const portfolioProfile = content.portfolioProfile ?? DEFAULT_PORTFOLIO_PROFILE;
  const site = { ...content, portfolios: content.portfolios.filter(p => isStudioPortfolio(p) && isPublishedPortfolio(p)) };
  /* The portfolio placement shows one card under the hero. */
  const heroBanners = activeBanners(site.banners, { scope: "page", path: "/portfolio" }, { limit: 1 });
  /* Section-level and floating pop-ups; the host resolves the page itself. */
  const banners = content.banners ?? [];
  const items = site.portfolios.map((p) => enrichPortfolio(site, p));
  /* Page control panel: hero sequence + which sections render, in panel order. */
  const pages = resolvePages(content.pages);
  /** Heading copy for a section: the admin's text, else the shipped line. */
  const copy = (id: string) => sectionCopy(pages, "portfolio", id);
  const sectionOrder = pages.portfolio.sections
    .filter((section) => section.visible && !section.deleted && section.id !== "trust")
    .map((section) => section.id);
  const showTrust = isSectionVisible(pages, "portfolio", "trust");

  /* The hero's video frame always has a film: panel choice → library → built-in. */
  const heroFilm = resolveHeroFilm(pages, "portfolio", {
    src: "/videos/academy/preview.mp4",
    poster: "/images/portfolios/pf-process.jpg",
    captionFa: "فیلم آتلیه",
    captionEn: "Studio film",
  });
  const categories = getUsedPortfolioCategories(site);

  /* Courses shown at the end of the gallery: featured first, then popular ones. */
  const education = publicEducationItems(content.education).map((item) => enrichEducation(content, item));
  const academyItems = [
    ...education.filter((item) => item.featured),
    ...education.filter((item) => !item.featured && item.popular),
    ...education.filter((item) => !item.featured && !item.popular),
  ].slice(0, 3);

  return (
    <>
      <PortfolioHero
        locale={locale}
        background="/images/hero/hero-back.webp"
        slides={heroSlides(pages, "portfolio", locale)}
        intervalMs={pages.portfolio.hero.intervalMs}
        scrim={pages.portfolio.hero.scrim}
        heroControls={pages.portfolio.hero}
        copy={{
          eyebrow: (locale === "fa" ? pages.portfolio.hero.eyebrowFa : pages.portfolio.hero.eyebrowEn) ?? "",
          titleLine1Fa: pages.portfolio.hero.titleFa ?? "",
          titleLine1En: pages.portfolio.hero.titleEn ?? "",
          titleLine2Fa: pages.portfolio.hero.titleLine2Fa ?? "",
          titleLine2En: pages.portfolio.hero.titleLine2En ?? "",
          subtitle: (locale === "fa" ? pages.portfolio.hero.subtitleFa : pages.portfolio.hero.subtitleEn) ?? "",
          glow: pages.portfolio.hero.glow,
          effect: pages.portfolio.hero.textEffect,
          primary: {
            label: (locale === "fa" ? pages.portfolio.hero.primaryCta?.labelFa : pages.portfolio.hero.primaryCta?.labelEn) ?? "",
            href: pages.portfolio.hero.primaryCta?.href ?? "",
          },
          secondary: {
            label: (locale === "fa" ? pages.portfolio.hero.secondaryCta?.labelFa : pages.portfolio.hero.secondaryCta?.labelEn) ?? "",
            href: pages.portfolio.hero.secondaryCta?.href ?? "",
          },
        }}
        video={{
          /*
            One resolver for the film: the panel's hero film wins, then a film from
            the «فیلم‌های پیش‌نمایش» library, then the studio film the page ships.
          */
          src: heroFilm.src,
          poster: heroFilm.poster,
        }}
        settings={content.portfolioHero}
      />

      {/* The portfolio placement shows one card directly under the hero. */}
      {heroBanners.filter((banner) => (banner.layout ?? "bar") !== "modal").map((banner) => (
        <SiteBanner key={banner.id} banner={banner} locale={locale} surface={banner.layout === "card" ? "card" : "bar"} />
      ))}

      {/*
        Sections in the order set in the admin panel. `trust` is a strip that
        always sits above the grid, so it behaves as a toggle rather than a block.
      */}
      {sectionOrder.map((id) => {
        if (id === "intro") {
          return (
            <Fragment key="intro">
              <PortfolioIntro locale={locale} copy={copy("intro")} profile={portfolioProfile} />
              <PagePopups banners={banners} locale={locale} section="intro" />
            </Fragment>
          );
        }

        if (id === "works") {
          return (
            <Fragment key="works">
              {/* masthead: eyebrow on a rule, giant title beside a ruled note */}
              <section id="works" data-plate className="container-x relative scroll-mt-[calc(var(--header-h)+1rem)] px-5 pb-12 pt-16 sm:px-8 md:px-10">
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-[5.5rem] start-[-1rem] hidden select-none text-[10rem] leading-none text-transparent lg:block"
                  style={{ fontFamily: "var(--font-serif)", WebkitTextStroke: "1.5px rgba(15,109,97,0.20)" }}
                >
                  {locale === "fa" ? "۰۴" : "04"}
                </span>

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
                  <p className="flex items-center gap-3 text-label text-accent">
                    <span className="inline-block h-px w-6 bg-accent/60" />
                    {localizedCopy(copy("works"), "eyebrow", locale, locale === "fa" ? "آثار و پروژه‌ها" : "Works & projects")}
                  </p>
                  <p className="hidden text-label text-muted sm:block" dir={locale === "fa" ? "ltr" : "rtl"}>
                    {localizedCopy(
                      copy("works"),
                      "eyebrow",
                      locale === "fa" ? "en" : "fa",
                      locale === "fa" ? "Works & projects" : "آثار و پروژه‌ها",
                    )}
                  </p>
                </div>

                <div className="relative z-10 mt-9 grid gap-7 lg:grid-cols-12 lg:gap-12">
                  <h2 className="font-display text-balance text-[clamp(2rem,4.6vw,4.25rem)] leading-[1.15] lg:col-span-7">
                    {localizedCopy(copy("works"), "title", locale, locale === "fa" ? "آثار منتخب و روایت‌های طراحی" : "Selected works & design stories")}
                  </h2>
                  <p className="max-w-2xl text-body-lg leading-relaxed text-foreground-secondary lg:col-span-5 lg:max-w-none lg:self-end lg:border-s lg:border-border lg:ps-8">
                    {localizedCopy(
                      copy("works"),
                      "description",
                      locale,
                      locale === "fa"
                        ? "نگاهی به طراحی پترن، ساخت پارچه، ترکیب رنگ و پروژه‌های پوشیدنی و فضایی."
                        : "A look at pattern design, textile making, colour, and wearable or spatial work.",
                    )}
                  </p>
                </div>
              </section>

              <PagePopups banners={banners} locale={locale} section="works" />

              {showTrust && <TrustBar works={items} locale={locale} />}
              {showTrust && <PagePopups banners={banners} locale={locale} section="trust" />}

              <section data-plate className="section-plate container-x px-5 pb-20 pt-10 sm:px-8 md:px-10">
                <Suspense>
                  <PortfolioGrid items={items} categories={categories} initialDiscipline={discipline} />
                </Suspense>
              </section>
            </Fragment>
          );
        }

        if (id === "academy") {
          if (!academyItems.length) return null;
          return (
            <Fragment key="academy">
              {/* Academy follows the works section's flat editorial masthead and quiet card plate. */}
              <section id="academy" data-plate className="container-x relative scroll-mt-[calc(var(--header-h)+1rem)] px-5 pb-12 pt-16 sm:px-8 md:px-10">
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-[5.5rem] start-[-1rem] hidden select-none text-[10rem] leading-none text-transparent lg:block"
                  style={{ fontFamily: "var(--font-serif)", WebkitTextStroke: "1.5px rgba(15,109,97,0.20)" }}
                >
                  {locale === "fa" ? "۰۵" : "05"}
                </span>

                <PagePopups banners={banners} locale={locale} section="academy" />
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
                  <p className="flex items-center gap-3 text-label text-accent">
                    <span className="inline-block h-px w-6 bg-accent/60" />
                    {localizedCopy(copy("academy"), "eyebrow", locale, locale === "fa" ? "آکادمی آتلیه رزی" : "Rosie Atelier Academy")}
                  </p>
                  <p className="hidden text-label text-muted sm:block" dir={locale === "fa" ? "ltr" : "rtl"}>
                    {localizedCopy(copy("academy"), "eyebrow", locale === "fa" ? "en" : "fa", locale === "fa" ? "Rosie Atelier Academy" : "آکادمی آتلیه رزی")}
                  </p>
                </div>

                <div className="relative z-10 mt-9 grid gap-7 lg:grid-cols-12 lg:gap-12">
                  <h2 className="font-display text-balance text-[clamp(2rem,4.6vw,4.25rem)] leading-[1.15] lg:col-span-7">
                    {localizedCopy(copy("academy"), "title", locale, locale === "fa" ? "این تکنیک‌ها را در آکادمی یاد بگیرید" : "Learn these techniques at the academy")}
                  </h2>
                  <div className="max-w-2xl text-body-lg leading-relaxed text-foreground-secondary lg:col-span-5 lg:max-w-none lg:self-end lg:border-s lg:border-border lg:ps-8">
                    <p>
                      {localizedCopy(
                        copy("academy"),
                        "description",
                        locale,
                        locale === "fa"
                          ? "همان روش‌هایی که پشت این آثار است — از طراحی موتیف و تکرار بی‌درز تا رنگ و مقیاس برای کاغذدیواری و پارچه — در قالب دوره، کارگاه و رویداد زنده."
                          : "The same methods behind these works — motif design, seamless repeats, colour and scale for wallpaper and textile — as courses, workshops and live events.",
                      )}
                    </p>
                    <Link href={`${href(locale, "/academy")}?from=portfolio`} className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-foreground transition-colors hover:text-accent">
                      {locale === "fa" ? "همه دوره‌های آکادمی" : "All academy courses"}
                      <ArrowUpRight className="h-4 w-4 rtl-flip" />
                    </Link>
                  </div>
                </div>
              </section>

              <section data-plate className="section-plate container-x px-5 pb-20 pt-10 sm:px-8 md:px-10">
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                  {academyItems.map((item, index) => (
                    <Reveal key={item.id} delay={index * 70}>
                      <EducationCard item={item} />
                    </Reveal>
                  ))}
                </div>
              </section>
            </Fragment>
          );
        }

        if (id === "collaboration") {
          return (
            <Fragment key="collaboration">
              <PortfolioCollaboration locale={locale} copy={copy("collaboration")} profile={portfolioProfile} />
              <PagePopups banners={banners} locale={locale} section="collaboration" />
            </Fragment>
          );
        }
        return null;
      })}

      <StickyCta
        label={portfolioProfile.stickyCta.label[locale]}
        primary={{
          label: portfolioProfile.stickyCta.primaryLabel[locale],
          href: portfolioContentHref(locale, portfolioProfile.stickyCta.primaryHref, "/academy?from=portfolio"),
        }}
        secondary={{
          label: portfolioProfile.stickyCta.secondaryLabel[locale],
          href: portfolioContentHref(locale, portfolioProfile.stickyCta.secondaryHref, "/start?from=portfolio"),
        }}
        watchId={portfolioProfile.stickyCta.watchId}
      />
    </>
  );
}
