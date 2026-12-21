import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n/types";
import { getSite } from "@/lib/data/queries";
import { dictionaries } from "@/lib/i18n/dictionary";
import { getEditableRouteMetadata } from "@/lib/site-seo";
import { PortfolioPageView } from "@/components/pages/PortfolioPageView";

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
  const [{ locale }, { discipline }, content] = await Promise.all([params, searchParams, getSite()]);
  return <PortfolioPageView locale={locale} content={content} discipline={discipline} />;
}
