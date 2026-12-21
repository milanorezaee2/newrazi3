import { lazy, Suspense, useEffect, useMemo } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AppProviders } from "@/components/providers/AppProviders";
import { EnrollProvider } from "@/components/academy/EnrollProvider";
import { Header } from "@/components/layout/Header";
import { SiteBarGate } from "@/components/site/SiteBar";
import { SiteBanner } from "@/components/site/SiteBanner";
import { PagePopups } from "@/components/site/PagePopups";
import { activeBar, activeBanners } from "@/lib/banners";
import { Footer } from "@/components/layout/Footer";
import { SocialBar } from "@/components/contact/SocialBar";
import { ScrollHint } from "@/components/contact/ScrollHint";
import { LocaleChrome } from "@/components/layout/LocaleChrome";
import { StartPageView } from "@/components/pages/StartPageView";
import { NotFoundView } from "@/components/ui/NotFoundView";
import { createAcademyPageModel } from "@/lib/academy/page-model";
import { createAcademyDetailModel } from "@/lib/academy/detail-model";
import { createAcademyLiveModel } from "@/lib/academy/live-model";
import { legacyLocaleTarget, retiredPublicTarget } from "./route-compat.mjs";
import { resolvePreviewMetadata } from "./preview-metadata";
import { publicEducationItems } from "@/lib/academy/publication";
import { isPublishedPortfolio, isStudioPortfolio } from "@/lib/artist/portfolio";
import { absoluteUrl, breadcrumbLd, categoryPath, url as siteUrl } from "@/lib/seo/urls";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { dictionaries } from "@/lib/i18n/dictionary";
import type { Locale } from "@/lib/i18n/types";

const STAGING_API_ENABLED = import.meta.env.DEV && import.meta.env.VITE_API_MODE === "staging";

const AcademyLivePreviewView = lazy(async () => {
  const pageModule = await import("@/components/pages/AcademyLivePreviewView");
  return { default: pageModule.AcademyLivePreviewView };
});
const AcademyDetailView = lazy(async () => {
  const pageModule = await import("@/components/pages/AcademyDetailView");
  return { default: pageModule.AcademyDetailView };
});
const AcademyPageView = lazy(async () => {
  const pageModule = await import("@/components/pages/AcademyPageView");
  return { default: pageModule.AcademyPageView };
});
const PortfolioPageView = lazy(async () => {
  const pageModule = await import("@/components/pages/PortfolioPageView");
  return { default: pageModule.PortfolioPageView };
});
const PortfolioDetailView = lazy(async () => {
  const pageModule = await import("@/components/pages/PortfolioDetailView");
  return { default: pageModule.PortfolioDetailView };
});
const LoginShell = lazy(async () => {
  const pageModule = await import("@/components/profile/LoginShell");
  return { default: pageModule.LoginShell };
});
const SignupShell = lazy(async () => {
  const pageModule = await import("@/components/profile/SignupShell");
  return { default: pageModule.SignupShell };
});
const AdminApp = lazy(async () => {
  const pageModule = await import("@/components/admin/AdminApp");
  return { default: pageModule.AdminApp };
});
const AdminLoginPage = lazy(async () => {
  const pageModule = await import("@/app/admin/[locale]/login/page");
  return { default: pageModule.default };
});
import contentSnapshot from "virtual:portfolio-preview-content";
import type { SiteContent } from "@/lib/types";

const PREVIEW_CONTENT = contentSnapshot as SiteContent;

function previewFooterCategories(locale: Locale) {
  const publishedWorks = PREVIEW_CONTENT.portfolios.filter((item) => isStudioPortfolio(item) && isPublishedPortfolio(item));
  const publishedSessions = publicEducationItems(PREVIEW_CONTENT.education);
  const categoryName = (category: { slug: string; name: { fa: string; en?: string } }) => ({
    slug: category.slug,
    name: category.name[locale] || category.name.fa,
  });
  return {
    portfolio: PREVIEW_CONTENT.categories
      .filter((category) => publishedWorks.some((item) => item.categoryId === category.id))
      .map(categoryName),
    academy: PREVIEW_CONTENT.categories
      .filter((category) => publishedSessions.some((item) => item.categoryId === category.id))
      .map(categoryName),
  };
}

