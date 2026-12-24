import React, { Fragment, Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import type { SiteContent } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";
import { dictionaries } from "@/lib/i18n/dictionary";
import { AppProviders, useAuth } from "@/components/providers/AppProviders";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ScrollHint } from "@/components/contact/ScrollHint";
import { SocialBar } from "@/components/contact/SocialBar";
import { LocaleChrome } from "@/components/layout/LocaleChrome";
import { PublicPwaRegister } from "@/components/pwa/PublicPwaRegister";
import { PublicPwaInstallPrompt } from "@/components/pwa/PublicPwaInstallPrompt";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import { PwaInstallPrompt } from "@/components/pwa/PwaInstallPrompt";
import { SiteBarGate } from "@/components/site/SiteBar";
import { PagePopups } from "@/components/site/PagePopups";
import { EnrollProvider } from "@/components/academy/EnrollProvider";
import { SiteBanner } from "@/components/site/SiteBanner";
import { activeBanners, activeBar } from "@/lib/banners";
import { isPublishedEducation, publicEducationItems } from "@/lib/academy/publication";
import { isPublishedPortfolio, isStudioPortfolio } from "@/lib/artist/portfolio";
import { StartPageView } from "@/components/pages/StartPageView";
import { PortfolioPageView } from "@/components/pages/PortfolioPageView";
import { PortfolioDetailView } from "@/components/pages/PortfolioDetailView";
import { AcademyPageView } from "@/components/pages/AcademyPageView";
import { AcademyDetailView } from "@/components/pages/AcademyDetailView";
import { AcademyLiveView } from "@/components/pages/AcademyLiveView";
import { createAcademyPageModel } from "@/lib/academy/page-model";
import { createAcademyDetailModel } from "@/lib/academy/detail-model";
import { createAcademyLiveModel } from "@/lib/academy/live-model";
import { effectiveLiveStatus } from "@/lib/academy-live";
import WebinarBroadcast from "@/components/academy/WebinarBroadcast";
import { LoginShell } from "@/components/profile/LoginShell";
import { SignupShell } from "@/components/profile/SignupShell";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { NotFoundView } from "@/components/ui/NotFoundView";
import { breadcrumbLd, categoryPath, url as localeUrl } from "@/lib/seo/urls";
import { t } from "@/lib/utils";
/* ── پنل مدیریت جدا از بستهٔ عمومی بارگذاری می‌شود (الگوی capital: چانک admin-panel) ── */
const AdminApp = lazy(() =>
  import("@/components/admin/AdminApp").then((m) => ({ default: m.AdminApp })),
);
const AdminLoginView = lazy(() =>
  import("@/components/admin/AdminLoginView").then((m) => ({ default: m.AdminLoginView })),
);

function AdminChunkFallback() {
  return <div className="min-h-dvh bg-background" aria-busy="true" />;
}
import { SiteDataProvider, useSiteData } from "./content-store";
import { computeRedirect } from "./route-rules";
import { usePageMeta } from "./seo-meta";

