import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllReservations } from "@/lib/data/reservations";
import { getSession } from "@/lib/auth";
import { getSite } from "@/lib/data/queries";
import { getCspNonce } from "@/lib/security/nonce";
import { isPublishedEducation, publicEducationItems } from "@/lib/academy/publication";
import { LOCALES, type Locale } from "@/lib/i18n/types";
import { t } from "@/lib/utils";
import { ogImageUrl } from "@/lib/seo/og-url";
import { createAcademyDetailModel } from "@/lib/academy/detail-model";
import { AcademyDetailView } from "@/components/pages/AcademyDetailView";

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateStaticParams() {
  const site = await getSite();
  return LOCALES.flatMap((locale) => publicEducationItems(site.education).map((item) => ({ locale, slug: item.slug })));
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const site = await getSite();
  const e = site.education.find((x) => x.slug === slug && isPublishedEducation(x));
  if (!e) return {};
  const title = t(e.title, locale);
  const description = t(e.excerpt, locale);
  const url = `https://rosieatelier.com/academy/${slug}`;
  const card = ogImageUrl({ src: e.image, title: t(e.title, "en") || e.slug, eyebrow: "Academy" });
  return {
    title,
    description,
    /* One Persian address; no hreflang pair for a language the site does not serve. */
    alternates: { canonical: `/academy/${slug}` },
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

export default async function EducationDetail({ params }: Props) {
  const { locale, slug } = await params;
  const [site, reservations, session, nonce] = await Promise.all([
    getSite(),
    getAllReservations(),
    getSession(),
    getCspNonce(),
  ]);
  const raw = site.education.find((item) => item.slug === slug);
  if (!raw || !isPublishedEducation(raw)) notFound();
  const model = createAcademyDetailModel({ locale, site, raw, reservations, session });
  return <AcademyDetailView model={model} nonce={nonce} />;
}