function PortfolioPreview({ locale }: { locale: Locale }) {
  const [searchParams] = useSearchParams();
  const { category } = useParams();
  if (category && !PREVIEW_CONTENT.categories.some((entry) => entry.slug === category)) return <NotFoundView />;
  const categoryEntry = category ? PREVIEW_CONTENT.categories.find((entry) => entry.slug === category) : null;
  const categoryName = categoryEntry?.name[locale] || categoryEntry?.name.fa || "";
  const categoryDescription = categoryEntry?.description?.[locale] || categoryEntry?.description?.fa || "";
  const categoryHref = categoryEntry ? siteUrl(locale, categoryPath("portfolio", categoryEntry.slug)) : "";
  const works = categoryEntry
    ? PREVIEW_CONTENT.portfolios.filter((item) => isStudioPortfolio(item) && isPublishedPortfolio(item) && item.categoryId === categoryEntry.id)
    : [];
  const crumbs = [
    { label: dictionaries[locale].nav.home, path: "/" },
    { label: dictionaries[locale].nav.portfolio, path: "/portfolio" },
    { label: categoryName },
  ];
  return (
    <>
      {categoryEntry && <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd(crumbs, locale)) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org", "@type": "CollectionPage", name: categoryName,
          description: categoryDescription, url: absoluteUrl(categoryHref), numberOfItems: works.length,
        }) }} />
        <div className="container-x pt-[calc(var(--header-h-compact)+1rem)]">
          <Breadcrumb locale={locale} items={[
            { label: dictionaries[locale].nav.home, href: siteUrl(locale, "/") },
            { label: dictionaries[locale].nav.portfolio, href: siteUrl(locale, "/portfolio") },
            { label: categoryName },
          ]} />
        </div>
      </>}
      <Suspense fallback={<div className="container-x py-24 text-center text-foreground-secondary">در حال بارگذاری…</div>}>
        <PortfolioPageView locale={locale} content={PREVIEW_CONTENT} discipline={category ?? searchParams.get("discipline") ?? undefined} previewOnly />
      </Suspense>
    </>
  );
}

function PortfolioDetailPreview() {
  const { slug = "" } = useParams();
  const work = PREVIEW_CONTENT.portfolios.find((item) => item.slug === slug && isStudioPortfolio(item) && isPublishedPortfolio(item));
  return work
    ? (
      <Suspense fallback={<div className="container-x py-24 text-center text-foreground-secondary">در حال بارگذاری…</div>}>
        <PortfolioDetailView locale="fa" slug={slug} content={PREVIEW_CONTENT} work={work} />
      </Suspense>
    )
    : <NotFoundView />;
}

function AcademyPreview() {
  const [searchParams] = useSearchParams();
  const { category } = useParams();
  const locale: Locale = "fa";
  const categoryEntry = category ? PREVIEW_CONTENT.categories.find((entry) => entry.slug === category) : null;
  if (category && !categoryEntry) return <NotFoundView />;
  const categoryName = categoryEntry?.name[locale] || categoryEntry?.name.fa || "";
  const categoryDescription = categoryEntry?.description?.[locale] || categoryEntry?.description?.fa || "";
  const categoryHref = categoryEntry ? siteUrl(locale, categoryPath("academy", categoryEntry.slug)) : "";
  const crumbs = [
    { label: dictionaries[locale].nav.home, path: "/" },
    { label: dictionaries[locale].nav.education, path: "/academy" },
    { label: categoryName },
  ];
  const model = createAcademyPageModel({
    locale,
    site: PREVIEW_CONTENT,
    category: category ?? searchParams.get("category") ?? undefined,
    reservations: [],
    session: null,
  });
  return (
    <>
      {categoryEntry && <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd(crumbs, locale)) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org", "@type": "CollectionPage", name: categoryName,
          description: categoryDescription, url: absoluteUrl(categoryHref),
        }) }} />
        <div className="container-x pt-[calc(var(--header-h-compact)+1rem)]">
          <Breadcrumb locale={locale} items={[
            { label: dictionaries[locale].nav.home, href: siteUrl(locale, "/") },
            { label: dictionaries[locale].nav.education, href: siteUrl(locale, "/academy") },
            { label: categoryName },
          ]} />
        </div>
      </>}
      <Suspense fallback={<div className="container-x py-24 text-center text-foreground-secondary">در حال بارگذاری…</div>}>
        <AcademyPageView model={model} previewOnly />
      </Suspense>
    </>
  );
}

function AcademyDetailPreview() {
  const { slug = "" } = useParams();
  const raw = publicEducationItems(PREVIEW_CONTENT.education).find((item) => item.slug === slug);
  if (!raw) return <NotFoundView />;
  const model = createAcademyDetailModel({
    locale: "fa",
    site: PREVIEW_CONTENT,
    raw,
    reservations: [],
    session: null,
  });
  return (
    <Suspense fallback={<div className="container-x py-24 text-center text-foreground-secondary">در حال بارگذاری…</div>}>
      <AcademyDetailView model={model} previewOnly />
    </Suspense>
  );
}

