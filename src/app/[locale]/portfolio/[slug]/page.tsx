import { ogImageUrl } from "@/lib/seo/og-url";
import { isStudioPortfolio, isPublishedPortfolio } from "@/lib/artist/portfolio";
import type { Metadata } from "next";
import Image from "@/components/ui/SiteImage";
import { notFound } from "next/navigation";
import { PortfolioCard } from "@/components/cards/PortfolioCard";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Reveal } from "@/components/ui/Reveal";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { ScrollProgress } from "@/components/portfolio/ScrollProgress";
import { GalleryLightbox } from "@/components/portfolio/GalleryLightbox";
import { ShareButtons } from "@/components/portfolio/ShareButtons";
import { CaseStudySection } from "@/components/portfolio/CaseStudySection";
import { StickyCta } from "@/components/ui/StickyCta";
import { EducationCard } from "@/components/cards/EducationCard";
import { publicEducationItems } from "@/lib/academy/publication";
import { enrichEducation } from "@/lib/data/queries";
import { enrichPortfolio, getSite } from "@/lib/data/queries";
import { dictionaries } from "@/lib/i18n/dictionary";
import { LOCALES, type Locale } from "@/lib/i18n/types";
import { faNum, href, t } from "@/lib/utils";
import { getCspNonce } from "@/lib/security/nonce";

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateStaticParams() {
  const content = await getSite();
  const site = { ...content, portfolios: content.portfolios.filter(p => isStudioPortfolio(p) && isPublishedPortfolio(p)) };
  return LOCALES.flatMap((locale) => site.portfolios.map((p) => ({ locale, slug: p.slug })));
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const content = await getSite();
  const site = { ...content, portfolios: content.portfolios.filter(p => isStudioPortfolio(p) && isPublishedPortfolio(p)) };
  const p = site.portfolios.find((x) => x.slug === slug);
  if (!p) return {};
  const title = t(p.title, locale);
  const description = t(p.intro, locale);
  const url = `https://rosieatelier.com/portfolio/${slug}`;
  /* Per-item card: the work's own cover, cropped and stamped server-side. */
  const card = ogImageUrl({
    src: p.cover,
    title: t(p.title, "en") || p.slug,
    eyebrow: locale === "fa" ? "" : "Portfolio",
  });
  return {
    title,
    description,
    /* One Persian address; no hreflang pair for a language the site does not serve. */
    alternates: { canonical: `/portfolio/${slug}` },
    openGraph: {
      title,
      description,
      url,
      type: "article",
      images: [{ url: card, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [card],
    },
  };
}

export default async function PortfolioDetail({ params }: Props) {
  const { locale, slug } = await params;
  const nonce = await getCspNonce();
  const content = await getSite();
  const site = { ...content, portfolios: content.portfolios.filter(p => isStudioPortfolio(p) && isPublishedPortfolio(p)) };
  const raw = site.portfolios.find((x) => x.slug === slug);
  if (!raw) notFound();
  const d = dictionaries[locale];
  const p = enrichPortfolio(site, raw);
  const related = site.portfolios
    .filter((x) => x.id !== p.id && (x.categoryId === p.categoryId || x.artistId === p.artistId))
    .slice(0, 2)
    .map((x) => enrichPortfolio(site, x));
  const yr = locale === "fa" ? faNum(p.year) : p.year;

  /*
   * Related courses: prefer the same discipline, then shared patterns, then the
   * featured courses. The block never renders empty, so the work always leads
   * somewhere on the academy side.
   */
  const education = publicEducationItems(content.education).map((item) => enrichEducation(content, item));
  const scored = education
    .map((item) => {
      let score = 0;
      if (item.categoryId && item.categoryId === p.categoryId) score += 3;
      score += item.patternIds.filter((id) => p.patternIds.includes(id)).length * 2;
      if (item.featured) score += 1;
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
  const relatedCourses = (scored.length ? scored : education.map((item) => ({ item, score: 0 })))
    .slice(0, 2)
    .map((entry) => entry.item);

  const breadcrumb = [
    { label: d.nav.home, href: href(locale, "/") },
    { label: d.nav.portfolio, href: href(locale, "/portfolio") },
    { label: t(p.title, locale) },
  ];

  // JSON-LD structured data (CreativeWork / Article)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: t(p.title, locale),
    description: t(p.intro, locale),
    image: p.cover,
    dateCreated: String(p.year),
    locationCreated: { "@type": "Place", name: t(p.location, locale) },
    ...(p.artist ? {
      author: {
        "@type": "Person",
        name: t(p.artist.name, locale),
        url: `https://rosieatelier.com/portfolio`,
      },
    } : {}),
    url: `https://rosieatelier.com/portfolio/${slug}`,
  };

  return (
    <article>
      {/* JSON-LD */}
      <script
        nonce={nonce}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <ScrollProgress />

      {/* Project hero */}
      <section data-hero className="relative isolate h-[92svh] min-h-[560px] overflow-hidden bg-[#0d1117] text-white">
        <Image src={p.cover} alt={t(p.title, locale)} fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0d13]/95 via-[#0a0d13]/30 to-[#0a0d13]/30" />
        <div className="container-x relative flex h-full flex-col justify-end pb-12 pt-[calc(var(--header-h))]">
          <Breadcrumb items={breadcrumb} locale={locale} className="mb-6 text-white/60 [&_a]:text-white/60 [&_a:hover]:text-white [&_.text-foreground]:text-white [&_.text-foreground-secondary]:text-white/60 [&_.text-border]:text-white/25" />
          <p className="anim-blur-in text-label text-white/70">{p.category ? t(p.category.name, locale) : ""} · {yr}</p>
          <h1 className="anim-blur-in mt-4 max-w-4xl font-display text-display text-balance" style={{ animationDelay: "100ms" }}>{t(p.title, locale)}</h1>
          <p className="anim-blur-in mt-4 max-w-xl text-body-lg text-white/75" style={{ animationDelay: "200ms" }}>{t(p.subtitle, locale)}</p>
        </div>
      </section>


      {/* Intro + meta sidebar */}
      <section data-plate className="section-plate container-x my-8 px-5 py-12 sm:px-8 md:px-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <p className="font-display text-h2 leading-snug text-balance">{t(p.intro, locale)}</p>
          </Reveal>
          <Reveal className="lg:col-span-4 lg:col-start-9" delay={100}>
            <div className="lg:sticky lg:top-[calc(var(--header-h)+24px)]">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-xl border border-border bg-background-secondary p-6 text-sm">
                {(p.client.fa || p.client.en) && <Meta k={d.common.client} v={t(p.client, locale)} />}
                <Meta k={d.common.location} v={t(p.location, locale)} />
                <Meta k={d.common.year} v={String(yr)} />
                <Meta k={d.common.scope} v={t(p.scope, locale)} />
                {p.artist && (
                  <div className="col-span-2 border-t border-border pt-5">
                    <dt className="text-caption text-muted">{d.common.creator}</dt>
                    <dd className="mt-2">
                      <div className="group inline-flex items-center gap-3">
                        <span className="relative h-11 w-11 overflow-hidden rounded-full"><Image src={p.artist.avatar} alt="" fill sizes="44px" className="object-cover" /></span>
                        <span>
                          <span className="block font-medium">{t(p.artist.name, locale)}</span>
                          <span className="block text-caption text-foreground-secondary">{t(p.artist.profession, locale)}</span>
                        </span>
                      </div>
                    </dd>
                  </div>
                )}
                <div className="col-span-2 border-t border-border pt-5">
                  <ShareButtons title={t(p.title, locale)} locale={locale} />
                </div>
              </dl>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Case study — problem, process, outcome, tools */}
      <CaseStudySection study={p.caseStudy} locale={locale} />

      {/* Story blocks */}
      <section className="space-y-14 md:space-y-24">
        {p.story.map((b, i) => {
          if (b.type === "image" && b.image)
            return (
              <Reveal key={i} className="container-x">
                <figure>
                  <div className="relative aspect-[16/9] overflow-hidden rounded-lg bg-background-secondary md:aspect-[21/9]">
                    <Image src={b.image} alt={b.caption ? t(b.caption, locale) : ""} fill sizes="100vw" className="object-cover" />
                  </div>
                  {b.caption && <figcaption className="mt-3 text-caption text-foreground-secondary">{t(b.caption, locale)}</figcaption>}
                </figure>
              </Reveal>
            );
          if (b.type === "pair" && b.images)
            return (
              <Reveal key={i} className="container-x">
                <div className="grid gap-4 md:grid-cols-2">
                  {b.images.map((src) => (
                    <div key={src} className="relative aspect-[4/5] overflow-hidden rounded-lg bg-background-secondary">
                      <Image src={src} alt="" fill sizes="50vw" className="object-cover" />
                    </div>
                  ))}
                </div>
                {b.caption && <p className="mt-3 text-caption text-foreground-secondary">{t(b.caption, locale)}</p>}
              </Reveal>
            );
          if (b.type === "quote" && b.text)
            return (
              <Reveal key={i} className="container-x">
                <blockquote className="mx-auto max-w-3xl border-s-4 border-accent py-2 ps-8 font-display text-h2 italic text-balance text-foreground">
                  &ldquo;{t(b.text, locale)}&rdquo;
                </blockquote>
              </Reveal>
            );
          return (
            <Reveal key={i} className="container-x">
              <p className="prose-ra mx-auto">{b.text ? t(b.text, locale) : ""}</p>
            </Reveal>
          );
        })}
      </section>

      {/* Gallery */}
      {p.gallery.length > 1 && (
        <section data-plate className="section-plate container-x my-8 px-5 py-12 sm:px-8 md:px-10">
          <GalleryLightbox images={p.gallery} />
        </section>
      )}

      {relatedCourses.length > 0 && (
        <section data-plate className="section-plate mx-auto my-10 max-w-[min(100%-2rem,1200px)] px-5 py-12 sm:px-8">
          <div className="container-x section-y">
            <SectionHeader
              eyebrow={locale === "fa" ? "آکادمی" : "Academy"}
              title={locale === "fa" ? "تکنیک این اثر را یاد بگیرید" : "Learn the technique behind this work"}
              description={
                locale === "fa"
                  ? "دوره‌هایی که به همین پترن، رنگ و مقیاس می‌پردازند."
                  : "Courses that work on the same pattern, colour and scale."
              }
              href={`${href(locale, "/academy")}?from=portfolio`}
              hrefLabel={locale === "fa" ? "دیدن همه دوره‌ها" : "All courses"}
            />
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {relatedCourses.map((item) => (
                <EducationCard key={item.id} item={item} />
              ))}
            </div>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section data-plate className="section-plate container-x my-8 px-5 py-12 sm:px-8 md:px-10">
          <SectionHeader eyebrow={d.nav.portfolio} title={d.common.relatedProjects} href={href(locale, "/portfolio")} hrefLabel={d.nav.viewAll} />
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {related.map((x) => <div key={x.id} className="aspect-[16/10]"><PortfolioCard item={x} /></div>)}
          </div>
        </section>
      )}
      <StickyCta
        label={t(p.title, locale)}
        primary={{
          label: locale === "fa" ? "دورهٔ مرتبط" : "Related course",
          href: relatedCourses[0]
            ? `${href(locale, `/academy/${relatedCourses[0].slug}`)}?from=portfolio`
            : `${href(locale, "/academy")}?from=portfolio`,
        }}
        secondary={{
          label: locale === "fa" ? "درخواست همکاری" : "Start a project",
          href: `${href(locale, "/start")}?from=portfolio`,
        }}
      />
    </article>
  );
}

function Meta({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-caption text-muted">{k}</dt>
      <dd className="mt-1 font-medium" dir="auto">{v}</dd>
    </div>
  );
}