/* ── ردیکن سمت کلاینت برای آدرس‌های قدیمی (مثل 308 و 301 در Next) ── */
function RedirectGate({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const target = computeRedirect(location.pathname, location.search);
  if (target && target !== `${location.pathname}${location.search}`) {
    return <Navigate to={target} replace />;
  }
  return <>{children}</>;
}

/* ── اسکلت موقت بسیار سبک حین دریافت اولیهٔ محتوا از PHP (ده‌ها میلی‌ثانیه) ── */
function InitialShell({ children }: { children: React.ReactNode }) {
  const { site, initialLoaded } = useSiteData();
  if (!site) {
    if (!initialLoaded) {
      return <div className="min-h-dvh bg-background" aria-busy="true" />;
    }
    // دیتابیس موقتاً در دسترس نبود — نمایش صفحهٔ پیدا نشد با ظاهر خود سایت
    return <div className="min-h-dvh bg-background"><NotFoundView /></div>;
  }
  return <>{children}</>;
}

/* ── قالب کلی سایت عمومی — عیناً کپی ساختار layout قبلی ([locale]/layout.tsx) ── */
function PublicLayout({ children }: { children: React.ReactNode }) {
  const { site } = useSiteData();
  const locale: Locale = "fa";

  return (
    <AppProviders locale={locale}>
      {site ? (
        <PublicChromeInner locale={locale} site={site}>{children}</PublicChromeInner>
      ) : (
        <div className="min-h-dvh bg-background" />
      )}
    </AppProviders>
  );
}

function PublicChromeInner({ locale, site, children }: { locale: Locale; site: SiteContent; children: React.ReactNode }) {
  const bar = activeBar(site.banners);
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
    <EnrollProvider items={enrollItems} locale={locale}>
      <PublicPwaRegister />
      <LocaleChrome
        before={
          <Fragment key="before">
            <a key="skip-link" href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[100] focus:rounded-md focus:bg-foreground focus:px-4 focus:py-2 focus:text-background">پرش به محتوا</a>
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
      <SocialBar contact={site.contact} />
      <ScrollHint />
      <PublicPwaInstallPrompt locale={locale} />
    </EnrollProvider>
  );
}

/* ── صفحه‌های عمومی (از همان مدل‌ها و ویوهای بدون تغییر) ── */

function RootPortfolioRoute() {
  const { site } = useSiteData();
  const d = dictionaries.fa;
  usePageMeta(site, d.nav.portfolio, d.tagline, "/portfolio", site?.hero?.image);
  return <PortfolioPageView locale="fa" content={site!} discipline={undefined} previewOnly={false} />;
}

function PortfolioListRoute() {
  const { site } = useSiteData();
  const d = dictionaries.fa;
  usePageMeta(site, d.nav.portfolio, d.tagline, "/portfolio", site?.hero?.image);
  return <PortfolioPageView locale="fa" content={site!} discipline={undefined} previewOnly={false} />;
}

function PortfolioCategoryRoute() {
  const { category = "" } = useParams();
  const { site } = useSiteData();
  const locale: Locale = "fa";
  const found = site!.categories.find((entry) => entry.slug === category);
  const d = dictionaries[locale];
  const name = found ? (found.name[locale] || found.name.fa) : "";
  usePageMeta(site, found ? `${name} — ${d.nav.portfolio}` : undefined, found?.description?.[locale] || found?.description?.fa, found ? categoryPath("portfolio", found.slug) : "/portfolio");

  if (!found) return <NotFoundView />;

  const works = site!.portfolios.filter(
    (item) => isStudioPortfolio(item) && isPublishedPortfolio(item) && item.categoryId === found.id,
  );
  const crumbs = [
    { label: d.nav.home, path: "/" },
    { label: d.nav.portfolio, path: "/portfolio" },
    { label: name },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd(crumbs, locale)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name,
            description: found.description?.[locale] || found.description?.fa,
            url: window.location.origin + categoryPath("portfolio", found.slug),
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
            { label: name },
          ]}
        />
      </div>
      <PortfolioPageView locale={locale} content={site!} discipline={found.slug} previewOnly={false} />
    </>
  );
}

function PortfolioDetailRoute() {
  const { slug = "" } = useParams();
  const { site } = useSiteData();
  const locale: Locale = "fa";
  const siteFiltered = { ...site!, portfolios: site!.portfolios.filter((p) => isStudioPortfolio(p) && isPublishedPortfolio(p)) };
  const work = siteFiltered.portfolios.find((item) => item.slug === slug);
  usePageMeta(site, work ? t(work.title, locale) : undefined, work ? t(work.intro, locale) : undefined, work ? `/portfolio/${slug}` : "/portfolio", work?.cover);

  if (!work) return <NotFoundView />;
  return <PortfolioDetailView locale={locale} slug={slug} content={site!} work={work} />;
}

function AcademyListRoute({ categorySlug }: { categorySlug?: string }) {
  const { site, reservations, session } = useSiteData();
  const locale: Locale = "fa";
  const d = dictionaries[locale];
  const model = createAcademyPageModel({ locale, site: site!, category: categorySlug, reservations, session });
  const foundCat = categorySlug ? site!.categories.find((c) => c.slug === categorySlug) : undefined;
  usePageMeta(
    site,
    foundCat ? `${foundCat.name[locale] || foundCat.name.fa} — ${d.nav.education}` : d.nav.education,
    foundCat?.description?.[locale] || foundCat?.description?.fa || d.tagline,
    foundCat ? categoryPath("academy", foundCat.slug) : "/academy",
    foundCat?.image || site?.hero?.image,
  );
  return <AcademyPageView model={model} previewOnly={false} />;
}

function AcademyMainRoute() {
  return <AcademyListRoute />;
}

function AcademyCategoryRoute() {
  const { category = "" } = useParams();
  const { site } = useSiteData();
  const locale: Locale = "fa";
  const found = site!.categories.find((entry) => entry.slug === category);
  if (!found) return <AcademyCategoryMissing />;
  return (
    <>
      <AcademyCategoryJsonLd found={found} locale={locale} />
      <AcademyListRoute categorySlug={found.slug} />
    </>
  );
}

function AcademyCategoryMissing() {
  usePageMeta(null, undefined, undefined);
  return <NotFoundView />;
}