function AcademyLivePreview() {
  const { slug = "" } = useParams();
  const item = publicEducationItems(PREVIEW_CONTENT.education).find((entry) => entry.slug === slug);
  if (!item || (item.type !== "webinar" && item.type !== "workshop")) return <NotFoundView />;
  const model = createAcademyLiveModel({ locale: "fa", item, reservations: [], session: null });
  return (
    <Suspense fallback={<div className="container-x py-24 text-center text-foreground-secondary">در حال بارگذاری…</div>}>
      <AcademyLivePreviewView model={model} />
    </Suspense>
  );
}

function RootPreview() {
  // Next rewrites `/` internally to the Persian portfolio while keeping the
  // browser URL at `/`; only legacy filter queries get an HTTP redirect.
  return <PortfolioPreview locale="fa" />;
}

function AdminRootPreview() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate("/admin/fa", { replace: true });
  }, [navigate]);
  return <AdminPreviewNotice />;
}

function StagingAuthPage({ mode }: { mode: "login" | "signup" }) {
  const dict = dictionaries.fa.nav;
  const image = mode === "login"
    ? PREVIEW_CONTENT.portfolios[5]?.cover ?? "/images/hero/hero-main.jpg"
    : PREVIEW_CONTENT.portfolios[2]?.cover ?? "/images/hero/hero-main.jpg";
  return (
    <Suspense fallback={<div className="container-x py-24 text-center">در حال بارگذاری…</div>}>
      {mode === "login"
        ? <LoginShell locale="fa" image={image} dict={{ login: dict.login, signup: dict.signup }} />
        : <SignupShell locale="fa" image={image} dict={{ login: dict.login, signup: dict.signup }} />}
    </Suspense>
  );
}

function StagingAdminLogin({ locale }: { locale: Locale }) {
  const params = useMemo(() => Promise.resolve({ locale }), [locale]);
  return (
    <Suspense fallback={<div className="min-h-dvh grid place-items-center">در حال بارگذاری…</div>}>
      <AdminLoginPage params={params} />
    </Suspense>
  );
}

function StagingAdminRoutes({ metadata, locale }: { metadata: ReturnType<typeof resolvePreviewMetadata>; locale: Locale }) {
  return (
    <AppProviders locale={locale}>
      <PreviewDocumentMetadata metadata={metadata} />
      <Routes>
        <Route path="/admin" element={<AdminRootPreview />} />
        <Route path="/admin/:locale/login" element={<StagingAdminLogin locale={locale} />} />
        <Route path="/admin/:locale" element={<Suspense fallback={<div className="min-h-dvh grid place-items-center">در حال بارگذاری…</div>}><AdminApp loginDisabled={false} /></Suspense>} />
        <Route path="/admin/:locale/*" element={<Suspense fallback={<div className="min-h-dvh grid place-items-center">در حال بارگذاری…</div>}><AdminApp loginDisabled={false} /></Suspense>} />
        <Route path="/admin/*" element={<AdminPreviewNotice />} />
      </Routes>
    </AppProviders>
  );
}

