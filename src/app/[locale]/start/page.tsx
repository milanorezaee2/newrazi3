import type { Metadata } from "next";
import { StartPageView } from "@/components/pages/StartPageView";
import { getEditableRouteMetadata } from "@/lib/site-seo";
import type { Locale } from "@/lib/i18n/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return getEditableRouteMetadata("/start", locale, locale === "fa" ? "شروع همکاری" : "Start a project");
}

export default async function StartPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  return <StartPageView locale={locale} />;
}
