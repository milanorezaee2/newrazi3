import type { Metadata } from "next";
import { getSite } from "@/lib/data/queries";
import { getAllReservations } from "@/lib/data/reservations";
import { getSession } from "@/lib/auth";
import { getCspNonce } from "@/lib/security/nonce";
import { dictionaries } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/i18n/types";
import { getEditableRouteMetadata } from "@/lib/site-seo";
import { createAcademyPageModel } from "@/lib/academy/page-model";
import { AcademyPageView } from "@/components/pages/AcademyPageView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return getEditableRouteMetadata("/academy", locale, dictionaries[locale].nav.education);
}

/** The same page view is used for the main route and category-filtered links. */
export default async function AcademyPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ category?: string }>;
}) {
  const [{ locale }, query, site, reservations, session, nonce] = await Promise.all([
    params,
    searchParams,
    getSite(),
    getAllReservations(),
    getSession(),
    getCspNonce(),
  ]);
  const model = createAcademyPageModel({ locale, site, category: query.category, reservations, session });
  return <AcademyPageView model={model} nonce={nonce} />;
}