export function PreviewShell() {
  const location = useLocation();
  const metadata = resolvePreviewMetadata(location.pathname, PREVIEW_CONTENT);
  const footerCategories = previewFooterCategories("fa");
  const bar = activeBar(PREVIEW_CONTENT.banners);
  const footerBanner = activeBanners(PREVIEW_CONTENT.banners, { scope: "all" }, { limit: 20 })
    .filter((banner) => banner.placement === "footer")
    .slice(0, 1);
  if (STAGING_API_ENABLED && /^\/admin(?:\/|$)/.test(location.pathname)) {
    const adminLocale: Locale = location.pathname.match(/^\/admin\/en(?:\/|$)/) ? "en" : "fa";
    return <StagingAdminRoutes metadata={metadata} locale={adminLocale} />;
  }
  const previewOnly = !STAGING_API_ENABLED;
  return (
    <AppProviders locale="fa" previewOnly={previewOnly}>
      <PreviewDocumentMetadata metadata={metadata} />
      <EnrollProvider items={PREVIEW_CONTENT.education} locale="fa" previewOnly={previewOnly}>
      <LocaleChrome
        before={(
          <>
            <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[100] focus:rounded-md focus:bg-foreground focus:px-4 focus:py-2 focus:text-background">پرش به محتوا</a>
            {bar && <SiteBarGate banner={bar} locale="fa" />}
            <Header settings={PREVIEW_CONTENT.headerContent} />
          </>
        )}
        after={(
          <>
            {footerBanner.map((banner) => (
              <SiteBanner key={banner.id} banner={banner} locale="fa" surface="footer" />
            ))}
            <Footer
              settings={PREVIEW_CONTENT.footerContent}
              contact={PREVIEW_CONTENT.contact}
              portfolioCategories={footerCategories.portfolio}
              academyCategories={footerCategories.academy}
            />
          </>
        )}
      >
        <Routes>
          <Route path="/" element={<RootPreview />} />
          <Route path="/admin" element={<AdminRootPreview />} />
          <Route path="/admin/*" element={<AdminPreviewNotice />} />
          <Route path="/fa" element={<LegacyLocaleRedirect />} />
          <Route path="/en" element={<LegacyLocaleRedirect />} />
          <Route path="/fa/*" element={<LegacyLocaleRedirect />} />
          <Route path="/en/*" element={<LegacyLocaleRedirect />} />
          <Route path="/academy/category/:category" element={<AcademyPreview />} />
          <Route path="/start" element={<StartPageView locale="fa" />} />
          <Route path="/login" element={STAGING_API_ENABLED ? <StagingAuthPage mode="login" /> : <AuthPreviewNotice mode="login" />} />
          <Route path="/signup" element={STAGING_API_ENABLED ? <StagingAuthPage mode="signup" /> : <AuthPreviewNotice mode="signup" />} />
          <Route path="/academy" element={<AcademyPreview />} />
          <Route path="/academy/:slug/live" element={<AcademyLivePreview />} />
          <Route path="/academy/:slug/broadcast" element={<BroadcastPreviewNotice />} />
          <Route path="/academy/:slug" element={<AcademyDetailPreview />} />
          <Route path="/portfolio" element={<PortfolioPreview locale="fa" />} />
          <Route path="/portfolio/category/:category" element={<PortfolioPreview locale="fa" />} />
          <Route path="/portfolio/:slug" element={<PortfolioDetailPreview />} />
          <Route path="*" element={<LegacyOrNotice />} />
        </Routes>
      </LocaleChrome>
      <PagePopups banners={PREVIEW_CONTENT.banners} locale="fa" />
      <SocialBar contact={PREVIEW_CONTENT.contact} />
      <ScrollHint />
      </EnrollProvider>
    </AppProviders>
  );
}

function PreviewDocumentMetadata({ metadata }: { metadata: ReturnType<typeof resolvePreviewMetadata> }) {
  useEffect(() => {
    const origin = "https://rosieatelier.com";
    const canonicalUrl = new URL(metadata.canonicalPath, origin).href;
    const imageUrl = metadata.image ? new URL(metadata.image, origin).href : "";
    document.title = metadata.title;

    const setMeta = (selector: string, attribute: "name" | "property", key: string, value: string) => {
      let element = document.head.querySelector<HTMLMetaElement>(selector);
      if (!value) {
        element?.remove();
        return;
      }
      if (!element) {
        element = document.createElement("meta");
        document.head.append(element);
      }
      element.setAttribute(attribute, key);
      element.content = value;
    };
    const setLink = (rel: string, href: string) => {
      let element = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!element) {
        element = document.createElement("link");
        element.rel = rel;
        document.head.append(element);
      }
      element.href = href;
    };

    setMeta('meta[name="description"]', "name", "description", metadata.description);
    setMeta('meta[property="og:title"]', "property", "og:title", metadata.title);
    setMeta('meta[property="og:description"]', "property", "og:description", metadata.description);
    setMeta('meta[property="og:type"]', "property", "og:type", metadata.kind);
    setMeta('meta[property="og:url"]', "property", "og:url", canonicalUrl);
    setMeta('meta[property="og:image"]', "property", "og:image", imageUrl);
    setMeta('meta[property="og:image:alt"]', "property", "og:image:alt", metadata.title);
    setMeta('meta[name="twitter:card"]', "name", "twitter:card", imageUrl ? "summary_large_image" : "summary");
    setMeta('meta[name="twitter:title"]', "name", "twitter:title", metadata.title);
    setMeta('meta[name="twitter:description"]', "name", "twitter:description", metadata.description);
    setMeta('meta[name="twitter:image"]', "name", "twitter:image", imageUrl);
    setLink("canonical", canonicalUrl);
  }, [metadata.title, metadata.description, metadata.canonicalPath, metadata.image, metadata.kind]);
  return null;
}

function LegacyLocaleRedirect() {
  const location = useLocation();
  const target = legacyLocaleTarget(location.pathname);
  if (!target) return <NotFoundView />;
  return <Navigate to={{ pathname: target, search: location.search, hash: location.hash }} replace />;
}