function AcademyCategoryJsonLd({ found, locale }: { found: NonNullable<SiteContent["categories"]>[number]; locale: Locale }) {
  const d = dictionaries[locale];
  const name = found.name[locale] || found.name.fa;
  const crumbs = [
    { label: d.nav.home, path: "/" },
    { label: d.nav.education, path: "/academy" },
    { label: name },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd(crumbs, locale)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name,
            description: found.description?.[locale] || found.description?.fa,
            url: window.location.origin + categoryPath("academy", found.slug),
          }),
        }}
      />
      <div className="container-x pt-[calc(var(--header-h-compact)+1rem)]">
        <Breadcrumb
          locale={locale}
          items={[
            { label: d.nav.home, href: localeUrl(locale, "/") },
            { label: d.nav.education, href: localeUrl(locale, "/academy") },
            { label: name },
          ]}
        />
      </div>
    </>
  );
}

function AcademyDetailRoute() {
  const { slug = "" } = useParams();
  const { site, reservations, session } = useSiteData();
  const locale: Locale = "fa";
  const raw = site!.education.find((item) => item.slug === slug);
  const published = !!raw && isPublishedEducation(raw);
  usePageMeta(
    site,
    published && raw ? t(raw.title, locale) : undefined,
    published && raw ? t(raw.excerpt, locale) : undefined,
    published ? `/academy/${slug}` : "/academy",
    raw?.image,
  );
  if (!raw || !published) return <NotFoundView />;
  const model = createAcademyDetailModel({ locale, site: site!, raw, reservations, session });
  return <AcademyDetailView model={model} previewOnly={false} />;
}

function AcademyLiveRoute() {
  const { slug = "" } = useParams();
  const { site, reservations, session } = useSiteData();
  const locale: Locale = "fa";
  const item = site!.education.find((entry) => isPublishedEducation(entry) && entry.slug === slug && (entry.type === "webinar" || entry.type === "workshop"));
  usePageMeta(site, item ? t(item.title, locale) : undefined, item ? t(item.excerpt, locale) : undefined, item ? `/academy/${slug}/live` : undefined, item?.image);
  if (!item) return <NotFoundView />;
  const model = createAcademyLiveModel({ locale, item, reservations, session });
  return <AcademyLiveView model={model} />;
}

function BroadcastRoute() {
  const { slug = "" } = useParams();
  const { site, session } = useSiteData();
  const locale: Locale = "fa";
  const item = site!.education.find((e) => e.slug === slug && (e.type === "webinar" || e.type === "workshop"));

  // پیشوندی که فرم ورود مدیر می‌پذیرد (تطبیق با adminReturnPath سایت قبلی) و پس از ورود به همین آدرس برمی‌گردد
  const returnTo = `/academy/${encodeURIComponent(slug)}/broadcast`;

  if (!session || session.role !== "admin") {
    return <Navigate to={`/admin/fa/login?next=${encodeURIComponent(returnTo)}`} replace />;
  }
  if (!item) return <NotFoundView />;
  const eventStatus = effectiveLiveStatus(item.liveEvent);
  if (!item.liveEvent?.isOnline || eventStatus === "ended" || eventStatus === "cancelled") {
    return <Navigate to={`/academy/${encodeURIComponent(slug)}`} replace />;
  }
  if (item.liveEvent.webinarStream?.source === "external") {
    return <Navigate to={`/academy/${encodeURIComponent(slug)}`} replace />;
  }
  return <WebinarBroadcast slug={slug} title={t(item.title, locale)} />;
}

function StartRoute() {
  const { site } = useSiteData();
  usePageMeta(site, "شروع همکاری", dictionaries.fa.tagline, "/start");
  return <StartPageView locale="fa" />;
}

function LoginRoute() {
  const { site } = useSiteData();
  const locale: Locale = "fa";
  const d = dictionaries[locale];
  usePageMeta(site, d.nav.login, undefined, "/login");
  const image = site!.portfolios[5]?.cover ?? site!.hero.image;
  const banners = activeBanners(site!.banners, { scope: "page", path: "/login" }, { limit: 1 });
  return (
    <>
      {banners.filter((banner) => (banner.layout ?? "bar") !== "modal").map((banner) => (
        <SiteBanner key={banner.id} banner={banner} locale={locale} surface={banner.layout === "card" ? "card" : "bar"} />
      ))}
      <PagePopups banners={site!.banners ?? []} locale={locale} section="any" />
      <LoginShell
        locale={locale}
        image={image}
        dict={{ login: d.nav.login, signup: d.nav.signup }}
      />
    </>
  );
}

