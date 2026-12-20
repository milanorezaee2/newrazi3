"use client";

import {
  BookOpen,
  GalleryHorizontalEnd,
  ShieldCheck,
  Layers,
  Tag,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  Users,
  Mic2,
  Radio,
  Film,
  Star,
  Activity,
  Zap,
  BarChart2,
  PanelLeftOpen,
  FileText,
  Globe,
} from "lucide-react";
import type { SiteContent } from "@/lib/types";
import { publicEducationItems } from "@/lib/academy/publication";
import { isPublishedPortfolio, isStudioPortfolio } from "@/lib/artist/portfolio";
import { effectiveLiveStatus } from "@/lib/academy-live";
import { cn } from "@/lib/utils";
import { bannerState } from "@/lib/banners";

type DashboardSection = "education" | "portfolios" | "pages" | "banners" | "seo";

export function OverviewDashboard({
  data,
  setSection,
}: {
  data: SiteContent;
  setSection: (section: DashboardSection) => void;
}) {
  /* ── محاسبات آکادمی ── */
  const education = data.education ?? [];
  const published = publicEducationItems(education);
  const totalCourses = education.filter((i) => i.type === "course").length;
  const totalWorkshops = education.filter((i) => i.type === "workshop").length;
  const totalWebinars = education.filter((i) => i.type === "webinar").length;
  const pubCourses = published.filter((i) => i.type === "course").length;
  const pubWorkshops = published.filter((i) => i.type === "workshop").length;
  const pubWebinars = published.filter((i) => i.type === "webinar").length;
  const liveNow = education.filter((i) => i.liveEvent && (effectiveLiveStatus(i.liveEvent) ?? i.liveEvent.status) === "live").length;
  const featuredEdu = published.filter((i) => i.featured).length;
  const pendingEdu = education.filter((i) => i.draftStatus === "pending_review").length;
  const freeEdu = published.filter((i) => !i.price || i.price.fa === 0).length;
  const totalVideos = education.reduce((s, i) => s + (i.videoFiles?.length ?? 0), 0);
  const eduPubRate = education.length > 0 ? Math.round((published.length / education.length) * 100) : 0;

  /* ── محاسبات پورتفولیو ── */
  const portfolios = data.portfolios ?? [];
  const studio = portfolios.filter(isStudioPortfolio);
  const livePortfolios = studio.filter(isPublishedPortfolio).length;
  const featuredPortfolios = studio.filter((p) => p.featured).length;
  const pendingPortfolios = studio.filter((p) => p.draftStatus === "pending_review").length;
  const projects = studio.filter((p) => p.isProject).length;
  const portoPubRate = studio.length > 0 ? Math.round((livePortfolios / studio.length) * 100) : 0;

  /* ── محاسبات بنر ── */
  const banners = data.banners ?? [];
  /* Live means «published now», including the schedule — not just `enabled`. */
  const liveBanners = banners.filter((b) => bannerState(b) === "published");
  const enabledBanners = liveBanners.length;
  const scheduledBanners = banners.filter((b) => bannerState(b) === "scheduled").length;
  const academyBanners = liveBanners.filter((b) => b.placement === "academy").length;

  /* ── محاسبات هنرمندان ── */
  const artists = data.artists ?? [];
  const approvedArtists = artists.filter((a) => !a.status || a.status === "approved").length;
  const pendingArtists = artists.filter((a) => a.status === "pending").length;
  const featuredArtists = artists.filter((a) => a.featured).length;

  /* ── محاسبات دسته‌بندی ── */
  const categories = data.categories ?? [];
  const testimonials = data.testimonials ?? [];

  /* ── هشدارها ── */
  const hints: { text: string; section?: DashboardSection }[] = [
    ...(published.length === 0 ? [{ text: "هیچ محتوای منتشرشده‌ای در آکادمی وجود ندارد.", section: "education" as const }] : []),
    ...(livePortfolios === 0 ? [{ text: "هیچ اثر منتشرشده‌ای در پورتفولیو وجود ندارد.", section: "portfolios" as const }] : []),
    ...(enabledBanners === 0 ? [{ text: "هیچ بنر فعالی تعریف نشده است.", section: "banners" as const }] : []),
    ...(!data.portfolioHero ? [{ text: "هیرو پورتفولیو از مقدار پیش‌فرض استفاده می‌کند." }] : []),
    ...(pendingEdu > 0 ? [{ text: `${pendingEdu} محتوای آکادمی منتظر تأیید است.`, section: "education" as const }] : []),
    ...(pendingPortfolios > 0 ? [{ text: `${pendingPortfolios} اثر پورتفولیو منتظر تأیید است.`, section: "portfolios" as const }] : []),
    ...(pendingArtists > 0 ? [{ text: `${pendingArtists} هنرمند در انتظار تأیید است.` }] : []),
  ];
  const allGood = hints.length === 0;

  /* ── ۴ کارت KPI اصلی ── */
  const kpiCards = [
    {
      key: "education" as const,
      icon: <BookOpen className="h-5 w-5" />,
      label: "آکادمی",
      value: published.length,
      unit: "منتشرشده",
      sub: `از ${education.length} آیتم کل`,
      rate: eduPubRate,
      color: "blue" as const,
      detail: `${pubCourses} دوره · ${pubWorkshops} ورکشاپ · ${pubWebinars} وبینار`,
    },
    {
      key: "portfolios" as const,
      icon: <GalleryHorizontalEnd className="h-5 w-5" />,
      label: "پورتفولیو",
      value: livePortfolios,
      unit: "منتشرشده",
      sub: `از ${studio.length} اثر ثبت‌شده`,
      rate: portoPubRate,
      color: "violet" as const,
      detail: `${featuredPortfolios} ویژه · ${projects} پروژه`,
    },
    {
      key: "education" as const,
      icon: <Users className="h-5 w-5" />,
      label: "هنرمندان",
      value: approvedArtists,
      unit: "تأییدشده",
      sub: `از ${artists.length} هنرمند`,
      rate: artists.length > 0 ? Math.round((approvedArtists / artists.length) * 100) : 0,
      color: "emerald" as const,
      detail: `${featuredArtists} ویژه · ${pendingArtists} در انتظار`,
    },
    {
      key: "banners" as const,
      icon: <Tag className="h-5 w-5" />,
      label: "بنرها",
      value: enabledBanners,
      unit: "فعال",
      sub: `از ${banners.length} بنر کل`,
      rate: banners.length > 0 ? Math.round((enabledBanners / banners.length) * 100) : 0,
      color: "amber" as const,
      detail: `${academyBanners} آکادمی · ${scheduledBanners} زمان‌بندی‌شده`,
    },
  ];

  const colorMap = {
    blue:    { bg: "bg-blue-50",    text: "text-blue-600",    ring: "ring-blue-100",    bar: "bg-blue-500",    badge: "bg-blue-100 text-blue-700" },
    violet:  { bg: "bg-violet-50",  text: "text-violet-600",  ring: "ring-violet-100",  bar: "bg-violet-500",  badge: "bg-violet-100 text-violet-700" },
    emerald: { bg: "bg-emerald-50", text: "text-emerald-600", ring: "ring-emerald-100", bar: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-700" },
    amber:   { bg: "bg-amber-50",   text: "text-amber-600",   ring: "ring-amber-100",   bar: "bg-amber-500",   badge: "bg-amber-100 text-amber-700" },
  };

  /* ── پیام‌های سلام بر اساس ساعت ── */
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "صبح بخیر" : hour < 17 ? "ظهر بخیر" : "عصر بخیر";

  return (
    <div className="space-y-6 max-w-6xl" dir="rtl">

      {/* ══════════════════════════════════════
          ۱. سربرگ خوشامدگویی
          ══════════════════════════════════════ */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#141921] to-[#1e2d47] p-6 text-white shadow-lg">
        {/* پترن زمینه */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "24px 24px" }} />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                <Activity className="h-4 w-4 text-white" />
              </span>
              <span className="text-xs font-medium text-white/50 uppercase tracking-widest">پنل مدیریت آتلیه رزی</span>
            </div>
            <h1 className="text-2xl font-bold leading-tight text-white">
              {greeting}! 👋
            </h1>
            <p className="mt-1 text-sm text-white/60">
              امروز {new Date().toLocaleDateString("fa-IR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {liveNow > 0 && (
              <button
                type="button"
                onClick={() => setSection("education")}
                className="flex items-center gap-2 rounded-xl bg-red-500/20 border border-red-400/30 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500/30 transition-colors"
              >
                <span className="flex h-2 w-2 rounded-full bg-red-400 animate-pulse" />
                {liveNow} رویداد زنده
              </button>
            )}
            <div className={cn(
              "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium border",
              allGood
                ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-300"
                : "bg-amber-500/15 border-amber-400/30 text-amber-300",
            )}>
              {allGood
                ? <><CheckCircle2 className="h-4 w-4" /> وضعیت: آماده</>
                : <><AlertTriangle className="h-4 w-4" /> {hints.length} مورد نیاز توجه</>
              }
            </div>
          </div>
        </div>

        {/* نوار آمار خلاصه */}
        <div className="relative mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 sm:grid-cols-4">
          {[
            { label: "کل محتوای آکادمی", value: education.length, icon: <BookOpen className="h-3.5 w-3.5" /> },
            { label: "آثار پورتفولیو", value: studio.length, icon: <GalleryHorizontalEnd className="h-3.5 w-3.5" /> },
            { label: "هنرمندان ثبت‌شده", value: artists.length, icon: <Users className="h-3.5 w-3.5" /> },
            { label: "دسته‌بندی‌ها", value: categories.length, icon: <Layers className="h-3.5 w-3.5" /> },
          ].map(({ label, value, icon }) => (
            <div key={label} className="flex items-center gap-2.5">
              <span className="text-white/40">{icon}</span>
              <div>
                <p className="text-xl font-bold leading-none text-white tabular-nums">{value.toLocaleString("fa-IR")}</p>
                <p className="mt-0.5 text-[10px] text-white/40">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════
          ۲. کارت‌های KPI اصلی
          ══════════════════════════════════════ */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card, i) => {
          const c = colorMap[card.color];
          return (
            <button
              key={i}
              type="button"
              onClick={() => setSection(card.key)}
              className="group relative overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white p-5 text-start shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-all duration-200 hover:border-[#d0d7e0] hover:shadow-[0_6px_20px_rgba(0,0,0,0.09)] hover:-translate-y-0.5"
            >
              {/* هدر */}
              <div className="mb-4 flex items-center justify-between">
                <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-4", c.bg, c.text, c.ring)}>
                  {card.icon}
                </div>
                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", c.badge)}>
                  {card.rate}٪
                </span>
              </div>

              {/* عدد اصلی */}
              <div className="flex items-baseline gap-1.5 mb-0.5">
                <span className="text-3xl font-bold leading-none tabular-nums text-foreground">
                  {card.value.toLocaleString("fa-IR")}
                </span>
                <span className="text-xs text-muted">{card.unit}</span>
              </div>
              <p className="text-xs font-semibold text-foreground-secondary mb-1">{card.label}</p>
              <p className="text-[11px] text-muted mb-3">{card.sub}</p>

              {/* نوار پیشرفت */}
              <div className="h-1 w-full overflow-hidden rounded-full bg-[#f0f4f8]">
                <div
                  className={cn("h-full rounded-full transition-all duration-700", c.bar)}
                  style={{ width: `${card.rate}%` }}
                />
              </div>

              {/* جزئیات */}
              <p className="mt-2 text-[10px] text-muted/70">{card.detail}</p>

              {/* CTA hover */}
              <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-accent opacity-0 transition-opacity group-hover:opacity-100">
                مشاهده و ویرایش <ChevronLeft className="h-3 w-3" />
              </div>
            </button>
          );
        })}
      </div>

      {/* ══════════════════════════════════════
          ۳. ردیف میانی: آمار آکادمی + وضعیت پورتفولیو
          ══════════════════════════════════════ */}
      <div className="grid gap-4 lg:grid-cols-3">

        {/* کارت آمار آکادمی تفصیلی (۲ ستون) */}
        <div
          className="lg:col-span-2 overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
        >
          <div className="flex items-center justify-between border-b border-[#e3e8ef] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <BarChart2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-[14px] font-semibold text-foreground">وضعیت آکادمی</h2>
                <p className="text-[11px] text-muted">تفکیک محتوا بر اساس نوع</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSection("education")}
              className="flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              مشاهده همه <ArrowLeft className="h-3 w-3" />
            </button>
          </div>

          {/* ردیف‌های نوع محتوا */}
          <div className="divide-y divide-[#f5f7fa]">
            {[
              {
                icon: <BookOpen className="h-4 w-4" />,
                label: "دوره آموزشی",
                total: totalCourses,
                pub: pubCourses,
                color: { bar: "bg-blue-500", bg: "bg-blue-50", text: "text-blue-700" },
                meta: `${totalVideos} ویدیو · ${freeEdu > 0 ? freeEdu + " رایگان" : ""}`,
              },
              {
                icon: <Mic2 className="h-4 w-4" />,
                label: "ورکشاپ",
                total: totalWorkshops,
                pub: pubWorkshops,
                color: { bar: "bg-emerald-500", bg: "bg-emerald-50", text: "text-emerald-700" },
                meta: "آنلاین و حضوری",
              },
              {
                icon: <Radio className="h-4 w-4" />,
                label: "وبینار زنده",
                total: totalWebinars,
                pub: pubWebinars,
                color: { bar: "bg-rose-500", bg: "bg-rose-50", text: "text-rose-700" },
                meta: liveNow > 0 ? `🔴 ${liveNow} الان زنده` : "پخش زنده",
              },
            ].map(({ icon, label, total, pub, color, meta }) => {
              const pct = total > 0 ? Math.round((pub / total) * 100) : 0;
              return (
                <div key={label} className="flex items-center gap-4 px-5 py-4">
                  <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", color.bg, color.text)}>
                    {icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm font-semibold text-foreground">{label}</span>
                      <div className="flex items-center gap-2 text-xs text-muted">
                        <span className="tabular-nums">{pub.toLocaleString("fa-IR")}/{total.toLocaleString("fa-IR")}</span>
                        <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-bold", color.bg, color.text)}>
                          {pct}٪
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f0f4f8]">
                      <div className={cn("h-full rounded-full", color.bar)} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-[10px] text-muted/70">{meta}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ردیف پاینی: ویژگی‌های خلاصه */}
          <div className="grid grid-cols-3 divide-x divide-[#f0f4f8] border-t border-[#f0f4f8]">
            {[
              { icon: <Star className="h-3.5 w-3.5" />, label: "محتوای ویژه", value: featuredEdu },
              { icon: <Zap className="h-3.5 w-3.5" />, label: "رایگان", value: freeEdu },
              { icon: <Film className="h-3.5 w-3.5" />, label: "ویدیو آپلود", value: totalVideos },
            ].map(({ icon, label, value }) => (
              <div key={label} className="flex flex-col items-center justify-center gap-0.5 py-3.5 text-center">
                <span className="text-muted">{icon}</span>
                <span className="text-base font-bold text-foreground tabular-nums">{value.toLocaleString("fa-IR")}</span>
                <span className="text-[10px] text-muted">{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* کارت وضعیت پورتفولیو */}
        <div className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-[#e3e8ef] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                <GalleryHorizontalEnd className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-[14px] font-semibold text-foreground">پورتفولیو</h2>
                <p className="text-[11px] text-muted">وضعیت آثار</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSection("portfolios")}
              className="flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              مشاهده <ArrowLeft className="h-3 w-3" />
            </button>
          </div>

          {/* گیج دایره‌ای */}
          <div className="flex flex-col items-center justify-center px-5 py-6">
            <div className="relative flex h-28 w-28 items-center justify-center">
              <svg className="absolute inset-0 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="#f0f4f8" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="15.9" fill="none"
                  stroke="#8b5cf6" strokeWidth="3"
                  strokeDasharray={`${portoPubRate} ${100 - portoPubRate}`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="text-center">
                <p className="text-2xl font-bold text-foreground tabular-nums">{portoPubRate}٪</p>
                <p className="text-[10px] text-muted">منتشر</p>
              </div>
            </div>
            <div className="mt-4 w-full space-y-2.5">
              {[
                { label: "منتشرشده", value: livePortfolios, color: "bg-violet-500" },
                { label: "در انتظار تأیید", value: pendingPortfolios, color: "bg-amber-400" },
                { label: "در حال پیش‌نویس", value: studio.length - livePortfolios - pendingPortfolios, color: "bg-[#e3e8ef]" },
              ].map(({ label, value, color }) => (
                <div key={label} className="flex items-center gap-2 text-xs">
                  <span className={cn("h-2 w-2 shrink-0 rounded-full", color)} />
                  <span className="flex-1 text-muted">{label}</span>
                  <span className="font-semibold text-foreground tabular-nums">{value.toLocaleString("fa-IR")}</span>
                </div>
              ))}
            </div>
          </div>

          {/* آمار خلاصه پورتفولیو */}
          <div className="grid grid-cols-2 divide-x divide-[#f0f4f8] border-t border-[#f0f4f8]">
            {[
              { label: "اثر ویژه", value: featuredPortfolios, icon: <Star className="h-3.5 w-3.5" /> },
              { label: "پروژه", value: projects, icon: <FileText className="h-3.5 w-3.5" /> },
            ].map(({ label, value, icon }) => (
              <div key={label} className="flex flex-col items-center justify-center gap-0.5 py-3.5 text-center">
                <span className="text-muted">{icon}</span>
                <span className="text-base font-bold text-foreground tabular-nums">{value.toLocaleString("fa-IR")}</span>
                <span className="text-[10px] text-muted">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════
          ۴. ردیف پایین: دسترسی سریع + چک‌لیست وضعیت + هنرمندان
          ══════════════════════════════════════ */}
      <div className="grid gap-4 lg:grid-cols-3">

        {/* دسترسی‌های سریع */}
        <div className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="border-b border-[#e3e8ef] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f0f4f8] text-muted">
                <PanelLeftOpen className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-[14px] font-semibold text-foreground">دسترسی سریع</h2>
                <p className="text-[11px] text-muted">بخش‌های پرکاربرد</p>
              </div>
            </div>
          </div>
          <div className="divide-y divide-[#f5f7fa]">
            {[
              { key: "education" as const, icon: <BookOpen className="h-4 w-4" />, label: "مدیریت آکادمی", desc: "دوره‌ها، ورکشاپ‌ها و وبینارها", color: "bg-blue-50 text-blue-600" },
              { key: "portfolios" as const, icon: <GalleryHorizontalEnd className="h-4 w-4" />, label: "مدیریت پورتفولیو", desc: "آثار هنری و پروژه‌ها", color: "bg-violet-50 text-violet-600" },
              { key: "pages" as const, icon: <Layers className="h-4 w-4" />, label: "مدیریت صفحه‌ها", desc: "هیرو، متون و تنظیمات", color: "bg-emerald-50 text-emerald-600" },
              { key: "banners" as const, icon: <Tag className="h-4 w-4" />, label: "بنرها و اعلان‌ها", desc: "بنرهای تبلیغاتی", color: "bg-amber-50 text-amber-600" },
              { key: "seo" as const, icon: <Globe className="h-4 w-4" />, label: "متادیتای SEO", desc: "عنوان و توضیح صفحه‌ها", color: "bg-sky-50 text-sky-600" },
            ].map((item) => (
              <button
                key={item.key + item.label}
                type="button"
                onClick={() => setSection(item.key)}
                className="group flex w-full items-center gap-3 px-5 py-3.5 text-start transition-colors hover:bg-[#f9fafb]"
              >
                <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-110", item.color)}>
                  {item.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-foreground">{item.label}</p>
                  <p className="text-[11px] text-muted">{item.desc}</p>
                </div>
                <ChevronLeft className="h-4 w-4 shrink-0 text-muted/30 transition-transform group-hover:-translate-x-0.5" />
              </button>
            ))}
          </div>
        </div>

        {/* چک‌لیست وضعیت سایت */}
        <div className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="border-b border-[#e3e8ef] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className={cn(
                "flex h-8 w-8 items-center justify-center rounded-lg",
                allGood ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
              )}>
                {allGood ? <ShieldCheck className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
              </div>
              <div>
                <h2 className="text-[14px] font-semibold text-foreground">وضعیت سایت</h2>
                <p className="text-[11px] text-muted">
                  {allGood ? "همه‌چیز آماده است" : `${hints.length} مورد نیاز بررسی`}
                </p>
              </div>
            </div>
          </div>

          {allGood ? (
            <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50">
                <ShieldCheck className="h-7 w-7 text-emerald-500" />
              </div>
              <p className="text-sm font-semibold text-foreground">سایت در وضعیت مطلوب</p>
              <p className="mt-1.5 max-w-[180px] text-xs leading-relaxed text-muted">
                محتوا منتشر شده، بنرها فعال‌اند و هنرمندان تأیید شده‌اند.
              </p>
              <div className="mt-4 flex flex-col gap-2 w-full">
                {[
                  { label: "دوره‌های منتشرشده", value: published.length, ok: published.length > 0 },
                  { label: "آثار پورتفولیو", value: livePortfolios, ok: livePortfolios > 0 },
                  { label: "بنرهای فعال", value: enabledBanners, ok: enabledBanners > 0 },
                  { label: "هنرمندان تأیید‌شده", value: approvedArtists, ok: approvedArtists > 0 },
                ].map(({ label, value, ok }) => (
                  <div key={label} className="flex items-center justify-between rounded-lg bg-[#f9fafb] px-3 py-2 text-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className={cn("h-3.5 w-3.5 shrink-0", ok ? "text-emerald-500" : "text-muted/30")} />
                      <span className="text-muted">{label}</span>
                    </div>
                    <span className="font-semibold text-foreground tabular-nums">{value.toLocaleString("fa-IR")}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#f5f7fa]">
              {hints.map((hint, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex items-start gap-3 px-5 py-3.5",
                    hint.section ? "cursor-pointer hover:bg-[#f9fafb] transition-colors" : ""
                  )}
                  onClick={() => hint.section && setSection(hint.section)}
                  role={hint.section ? "button" : undefined}
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <p className="flex-1 text-xs leading-relaxed text-foreground-secondary">{hint.text}</p>
                  {hint.section && <ChevronLeft className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted/40" />}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* کارت هنرمندان */}
        <div className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="border-b border-[#e3e8ef] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-[14px] font-semibold text-foreground">هنرمندان</h2>
                <p className="text-[11px] text-muted">وضعیت تأیید و فعالیت</p>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {/* نوار پیشرفت تأیید */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-muted">نرخ تأیید هنرمندان</span>
                <span className="font-bold text-foreground tabular-nums">
                  {artists.length > 0 ? Math.round((approvedArtists / artists.length) * 100) : 0}٪
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#f0f4f8]">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${artists.length > 0 ? Math.round((approvedArtists / artists.length) * 100) : 0}%` }}
                />
              </div>
            </div>

            {/* آمار هنرمندان */}
            <div className="space-y-2">
              {[
                { label: "تأییدشده", value: approvedArtists, dot: "bg-emerald-500" },
                { label: "در انتظار تأیید", value: pendingArtists, dot: pendingArtists > 0 ? "bg-amber-400" : "bg-[#e3e8ef]" },
                { label: "هنرمند ویژه", value: featuredArtists, dot: "bg-blue-400" },
              ].map(({ label, value, dot }) => (
                <div key={label} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2 w-2 rounded-full", dot)} />
                    <span className="text-muted">{label}</span>
                  </div>
                  <span className="font-semibold text-foreground tabular-nums">{value.toLocaleString("fa-IR")}</span>
                </div>
              ))}
            </div>

            {/* جداکننده */}
            <div className="border-t border-[#f0f4f8] pt-4 space-y-2">
              {[
                { label: "نقل‌قول هنرجویان", value: testimonials.length, icon: <Star className="h-3.5 w-3.5" /> },
                { label: "دسته‌بندی‌های محتوا", value: categories.length, icon: <Layers className="h-3.5 w-3.5" /> },
              ].map(({ label, value, icon }) => (
                <div key={label} className="flex items-center justify-between rounded-lg bg-[#f9fafb] px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 text-muted">
                    {icon}
                    <span>{label}</span>
                  </div>
                  <span className="font-semibold text-foreground tabular-nums">{value.toLocaleString("fa-IR")}</span>
                </div>
              ))}
            </div>
          </div>

          {/* فوتر: نرخ انتشار */}
          <div className="grid grid-cols-2 divide-x divide-[#f0f4f8] border-t border-[#f0f4f8]">
            <div className="flex flex-col items-center justify-center gap-0.5 py-3.5 text-center">
              <span className="text-base font-bold text-foreground tabular-nums">{eduPubRate}٪</span>
              <span className="text-[10px] text-muted">نرخ انتشار آکادمی</span>
            </div>
            <div className="flex flex-col items-center justify-center gap-0.5 py-3.5 text-center">
              <span className="text-base font-bold text-foreground tabular-nums">{portoPubRate}٪</span>
              <span className="text-[10px] text-muted">نرخ انتشار پورتفولیو</span>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
