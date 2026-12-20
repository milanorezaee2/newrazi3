import type { Metadata } from "next";
import "../globals.css";
import { notFound } from "next/navigation";
import { AppProviders } from "@/components/providers/AppProviders";
import { Fragment } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ScrollHint } from "@/components/contact/ScrollHint";
import { SocialBar } from "@/components/contact/SocialBar";
import { LocaleChrome } from "@/components/layout/LocaleChrome";
import { LOCALES, type Locale } from "@/lib/i18n/types";
import { dictionaries } from "@/lib/i18n/dictionary";
import { PublicPwaRegister } from "@/components/pwa/PublicPwaRegister";
import { PublicPwaInstallPrompt } from "@/components/pwa/PublicPwaInstallPrompt";
import { publicEducationItems } from "@/lib/academy/publication";
import { isPublishedPortfolio, isStudioPortfolio } from "@/lib/artist/portfolio";
import { SiteBarGate } from "@/components/site/SiteBar";
import { PagePopups } from "@/components/site/PagePopups";
import { EnrollProvider } from "@/components/academy/EnrollProvider";
import { SiteBanner } from "@/components/site/SiteBanner";
import { activeBanners, activeBar } from "@/lib/banners";
import { getSite } from "@/lib/data/queries";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const d = dictionaries[(locale as Locale) ?? "fa"];
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://rosieatelier.com").replace(/\/$/, "");
  return {
    title: { default: d?.brand ?? "Rosie Atelier", template: `%s · Rosie Atelier` },
    description: d?.tagline,
    manifest: locale === "en" ? "/site-manifest-en.webmanifest" : "/site-manifest-fa.webmanifest",
    metadataBase: site ? new URL(site) : undefined,
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: d?.brand ?? "Rosie Atelier",
    },
    icons: {
      icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    openGraph: {
      type: "website",
      siteName: d?.brand ?? "Rosie Atelier",
      title: d?.brand,
      description: d?.tagline,
      locale: locale === "fa" ? "fa_IR" : "en_US",
      images: [{ url: "/images/hero/hero-main.jpg", width: 1200, height: 675, alt: d?.tagline ?? "Rosie Atelier" }],
    },
    twitter: {
      card: "summary_large_image",
      title: d?.brand,
      description: d?.tagline,
      images: ["/images/hero/hero-main.jpg"],
    },
  };
}


export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!LOCALES.includes(raw as Locale)) notFound();
  const locale = raw as Locale;
  /* Site-wide surfaces: the bar under the header and the strip above the footer. */
  const site = await getSite();
  /* The bar is its own record; page-scoped pop-ups are mounted per page. */
  const bar = activeBar(site.banners);
  /* Every published session a banner may register for — the bar and the
     pop-ups resolve their «ثبت‌نام در وبینار» button against this list. */
  const enrollItems = site.education
    .filter((item) => item.type === "webinar" || item.type === "workshop")
    .map((item) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      type: item.type,
      price: item.price,
      draftStatus: item.draftStatus,
      publishAt: item.publishAt,
      liveEvent: item.liveEvent,
    }));
  /*
   * The footer's categories are resolved here, server-side, from the same
   * content the pages themselves list: only categories that hold published
   * work or published sessions. A footer link is never a dead end.
   */
  const publishedWorks = site.portfolios.filter((item) => isStudioPortfolio(item) && isPublishedPortfolio(item));
  const publishedSessions = publicEducationItems(site.education);
  const footerCategory = (category: { slug: string; name: { fa: string; en?: string } }) => ({
    slug: category.slug,
    name: category.name[locale] || category.name.fa,
  });
  const footerPortfolioCategories = site.categories
    .filter((category) => publishedWorks.some((item) => item.categoryId === category.id))
    .map(footerCategory);
  const footerAcademyCategories = site.categories
    .filter((category) => publishedSessions.some((item) => item.categoryId === category.id))
    .map(footerCategory);

  const footerBanners = activeBanners(site.banners, { scope: "all" }, { limit: 20 })
    .filter((banner) => banner.placement === "footer")
    .slice(0, 1);

  return (
    <>
      <head>
        {/* preload only the fonts this locale actually renders first */}
        {locale === "fa" ? (
          <>
            <link rel="preload" href="/fonts/iransanse-web/IRANSansWeb.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
            <link rel="preload" href="/fonts/lalezar/Lalezar-arabic.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
          </>
        ) : (
          <link rel="preload" href="/fonts/instrument-serif/instrument-serif-latin-400-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        )}
      </head>
      <AppProviders locale={locale}>
        <EnrollProvider items={enrollItems} locale={locale}>
          <PublicPwaRegister />
          <LocaleChrome
            before={
              <Fragment key="before">
                <a key="skip-link" href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[100] focus:rounded-md focus:bg-foreground focus:px-4 focus:py-2 focus:text-background">پرش به محتوا</a>
                {/* The bar sits in the flow above the fixed header and publishes
                    its height as `--announce-h`, which the header and the heroes
                    use to keep clear of it. */}
                {bar && <SiteBarGate key={bar.id} banner={bar} locale={locale} />}
                <Header key="header" settings={site.headerContent} />
              </Fragment>
            }
            after={
              <Fragment key="after">
                {footerBanners.map((banner) => (
                  <SiteBanner key={banner.id} banner={banner} locale={locale} surface="footer" />
                ))}
                <Footer
                  key="footer"
                  contact={site.contact}
                  settings={site.footerContent}
                  portfolioCategories={footerPortfolioCategories}
                  academyCategories={footerAcademyCategories}
                />
              </Fragment>
            }
          >
            {children}
          </LocaleChrome>
          <PagePopups banners={site.banners ?? []} locale={locale} />
          {/* Small glass icons for every live social slot — the corner strip
              that replaced the old chat dock. */}
          <SocialBar contact={site.contact} />
          <ScrollHint />
          <PublicPwaInstallPrompt locale={locale} />
        </EnrollProvider>
      </AppProviders>
    </>
  );
}
