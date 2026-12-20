"use client";

import {
  Activity,
  CheckCircle2,
  ChevronLeft,
  Globe,
  Layers,
  Mail,
  ShieldCheck,
  Tag,
  Users,
  AlertTriangle,
} from "lucide-react";
import type { SiteContent } from "@/lib/types";
import { bannerState } from "@/lib/banners";
import { cn } from "@/lib/utils";

type DashboardSection = "pages" | "banners" | "contact" | "seo";

export function OverviewDashboard({
  data,
  setSection,
}: {
  data: SiteContent;
  setSection: (section: DashboardSection) => void;
}) {
  const banners = data.banners ?? [];
  const liveBanners = banners.filter((banner) => bannerState(banner) === "published");
  const scheduledBanners = banners.filter((banner) => bannerState(banner) === "scheduled").length;
  const artists = data.artists ?? [];
  const approvedArtists = artists.filter((artist) => !artist.status || artist.status === "approved").length;
  const pendingArtists = artists.filter((artist) => artist.status === "pending").length;
  const categories = data.categories ?? [];
  const activeChannels = data.contact?.channels?.filter((channel) => channel.enabled).length ?? 0;
  const siteReady = liveBanners.length > 0 && pendingArtists === 0;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "صبح بخیر" : hour < 17 ? "ظهر بخیر" : "عصر بخیر";

  const shortcuts: {
    section: DashboardSection;
    icon: React.ReactNode;
    title: string;
    description: string;
    tone: string;
  }[] = [
    { section: "pages", icon: <Layers className="h-5 w-5" />, title: "مدیریت صفحه‌ها", description: "تنظیم نمایش صفحه‌های عمومی", tone: "bg-emerald-50 text-emerald-600" },
    { section: "banners", icon: <Tag className="h-5 w-5" />, title: "بنرها و اعلان‌ها", description: "ساخت و زمان‌بندی اعلان‌ها", tone: "bg-amber-50 text-amber-600" },
    { section: "contact", icon: <Mail className="h-5 w-5" />, title: "راه‌های ارتباطی", description: "شبکه‌های اجتماعی و اطلاعات تماس", tone: "bg-sky-50 text-sky-600" },
    { section: "seo", icon: <Globe className="h-5 w-5" />, title: "متادیتای SEO", description: "عنوان و توضیح صفحه‌ها", tone: "bg-violet-50 text-violet-600" },
  ];

  const stats = [
    { label: "بنرهای فعال", value: liveBanners.length, icon: <Tag className="h-4 w-4" /> },
    { label: "هنرمندان تأییدشده", value: approvedArtists, icon: <Users className="h-4 w-4" /> },
    { label: "دسته‌بندی‌ها", value: categories.length, icon: <Layers className="h-4 w-4" /> },
    { label: "راه‌های ارتباطی", value: activeChannels, icon: <Mail className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6" dir="rtl">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#141921] to-[#1e2d47] p-6 text-white shadow-lg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "24px 24px" }}
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                <Activity className="h-4 w-4 text-white" />
              </span>
              <span className="text-xs font-medium uppercase tracking-widest text-white/50">پنل مدیریت آتلیه رزی</span>
            </div>
            <h1 className="text-2xl font-bold leading-tight text-white">{greeting}! 👋</h1>
            <p className="mt-1 text-sm text-white/60">
              امروز {new Date().toLocaleDateString("fa-IR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </p>
          </div>
          <div className={cn(
            "flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium",
            siteReady ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300" : "border-amber-400/30 bg-amber-500/15 text-amber-300",
          )}>
            {siteReady ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            {siteReady ? "وضعیت: آماده" : "مواردی نیاز به بررسی دارند"}
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 sm:grid-cols-4">
          {stats.map(({ label, value, icon }) => (
            <div key={label} className="flex items-center gap-2.5">
              <span className="text-white/40">{icon}</span>
              <div>
                <p className="text-xl font-bold leading-none text-white tabular-nums">{value.toLocaleString("fa-IR")}</p>
                <p className="mt-0.5 text-[10px] text-white/40">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="admin-shortcuts-title">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 id="admin-shortcuts-title" className="text-base font-bold text-foreground">دسترسی سریع</h2>
            <p className="mt-0.5 text-xs text-muted">تنظیمات و ابزارهای فعال پنل</p>
          </div>
          <ShieldCheck className="h-5 w-5 text-muted/60" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {shortcuts.map((item) => (
            <button
              key={item.section}
              type="button"
              onClick={() => setSection(item.section)}
              className="group flex min-h-24 items-center gap-3 rounded-2xl border border-[#e3e8ef] bg-white p-4 text-start shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#d0d7e0] hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)]"
            >
              <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", item.tone)}>{item.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{item.title}</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-muted">{item.description}</span>
              </span>
              <ChevronLeft className="h-4 w-4 shrink-0 text-muted/40 transition-transform group-hover:-translate-x-0.5" />
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#e3e8ef] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">وضعیت اعلان‌ها</h2>
              <p className="mt-1 text-xs text-muted">خلاصهٔ انتشار و زمان‌بندی بنرها</p>
            </div>
            <Tag className="h-5 w-5 text-amber-500" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-emerald-50 p-4">
              <p className="text-2xl font-bold text-emerald-700 tabular-nums">{liveBanners.length.toLocaleString("fa-IR")}</p>
              <p className="mt-1 text-xs text-emerald-700/80">فعال در سایت</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-2xl font-bold text-amber-700 tabular-nums">{scheduledBanners.toLocaleString("fa-IR")}</p>
              <p className="mt-1 text-xs text-amber-700/80">در انتظار زمان‌بندی</p>
            </div>
          </div>
          <button type="button" onClick={() => setSection("banners")} className="mt-4 text-xs font-semibold text-accent hover:underline">مدیریت اعلان‌ها ←</button>
        </div>

        <div className="rounded-2xl border border-[#e3e8ef] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">وضعیت هنرمندان</h2>
              <p className="mt-1 text-xs text-muted">خلاصهٔ تأیید حساب‌های هنرمند</p>
            </div>
            <Users className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-emerald-50 p-4">
              <p className="text-2xl font-bold text-emerald-700 tabular-nums">{approvedArtists.toLocaleString("fa-IR")}</p>
              <p className="mt-1 text-xs text-emerald-700/80">تأییدشده</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-2xl font-bold text-amber-700 tabular-nums">{pendingArtists.toLocaleString("fa-IR")}</p>
              <p className="mt-1 text-xs text-amber-700/80">در انتظار بررسی</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-muted">فهرست هنرمندان و آثارشان در ساختار محتوای سایت حفظ شده است.</p>
        </div>
      </section>
    </div>
  );
}