function AdminPreviewNotice() {
  return (
    <section className="container-x px-5 py-16 sm:px-8 md:px-10">
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-surface p-7 text-center shadow-soft sm:p-10">
        <h1 className="font-display text-h3 text-foreground">پنل مدیریت در پیش‌نمایش فعال نیست</h1>
        <p className="mt-4 text-body-sm leading-7 text-foreground-secondary">
          ابزارهای مدیریت تا زمان تکمیل مهاجرت احراز هویت و APIها در این محیط اجرا نمی‌شوند. برای امنیت، اطلاعات ورود را در پیش‌نمایش وارد نکنید.
        </p>
        <Link to="/portfolio" className="mt-6 inline-flex rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white">
          بازگشت به پورتفولیو
        </Link>
      </div>
    </section>
  );
}

function BroadcastPreviewNotice() {
  const { slug = "" } = useParams();
  const item = publicEducationItems(PREVIEW_CONTENT.education).find((entry) => entry.slug === slug && (entry.type === "webinar" || entry.type === "workshop"));
  if (!item) return <NotFoundView />;
  return (
    <section className="container-x px-5 py-16 sm:px-8 md:px-10">
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-surface p-7 text-center shadow-soft sm:p-10">
        <h1 className="font-display text-h3 text-foreground">ابزار پخش زنده در پیش‌نمایش فعال نیست</h1>
        <p className="mt-4 text-body-sm leading-7 text-foreground-secondary">
          پنل پخش فقط در محیط اصلی و پس از بررسی دسترسی مدیر قابل استفاده است. در این پیش‌نمایش هیچ ابزار یا API پخشی اجرا نمی‌شود.
        </p>
        <Link to={`/academy/${encodeURIComponent(slug)}`} className="mt-6 inline-flex rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white">
          بازگشت به صفحهٔ رویداد
        </Link>
      </div>
    </section>
  );
}

function AuthPreviewNotice({ mode }: { mode: "login" | "signup" }) {
  const isLogin = mode === "login";
  return (
    <section className="container-x px-5 py-16 sm:px-8 md:px-10">
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-surface p-7 text-center shadow-soft sm:p-10">
        <h1 className="font-display text-h3 text-foreground">
          {isLogin ? "ورود در پیش‌نمایش فعال نیست" : "ثبت‌نام در پیش‌نمایش فعال نیست"}
        </h1>
        <p className="mt-4 text-body-sm leading-7 text-foreground-secondary">
          ورود و ثبت‌نام به سرویس حساب کاربری production وابسته است و در این محیط آزمایشی ارسال نمی‌شود. برای امنیت، اطلاعات حساب را در این پیش‌نمایش وارد نکنید.
        </p>
        <Link to="/academy" className="mt-6 inline-flex rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white">
          بازگشت به آکادمی
        </Link>
      </div>
    </section>
  );
}

function LegacyOrNotice() {
  const location = useLocation();
  const target = retiredPublicTarget(location.pathname);
  if (!target) return <MigrationNotice />;
  return <Navigate to={{ pathname: target, search: location.search, hash: location.hash }} replace />;
}

function MigrationNotice() {
  return (
    <section className="container-x px-5 py-16 sm:px-8 md:px-10">
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-surface p-7 shadow-soft sm:p-10">
        <p className="text-label font-medium text-accent">Rosie Atelier · Vite</p>
        <h1 className="mt-4 font-display text-3xl leading-tight sm:text-4xl">
          پیش‌نمایش فنی پوستهٔ مشترک
        </h1>
        <p className="mt-5 max-w-2xl text-body leading-8 text-foreground-secondary">
          صفحه‌های Start، Academy و Portfolio در این پیش‌نمایش از view مشترک با نسخهٔ اصلی استفاده می‌کنند؛ داده‌ها از projection محلیِ فقط‌خواندنی می‌آیند و APIهای تعاملی آکادمی هنوز به این پیش‌نمایش متصل نیستند. مسیرهای دیگر هنوز منتقل نشده‌اند و این محیط جایگزین production نیست.
        </p>
        <div className="mt-8 rounded-xl bg-background-secondary p-5 text-sm leading-7 text-foreground-secondary">
          <p>آدرس فعلی و همهٔ لینک‌های سایت اصلی دست‌نخورده‌اند.</p>
          <p className="mt-2">این محیط آزمایشی است و نباید به‌عنوان نسخهٔ قابل انتشار استفاده شود.</p>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <PreviewShell />
    </BrowserRouter>
  );
}
