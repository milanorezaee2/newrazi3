"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpLeft,
  BookOpen,
  ChevronLeft,
  FileText,
  Frame,
  GalleryHorizontalEnd,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  RotateCcw,
  Save,
  Search,
  Share2,
  X,
  Tag,
  CheckCircle2,
  AlertCircle,
  Clock,
  SlidersHorizontal,
  Layers,
  Users,
} from "lucide-react";
import { PortfoliosManager } from "@/components/admin/PortfoliosManager";
import { OverviewDashboard } from "@/components/admin/OverviewDashboard";
import { AcademyManager } from "@/components/admin/AcademyManager";
import { useAuth, useLocale } from "@/components/providers/AppProviders";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { SESSION_FETCH } from "@/lib/http";
import { mergeSeoEntries, SEO_ROUTE_DEFAULTS } from "@/lib/seo-pages";
import { withCsrf } from "@/lib/security/csrf-client";
import { supabaseConfigured } from "@/lib/supabase/client";
import { seedContent } from "@/lib/data/seed";
import { getAdminContent, resetAdminContent, saveAdminContent } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";
import type { SeoMeta, SiteContent } from "@/lib/types";
import { formatInvalidContentWriteMessage } from "@/lib/admin-content-issues";
import type { ContentRelationIssueSummary } from "@/lib/admin-content-issues";
import type { ProductFamilyReferenceCounts } from "@/lib/product-family-references";
import { PagesManager } from "@/components/admin/PagesManager";
import { BannersManager } from "@/components/admin/BannersManager";
import { SocialMediaManager } from "@/components/admin/SocialMediaManager";
import { MobileAdminNav } from "@/components/admin/MobileAdminNav";
import { IntakePanel } from "@/components/admin/IntakePanel";
import { UsersManager } from "@/components/admin/UsersManager";
import { HeaderManager } from "@/components/admin/HeaderManager";
import { FooterManager } from "@/components/admin/FooterManager";
import type { Localized } from "@/lib/i18n/types";

type Section =
  | "dashboard"
  | "intake"
  | "pages"
  | "portfolios"
  | "education"
  | "banners"
  | "contact"
  | "header"
  | "footer"
  | "seo"
  | "users";

const REDIRECT_GRACE_MS = 300;

class UnauthorizedError extends Error {
  constructor() {
    super("unauthorized");
    this.name = "UnauthorizedError";
  }
}

class ContentConflictError extends Error {
  constructor() {
    super("etag_conflict");
    this.name = "ContentConflictError";
  }
}

class ContentRelationsError extends Error {
  constructor(public readonly issues: ContentRelationIssueSummary[]) {
    super("invalid_relationships");
    this.name = "ContentRelationsError";
  }
}

class ProductFamilyInUseError extends Error {
  constructor(
    public readonly familyId: string,
    public readonly references: ProductFamilyReferenceCounts,
  ) {
    super("product_family_in_use");
    this.name = "ProductFamilyInUseError";
  }
}

function productFamilyDependencyMessage(error: ProductFamilyInUseError, data: SiteContent | null): string {
  const name = data?.productFamilies.find((family) => family.id === error.familyId)?.name.fa ?? error.familyId;
  const refs = error.references;
  const details = [
    refs.products ? `${refs.products.toLocaleString("fa-IR")} محصول` : "",
    refs.artistSignups ? `${refs.artistSignups.toLocaleString("fa-IR")} ثبت‌نام طراح` : "",
    refs.marketplaceAssets ? `${refs.marketplaceAssets.toLocaleString("fa-IR")} اثر مارکت‌پلیس` : "",
    refs.openUploads ? `${refs.openUploads.toLocaleString("fa-IR")} آپلود باز` : "",
  ].filter(Boolean).join("، ");
  return `حذف «${name}» انجام نشد؛ این خانواده هنوز در ${details || "محتوای دیگری"} استفاده می‌شود. وابستگی‌ها را به خانواده‌ای دیگر منتقل کنید و دوباره ذخیره کنید.`;
}

interface AdminContentResponse<T> {
  data: T;
  etag: string | null;
}