function SignupRoute() {
  const { site } = useSiteData();
  const locale: Locale = "fa";
  const d = dictionaries[locale];
  usePageMeta(site, d.nav.signup, undefined, "/signup");
  const image = site!.portfolios[2]?.cover ?? site!.hero.image;
  const banners = activeBanners(site!.banners, { scope: "page", path: "/signup" }, { limit: 1 });
  return (
    <>
      {banners.filter((banner) => (banner.layout ?? "bar") !== "modal").map((banner) => (
        <SiteBanner key={banner.id} banner={banner} locale={locale} surface={banner.layout === "card" ? "card" : "bar"} />
      ))}
      <PagePopups banners={site!.banners ?? []} locale={locale} section="any" />
      <SignupShell
        locale={locale}
        image={image}
        dict={{ login: d.nav.login, signup: d.nav.signup }}
      />
    </>
  );
}

/* ── قالب پنل ادمین (دقیقاً همان admin/[locale]/layout.tsx قبلی) ── */

function AdminShell({ locale, guard = false, children }: { locale: Locale; guard?: boolean; children: React.ReactNode }) {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = "پنل مدیریت · آتلیه رزی";
    let meta = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const existed = !!meta;
    const prevContent = meta?.getAttribute("content") ?? "";
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "robots");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", "noindex, nofollow");
    return () => {
      document.title = prevTitle;
      if (meta) {
        if (existed) meta.setAttribute("content", prevContent);
        else meta.remove();
      }
    };
  }, []);
  return (
    <div className="min-h-dvh bg-[#f0f2f5]" dir="rtl" lang="fa">
      <PwaRegister />
      <PwaInstallPrompt />
      <AppProviders locale={locale}>
        {guard ? <AdminGuard locale={locale}>{children}</AdminGuard> : children}
      </AppProviders>
    </div>
  );
}

function AdminGuard({ locale, children }: { locale: string; children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  useEffect(() => {
    document.title = "پنل مدیریت · آتلیه رزی";
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1e2230]/20 border-t-[#1e2230]" />
      </div>
    );
  }
  if (!user || user.role !== "admin") {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/admin/${locale}/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return <>{children}</>;
}

function AdminPanelRoute() {
  const { locale = "fa" } = useParams();
  const loc: Locale = locale === "en" ? "en" : "fa";
  return (
    <AdminShell locale={loc} guard>
      <Suspense fallback={<AdminChunkFallback />}>
        <AdminApp loginDisabled={false} />
      </Suspense>
    </AdminShell>
  );
}

function AdminLoginRoute() {
  const { locale = "fa" } = useParams();
  const loc: Locale = locale === "en" ? "en" : "fa";
  return (
    <AdminShell locale={loc}>
      <Suspense fallback={<AdminChunkFallback />}>
        <AdminLoginView initialLocale={loc} />
      </Suspense>
    </AdminShell>
  );
}

/* ── تغییر اسکرول به بالای صفحه هنگام تغییر مسیر (مطابق پیش‌فرض Next) ── */
function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (window.location.hash) return;
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PublicPages() {
  return (
    <PublicLayout>
      <InitialShell>
        <Routes>
          <Route path="/" element={<RootPortfolioRoute />} />
          <Route path="/portfolio" element={<PortfolioListRoute />} />
          <Route path="/portfolio/category/:category" element={<PortfolioCategoryRoute />} />
          <Route path="/portfolio/:slug" element={<PortfolioDetailRoute />} />
          <Route path="/academy" element={<AcademyMainRoute />} />
          <Route path="/academy/category/:category" element={<AcademyCategoryRoute />} />
          <Route path="/academy/:slug/live" element={<AcademyLiveRoute />} />
          <Route path="/academy/:slug/broadcast" element={<BroadcastRoute />} />
          <Route path="/academy/:slug" element={<AcademyDetailRoute />} />
          <Route path="/start" element={<StartRoute />} />
          <Route path="/login" element={<LoginRoute />} />
          <Route path="/signup" element={<SignupRoute />} />
          <Route path="*" element={<NotFoundView />} />
        </Routes>
      </InitialShell>
    </PublicLayout>
  );
}

/* GitHub Pages serves this build from /<repo>/, so the router has to strip the
   same base Vite used for the assets. The cPanel build keeps base "/" and no
   basename, so its behaviour is unchanged. */
const routerBase = import.meta.env.BASE_URL.replace(/\/+$/, "");

export function App() {
  return (
    <BrowserRouter basename={routerBase || undefined}>
      <SiteDataProvider>
        <ScrollReset />
        <RedirectGate>
          <Routes>
            <Route path="/admin/login" element={<Navigate to="/admin/fa/login" replace />} />
            <Route path="/admin" element={<AdminPanelRoute />} />
            <Route path="/admin/:locale/login" element={<AdminLoginRoute />} />
            <Route path="/admin/:locale" element={<AdminPanelRoute />} />
            <Route path="/admin/*" element={<Navigate to="/admin/fa" replace />} />
            <Route path="/*" element={<PublicPages />} />
          </Routes>
        </RedirectGate>
      </SiteDataProvider>
    </BrowserRouter>
  );
}
