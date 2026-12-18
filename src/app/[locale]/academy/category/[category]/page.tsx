import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSite } from "@/lib/data/queries";
import { dictionaries } from "@/lib/i18n/dictionary";
import { LOCALES, type Locale } from "@/lib/i18n/types";
import { absoluteUrl, breadcrumbLd, categoryPath, collectionAlternates, url } from "@/lib/seo/urls";
import AcademyPage from "@/app/[locale]/academy/page";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { url as localeUrl } from "@/lib/seo/urls";

/**
 * The indexable address of one academy category:
 *
 *   /academy/category/pattern-design
 *
 * A category is a real page, not `?category=` on the catalogue. Query strings
 * get dropped, merged or ignored by crawlers; a path can be canonicalised,
 * put in the sitemap, breadcrumbed and linked by others.
 *
 * The page renders the academy itself, opened on that category, so there is one
 * implementation and no duplicated content.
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
  const description = found.description?.[locale] || found.description?.fa || d.nav.education;
  return {
    title: `${name} — ${d.nav.education}`,
    description,
    alternates: collectionAlternates("academy", locale, found.slug),
    openGraph: {
      title: name,
      description,
      url: absoluteUrl(url(locale, categoryPath("academy", found.slug))),
      ...(found.image ? { images: [{ url: absoluteUrl(found.image), alt: name }] } : {}),
    },
  };
}

export default async function AcademyCategoryPage({ params }: Props) {
  const { locale, category } = await params;
  const site = await getSite();
  const found = site.categories.find((entry) => entry.slug === category);
  if (!found) notFound();

  const d = dictionaries[locale];
  const crumbs = [
    { label: d.nav.home, path: "/" },
    { label: d.nav.education, path: "/academy" },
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
            url: absoluteUrl(url(locale, categoryPath("academy", found.slug))),
          }),
        }}
      />
      <div className="container-x pt-[calc(var(--header-h-compact)+1rem)]">
        <Breadcrumb
          locale={locale}
          items={[
            { label: d.nav.home, href: localeUrl(locale, "/") },
            { label: d.nav.education, href: localeUrl(locale, "/academy") },
            { label: found.name[locale] || found.name.fa },
          ]}
        />
      </div>
      <AcademyPage
        params={Promise.resolve({ locale })}
        searchParams={Promise.resolve({ category: found.slug })}
      />
    </>
  );
}
