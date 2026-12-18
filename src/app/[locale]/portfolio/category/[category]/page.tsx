import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSite } from "@/lib/data/queries";
import { dictionaries } from "@/lib/i18n/dictionary";
import { LOCALES, type Locale } from "@/lib/i18n/types";
import { isPublishedPortfolio, isStudioPortfolio } from "@/lib/artist/portfolio";
import { absoluteUrl, breadcrumbLd, categoryPath, collectionAlternates, url } from "@/lib/seo/urls";
import PortfolioPage from "@/app/[locale]/portfolio/page";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { url as localeUrl } from "@/lib/seo/urls";

/**
 * The indexable address of one portfolio category:
 *
 *   /portfolio/category/botanical
 *
 * Real path, real title, real canonical — not `?discipline=botanical`, which
 * crawlers fold into the parent page and which can never be linked or ranked.
 */

type Props = { params: Promise<{ locale: Locale; category: string }> };

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category } = await params;
  const site = await getSite();
  const found = site.categories.find((entry) => entry.slug === category);
  if (!found) return {};
  const d = dictionaries[locale];
  const name = found.name[locale] || found.name.fa;
  const description = found.description?.[locale] || found.description?.fa || d.nav.portfolio;
  return {
    title: `${name} — ${d.nav.portfolio}`,
    description,
    alternates: collectionAlternates("portfolio", locale, found.slug),
    openGraph: {
      title: name,
      description,
      url: absoluteUrl(url(locale, categoryPath("portfolio", found.slug))),
      ...(found.image ? { images: [{ url: absoluteUrl(found.image), alt: name }] } : {}),
    },
  };
}

export default async function PortfolioCategoryPage({ params }: Props) {
  const { locale, category } = await params;
  const site = await getSite();
  const found = site.categories.find((entry) => entry.slug === category);
  if (!found) notFound();

  const works = site.portfolios.filter(
    (item) => isStudioPortfolio(item) && isPublishedPortfolio(item) && item.categoryId === found.id,
  );
  const d = dictionaries[locale];
  const crumbs = [
    { label: d.nav.home, path: "/" },
    { label: d.nav.portfolio, path: "/portfolio" },
    { label: found.name[locale] || found.name.fa },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd(crumbs, locale)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: found.name[locale] || found.name.fa,
            description: found.description?.[locale] || found.description?.fa,
            url: absoluteUrl(url(locale, categoryPath("portfolio", found.slug))),
            numberOfItems: works.length,
          }),
        }}
      />
      <div className="container-x pt-[calc(var(--header-h-compact)+1rem)]">
        <Breadcrumb
          locale={locale}
          items={[
            { label: d.nav.home, href: localeUrl(locale, "/") },
            { label: d.nav.portfolio, href: localeUrl(locale, "/portfolio") },
            { label: found.name[locale] || found.name.fa },
          ]}
        />
      </div>
      <PortfolioPage
        params={Promise.resolve({ locale })}
        searchParams={Promise.resolve({ discipline: found.slug })}
      />
    </>
  );
}
