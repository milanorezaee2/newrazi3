import { lazy, Suspense, useEffect } from "react";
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
import contentSnapshot from "virtual:portfolio-preview-content";
import type { SiteContent } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";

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
  return (
    <Suspense fallback={<div className="container-x py-24 text-center text-foreground-secondary">در حال بارگذاری…</div>}>
      <PortfolioPageView locale={locale} content={PREVIEW_CONTENT} discipline={category ?? searchParams.get("discipline") ?? undefined} previewOnly />
    </Suspense>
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
  if (category && !PREVIEW_CONTENT.categories.some((entry) => entry.slug === category)) return <NotFoundView />;
  const model = createAcademyPageModel({
    locale: "fa",
    site: PREVIEW_CONTENT,
    category: category ?? searchParams.get("category") ?? undefined,
    reservations: [],
    session: null,
  });
  return (
    <Suspense fallback={<div className="container-x py-24 text-center text-foreground-secondary">در حال بارگذاری…</div>}>
      <AcademyPageView model={model} previewOnly />
    </Suspense>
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
  if (!item) return <NotFoundView />;
  const model = createAcademyLiveModel({ locale: "fa", item, reservations: [], session: null });
  return (
    <Suspense fallback={<div className="container-x py-24 text-center text-foreground-secondary">در حال بارگذاری…</div>}>
      <AcademyLivePreviewView model={model} />
    </Suspense>
  );
}

function RootPreview() {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    navigate(`/portfolio${location.search}${location.hash}`, { replace: true });
  }, [location.hash, location.search, navigate]);
  return <PortfolioPreview locale="fa" />;
}

function AdminRootPreview() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate("/admin/fa", { replace: true });
  }, [navigate]);
  return <AdminPreviewNotice />;
}

export function PreviewShell() {
  const location = useLocation();
  const metadata = resolvePreviewMetadata(location.pathname, PREVIEW_CONTENT);
  const footerCategories = previewFooterCategories("fa");
  const bar = activeBar(PREVIEW_CONTENT.banners);
  const footerBanner = activeBanners(PREVIEW_CONTENT.banners, { scope: "all" }, { limit: 20 })
    .filter((banner) => banner.placement === "footer")
    .slice(0, 1);
  return (
    <AppProviders locale="fa" previewOnly>
      <PreviewDocumentMetadata metadata={metadata} />
      <EnrollProvider items={PREVIEW_CONTENT.education} locale="fa" previewOnly>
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
          <Route path="/login" element={<AuthPreviewNotice mode="login" />} />
          <Route path="/signup" element={<AuthPreviewNotice mode="signup" />} />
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
