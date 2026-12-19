import type { Metadata } from "next";
import { SignupShell } from "@/components/profile/SignupShell";
import { SiteBanner } from "@/components/site/SiteBanner";
import { PagePopups } from "@/components/site/PagePopups";
import { activeBanners } from "@/lib/banners";
import { getSite } from "@/lib/data/queries";
import { dictionaries } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/i18n/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: dictionaries[locale].nav.signup };
}

export default async function SignupPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const d = dictionaries[locale];
  const site = await getSite();
  const image = site.portfolios[2]?.cover ?? site.hero.image;

  /* A banner may be tailored to the sign-up page itself. */
  const banners = activeBanners(site.banners, { scope: "page", path: "/signup" }, { limit: 1 });

  return (
    <>
      {banners.filter((banner) => (banner.layout ?? "bar") !== "modal").map((banner) => (
        <SiteBanner key={banner.id} banner={banner} locale={locale} surface={banner.layout === "card" ? "card" : "bar"} />
      ))}
      <PagePopups banners={site.banners ?? []} locale={locale} section="any" />
      <SignupShell
        locale={locale}
        image={image}
        dict={{ login: d.nav.login, signup: d.nav.signup }}
      />
    </>
  );
}
