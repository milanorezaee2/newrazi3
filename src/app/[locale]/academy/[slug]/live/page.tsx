import { notFound } from "next/navigation";
import { getSite } from "@/lib/data/queries";
import { getAllReservations } from "@/lib/data/reservations";
import { getSession } from "@/lib/auth";
import { isPublishedEducation } from "@/lib/academy/publication";
import { type Locale } from "@/lib/i18n/types";
import { createAcademyLiveModel } from "@/lib/academy/live-model";
import { AcademyLiveView } from "@/components/pages/AcademyLiveView";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export default async function LivePage({ params }: Props) {
  const { locale, slug } = await params;
  const [site, reservations, session] = await Promise.all([getSite(), getAllReservations(), getSession()]);
  const item = site.education.find((entry) => isPublishedEducation(entry) && entry.slug === slug && (entry.type === "webinar" || entry.type === "workshop"));
  if (!item) notFound();
  const model = createAcademyLiveModel({ locale, item, reservations, session });
  return <AcademyLiveView model={model} />;
}