async function adminFetch<T>(init?: RequestInit): Promise<AdminContentResponse<T>> {
  if (supabaseConfigured) {
    const method = (init?.method ?? "GET").toUpperCase();

    if (method === "GET") {
      const result = await getAdminContent<T>();
      if (!result.ok) {
        if (result.code === "unauthorized") throw new UnauthorizedError();
        throw new Error(`admin/content → ${result.message ?? result.code}`);
      }
      return { data: result.data, etag: result.etag };
    }

    if (method === "PUT") {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      const expected = (headers["If-Match"] ?? headers["if-match"] ?? "").replace(/^W\//, "").replace(/"/g, "");
      let body: unknown;
      try {
        body = JSON.parse(String(init?.body ?? "{}"));
      } catch {
        throw new Error("admin/content → invalid_body");
      }
      const result = await saveAdminContent(body, expected || null);
      if (!result.ok) {
        if (result.code === "unauthorized") throw new UnauthorizedError();
        if (result.code === "conflict") throw new ContentConflictError();
        throw new Error(`admin/content → ${result.message ?? result.code}`);
      }
      return { data: result.data as T, etag: result.etag };
    }

    if (method === "DELETE") {
      // بازگشت به دادهٔ اولیه: نوشتن seed با etag فعلی سند
      const deleteHeaders = (init?.headers ?? {}) as Record<string, string>;
      const deleteEtag = (deleteHeaders["If-Match"] ?? deleteHeaders["if-match"] ?? "")
        .replace(/^W\//, "")
        .replace(/"/g, "");
      const result = await saveAdminContent(seedContent, deleteEtag || null);
      if (!result.ok) {
        if (result.code === "unauthorized") throw new UnauthorizedError();
        if (result.code === "conflict") throw new ContentConflictError();
        throw new Error(`admin/content → ${result.message ?? result.code}`);
      }
      return { data: { ok: true } as unknown as T, etag: result.etag };
    }

    throw new Error(`admin/content → unsupported_method ${method}`);
  }

  const r = await fetch("/api/admin/content", { ...SESSION_FETCH, ...withCsrf(init ?? {}) });
  if (r.status === 401) throw new UnauthorizedError();
  const payload = await r.json().catch(() => null) as (T & {
    error?: string;
    issues?: ContentRelationIssueSummary[];
    familyId?: string;
    references?: ProductFamilyReferenceCounts;
  }) | null;
  if (r.status === 409 && payload?.error === "etag_conflict") throw new ContentConflictError();
  if (r.status === 409 && payload?.error === "product_family_in_use" && payload.familyId && payload.references) {
    throw new ProductFamilyInUseError(payload.familyId, payload.references);
  }
  if (r.status === 422 && payload?.error === "invalid_relationships") {
    throw new ContentRelationsError(payload.issues ?? []);
  }
  if (!r.ok) throw new Error(`admin/content → ${r.status}`);
  const rawEtag = r.headers.get("ETag");
  return {
    data: payload as T,
    /*
     * A caching proxy in front of the panel may weaken the validator in
     * transit (`W/"…"`). The panel only ever speaks the bare strong hash —
     * it echoes that hash back inside If-Match on every save, so anything
     * left over from the wire form would make each save conflict.
     */
    etag: rawEtag?.replace(/^W\//, "").replace(/^"|"$/g, "") ?? null,
  };
}

/* ============================================================
   تعریف منوی کناری
   ============================================================ */
interface NavItem {
  id: Section;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  href?: string;
  description?: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "نمای کلی",
    items: [
      {
        id: "dashboard",
        label: "داشبورد",
        icon: <LayoutDashboard className="h-[18px] w-[18px]" />,
        description: "آمار و خلاصه کلی",
      },
    ],
  },
  {
    label: "ورودی‌ها",
    items: [
      {
        id: "intake",
        label: "ورودی‌ها",
        icon: <Inbox className="h-[18px] w-[18px]" />,
        description: "سایت، ورکشاپ و آکادمی — جدا از هم",
      },
    ],
  },
  {
    label: "مدیریت محتوا",
    items: [
      {
        id: "education",
        label: "آکادمی",
        icon: <BookOpen className="h-[18px] w-[18px]" />,
        description: "دوره‌ها و رویدادهای زنده",
      },
      {
        id: "portfolios",
        label: "پورتفولیو",
        icon: <GalleryHorizontalEnd className="h-[18px] w-[18px]" />,
        description: "آثار هنری و پروژه‌ها",
      },
      {
        id: "pages",
        label: "مدیریت صفحه‌ها",
        icon: <Layers className="h-[18px] w-[18px]" />,
        description: "صفحات عمومی سایت",
      },
      {
        id: "banners",
        label: "بنرها و اعلان‌ها",
        icon: <Tag className="h-[18px] w-[18px]" />,
        description: "بنرهای تبلیغاتی آکادمی",
      },
      {
        id: "contact",
        label: "Social Media",
        icon: <Share2 className="h-[18px] w-[18px]" />,
        description: "شبکه‌های اجتماعی و آیکون‌های گوشهٔ سایت",
      },
      {
        id: "header",
        label: "هدر",
        icon: <Frame className="h-[18px] w-[18px]" />,
        description: "لوگو و ناوبری بالای صفحات",
      },
      {
        id: "footer",
        label: "فوتر",
        icon: <FileText className="h-[18px] w-[18px]" />,
        description: "متن، ستون‌ها و پیوندهای پایین صفحات",
      },
    ],
  },
  {
    label: "تنظیمات",
    items: [
      {
        id: "seo",
        label: "متادیتای SEO",
        icon: <SlidersHorizontal className="h-[18px] w-[18px]" />,
        description: "عنوان و توضیح صفحه‌ها",
      },
      {
        id: "users",
        label: "کاربران",
        icon: <Users className="h-[18px] w-[18px]" />,
        description: "حساب‌های ثبت‌شده و نقش‌ها",
      },
    ],
  },
];

/* ============================================================
   پوسته اصلی پنل ادمین
   ============================================================ */
/**
 * `loginDisabled` comes from the server page. Reading the env flag here would
 * make the server and the client render different trees (the panel is a client
 * component), and React would discard the server HTML and rebuild the whole
 * panel on the client.
 */
export function AdminApp({ loginDisabled = false }: { loginDisabled?: boolean } = {}) {
  const { user, ready } = useAuth();
  const { locale } = useLocale();
  const router = useRouter();
  const [data, setData] = useState<SiteContent | null>(null);
  const dataRef = useRef<SiteContent | null>(null);
  const [contentEtag, setContentEtag] = useState<string | null>(null);
  const [persistedData, setPersistedData] = useState<SiteContent | null>(null);
  const savingRef = useRef(false);
  const [section, setSection] = useState<Section>("dashboard");
  /* Which intake list opens first; a notification can preselect it. */
  const [intakeStream, setIntakeStream] = useState<"site" | "workshop" | "academy">("workshop");
  const [status, setStatus] = useState<"idle" | "saving" | "ok" | "error">("idle");
  const [saveError, setSaveError] = useState<"conflict" | "error" | "relationships" | null>(null);
  const [relationErrorMessage, setRelationErrorMessage] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [loadError, setLoadError] = useState<"unauthorized" | "error" | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // PWA shortcuts can open a specific admin section via ?section=…
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("section");
    if (!requested || requested === "marketplace") return;
    const item = NAV_GROUPS.flatMap((group) => group.items).find((entry) => entry.id === requested);
    if (item) setSection(item.id);
    /* A push from the intake streams opens straight on the right list. */
    const stream = params.get("stream");
    if (stream === "site" || stream === "workshop" || stream === "academy") setIntakeStream(stream);
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoadError(null);
    try {
      const response = await adminFetch<SiteContent>({ signal });
      if (!response.etag) throw new Error("admin/content response missing ETag");
      dataRef.current = response.data;
      setData(response.data);
      setPersistedData(response.data);
      setContentEtag(response.etag);
      setDirty(false);
      setStatus("idle");
      setSaveError(null);
    } catch (e) {
      if (signal?.aborted) return;
      setLoadError(e instanceof UnauthorizedError ? "unauthorized" : "error");
    }
  }, []);

  useEffect(() => {
    if (!ready || user !== null || loadError === "unauthorized") return;
    const id = window.setTimeout(
      () => router.replace(`/admin/${locale}/login`),
      REDIRECT_GRACE_MS,
    );
    return () => window.clearTimeout(id);
  }, [ready, user, loadError, router, locale]);

  useEffect(() => {
    if (!ready || user?.role !== "admin") return;
    const ac = new AbortController();
    void load(ac.signal);
    return () => ac.abort();
  }, [ready, user, load]);

  const update = useCallback((patch: Partial<SiteContent>) => {
    const current = dataRef.current;
    if (!current) return;
    const next = { ...current, ...patch };
    dataRef.current = next;
    setData(next);
    setDirty(true);
  }, []);

  const save = async () => {
    if (savingRef.current) throw new Error("save_in_progress");
    const savedSnapshot = dataRef.current;
    if (!savedSnapshot) throw new Error("content_not_loaded");
    if (!contentEtag) {
      setStatus("error");
      setSaveError("error");
      throw new Error("missing_etag");
    }

    savingRef.current = true;
    setStatus("saving");
    setSaveError(null);
    setRelationErrorMessage(null);
    try {
      const response = await adminFetch<{ ok: true; data: SiteContent }>({
        method: "PUT",
        headers: {
          "content-type": "application/json",
          "If-Match": `"${contentEtag}"`,
        },
        body: JSON.stringify(savedSnapshot),
      });
      if (!response.etag) throw new Error("admin/content response missing ETag");
      setContentEtag(response.etag);
      setPersistedData(response.data.data);
      const hasNewChanges = dataRef.current !== savedSnapshot;
      setDirty(hasNewChanges);
      setStatus(hasNewChanges ? "idle" : "ok");
      router.refresh();
      if (!hasNewChanges) setTimeout(() => setStatus("idle"), 2500);
    } catch (e) {
      if (e instanceof UnauthorizedError) {
        setStatus("idle");
        setLoadError("unauthorized");
      } else if (e instanceof ContentConflictError) {
        setStatus("error");
        setSaveError("conflict");
      } else if (e instanceof ProductFamilyInUseError) {
        setStatus("error");
        setSaveError("relationships");
        setRelationErrorMessage(productFamilyDependencyMessage(e, dataRef.current));
      } else if (e instanceof ContentRelationsError) {
        setStatus("error");
        setSaveError("relationships");
        setRelationErrorMessage(formatInvalidContentWriteMessage(e.issues));
      } else {
        setStatus("error");
        setSaveError("error");
      }
      throw e;
    } finally {
      savingRef.current = false;
    }
  };

  const reset = async () => {
    if (!confirm("این کار فقط سند محتوای سایت (صفحه‌ها، کاتالوگ و تنظیمات محتوا) را به دادهٔ اولیه برمی‌گرداند. حساب‌های کاربری، سفارش‌ها، گفتگوها، رزروها و داده‌های جداگانهٔ مارکت‌پلیس پاک نمی‌شوند. ادامه می‌دهید؟"))
      return;
    if (!contentEtag) {
      setStatus("error");
      setSaveError("error");
      return;
    }
    setSaveError(null);
    setRelationErrorMessage(null);
    try {
      await adminFetch<{ ok: true }>({
        method: "DELETE",
        headers: { "If-Match": `"${contentEtag}"` },
      });
      const latest = await adminFetch<SiteContent>();
      if (!latest.etag) throw new Error("admin/content response missing ETag");
      dataRef.current = latest.data;
      setData(latest.data);
      setPersistedData(latest.data);
      setContentEtag(latest.etag);
      setDirty(false);
      setLoadError(null);
      setSaveError(null);
      setRelationErrorMessage(null);
      setStatus("idle");
      router.refresh();
    } catch (e) {
      if (e instanceof UnauthorizedError) setLoadError("unauthorized");
      else if (e instanceof ContentConflictError) {
        setStatus("error");
        setSaveError("conflict");
      } else if (e instanceof ProductFamilyInUseError) {
        setStatus("error");
        setSaveError("relationships");
        setRelationErrorMessage(productFamilyDependencyMessage(e, dataRef.current));
      } else if (e instanceof ContentRelationsError) {
        setStatus("error");
        setSaveError("relationships");
        setRelationErrorMessage(formatInvalidContentWriteMessage(e.issues));
      } else {
        setStatus("error");
        setSaveError("error");
      }
    }
  };

  if (user && user.role !== "admin") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f0f4f8] p-8">
        <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
            <AlertCircle className="h-7 w-7 text-red-500" />
          </div>
          <h2 className="mb-2 text-base font-semibold text-foreground">دسترسی مجاز نیست</h2>
          <p className="text-sm text-muted">این حساب کاربری دسترسی ادمین ندارد. با ایمیل admin@… وارد شوید.</p>
        </div>
      </div>
    );
  }

  const activeItem = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === section);
  const activeLabel = activeItem?.label ?? "داشبورد";
  const activeGroup = NAV_GROUPS.find((g) => g.items.some((i) => i.id === section))?.label ?? "";

  const userInitials = user?.name
    ? user.name.split(" ").map((w) => w[0]).slice(0, 2).join("")
    : "م";

  return (
    <div className="admin-shell flex min-h-screen bg-[#f0f4f8]" dir="rtl">
      {/* ── پوشش پس‌زمینه موبایل ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ══════════════════════════════════
          نوار کناری (Sidebar)
          ══════════════════════════════════ */}
      <aside
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-[260px] max-w-[85vw] flex-col",
          "bg-[#141921] pb-[env(safe-area-inset-bottom)] text-white",
          "shadow-[4px_0_24px_rgba(0,0,0,0.25)]",
          "transition-transform duration-300 ease-out",
          sidebarOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0",
        )}
      >
        {/* ── برند / لوگو ── */}
        <div className="flex items-center gap-3 border-b border-white/[0.07] px-5 py-[18px]">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-lg shadow-accent/40">
            <Frame className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold leading-tight text-white">آتلیه رزی</p>
            <p className="text-[11px] leading-tight text-white/40">پنل مدیریت</p>
          </div>
          <button
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/40 hover:bg-white/10 hover:text-white/80 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ── منوی ناوبری ── */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 no-scrollbar">
          {NAV_GROUPS.map((group, gi) => (
            <div key={group.label} className={cn("mb-1", gi > 0 && "mt-5")}>
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-white/25">
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = section === item.id;
                  if (item.href) {
                    return (
                      <li key={item.id}>
                        <a
                          href={item.href}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/55 transition-colors hover:bg-white/[0.07] hover:text-white/90"
                          onClick={() => setSidebarOpen(false)}
                        >
                          <span className="shrink-0 opacity-70">{item.icon}</span>
                          <span className="truncate">{item.label}</span>
                          <ArrowUpLeft className="mr-auto h-3 w-3 opacity-40" />
                        </a>
                      </li>
                    );
                  }
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => { setSection(item.id); setSidebarOpen(false); }}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all min-h-[42px]",
                          active
                            ? "bg-accent/[0.18] text-white font-medium"
                            : "text-white/55 hover:bg-white/[0.07] hover:text-white/90",
                        )}
                      >
                        <span className={cn(
                          "shrink-0 transition-colors",
                          active ? "text-accent" : "text-white/40",
                        )}>
                          {item.icon}
                        </span>
                        <div className="min-w-0 flex-1 text-right">
                          <span className="block truncate">{item.label}</span>
                          {item.description && !active && (
                            <span className="block truncate text-[10px] text-white/25 font-normal mt-0.5">
                              {item.description}
                            </span>
                          )}
                        </div>
                        {active && (
                          <span className="mr-auto h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                        )}
                        {item.badge && (
                          <span className="mr-auto rounded-full bg-amber-400/90 px-1.5 py-0.5 text-[9px] font-bold text-amber-900">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* ── جداکننده + دکمه‌های فوری ── */}
        <div className="border-t border-white/[0.07] px-3 py-3">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-white/35 transition-colors hover:bg-white/[0.06] hover:text-white/60"
          >
            <Monitor className="h-3.5 w-3.5" />
            مشاهده سایت
            <ArrowUpLeft className="mr-auto h-3 w-3" />
          </a>
        </div>

        {/* ── پاورقی کاربر ── */}
        <div className="border-t border-white/[0.07] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent/80 to-accent/40 text-xs font-semibold text-white shadow-sm">
              {userInitials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-white/90">{user?.name ?? "ادمین"}</p>
              <p className="truncate text-[11px] text-white/35">{user?.email ?? ""}</p>
            </div>
            {!loginDisabled && (
              <button
                onClick={() => router.push(`/admin/${locale}/login`)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/30 transition-colors hover:bg-white/10 hover:text-white/70"
                title="خروج از حساب"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* ══════════════════════════════════
          ناحیه محتوای اصلی
          ══════════════════════════════════ */}
      <div className="flex min-w-0 flex-1 flex-col lg:mr-[260px]">

        {/* ── نوار بالا (Topbar) ── */}
        <header className="sticky top-0 z-20 border-b border-[#e3e8ef] bg-white/95 backdrop-blur-md">
          <div className="flex min-h-[60px] items-center gap-3 px-4 pt-[env(safe-area-inset-top)] md:px-6">
            {/* دکمه همبرگر موبایل */}
            <button
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-foreground-secondary hover:bg-background-secondary lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="باز کردن منو"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* مسیرنما (Breadcrumb) */}
            <div className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden text-muted sm:inline text-xs">پنل مدیریت</span>
              <ChevronLeft className="hidden h-3 w-3 text-muted/50 sm:inline" />
              {activeGroup && (
                <>
                  <span className="hidden text-muted text-xs md:inline">{activeGroup}</span>
                  <ChevronLeft className="hidden h-3 w-3 text-muted/50 md:inline" />
                </>
              )}
              <span className="truncate text-sm font-semibold text-foreground">{activeLabel}</span>
            </div>

            {/* بخش راست: وضعیت + دکمه‌ها */}
            <div className="mr-auto flex items-center gap-2">

              {/* نشانگر وضعیت ذخیره */}
              {status === "ok" && (
                <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700 sm:flex">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  ذخیره شد
                </span>
              )}
              {status === "saving" && (
                <span className="hidden items-center gap-1.5 rounded-full bg-blue-50 border border-blue-100 px-3 py-1 text-xs font-medium text-blue-600 sm:flex">
                  <Clock className="h-3.5 w-3.5 animate-spin" />
                  در حال ذخیره…
                </span>
              )}
              {status === "error" && (
                <span className="hidden items-center gap-1.5 rounded-full bg-red-50 border border-red-100 px-3 py-1 text-xs font-medium text-red-600 sm:flex">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {saveError === "conflict" ? "تعارض نسخه" : saveError === "relationships" ? "خطای ارجاع" : "خطا در ذخیره"}
                </span>
              )}
              {dirty && status === "idle" && (
                <span className="hidden items-center gap-1.5 rounded-full bg-amber-50 border border-amber-100 px-3 py-1 text-xs font-medium text-amber-700 sm:flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  تغییرات ذخیره‌نشده
                </span>
              )}

              {/* جستجو */}
              <button
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e3e8ef] text-foreground-secondary hover:bg-background-secondary transition-colors"
                aria-label="جستجو"
              >
                <Search className="h-4 w-4" />
              </button>

              {/* بازنشانی */}
              <button
                onClick={reset}
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-[#e3e8ef] px-3 text-xs font-medium text-foreground-secondary hover:bg-background-secondary transition-colors md:flex"
                title="بازگرداندن به محتوای اولیه"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>بازنشانی</span>
              </button>

              {/* دکمه ذخیره */}
              <button
                onClick={() => { void save().catch(() => undefined); }}
                disabled={!dirty || status === "saving"}
                aria-label={status === "saving" ? "در حال ذخیره تغییرات" : "ذخیره تغییرات"}
                aria-busy={status === "saving"}
                className={cn(
                  "flex h-9 min-h-[44px] items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-all",
                  dirty && status !== "saving"
                    ? "bg-[#141921] text-white hover:bg-[#1e2635] shadow-sm shadow-black/10"
                    : "cursor-not-allowed bg-[#e3e8ef] text-[#9aa3b0]",
                )}
              >
                <Save className="h-3.5 w-3.5" />
                <span className="hidden xs:inline">
                  {status === "saving" ? "ذخیره…" : "ذخیره تغییرات"}
                </span>
              </button>
            </div>
          </div>

          {/* نوار پیشرفت ذخیره */}
          {status === "saving" && (
            <div className="h-0.5 w-full overflow-hidden bg-blue-50">
              <div className="h-full animate-[ra-progress_1.5s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-blue-400 to-transparent" />
            </div>
          )}
        </header>

        {/* ── بدنه اصلی ── */}
        <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">

          {/* بنر خطا */}
          {saveError && data && (
            <div
              role="alert"
              className="mb-6 overflow-hidden rounded-xl border border-red-100 bg-white shadow-sm"
            >
              <div className="flex items-start gap-3 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50">
                  <AlertCircle className="h-5 w-5 text-red-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    {saveError === "conflict"
                      ? "نسخهٔ محتوای سایت هم‌زمان تغییر کرده است"
                      : saveError === "relationships"
                        ? "ارجاع‌های بین محتواها معتبر نیستند"
                        : "وضعیت ذخیره‌سازی تأیید نشد"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {saveError === "conflict"
                      ? "پیش‌نویس فعلی شما حفظ شده و بازنویسی نشده است. بارگذاری نسخهٔ سرور، تغییرات محلی ذخیره‌نشده را جایگزین می‌کند."
                      : saveError === "relationships"
                        ? relationErrorMessage
                        : "برای اطمینان از وضعیت سرور، نسخهٔ فعلی را بارگذاری کنید؛ این کار پیش‌نویس محلی را جایگزین می‌کند."}
                  </p>
                </div>
                <button
                  type="button"
                  className="shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100"
                  onClick={() => {
                    if (dirty && !confirm("بارگذاری نسخهٔ سرور، تمام تغییرات ذخیره‌نشدهٔ این صفحه را جایگزین می‌کند. ادامه می‌دهید؟")) return;
                    void load();
                  }}
                >
                  بارگذاری سرور
                </button>
              </div>
            </div>
          )}

          {/* محتوا */}
          {loadError === "unauthorized" ? (
            <div className="flex min-h-[400px] flex-col items-center justify-center gap-4">
              <div className="rounded-2xl border border-[#e3e8ef] bg-white p-10 text-center shadow-sm">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50">
                  <AlertCircle className="h-7 w-7 text-amber-500" />
                </div>
                <h2 className="mb-1 text-base font-semibold text-foreground">نشست منقضی شد</h2>
                <p className="mb-5 text-sm text-muted">سرور ۴۰۱ برگرداند — نشست ادمین منقضی شده. دوباره وارد شوید.</p>
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                  <button
                    onClick={() => void load()}
                    className="rounded-lg border border-[#e3e8ef] px-4 py-2 text-sm font-medium text-foreground hover:bg-background-secondary"
                  >
                    تلاش مجدد
                  </button>
                  <Link
                    href={`/admin/${locale}/login`}
                    className="rounded-lg bg-[#141921] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e2635]"
                  >
                    ورود به حساب
                  </Link>
                </div>
              </div>
            </div>
          ) : loadError === "error" ? (
            <div className="flex min-h-[400px] flex-col items-center justify-center">
              <div className="rounded-2xl border border-[#e3e8ef] bg-white p-10 text-center shadow-sm">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
                  <AlertCircle className="h-7 w-7 text-red-500" />
                </div>
                <h2 className="mb-1 text-base font-semibold text-foreground">خطای ارتباط</h2>
                <p className="mb-5 text-sm text-muted">ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید.</p>
                <button
                  onClick={() => void load()}
                  className="rounded-lg bg-[#141921] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e2635]"
                >
                  تلاش مجدد
                </button>
              </div>
            </div>
          ) : !data ? (
            <AdminSkeleton />
          ) : (
            <div key={section} className="anim-fade-up">
              {section === "dashboard" && (
                <OverviewDashboard data={data} setSection={setSection} />
              )}
              {section === "intake" && <IntakePanel initialStream={intakeStream} />}
              {section === "pages" && (
                <PagesManager
                  data={data}
                  update={update}
                  save={save}
                  saveErrorMessage={saveError}
                  openAdminSection={setSection}
                />
              )}
              {section === "portfolios" && (
                <PortfoliosManager data={data} update={update} locale={locale} />
              )}
              {section === "education" && (
                <AcademyManager
                  data={data}
                  persistedData={persistedData}
                  update={update}
                  save={save}
                  locale={locale}
                  saveErrorMessage={
                    saveError === "conflict"
                      ? "تغییر هم‌زمان در سرور؛ پیش‌نویس شما حفظ شده است. مودال را ببندید و پیام پنل را بررسی کنید."
                      : saveError === "relationships"
                        ? relationErrorMessage
                        : saveError
                          ? "ذخیره تأیید نشد؛ پیش‌نویس حفظ شده است. مودال را ببندید و پیام پنل را بررسی کنید."
                          : null
                  }
                />
              )}
              {section === "banners" && (
                <BannersManager
                  banners={data.banners ?? []}
                  onChange={(banners) => update({ banners })}
                  locale={locale === "en" ? "en" : "fa"}
                  /* Publishing state is irrelevant here: the panel is where a
                     draft gets prepared, so every session is offered. */
                  events={(data.education ?? [])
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
                    }))}
                />
              )}
              {section === "contact" && (
                <SocialMediaManager
                  contact={data.contact}
                  onChange={(contact) => update({ contact })}
                />
              )}
              {section === "header" && <HeaderManager data={data} update={update} />}
              {section === "footer" && (
                <FooterManager
                  data={data}
                  update={update}
                  openAdminSection={(next) => setSection(next)}
                />
              )}
              {section === "seo" && (
                <SeoEditor seo={data.seo} onChange={(seo) => update({ seo })} />
              )}
              {section === "users" && <UsersManager currentUserId={user?.id} />}
            </div>
          )}
        </main>

        {/* ── ناوبری موبایل (PWA) ── */}
        <MobileAdminNav
          activeSection={section}
          onSelect={(id) => {
            setSection(id as Section);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onOpenMenu={() => setSidebarOpen(true)}
          dirty={dirty}
          saving={status === "saving"}
          onSave={() => { void save().catch(() => undefined); }}
        />
      </div>
    </div>
  );
}

/* ══════════════════════════════════
   اسکلتون بارگذاری
   ══════════════════════════════════ */
function AdminSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* کارت‌های آماری */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-white border border-[#e3e8ef]">
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-[#f0f4f8]" />
                <div className="h-3.5 w-20 rounded-full bg-[#f0f4f8]" />
              </div>
              <div className="h-6 w-12 rounded-full bg-[#f0f4f8]" />
            </div>
          </div>
        ))}
      </div>
      {/* بلوک محتوا */}
      <div className="rounded-2xl bg-white border border-[#e3e8ef] p-6 space-y-4">
        <div className="h-5 w-32 rounded-full bg-[#f0f4f8]" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-[#f0f4f8]" />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════
   ویرایشگر SEO
   ══════════════════════════════════ */
function SeoEditor({
  seo,
  onChange,
}: {
  seo: SeoMeta[];
  onChange: (s: SeoMeta[]) => void;
}) {
  const entries = mergeSeoEntries(seo);
  const set = (path: string, patch: Partial<SeoMeta>) =>
    onChange(entries.map((entry) => (entry.path === path ? { ...entry, ...patch } : entry)));
  const resetEntry = (path: string) => {
    const defaults = SEO_ROUTE_DEFAULTS.find((route) => route.path === path);
    if (defaults) set(path, { title: defaults.title, description: defaults.description });
  };

  return (
    <AdminCard
      icon={<SlidersHorizontal className="h-5 w-5" />}
      title="متادیتای SEO"
      desc="عنوان و توضیح دوزبانهٔ صفحه‌های عمومی فهرست‌شده؛ URLهای جزئیات از محتوای همان رکورد استفاده می‌کنند."
    >
      <ul className="space-y-4">
        {entries.map((entry) => {
          const route = SEO_ROUTE_DEFAULTS.find((candidate) => candidate.path === entry.path);
          return (
            <li key={entry.path} className="overflow-hidden rounded-xl border border-[#e3e8ef] bg-[#f9fafb]">
              <div className="flex items-center gap-2.5 border-b border-[#e3e8ef] bg-white px-4 py-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#f0f4f8]">
                  <FileText className="h-3.5 w-3.5 text-muted" />
                </div>
                <strong className="text-sm font-semibold text-foreground">{route?.label ?? "مسیر قدیمی"}</strong>
                <code className="rounded-md bg-[#f0f4f8] px-2 py-0.5 font-mono text-[11px] text-muted">{entry.path}</code>
                {route && (
                  <button
                    type="button"
                    onClick={() => resetEntry(entry.path)}
                    className="ms-auto flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    بازگردانی پیش‌فرض
                  </button>
                )}
              </div>
              <div className="p-4">
                {route ? (
                  <>
                    <LocalizedField
                      label="عنوان"
                      value={entry.title}
                      onChange={(value) => set(entry.path, { title: value })}
                    />
                    <LocalizedField
                      label="توضیحات"
                      value={entry.description}
                      onChange={(value) => set(entry.path, { description: value })}
                      textarea
                    />
                  </>
                ) : (
                  <p className="text-xs leading-relaxed text-muted">
                    این مسیر به ویرایشگر SEO فعلی وصل نیست؛ مقدار ذخیره‌شده حفظ می‌شود، اما قابل ویرایش نیست.
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </AdminCard>
  );
}

/* ══════════════════════════════════
   کامپوننت‌های پایه مشترک
   ══════════════════════════════════ */

/** کارت استاندارد پنل ادمین */
function AdminCard({
  icon,
  title,
  desc,
  action,
  children,
}: {
  icon?: React.ReactNode;
  title: string;
  desc?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <div className="flex items-center gap-3 border-b border-[#e3e8ef] px-5 py-4 md:px-6">
        {icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
            {icon}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
          {desc && <p className="mt-0.5 text-xs leading-relaxed text-muted">{desc}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="p-5 md:p-6">{children}</div>
    </section>
  );
}

/** فیلد دوزبانه */
function LocalizedField({
  label,
  value,
  onChange,
  textarea,
}: {
  label: string;
  value: Localized;
  onChange: (v: Localized) => void;
  textarea?: boolean;
}) {
  const C = textarea ? Textarea : Input;
  /* Persian only — English metadata stays in the document, just not editable. */
  return (
    <div className="mb-3">
      <Field label={label}>
        <C
          dir="rtl"
          value={value.fa}
          onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) =>
            onChange({ ...value, fa: e.target.value })
          }
        />
      </Field>
    </div>
  );
}
