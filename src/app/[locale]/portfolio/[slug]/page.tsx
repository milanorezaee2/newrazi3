import { ogImageUrl } from "@/lib/seo/og-url";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSite } from "@/lib/data/queries";
import { isStudioPortfolio, isPublishedPortfolio } from "@/lib/artist/portfolio";
import { LOCALES, type Locale } from "@/lib/i18n/types";
import { t } from "@/lib/utils";
import { getCspNonce } from "@/lib/security/nonce";
import { PortfolioDetailView } from "@/components/pages/PortfolioDetailView";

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
  const [nonce, content] = await Promise.all([getCspNonce(), getSite()]);
  const site = { ...content, portfolios: content.portfolios.filter(p => isStudioPortfolio(p) && isPublishedPortfolio(p)) };
  const work = site.portfolios.find((item) => item.slug === slug);
  if (!work) notFound();
  return <PortfolioDetailView locale={locale} slug={slug} content={content} work={work} nonce={nonce} />;
}
