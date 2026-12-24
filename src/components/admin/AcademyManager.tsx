"use client";

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  Activity,
  ArrowRight,
  BarChart2,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  Wallet,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  Film,
  GraduationCap,
  Info,
  Link as LinkIcon,
  MapPin,
  Mic2,
  MonitorPlay,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  TrendingUp,
  Upload,
  User,
  Users,
  Wifi,
  WifiOff,
  X,
  Quote,
  ChevronLeft,
  ChevronDown,
} from "lucide-react";
import Link from "next/link";
import { cn, href, t } from "@/lib/utils";
import { supabaseConfigured } from "@/lib/supabase/client";
import { loadReservations } from "@/lib/supabase/intake";
import { uploadVideoFile } from "@/lib/supabase/media";
import { cleanSlug, duplicateSlugs, slugFromTitle, uniqueSlug } from "@/lib/seo/urls";
import { MediaUploadControl } from "@/components/admin/MediaUploadControl";
import { TabRail, type TabRailItem } from "@/components/admin/TabRail";
import { JalaliDateInput } from "@/components/admin/JalaliDateInput";
import { effectiveLiveStatus, isFreePrice, safeExternalHttpsUrl } from "@/lib/academy-live";
import { isSavedEvent } from "@/lib/academy/broadcast-ready";
import { publicEducationItems } from "@/lib/academy/publication";
import { isPublicArtist } from "@/lib/artist/public-profile";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Input";
import { AcademyAnalytics } from "@/components/admin/AcademyAnalytics";
import { TestimonialsEditor } from "@/components/admin/TestimonialsEditor";
import type {
  AcademyReservation,
  Artist,
  Category,
  CourseVideoFile,
  DraftStatus,
  Difficulty,
  EducationItem,
  EducationType,
  LessonItem,
  LiveEventConfig,
  LiveEventStatus,
  SiteContent,
  WebinarStreamConfig,
} from "@/lib/types";
import type { Locale, Localized } from "@/lib/i18n/types";

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: "مقدماتی",
  intermediate: "متوسط",
  advanced: "پیشرفته",
};

const LIVE_STATUS_META: Record<LiveEventStatus, { label: string; color: string; dot: string }> = {
  scheduled: { label: "زمان‌بندی شده", color: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-400" },
  live: { label: "🔴 در حال پخش", color: "bg-red-50 text-red-700 border-red-200", dot: "bg-red-500 animate-pulse" },
  ended: { label: "پایان‌یافته", color: "bg-zinc-100 text-zinc-600 border-zinc-200", dot: "bg-zinc-400" },
  cancelled: { label: "لغوشده", color: "bg-red-50 text-red-400 border-red-100", dot: "bg-red-300" },
};

function eventStatusOf(live: LiveEventConfig, now = Date.now()): LiveEventStatus {
  return effectiveLiveStatus(live, now) ?? live.status;
}

const DRAFT_STATUS_META: Record<DraftStatus, { label: string; color: string }> = {
  draft: { label: "پیش‌نویس", color: "bg-zinc-100 text-zinc-600" },
  pending_review: { label: "در انتظار تأیید", color: "bg-amber-50 text-amber-700 border border-amber-200" },
  published: { label: "منتشر شده", color: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  rejected: { label: "رد شده", color: "bg-red-50 text-red-600 border border-red-200" },
};

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */

function makeId() {
  return `edu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeLessonId() {
  return `lesson-${crypto.randomUUID()}`;
}

/* The one slug rule, shared with the site's URLs. */
function makeSlug(title: Localized, taken: string[] = []) {
  return uniqueSlug(slugFromTitle(title), taken) || `item-${Date.now().toString(36)}`;
}

function fmtDate(iso: string) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit",
    }).format(new Date(iso));
  } catch { return iso; }
}

function fmtDuration(min: number) {
  if (!min) return "—";
  const h = Math.floor(min / 60), m = min % 60;
  if (h === 0) return `${m} دقیقه`;
  if (m === 0) return `${h} ساعت`;
  return `${h} ساعت ${m} دقیقه`;
}

function fmtBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/* ═══════════════════════════════════════════════════════════════
   SHARED UI COMPONENTS
   ═══════════════════════════════════════════════════════════════ */

function LocalizedField({
  label, value, onChange, textarea, required,
}: {
  label: string; value: Localized; onChange: (v: Localized) => void;
  textarea?: boolean; required?: boolean;
}) {
  const C = textarea ? Textarea : Input;
  /* Persian only: the panel is a Persian workspace. The stored English text is
     kept as-is — it is simply no longer editable here. */
  return (
    <div className="mb-3">
      <Field label={`${label}${required ? " *" : ""}`}>
        <C dir="rtl" value={value.fa} placeholder="فارسی…"
          onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) =>
            onChange({ ...value, fa: e.target.value })} />
      </Field>
    </div>
  );
}

/** Persian-only single-language field — used for webinar/workshop content. */
function FaField({
  label, value, onChange, textarea, required, placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  textarea?: boolean;
  required?: boolean;
  placeholder?: string;
}) {
  const C = textarea ? Textarea : Input;
  return (
    <div className="mb-3">
      <Field label={`${label}${required ? " *" : ""}`}>
        <C dir="rtl" value={value} placeholder={placeholder ?? "فارسی…"}
          onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) =>
            onChange(e.target.value)} />
      </Field>
    </div>
  );
}

/** Small image uploader with preview — returns public URL via /api/admin/upload. */
/**
 * OwnerPicker — who teaches this content.
 *
 * The box is «مدرس», and its teacher is «راضیه خیری‌پور»: shown, locked, and
 * true for every item by default.
 *
 * Another teacher only becomes possible through one tick — «مدرس دیگری است» —
 * which greys out her name and opens a single line to write the other name in.
 * Unticking it clears that line and hands the content back to her, so the box
 * can never end up without a teacher.
 */
function OwnerPicker({
  studioName,
  otherName,
  onOtherName,
}: {
  /** The studio's own teacher — the box's value unless another is named. */
  studioName: string;
  /** Another teacher, typed by name. Empty means the studio's teacher. */
  otherName: string;
  onOtherName: (name: string) => void;
}) {
  const [named, setNamed] = useState(() => otherName.trim().length > 0);

  return (
    <div className="rounded-lg border border-[#e9edf2] bg-white p-3">
      <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
        <User className="h-3.5 w-3.5 text-muted" /> مدرس
      </p>

      {/* Her name: the box itself, disabled the moment another teacher is named. */}
      <div
        className={cn(
          "flex items-center gap-2 rounded-md border px-2.5 py-2 text-[12.5px]",
          named
            ? "border-[#eef1f4] bg-[#f6f8fa] text-muted/60"
            : "border-[#d9e2d6] bg-[#f4f7f2] text-foreground",
        )}
      >
        <CheckCircle2 className={cn("h-3.5 w-3.5 shrink-0", named ? "text-muted/40" : "text-[#43603a]")} />
        <span className="truncate">{studioName}</span>
        {named && <span className="ms-auto shrink-0 text-[10.5px] text-muted">غیرفعال</span>}
      </div>

      {/* One tick, then one line. */}
      <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-[11.5px] text-foreground">
        <input
          type="checkbox"
          className="h-4 w-4 accent-accent"
          checked={named}
          aria-label="مدرس دیگری است"
          onChange={(event) => {
            setNamed(event.target.checked);
            if (!event.target.checked) onOtherName("");
          }}
        />
        <span className="font-medium">مدرس دیگری است</span>
      </label>

      {named && (
        <Input
          dir="rtl"
          value={otherName}
          placeholder="نام مدرس را بنویسید…"
          aria-label="نام مدرس"
          className="mt-2"
          autoFocus
          onChange={(event) => onOtherName(event.target.value)}
        />
      )}
    </div>
  );
}

/**
 * ScheduleFields — when the session runs, and how many people fit in it.
 *
 * This lives in the «اطلاعات» step: it is what the content *is*, not a
 * technical setting of the broadcast room, so it is asked once, next to the
 * title and the price, for every dated workshop or webinar.
 */
function ScheduleFields({
  live,
  onChange,
  publishedAt,
  onPublishedAtChange,
  registeredCount,
  accent,
}: {
  live: LiveEventConfig;
  onChange: (value: LiveEventConfig) => void;
  publishedAt: string;
  onPublishedAtChange: (value: string) => void;
  registeredCount: number;
  accent: "emerald" | "rose";
}) {
  const set = <K extends keyof LiveEventConfig>(key: K, value: LiveEventConfig[K]) =>
    onChange({ ...live, [key]: value });
  const pct = live.capacity > 0
    ? Math.min(100, Math.round((registeredCount / live.capacity) * 100))
    : 0;

  return (
    <div className="rounded-lg border border-[#e9edf2] bg-white p-3">
      <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
        <Calendar className="h-3.5 w-3.5 text-muted" /> زمان و ظرفیت
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="شروع — تاریخ شمسی">
          <JalaliDateInput
            withTime
            ariaLabel="شروع رویداد"
            value={live.startsAt}
            onChange={(iso) => set("startsAt", iso ?? "")}
          />
        </Field>
        <Field label="تاریخ انتشار در سایت">
          <JalaliDateInput
            ariaLabel="تاریخ انتشار در سایت"
            value={publishedAt || undefined}
            onChange={(iso) => onPublishedAtChange(iso ?? "")}
          />
        </Field>
      </div>

      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <Field label="مدت (دقیقه)">
          <Input
            type="number"
            min={1}
            value={live.durationMin || ""}
            onChange={(event) => set("durationMin", Number(event.target.value))}
          />
        </Field>
        <Field label="ظرفیت (۰ = نامحدود)">
          <Input
            type="number"
            min={0}
            value={live.capacity}
            onChange={(event) => set("capacity", Number(event.target.value))}
          />
        </Field>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <label className="flex h-8 cursor-pointer items-center gap-2 rounded-md border border-border bg-white px-2.5 text-[11.5px]">
          <input
            type="checkbox"
            className="h-4 w-4 accent-accent"
            checked={live.registrationOpen !== false}
            onChange={(event) => set("registrationOpen", event.target.checked)}
          />
          <span className="font-medium">ثبت‌نام باز</span>
        </label>
        <span className="text-[11px] text-muted">
          {registeredCount.toLocaleString("fa-IR")} نفر ثبت‌نام‌شده
          {live.capacity > 0 &&
            ` از ${live.capacity.toLocaleString("fa-IR")} (${pct.toLocaleString("fa-IR")}٪)`}
        </span>
        {live.capacity > 0 && (
          <span className="h-1.5 w-24 overflow-hidden rounded-full border border-border bg-white">
            <span
              className={cn(
                "block h-full rounded-full",
                pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-400" : accent === "rose" ? "bg-rose-500" : "bg-emerald-500",
              )}
              style={{ width: `${pct}%` }}
            />
          </span>
        )}
      </div>
    </div>
  );
}

function SectionBox({ title, icon, color = "blue", badge, collapsed, children }: {
  title: string; icon: React.ReactNode; color?: "blue" | "emerald" | "rose" | "purple";
  /** A short line shown even when the box is closed — what is inside it. */
  badge?: string;
  /** Closed by default: the setting exists but does not take screen space. */
  collapsed?: boolean;
  children: React.ReactNode;
}) {
  const colors = {
    blue:    { border: "border-blue-100",    bg: "bg-blue-50/60",    iconBg: "bg-blue-100 text-blue-600",    heading: "text-blue-900" },
    emerald: { border: "border-emerald-100", bg: "bg-emerald-50/60", iconBg: "bg-emerald-100 text-emerald-600", heading: "text-emerald-900" },
    rose:    { border: "border-rose-100",    bg: "bg-rose-50/60",    iconBg: "bg-rose-100 text-rose-600",    heading: "text-rose-900" },
    purple:  { border: "border-purple-100",  bg: "bg-purple-50/60",  iconBg: "bg-purple-100 text-purple-600",  heading: "text-purple-900" },
  };
  const c = colors[color];

  const header = (
    <>
      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm", c.iconBg)}>
        {icon}
      </span>
      <h4 className={cn("min-w-0 flex-1 text-[13px] font-semibold", c.heading)}>{title}</h4>
      {badge && <span className="shrink-0 truncate text-[10.5px] text-muted">{badge}</span>}
      {collapsed && <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted transition-transform group-open:rotate-180" />}
    </>
  );

  if (collapsed) {
    return (
      <details className={cn("group overflow-hidden rounded-xl border", c.border, c.bg)}>
        <summary className={cn("flex cursor-pointer items-center gap-2.5 border-b px-4 py-3 marker:content-none", c.border)}>
          {header}
        </summary>
        <div className="space-y-4 p-4">{children}</div>
      </details>
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-xl border", c.border, c.bg)}>
      <div className={cn("flex items-center gap-2.5 border-b px-4 py-3", c.border)}>{header}</div>
      <div className="space-y-4 p-4">{children}</div>
    </div>
  );
}

function LessonListEditor({ lessons, onChange }: { lessons: LessonItem[]; onChange: (lessons: LessonItem[]) => void }) {
  const update = (id: string, patch: Partial<LessonItem>) =>
    onChange(lessons.map((lesson) => lesson.id === id ? { ...lesson, ...patch } : lesson));

  return (
    <SectionBox title="فهرست درس‌های دوره" icon={<BookOpen className="h-4 w-4" />} color="blue">
      <p className="text-xs leading-6 text-muted">برای هر درس عنوان، مدت و امکان پیش‌نمایش را ثبت کنید؛ فایل هر درس را در بخش ویدیوها به آن متصل کنید.</p>
      {lessons.length === 0 && <p className="rounded-lg border border-dashed border-blue-200 bg-white/60 px-3 py-4 text-center text-xs text-muted">هنوز درسی تعریف نشده است. شمار درس‌ها از فهرست زیر محاسبه می‌شود.</p>}
      <div className="space-y-3">
        {lessons.map((lesson, index) => (
          <div key={lesson.id} className="rounded-lg border border-blue-100 bg-white/80 p-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-blue-800">درس {index + 1}</span>
              <button type="button" onClick={() => onChange(lessons.filter((entry) => entry.id !== lesson.id))} className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700"><Trash2 className="h-3.5 w-3.5" /> حذف درس</button>
            </div>
            <LocalizedField label="عنوان درس" value={lesson.title} onChange={(title) => update(lesson.id, { title })} required />
            <div className="flex flex-wrap items-center gap-4">
              <Field label="مدت درس (دقیقه)">
                <Input type="number" min={0} value={lesson.durationMin ?? 0} onChange={(e) => update(lesson.id, { durationMin: Math.max(0, Number(e.target.value) || 0) })} />
              </Field>
              <label className="mt-5 flex cursor-pointer items-center gap-2 text-xs text-foreground-secondary">
                <input type="checkbox" className="h-4 w-4 accent-accent" checked={!!lesson.free} onChange={(e) => update(lesson.id, { free: e.target.checked })} />
                درس پیش‌نمایش رایگان
              </label>
            </div>
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...lessons, { id: makeLessonId(), title: { fa: `درس ${lessons.length + 1}`, en: `Lesson ${lessons.length + 1}` }, durationMin: 0, free: false }])}>
        <Plus className="h-3.5 w-3.5 ml-1.5" /> افزودن درس
      </Button>
    </SectionBox>
  );
}

/* ═══════════════════════════════════════════════════════════════
   VIDEO UPLOAD PANEL (for Courses)
   ═══════════════════════════════════════════════════════════════ */

function VideoUploadPanel({
  videos,
  lessons,
  onChange,
}: {
  videos: CourseVideoFile[];
  lessons: LessonItem[];
  onChange: (v: CourseVideoFile[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadError(null);

    const newVideos: CourseVideoFile[] = [...videos];
    for (const file of Array.from(files)) {
      try {
        if (file.size > 500 * 1024 * 1024) throw new Error("file_too_large");
        if (!["video/mp4", "video/webm"].includes(file.type)) throw new Error("unsupported_video_type");

        if (supabaseConfigured) {
          const uploaded = await uploadVideoFile(file);
          if (!uploaded.ok || !uploaded.video) throw new Error(uploaded.error ?? "upload_failed");
          const baseNameSupabase = file.name.replace(/\.[^.]+$/, "");
          const freeLesson = lessons.find((lesson) => !newVideos.some((video) => video.lessonId === lesson.id));
          newVideos.push({
            ...uploaded.video,
            title: { fa: baseNameSupabase, en: baseNameSupabase },
            ...(freeLesson ? { lessonId: freeLesson.id } : {}),
            free: false,
            uploadedAt: new Date().toISOString(),
          });
          continue;
        }

        const sessionResponse = await fetch("/api/admin/academy/upload-video/session", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mime: file.type, sizeBytes: file.size }),
        });
        const session = await sessionResponse.json() as {
          ok: boolean; mode?: "direct" | "proxy"; id?: string; uploadUrl?: string; mime?: string; error?: string;
        };
        if (!sessionResponse.ok || !session.ok || !session.mode) {
          throw new Error(session.error ?? "upload_setup_failed");
        }

        let stored: { id: string; url: string; storageKey: string; mime: string; sizeBytes: number };
        if (session.mode === "direct") {
          if (!session.id || !session.uploadUrl) throw new Error("upload_setup_failed");
          const uploadResponse = await fetch(session.uploadUrl, {
            method: "PUT",
            credentials: "omit",
            headers: { "Content-Type": file.type },
            body: file,
          });
          if (!uploadResponse.ok) throw new Error("object_store_upload_failed");
          const completeResponse = await fetch("/api/admin/academy/upload-video/complete", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: session.id, mime: file.type, sizeBytes: file.size }),
          });
          const complete = await completeResponse.json() as { ok: boolean; video?: typeof stored; error?: string };
          if (!completeResponse.ok || !complete.ok || !complete.video) throw new Error(complete.error ?? "upload_verification_failed");
          stored = complete.video;
        } else {
          const form = new FormData();
          form.append("file", file);
          const uploadResponse = await fetch("/api/admin/academy/upload-video", {
            method: "POST",
            credentials: "include",
            body: form,
          });
          const result = await uploadResponse.json() as { ok: boolean } & Partial<typeof stored> & { error?: string };
          if (!uploadResponse.ok || !result.ok || !result.id || !result.url || !result.storageKey || !result.mime || !result.sizeBytes) {
            throw new Error(result.error ?? "upload_failed");
          }
          stored = result as typeof stored;
        }

        const baseName = file.name.replace(/\.[^.]+$/, "");
        const unlinkedLesson = lessons.find((lesson) => !newVideos.some((video) => video.lessonId === lesson.id));
        newVideos.push({
          ...stored,
          title: { fa: baseName, en: baseName },
          ...(unlinkedLesson ? { lessonId: unlinkedLesson.id } : {}),
          free: false,
          uploadedAt: new Date().toISOString(),
        });
      } catch (error) {
        const code = error instanceof Error ? error.message : "upload_failed";
        const message = code === "file_too_large"
          ? "حجم هر ویدیو حداکثر ۵۰۰ مگابایت است."
          : code === "content_length_required"
            ? "سرور پراکسی اندازه درخواست آپلود را اعلام نکرد؛ اتصال یا محدودیت پراکسی را بررسی کنید."
            : code === "unsupported_video_type"
            ? "فقط فایل MP4 یا WebM پشتیبانی می‌شود."
            : code === "object_store_upload_failed"
              ? "آپلود فضای ذخیره‌سازی کامل نشد؛ تنظیم CORS فضای S3-compatible را بررسی کنید."
              : `خطا در آپلود «${file.name}» (${code}).`;
        setUploadError(message);
      }
    }

    onChange(newVideos);
    if (inputRef.current) inputRef.current.value = "";
    setUploading(false);
  };

  const updateVideo = (id: string, patch: Partial<CourseVideoFile>) =>
    onChange(videos.map((v) => (v.id === id ? { ...v, ...patch } : v)));

  const removeVideo = (id: string) => onChange(videos.filter((v) => v.id !== id));

  const moveVideo = (id: string, dir: -1 | 1) => {
    const idx = videos.findIndex((v) => v.id === id);
    if (idx < 0) return;
    const next = [...videos];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target]!, next[idx]!];
    onChange(next);
  };

  return (
    <SectionBox title="فیلم‌های آموزشی دوره" icon={<Film className="h-4 w-4" />} color="purple">
      <p className="rounded-lg border border-purple-200 bg-white/70 px-3 py-2 text-xs leading-6 text-purple-900">
        ویدیوها خارج از پوشه عمومی ذخیره می‌شوند و به‌صورت پیش‌فرض خصوصی‌اند. ویدیوهای دوره‌های پولی فقط پس از تأیید دسترسی پخش می‌شوند؛ برای پیش‌نمایش رایگان، گزینه «رایگان» را فعال کنید.
        {lessons.length === 0 && " ابتدا در بخش فهرست درس‌ها، درس‌ها را تعریف کنید؛ اتصال فایل به درس از فهرست هر ویدیو انجام می‌شود."}
      </p>
      {/* Drop zone */}
      <div
        className={cn(
          "relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer",
          uploading
            ? "border-accent bg-accent/5 pointer-events-none"
            : "border-border hover:border-accent/60 hover:bg-accent/5"
        )}
        onClick={() => !uploading && inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="video/mp4,video/webm"
          className="sr-only"
          onChange={(e) => handleFiles(e.target.files)}
        />
        {uploading ? (
          <>
            <div className="h-10 w-10 rounded-full border-2 border-accent border-t-transparent animate-spin" />
            <p className="text-sm text-accent font-medium">در حال آپلود…</p>
          </>
        ) : (
          <>
            <Upload className="h-8 w-8 text-muted" />
            <div>
              <p className="text-sm font-semibold text-foreground">فایل ویدیو را اینجا بکشید یا کلیک کنید</p>
              <p className="text-xs text-muted mt-1">MP4 (پیشنهادی، H.264) یا WebM — حداکثر ۵۰۰ مگابایت هر فایل</p>
            </div>
            <Button variant="outline" size="sm" className="pointer-events-none">
              <Upload className="h-3.5 w-3.5 ml-1.5" />
              انتخاب فایل ویدیو
            </Button>
          </>
        )}
      </div>

      {uploadError && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <X className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          {uploadError}
        </div>
      )}

      {/* Video list */}
      {videos.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted uppercase tracking-wide">
            {videos.length} فیلم آپلود شده
          </p>
          {videos.map((v, idx) => (
            <div
              key={v.id}
              className="flex items-center gap-3 rounded-lg border border-border bg-white p-3"
            >
              {/* Drag handles */}
              <div className="flex flex-col gap-0.5 shrink-0">
                <button
                  onClick={() => moveVideo(v.id, -1)}
                  disabled={idx === 0}
                  className="text-muted hover:text-foreground disabled:opacity-30"
                >
                  <svg className="h-3 w-3" viewBox="0 0 12 8" fill="currentColor">
                    <path d="M6 0L12 8H0z" />
                  </svg>
                </button>
                <button
                  onClick={() => moveVideo(v.id, 1)}
                  disabled={idx === videos.length - 1}
                  className="text-muted hover:text-foreground disabled:opacity-30"
                >
                  <svg className="h-3 w-3" viewBox="0 0 12 8" fill="currentColor">
                    <path d="M6 8L0 0H12z" />
                  </svg>
                </button>
              </div>

              {/* Index */}
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-purple-100 text-[10px] font-bold text-purple-700">
                {idx + 1}
              </span>

              {/* Title (editable) */}
              <div className="flex-1 min-w-0">
                {editingTitle === v.id ? (
                  <div className="flex gap-2">
                    <input
                      autoFocus
                      className="flex-1 rounded border border-border px-2 py-1 text-xs"
                      defaultValue={v.title.fa}
                      onBlur={(e) => {
                        updateVideo(v.id, { title: { ...v.title, fa: e.target.value } });
                        setEditingTitle(null);
                      }}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") (e.target as HTMLInputElement).blur(); }}
                    />
                  </div>
                ) : (
                  <button
                    className="text-left text-xs font-medium text-foreground hover:text-accent truncate block w-full"
                    onClick={() => setEditingTitle(v.id)}
                  >
                    {v.title.fa || "بدون عنوان"}
                  </button>
                )}
                <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted">
                  {v.sizeBytes && <span>{fmtBytes(v.sizeBytes)}</span>}
                  {v.durationSec && <span>· {fmtDuration(Math.round(v.durationSec / 60))}</span>}
                </div>
              </div>

              {/* Link the video to its place in the course curriculum. */}
              <select
                aria-label="درس مرتبط با ویدیو"
                value={v.lessonId ?? ""}
                onChange={(e) => updateVideo(v.id, { lessonId: e.target.value || undefined })}
                className="max-w-36 rounded-md border border-border bg-white px-2 py-1 text-[10px] text-foreground"
              >
                <option value="">بدون اتصال به درس</option>
                {lessons.map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.title.fa || lesson.title.en}</option>)}
              </select>

              {/* Free toggle */}
              <label className="flex items-center gap-1.5 text-[10px] text-muted cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-accent"
                  checked={!!v.free}
                  onChange={(e) => updateVideo(v.id, { free: e.target.checked })}
                />
                رایگان
              </label>

              {/* View + Delete */}
              <a
                href={v.url}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-muted hover:text-foreground"
                title="مشاهده"
              >
                <Eye className="h-4 w-4" />
              </a>
              <button
                onClick={() => removeVideo(v.id)}
                className="shrink-0 text-muted hover:text-red-600"
                title="حذف"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </SectionBox>
  );
}

/* ═══════════════════════════════════════════════════════════════
   WORKSHOP CONFIG (online + offline)
   ═══════════════════════════════════════════════════════════════ */

function WorkshopEventSection({
  live, onChange, slug, saved,
}: {
  live: LiveEventConfig;
  onChange: (v: LiveEventConfig) => void;
  slug: string;
  saved: boolean;
}) {
  const set = <K extends keyof LiveEventConfig>(k: K, v: LiveEventConfig[K]) =>
    onChange({ ...live, [k]: v });

  const safeMeetLink = safeExternalHttpsUrl(live.meetLink)?.href ?? null;
  const stream = live.webinarStream ?? {
    source: "camera" as const,
    chatEnabled: true,
    qaEnabled: true,
  };
  const setStream = <K extends keyof WebinarStreamConfig>(k: K, v: WebinarStreamConfig[K]) =>
    set("webinarStream", { ...stream, [k]: v });
  const displayStatus = eventStatusOf(live);

  const unavailable = displayStatus === "ended" || displayStatus === "cancelled";
  const broadcastReady = saved && live.isOnline && stream.source === "camera" && !unavailable;

  return (
    <div className="space-y-4">
      {/* ── وضعیت رویداد ── */}
      <div className={cn(
        "rounded-xl border-2 p-4 transition-all",
        displayStatus === "live"
          ? "border-red-400 bg-red-50"
          : displayStatus === "ended"
          ? "border-zinc-300 bg-zinc-50"
          : displayStatus === "cancelled"
          ? "border-red-200 bg-red-50/50"
          : "border-emerald-300 bg-emerald-50"
      )}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className={cn("w-2.5 h-2.5 rounded-full shrink-0", LIVE_STATUS_META[displayStatus].dot)} />
            <span className="font-bold text-sm">{LIVE_STATUS_META[displayStatus].label}</span>
          </div>
          <Select
            value={live.status}
            onChange={(e) => set("status", e.target.value as LiveEventStatus)}
            className="w-auto min-w-[160px]"
          >
            {(Object.keys(LIVE_STATUS_META) as LiveEventStatus[]).map((s) => (
              <option key={s} value={s}>{LIVE_STATUS_META[s].label}</option>
            ))}
          </Select>
        </div>
        {displayStatus !== live.status && (
          <p className="mt-2 text-xs text-foreground-secondary">
            این وضعیت بر اساس زمان شروع و مدت رویداد محاسبه شده؛ وضعیت ذخیره‌شدهٔ مدیریتی تغییر نکرده است.
          </p>
        )}
        {displayStatus === "live" && (
          <p className="mt-2 text-xs text-red-700 font-medium">
            🟢 ورکشاپ الان در حال برگزاری است
          </p>
        )}
      </div>

      {/* ── نوع برگزاری ── */}
      <SectionBox title="نوع برگزاری" icon={<Wifi className="h-4 w-4" />} color="emerald">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => set("isOnline", true)}
            className={cn(
              "flex flex-col items-center gap-2 rounded-xl border-2 px-4 py-4 text-sm font-medium transition-all",
              live.isOnline
                ? "border-emerald-400 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300"
                : "border-border bg-white text-foreground-secondary hover:border-emerald-300"
            )}
          >
            <Wifi className="h-6 w-6" />
            <span>آنلاین</span>
            <span className="text-[11px] font-normal opacity-70 text-center">
              {live.isOnline ? "فعال — کلاس اینترنتی" : "کلاس اینترنتی"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => set("isOnline", false)}
            className={cn(
              "flex flex-col items-center gap-2 rounded-xl border-2 px-4 py-4 text-sm font-medium transition-all",
              !live.isOnline
                ? "border-zinc-400 bg-zinc-50 text-zinc-700 ring-1 ring-zinc-300"
                : "border-border bg-white text-foreground-secondary hover:border-zinc-300"
            )}
          >
            <MapPin className="h-6 w-6" />
            <span>حضوری</span>
            <span className="text-[11px] font-normal opacity-70 text-center">
              {!live.isOnline ? "فعال — مکان فیزیکی" : "مکان فیزیکی"}
            </span>
          </button>
        </div>
      </SectionBox>

      {/* ── لینک مهمان‌ها — یک ردیف بسته، نه یک کارت بلند ── */}
      {slug && (
        <SectionBox collapsed title="لینک مهمان‌ها" icon={<LinkIcon className="h-4 w-4" />} color="emerald" badge="برای ارسال به شرکت‌کنندگان">
          <JoinLinkCopier slug={slug} />
        </SectionBox>
      )}

      {/* ── جزئیات آنلاین/حضوری ── */}
      {live.isOnline ? (
        <SectionBox title="اتصال آنلاین" icon={<MonitorPlay className="h-4 w-4" />} color="emerald">
          <div>
            <p className="mb-2 text-xs font-semibold text-muted">روش برگزاری آنلاین</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStream("source", "camera")}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-xs font-medium transition-all",
                  stream.source === "camera"
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300"
                    : "border-border bg-white text-foreground-secondary hover:border-emerald-300"
                )}
              >
                <Camera className="h-5 w-5" />
                دوربین مرورگر
                <span className="font-normal opacity-60 text-[10px] text-center leading-tight">پخش زنده داخلی سایت</span>
              </button>
              <button
                type="button"
                onClick={() => setStream("source", "external")}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-xs font-medium transition-all",
                  stream.source === "external"
                    ? "border-blue-500 bg-blue-50 text-blue-700 ring-1 ring-blue-300"
                    : "border-border bg-white text-foreground-secondary hover:border-blue-300"
                )}
              >
                <MonitorPlay className="h-5 w-5" />
                Zoom / Meet
                <span className="font-normal opacity-60 text-[10px] text-center leading-tight">لینک جلسه خارجی</span>
              </button>
            </div>
          </div>

          {stream.source === "camera" && (
            <div className={cn(
              "rounded-lg border p-4 space-y-3",
              displayStatus === "live"
                ? "border-red-300 bg-red-50 text-red-900"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            )}>
              <p className="font-semibold flex items-center gap-2">
                <Camera className="h-4 w-4" />
                پخش زنده با دوربین سایت
                {displayStatus === "live" && (
                  <span className="mr-auto flex items-center gap-1 text-xs font-bold text-red-600 bg-red-100 px-2 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                    در حال پخش
                  </span>
                )}
              </p>
              <p className="text-xs leading-6">
                {broadcastReady
                  ? "ورکشاپ ذخیره شد. با دکمهٔ زیر وارد اتاق پخش زنده شوید."
                  : "پس از تکمیل اطلاعات، از دکمهٔ «ذخیره و آماده‌سازی پخش» در پایین مودال استفاده کنید."}
              </p>
              {broadcastReady ? (
                <Link
                  href={`/academy/${encodeURIComponent(slug)}/broadcast`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    "inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-md transition-colors",
                    displayStatus === "live" ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"
                  )}
                >
                  <Radio className="h-5 w-5" />
                  {displayStatus === "live" ? "ورود به اتاق پخش (در حال پخش)" : "ورود به پخش از دوربین"}
                  <ExternalLink className="h-4 w-4 opacity-70" />
                </Link>
              ) : (
                <div className="rounded-lg border border-dashed border-emerald-300 bg-white/60 px-4 py-3 text-xs">
                  {unavailable
                    ? "این رویداد پایان یافته یا لغو شده است."
                    : "ابتدا ورکشاپ را با دکمهٔ «ذخیره و آماده‌سازی پخش» در پایین مودال ذخیره کنید."}
                </div>
              )}
            </div>
          )}

          {stream.source === "external" && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="پلتفرم (Zoom / Meet…)">
                  <Input dir="ltr" value={live.platform ?? ""}
                    placeholder="Zoom"
                    onChange={(e) => set("platform", e.target.value)} />
                </Field>
                <Field label="لینک جلسه آنلاین">
                  <div className="flex gap-2">
                    <Input dir="ltr" value={live.meetLink ?? ""}
                      placeholder="https://zoom.us/j/…"
                      onChange={(e) => set("meetLink", e.target.value)}
                      className="flex-1" />
                    {safeMeetLink && (
                      <a href={safeMeetLink} target="_blank" rel="noopener noreferrer"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-white text-muted hover:text-foreground">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </Field>
              </div>
            </div>
          )}
        </SectionBox>
      ) : (
        <SectionBox title="مکان برگزاری (حضوری)" icon={<MapPin className="h-4 w-4" />} color="emerald">
          <FaField
            label="آدرس برگزاری"
            value={live.venue?.fa ?? ""}
            onChange={(v) => set("venue", v ? { fa: v, en: live.venue?.en ?? "" } : undefined)}
            textarea
            placeholder="آدرس کامل محل برگزاری…"
          />
        </SectionBox>
      )}

      {/* ── ضبط و گواهینامه ── */}
      <SectionBox collapsed title="ضبط و گواهینامه" icon={<Download className="h-4 w-4" />} color="emerald" badge="غیرفعال">
        <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
          پخش زنده در حال حاضر ضبط یا ذخیره نمی‌شود و صدور گواهینامه خودکار فعال نیست. پس از پیاده‌سازی آپلود خصوصی و فرایند صدور، این امکانات از همین‌جا قابل مدیریت خواهند بود.
        </div>
      </SectionBox>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   JOIN LINK COPIER — shareable link for attendees
   ═══════════════════════════════════════════════════════════════ */

function JoinLinkCopier({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const link = typeof window !== "undefined"
    ? `${window.location.origin}/academy/${encodeURIComponent(slug)}/live`
    : `/academy/${encodeURIComponent(slug)}/live`;

  const copy = async () => {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError(true);
    }
  };

  return (
    <div className="rounded-xl border border-emerald-200 bg-white p-3 text-xs text-emerald-900">
      <p className="font-bold">۳. لینک مهمان‌ها</p>
      <p className="mt-1 text-emerald-700">این لینک را برای شرکت‌کنندگان بفرستید.</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={copy}
          className="shrink-0 flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 font-bold text-white hover:bg-emerald-700 transition-colors"
        >
          {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "کپی شد!" : "کپی لینک"}
        </button>
        <a href={link} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-emerald-200 px-3 py-2 font-semibold hover:bg-emerald-50">
          دیدن صفحه مهمان‌ها
        </a>
      </div>
      <code dir="ltr" className="mt-2 block break-all rounded bg-emerald-50 px-2 py-1.5 text-left text-[11px]">{link}</code>
      {copyError && <p role="alert" className="mt-2 text-red-700">کپی انجام نشد؛ لینک بالا را انتخاب و کپی کنید.</p>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   WEBINAR CONFIG (always online, camera/mic stream)
   ═══════════════════════════════════════════════════════════════ */

function WebinarEventSection({
  live, onChange, slug, saved,
}: {
  live: LiveEventConfig;
  onChange: (v: LiveEventConfig) => void;
  slug: string;
  saved: boolean;
}) {
  const set = <K extends keyof LiveEventConfig>(k: K, v: LiveEventConfig[K]) =>
    onChange({ ...live, [k]: v });

  const stream = live.webinarStream ?? { source: "camera" as const };
  const setStream = <K extends keyof WebinarStreamConfig>(k: K, v: WebinarStreamConfig[K]) =>
    set("webinarStream", { ...stream, [k]: v });
  const displayStatus = eventStatusOf(live);

  const unavailable = displayStatus === "ended" || displayStatus === "cancelled";
  const broadcastReady = saved && live.isOnline && stream.source === "camera" && !unavailable;

  return (
    <div className="space-y-4">
      {/* ── وضعیت رویداد — همیشه در بالا و کاملاً مرئی ── */}
      <div className={cn(
        "rounded-xl border-2 p-4 transition-all",
        displayStatus === "live"
          ? "border-red-400 bg-red-50"
          : displayStatus === "ended"
          ? "border-zinc-300 bg-zinc-50"
          : displayStatus === "cancelled"
          ? "border-red-200 bg-red-50/50"
          : "border-amber-300 bg-amber-50"
      )}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className={cn("w-2.5 h-2.5 rounded-full shrink-0", LIVE_STATUS_META[displayStatus].dot)} />
            <span className="font-bold text-sm">
              {LIVE_STATUS_META[displayStatus].label}
            </span>
          </div>
          <Select
            value={live.status}
            onChange={(e) => set("status", e.target.value as LiveEventStatus)}
            className="w-auto min-w-[160px]"
          >
            {(Object.keys(LIVE_STATUS_META) as LiveEventStatus[]).map((s) => (
              <option key={s} value={s}>{LIVE_STATUS_META[s].label}</option>
            ))}
          </Select>
        </div>
        {displayStatus !== live.status && (
          <p className="mt-2 text-xs text-foreground-secondary">
            این وضعیت بر اساس زمان شروع و مدت رویداد محاسبه شده؛ وضعیت ذخیره‌شدهٔ مدیریتی تغییر نکرده است.
          </p>
        )}
        {displayStatus === "live" && (
          <p className="mt-2 text-xs text-red-700 font-medium">
            🔴 وبینار الان در حال پخش است — دکمه پخش زنده در پایین همین کادر فعال است
          </p>
        )}
        {displayStatus === "scheduled" && (
          <p className="mt-2 text-xs text-amber-700">
            پس از تکمیل اطلاعات، از دکمهٔ «ورود به پخش از دوربین» در پایین همین صفحه برای شروع استریم استفاده کنید.
          </p>
        )}
      </div>

      {slug && (
        <SectionBox collapsed title="لینک مهمان‌ها" icon={<LinkIcon className="h-4 w-4" />} color="rose" badge="برای ارسال به شرکت‌کنندگان">
          <JoinLinkCopier slug={slug} />
        </SectionBox>
      )}

      {/* ── منبع استریم + دکمه ورود به پخش ── */}
      <SectionBox title="منبع استریم و پخش زنده" icon={<Camera className="h-4 w-4" />} color="rose">
        <div>
          <p className="mb-2 text-xs font-semibold text-muted">نوع پخش</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setStream("source", "camera")}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-lg border px-4 py-3 text-sm font-medium transition-all",
                stream.source === "camera"
                  ? "border-rose-400 bg-rose-50 text-rose-700 ring-1 ring-rose-300"
                  : "border-border bg-white text-foreground-secondary hover:border-rose-300"
              )}
            >
              <Camera className="h-5 w-5" />
              دوربین / میکروفون مرورگر
              <span className="text-[11px] font-normal opacity-70">پخش مستقیم از داخل سایت</span>
            </button>
            <button
              type="button"
              onClick={() => setStream("source", "external")}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-lg border px-4 py-3 text-sm font-medium transition-all",
                stream.source === "external"
                  ? "border-blue-400 bg-blue-50 text-blue-700 ring-1 ring-blue-300"
                  : "border-border bg-white text-foreground-secondary hover:border-blue-300"
              )}
            >
              <MonitorPlay className="h-5 w-5" />
              HLS خارجی (سرویس آماده)
              <span className="text-[11px] font-normal opacity-70">لینک استریم از سرویس دیگر</span>
            </button>
          </div>
        </div>

        {stream.source === "camera" && (
          <div className={cn(
            "rounded-lg border p-4 space-y-3",
            displayStatus === "live"
              ? "border-red-300 bg-red-50 text-red-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          )}>
            <p className="font-semibold flex items-center gap-2">
              <Camera className="h-4 w-4" />
              پخش از دوربین مرورگر
              {displayStatus === "live" && (
                <span className="mr-auto flex items-center gap-1 text-xs font-bold text-red-600 bg-red-100 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  در حال پخش
                </span>
              )}
            </p>

            <p className="text-xs leading-6">
              {broadcastReady
                ? "وبینار ذخیره شد. با کلیک روی دکمهٔ زیر وارد اتاق پخش زنده می‌شوید و می‌توانید دوربین و میکروفون خود را فعال کنید. همچنین دکمهٔ همین رنگی در پایین مودال هم شما را مستقیم به اتاق پخش می‌برد."
                : "پس از تکمیل اطلاعات، از دکمهٔ «ذخیره و آماده‌سازی پخش» در پایین مودال استفاده کنید؛ پس از ذخیره، دکمهٔ ورود به اتاق فعال می‌شود."}
            </p>

            {/* ── دکمه ورود به پخش ── */}
            {broadcastReady ? (
              <Link
                href={`/academy/${encodeURIComponent(slug)}/broadcast`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-md transition-colors",
                  displayStatus === "live" ? "bg-red-600 hover:bg-red-700" : "bg-rose-600 hover:bg-rose-700"
                )}
              >
                <Radio className="h-5 w-5" />
                {displayStatus === "live" ? "ورود به اتاق پخش (در حال پخش)" : "ورود به پخش از دوربین"}
                <ExternalLink className="h-4 w-4 opacity-70" />
              </Link>
            ) : (
              <div className="rounded-lg border border-dashed border-rose-300 bg-white/60 px-4 py-3 text-xs text-rose-800">
                {unavailable
                  ? "این رویداد پایان یافته یا لغو شده است؛ امکان ورود به پخش وجود ندارد."
                  : "برای فعال‌شدن این دکمه، ابتدا وبینار را با دکمهٔ «ذخیره و آماده‌سازی پخش» در پایین مودال ذخیره کنید."}
              </div>
            )}
          </div>
        )}

        {stream.source === "external" && (
          <div className="space-y-3">
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-6 text-amber-900">
              سایت فقط HLS آماده را با کنترل دسترسی پروکسی و پخش می‌کند. دریافت RTMP، تبدیل RTMP به HLS و میزبانی استریم در این پروژه پیاده‌سازی نشده؛ باید سرویس بیرونی HLS عمومیِ HTTPS فراهم کند.
            </p>
            <Field label="آدرس HLS برای بینندگان (HTTPS)">
              <Input dir="ltr" value={stream.hlsUrl ?? ""}
                placeholder="https://live.example.com/hls/stream.m3u8"
                onChange={(e) => setStream("hlsUrl", e.target.value || undefined)} />
            </Field>
          </div>
        )}

        <div className="flex flex-wrap gap-4 text-sm pt-2">
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-accent"
              checked={!!stream.chatEnabled}
              onChange={(e) => setStream("chatEnabled", e.target.checked)} />
            فعال بودن چت زنده
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-accent"
              checked={!!stream.qaEnabled}
              onChange={(e) => setStream("qaEnabled", e.target.checked)} />
            فعال بودن پرسش و پاسخ
          </label>
        </div>

        <Field label="حداکثر بینندگان همزمان (۰ = نامحدود)">
          <Input type="number" min={0} value={stream.maxViewers ?? 0}
            onChange={(e) => setStream("maxViewers", Number(e.target.value))} />
        </Field>
      </SectionBox>

      <details className="rounded-xl border border-border bg-white p-4">
        <summary className="cursor-pointer text-sm font-semibold text-foreground">ضبط و بازپخش</summary>
        <div className="mt-4">
          <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
            این سامانه پخش زنده را ضبط یا ذخیره نمی‌کند و برای وبینار فایل ضبط‌شده‌ای ساخته نمی‌شود. انتشار ضبط فقط پس از راه‌اندازی مسیر آپلود خصوصی و کنترل دسترسی ممکن خواهد بود.
          </div>
        </div>
      </details>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ITEM DRAWER — per-type drawer forms
   ═══════════════════════════════════════════════════════════════ */

const DEFAULT_COURSE_LIVE: Omit<LiveEventConfig, "isOnline"> = {
  startsAt: "",
  durationMin: 90,
  capacity: 50,
  registeredCount: 0,
  platform: "Zoom",
  status: "scheduled",
  certificateEnabled: false,
  registrationOpen: true,
};

const DEFAULT_WORKSHOP_LIVE: LiveEventConfig = {
  ...DEFAULT_COURSE_LIVE,
  isOnline: true,
  meetLink: "",
  webinarStream: { source: "camera", chatEnabled: true, qaEnabled: true },
  instructorNameCustom: false,
  instructorId: "artist-razieh-khairipour",
  instructorName: "",
};

const DEFAULT_WEBINAR_LIVE: LiveEventConfig = {
  ...DEFAULT_COURSE_LIVE,
  isOnline: true,
  webinarStream: { source: "camera", chatEnabled: true, qaEnabled: true },
  instructorNameCustom: false,
  instructorId: "artist-razieh-khairipour",
  instructorName: "",
};

const BLANK_BASE: Omit<EducationItem, "id" | "slug" | "type" | "liveEvent" | "videoFiles"> = {
  title: { fa: "", en: "" },
  excerpt: { fa: "", en: "" },
  body: { fa: "", en: "" },
  image: "",
  authorId: "",
  difficulty: "beginner",
  durationMin: 60,
  lessons: 1,
  price: undefined,
  paymentUrl: "",
  paymentNote: { fa: "", en: "" },
  categoryId: "",
  categoryLabel: { fa: "", en: "" },
  patternIds: [],
  productIds: [],
  featured: false,
  popular: false,
  publishedAt: new Date().toISOString().slice(0, 10),
  draftStatus: "published",
};

const TYPE_COLORS: Record<EducationType, { border: string; bg: string; text: string; icon: React.ReactNode }> = {
  course: { border: "border-blue-400", bg: "bg-blue-50", text: "text-blue-700", icon: <GraduationCap className="h-4 w-4" /> },
  workshop: { border: "border-emerald-400", bg: "bg-emerald-50", text: "text-emerald-700", icon: <Mic2 className="h-4 w-4" /> },
  webinar: { border: "border-rose-400", bg: "bg-rose-50", text: "text-rose-700", icon: <Radio className="h-4 w-4" /> },
};

const TYPE_LABELS: Record<EducationType, string> = {
  course: "دوره آموزشی",
  workshop: "ورکشاپ",
  webinar: "وبینار",
};

function ItemDrawer({
  item,
  artists,
  categories,
  onSave,
  onClose,
  registeredCount,
  persistedData, allItems, saveToServer, saveErrorMessage,
  defaultType = "course",
}: {
  item: EducationItem | null;
  artists: Artist[];
  categories: Category[];
  onSave: (item: EducationItem, closeAfter?: boolean) => void;
  onClose: () => void;
  registeredCount: number;
  persistedData: SiteContent | null;
  allItems: EducationItem[];
  saveToServer: () => Promise<void>;
  saveErrorMessage: string | null;
  defaultType?: EducationType;
}) {
  const isNew = item === null;
  /* The dialog is three short steps, not one long scroll. */
  const [tab, setTab] = useState<"info" | "content" | "event">("info");
  const [savingRoom, setSavingRoom] = useState(false);
  const [roomError, setRoomError] = useState(false);
  const [roomValidation, setRoomValidation] = useState("");
  const [form, setForm] = useState<EducationItem>(() => {
    if (item) return { ...item };
    const type = defaultType;
    const defaultArtist = artists.find((artist) => artist.id === "artist-razieh-khairipour" && isPublicArtist(artist));
    return {
      id: makeId(),
      slug: "",
      type,
      ...BLANK_BASE,
      /* The studio's own teacher owns everything unless the operator says otherwise. */
      authorId: defaultArtist?.id ?? STUDIO_OWNER_ID,
      videoFiles: type === "course" ? [] : undefined,
      liveEvent:
        type === "workshop"
          ? { ...DEFAULT_WORKSHOP_LIVE, instructorId: defaultArtist?.id ?? STUDIO_OWNER_ID }
          : type === "webinar"
          ? { ...DEFAULT_WEBINAR_LIVE, instructorId: defaultArtist?.id ?? STUDIO_OWNER_ID }
          : undefined,
    };
  });

  const set = <K extends keyof EducationItem>(k: K, v: EducationItem[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const handleTypeChange = (newType: EducationType) => {
    setForm((f) => ({
      ...f,
      type: newType,
      videoFiles: newType === "course" ? (f.videoFiles ?? []) : undefined,
      liveEvent:
        newType === "workshop"
          ? f.liveEvent ?? { ...DEFAULT_WORKSHOP_LIVE }
          : newType === "webinar"
          ? f.liveEvent ?? { ...DEFAULT_WEBINAR_LIVE }
          : undefined,
    }));
  };

  /* Every other item's slug, so a new one never collides and takes over a URL. */
  const takenSlugs = allItems.filter((item) => item.id !== form.id).map((item) => item.slug);

  /* The studio's own teacher, as the box shows her. */
  const studioOwnerName =
    t(
      artists.find((artist) => artist.id === STUDIO_OWNER_ID)?.name ??
        { fa: "راضیه خیری‌پور", en: "Razieh Khairipour" },
      "fa",
    ) || "راضیه خیری‌پور";

  /**
   * There is always a teacher: her name is the default, so an item that reaches
   * save without a named other teacher simply belongs to the studio.
   */
  const withTeacher = (item: EducationItem): EducationItem =>
    item.authorId || (item.ownerName ?? "").trim()
      ? item
      : { ...item, authorId: STUDIO_OWNER_ID };

  const handleSave = (closeAfter = true) => {
    setRoomValidation("");
    const slug = cleanSlug(form.slug.trim()) || makeSlug(form.title, takenSlugs);
    const saved: EducationItem = {
      ...withTeacher(form),
      slug,
      ...(form.liveEvent ? { liveEvent: { ...form.liveEvent, registeredCount } } : {}),
    };
    onSave(saved, closeAfter);
  };

  const saveRoom = async () => {
    if (savingRoom) return;
    const slug = cleanSlug(form.slug.trim()) || makeSlug(form.title, takenSlugs);
    if (/[/?#%]/.test(slug) || allItems.some((item) => item.id !== form.id && item.slug === slug)) {
      setRoomValidation("اسلاگ باید یکتا و بدون /، ؟، # یا % باشد.");
      return;
    }
    /* The category is a free-text convenience, not a requirement. */
    setRoomValidation("");
    setSavingRoom(true);
    setRoomError(false);
    const next = { ...withTeacher(form), slug, ...(form.liveEvent ? { liveEvent: { ...form.liveEvent, registeredCount } } : {}) };
    setForm(next);
    onSave(next, false);
    try {
      await saveToServer();
    } catch {
      setRoomError(true);
    } finally {
      setSavingRoom(false);
    }
  };

  const effectiveSlug = form.slug;
  const isLiveEvent = form.type === "webinar" || form.type === "workshop";
  const isCameraMode = isLiveEvent
    && form.liveEvent?.isOnline !== false
    && (form.liveEvent?.webinarStream?.source ?? "camera") === "camera";
  const savedEvent = isSavedEvent(form, persistedData);
  const eventUnavailable = form.liveEvent && ["ended", "cancelled"].includes(eventStatusOf(form.liveEvent));
  const broadcastReady = savedEvent && isCameraMode && form.liveEvent?.isOnline === true && !eventUnavailable;

  const tc = TYPE_COLORS[form.type];
  const isCourse = form.type === "course";
  const isInfoDone = form.title.fa.trim().length > 0 && !!form.image;
  const isEventDone = !isLiveEvent || !!form.liveEvent?.startsAt;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5" dir="rtl">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[3px]"
        onClick={() => { if (!savingRoom) onClose(); }}
      />

      {/*
        Three steps, one rail. «اطلاعات» is what every lesson, workshop and
        webinar must fill in; «محتوا» is only there for a course; «برگزاری» only
        for a dated event. Nothing is shown that the current type cannot use.
      */}
      <div className="relative flex w-full max-w-4xl max-h-[92vh] flex-col overflow-hidden rounded-2xl bg-white shadow-[0_24px_64px_rgba(0,0,0,0.3)] ring-1 ring-black/5">

        {/* ── هدر ── */}
        <div className="flex shrink-0 items-center gap-3 border-b border-[#e3e8ef] px-4 py-3.5 sm:px-5">
          <div className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white",
            form.type === "course" ? "bg-blue-600" : form.type === "workshop" ? "bg-emerald-600" : "bg-rose-600",
          )}>
            {isNew ? tc.icon : <Edit3 className="h-[18px] w-[18px]" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-semibold leading-tight text-foreground">
              {isNew ? `افزودن ${TYPE_LABELS[form.type]}` : `ویرایش ${TYPE_LABELS[form.type]}`}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-muted">
              {form.title.fa.trim() || "بدون عنوان"}
              {!isNew && <span className="font-mono" dir="ltr"> · /{form.slug}</span>}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={savingRoom}
            aria-label="بستن"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-background-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3 sm:flex-row sm:gap-4 sm:p-4">
          {/* ── ریل مراحل ── */}
          <TabRail
            label="مراحل فرم"
            value={tab}
            onChange={setTab}
            className="shrink-0 sm:w-[178px]"
            items={[
              {
                id: "info",
                label: "اطلاعات",
                hint: "عنوان، تصویر، مدرس، قیمت",
                icon: <Info className="h-[15px] w-[15px]" />,
                tone: isInfoDone ? "ok" : "warn",
              },
              ...(isCourse
                ? [{
                    id: "content" as const,
                    label: "محتوا",
                    hint: "درس‌ها و فیلم‌ها",
                    icon: <Film className="h-[15px] w-[15px]" />,
                    count: (form.lessonList ?? []).length,
                  }]
                : []),
              ...(isLiveEvent
                ? [{
                    id: "event" as const,
                    label: "برگزاری",
                    hint: form.type === "workshop" ? "زمان، ظرفیت، پخش" : "زمان و پخش زنده",
                    icon: <Calendar className="h-[15px] w-[15px]" />,
                    tone: (isEventDone ? "ok" : "warn") as "ok" | "warn",
                  }]
                : []),
            ] satisfies TabRailItem<"info" | "content" | "event">[]}
          />

          {/* ── محتوای مرحله ── */}
          <fieldset
            key={tab}
            disabled={savingRoom}
            className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-[#e9edf2] bg-[#fbfcfd] p-3 sm:p-4"
          >
            {tab === "info" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {!isNew && (
                    <div className="flex flex-wrap gap-1.5">
                      {(["course", "workshop", "webinar"] as EducationType[]).map((type) => {
                        const c = TYPE_COLORS[type];
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => handleTypeChange(type)}
                            className={cn(
                              "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] transition-colors",
                              form.type === type
                                ? `${c.border} ${c.bg} ${c.text} font-semibold`
                                : "border-[#e3e8ef] bg-white text-muted hover:text-foreground",
                            )}
                          >
                            {c.icon}
                            {TYPE_LABELS[type]}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="ms-auto flex items-center gap-1.5">
                    <Select
                      value={form.draftStatus ?? "published"}
                      onChange={(e) => set("draftStatus", e.target.value as DraftStatus)}
                      className="h-8 w-auto min-w-[112px] text-[12px]"
                      aria-label="وضعیت انتشار"
                    >
                      <option value="published">منتشر شده</option>
                      <option value="draft">پیش‌نویس</option>
                      <option value="pending_review">در انتظار تأیید</option>
                      <option value="rejected">رد شده</option>
                    </Select>
                  </div>
                </div>

                <FaField
                  label="عنوان"
                  required
                  value={form.title.fa}
                  onChange={(v) => {
                    set("title", { fa: v, en: form.title.en });
                    if (isNew && !form.slug) set("slug", makeSlug({ fa: v, en: form.title.en }, takenSlugs));
                  }}
                  placeholder={form.type === "workshop" ? "عنوان ورکشاپ…" : form.type === "webinar" ? "عنوان وبینار…" : "عنوان دوره…"}
                />

                <FaField
                  label="توضیح کوتاه"
                  value={form.excerpt.fa}
                  onChange={(v) => set("excerpt", { fa: v, en: form.excerpt.en })}
                  textarea
                  placeholder="یک یا دو خط برای کارت و صفحهٔ فهرست…"
                />

                <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-foreground">تصویر شاخص <span className="text-muted">(کاور صفحه)</span></p>
                    <div className="flex items-start gap-3">
                      {form.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={form.image} alt="" className="h-16 w-24 shrink-0 rounded-lg border border-[#e3e8ef] object-cover" loading="lazy" />
                      )}
                      <MediaUploadControl mediaType="image" onUploaded={(image) => set("image", image)} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Field label="قیمت (تومان) — خالی = رایگان">
                      <Input
                        type="number"
                        min={0}
                        dir="ltr"
                        placeholder="0"
                        value={form.price?.fa ?? ""}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          set("price", v > 0 ? { fa: v, en: form.type === "course" ? form.price?.en ?? v : 0 } : undefined);
                        }}
                      />
                    </Field>
                    {/*
                      دستهٔ دلخواه: تایپ آزاد. اگر با یکی از دسته‌های موجود یکی باشد
                      همان وصل می‌شود، وگرنه به‌عنوان یک دستهٔ تازه روی همان آیتم می‌نشیند —
                      بدون ساختن رکورد تکراری در فهرست دسته‌ها.
                    */}
                    <Field label="دسته‌بندی" hint="تایپ آزاد — دستهٔ جدید هم همین‌جا ساخته می‌شود (اختیاری)">
                      <Input
                        dir="auto"
                        value={form.categoryLabel?.fa ?? categories.find((c) => c.id === form.categoryId)?.name.fa ?? ""}
                        list="academy-category-suggestions"
                        placeholder="مثلاً: چاپ دستی"
                        onChange={(e) => {
                          const label = e.target.value;
                          const match = categories.find((c) => c.name.fa.trim() === label.trim() || c.slug === cleanSlug(label));
                          set("categoryLabel", { fa: label, en: form.categoryLabel?.en ?? "" });
                          /* A known name keeps the old relationship; a new one clears it. */
                          set("categoryId", match ? match.id : "");
                        }}
                      />
                      <datalist id="academy-category-suggestions">
                        {categories.map((c) => (
                          <option key={c.id} value={c.name.fa} />
                        ))}
                      </datalist>
                    </Field>
                  </div>
                </div>

                <OwnerPicker
                  studioName={studioOwnerName}
                  otherName={form.ownerName ?? ""}
                  onOtherName={(name) => {
                    const named = name.trim().length > 0;
                    set("ownerName", name);
                    /* A named teacher replaces the studio's own teacher. */
                    set("authorId", named ? "" : STUDIO_OWNER_ID);
                    if (form.liveEvent) {
                      set("liveEvent", {
                        ...form.liveEvent,
                        instructorId: named ? undefined : STUDIO_OWNER_ID,
                        instructorNameCustom: named,
                        instructorName: named ? name : "",
                      });
                    }
                  }}
                />

                {/* A dated event is asked for its time and seats right here. */}
                {form.liveEvent && (
                  <ScheduleFields
                    live={form.liveEvent}
                    onChange={(value) => set("liveEvent", value)}
                    publishedAt={form.publishedAt ?? ""}
                    onPublishedAtChange={(value) => set("publishedAt", value)}
                    registeredCount={registeredCount}
                    accent={form.type === "webinar" ? "rose" : "emerald"}
                  />
                )}

                <details className="rounded-lg border border-[#e9edf2] bg-white px-3 py-2">
                  <summary className="cursor-pointer text-[12px] font-medium text-foreground-secondary">
                    تنظیمات بیشتر (اختیاری)
                  </summary>
                {/*
                  Payment is optional and only appears for a priced item: no price
                  means no money is ever asked for, and the panel says so plainly.
                */}
                <div className="rounded-xl border border-[#e3e8ef] bg-[#f9fafb] p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-foreground">
                    <Wallet className="h-3.5 w-3.5 text-accent" />
                    پرداخت
                    {!form.price?.fa ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                        رایگان — هیچ پرداختی درخواست نمی‌شود
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                        {(form.price.fa).toLocaleString("fa-IR")} تومان
                      </span>
                    )}
                  </p>
                  {form.price?.fa ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="لینک پرداخت (اختیاری)">
                        <Input
                          dir="ltr"
                          placeholder="https://…"
                          value={form.paymentUrl ?? ""}
                          onChange={(e) => set("paymentUrl", e.target.value)}
                        />
                      </Field>
                      <Field label="توضیح کنار مبلغ (اختیاری)">
                        <Input
                          placeholder="مثلاً: پرداخت اقساطی"
                          value={form.paymentNote?.fa ?? ""}
                          onChange={(e) => set("paymentNote", { fa: e.target.value, en: form.paymentNote?.en ?? "" })}
                        />
                      </Field>
                      <p className="text-[11px] leading-5 text-muted sm:col-span-2">
                        اگر لینک خالی بماند، درگاه پرداختِ عمومی (تب «ارتباط با ما» یا تنظیمات پرداخت) استفاده می‌شود؛
                        اگر آن هم نباشد، ثبت‌نام ثبت می‌شود و مدیر دسترسی را دستی باز می‌کند. مبلغ به‌صورت خودکار به لینک اضافه می‌شود.
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] leading-5 text-muted">
                      برای فروش این مورد، ابتدا یک قیمت وارد کنید. با خالی بودن قیمت، ثبت‌نام رایگان است و هیچ درخواست پولی به کاربر نشان داده نمی‌شود.
                    </p>
                  )}
                </div>

                  <div className="mt-3 space-y-3">
                    <FaField
                      label="توضیح کامل"
                      value={form.body.fa}
                      onChange={(v) => set("body", { fa: v, en: form.body.en })}
                      textarea
                      placeholder="شرح کامل، سرفصل‌ها، پیش‌نیازها…"
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="اسلاگ URL">
                        <Input
                          dir="ltr"
                          value={form.slug}
                          placeholder="auto"
                          onChange={(e) => set("slug", cleanSlug(e.target.value))}
                        />
                        {form.slug && duplicateSlugs(allItems).includes(cleanSlug(form.slug)) && (
                          <p className="mt-0.5 text-[10.5px] text-red-600">این اسلاگ تکراری است.</p>
                        )}
                      </Field>
                      <Field label="سطح مخاطب">
                        <Select value={form.difficulty} onChange={(e) => set("difficulty", e.target.value as Difficulty)}>
                          {(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((d) => (
                            <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>
                          ))}
                        </Select>
                      </Field>
                    </div>
                    {isCourse && (
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Field label="مدت (دقیقه)">
                          <Input type="number" min={1} value={form.durationMin || ""} onChange={(e) => set("durationMin", Number(e.target.value))} />
                        </Field>
                        <Field label="تعداد درس‌ها">
                          <Input type="number" min={1} value={form.lessons || ""} onChange={(e) => set("lessons", Number(e.target.value))} />
                        </Field>
                        <Field label="تاریخ انتشار">
                          <Input type="date" dir="ltr" value={form.publishedAt?.slice(0, 10) ?? ""} onChange={(e) => set("publishedAt", e.target.value)} />
                        </Field>
                      </div>
                    )}
                    {!isLiveEvent && (
                      <Field label="تاریخ انتشار">
                        <Input type="date" dir="ltr" value={form.publishedAt?.slice(0, 10) ?? ""} onChange={(e) => set("publishedAt", e.target.value)} />
                      </Field>
                    )}
                    <div className="flex flex-wrap gap-4">
                      <label className="flex cursor-pointer items-center gap-2 text-[12.5px]">
                        <input type="checkbox" className="h-4 w-4 accent-accent" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} />
                        <Star className="h-3.5 w-3.5 text-amber-500" /> منتخب
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-[12.5px]">
                        <input type="checkbox" className="h-4 w-4 accent-accent" checked={form.popular} onChange={(e) => set("popular", e.target.checked)} />
                        <TrendingUp className="h-3.5 w-3.5 text-rose-500" /> محبوب
                      </label>
                    </div>
                  </div>
                </details>
              </div>
            )}

            {tab === "content" && isCourse && (
              <div className="space-y-3">
                <LessonListEditor
                  lessons={form.lessonList ?? []}
                  onChange={(lessons) => {
                    set("lessonList", lessons);
                    set("lessons", lessons.length);
                  }}
                />
                <VideoUploadPanel
                  videos={form.videoFiles ?? []}
                  lessons={form.lessonList ?? []}
                  onChange={(v) => set("videoFiles", v)}
                />
              </div>
            )}

            {tab === "event" && isLiveEvent && (
              <div className="space-y-3">
                {broadcastReady && (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11.5px] text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ذخیره شده — اتاق پخش آماده است.
                  </div>
                )}
                {form.type === "workshop" ? (
                  <WorkshopEventSection
                    live={form.liveEvent ?? { ...DEFAULT_WORKSHOP_LIVE }}
                    onChange={(v) => set("liveEvent", v)}
                    slug={form.slug}
                    saved={savedEvent}
                  />
                ) : (
                  <WebinarEventSection
                    live={form.liveEvent ?? { ...DEFAULT_WEBINAR_LIVE }}
                    onChange={(v) => set("liveEvent", v)}
                    slug={form.slug}
                    saved={savedEvent}
                  />
                )}
              </div>
            )}
          </fieldset>
        </div>

        {/* ── فوتر ── */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[#e3e8ef] bg-[#f9fafb] px-4 py-3 sm:px-5">
          {(roomValidation || roomError) && (
            <p role="alert" className="w-full text-xs text-red-600 sm:mr-auto sm:w-auto">
              {roomValidation || saveErrorMessage || "ذخیره روی سرور انجام نشد؛ پیش‌نویس حفظ شده است."}
            </p>
          )}

          {tab !== "info" && (
            <button
              type="button"
              onClick={() => setTab("info")}
              className="rounded-lg border border-[#e3e8ef] bg-white px-3 py-2 text-[12.5px] text-foreground-secondary transition-colors hover:bg-background-secondary"
            >
              مرحلهٔ قبل
            </button>
          )}

          <span className="sm:ms-auto" />

          <button
            type="button"
            onClick={onClose}
            disabled={savingRoom}
            className="rounded-lg border border-[#e3e8ef] bg-white px-3 py-2 text-[12.5px] font-medium text-foreground-secondary transition-colors hover:bg-background-secondary"
          >
            انصراف
          </button>

          {isLiveEvent && isCameraMode && !eventUnavailable && (broadcastReady ? (
            <Link
              href={`/academy/${encodeURIComponent(effectiveSlug)}/broadcast`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-[12.5px] font-bold text-white transition-colors hover:bg-rose-700"
            >
              <Radio className="h-4 w-4" /> ورود به پخش
              <ExternalLink className="h-3.5 w-3.5 opacity-70" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => { void saveRoom(); }}
              disabled={savingRoom}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-[12.5px] font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            >
              <Camera className="h-4 w-4" />
              {savingRoom ? "در حال ذخیره…" : "ذخیره و آماده‌سازی پخش"}
            </button>
          ))}

          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={savingRoom}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#141921] px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1e2635] disabled:opacity-60"
          >
            {isNew ? "افزودن" : "ذخیره"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ITEM CARD
   ═══════════════════════════════════════════════════════════════ */

function ItemCard({
  item, locale, registeredCount, onEdit, onDelete, onToggleFlag,
}: {
  item: EducationItem; locale: Locale; registeredCount: number;
  onEdit: () => void; onDelete: () => void;
  onToggleFlag: (flag: "featured" | "popular") => void;
}) {
  const tc = TYPE_COLORS[item.type];
  const statusMeta = item.draftStatus ? DRAFT_STATUS_META[item.draftStatus] : DRAFT_STATUS_META.published;
  const itemLiveStatus = item.liveEvent ? eventStatusOf(item.liveEvent) : null;
  const liveStatusMeta = itemLiveStatus ? LIVE_STATUS_META[itemLiveStatus] : null;
  const meetingUrl = item.liveEvent?.isOnline ? safeExternalHttpsUrl(item.liveEvent.meetLink)?.href : null;
  const isFree = !item.price || (item.price.fa === 0 && item.price.en === 0);
  const isLive = itemLiveStatus === "live";

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-all duration-200 hover:border-[#d0d7e0] hover:shadow-[0_4px_16px_rgba(0,0,0,0.08)] hover:-translate-y-0.5">
      {/* ── کاور ── */}
      <div className="relative h-44 overflow-hidden bg-[#f0f4f8]">
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.image}
            alt={t(item.title, "fa")}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className={cn(
            "flex h-full w-full items-center justify-center",
            item.type === "course" ? "bg-blue-50" : item.type === "workshop" ? "bg-emerald-50" : "bg-rose-50"
          )}>
            <span className={cn("opacity-30", tc.text)}>
              {item.type === "course" ? <Film className="h-10 w-10" /> :
               item.type === "workshop" ? <Mic2 className="h-10 w-10" /> :
               <Radio className="h-10 w-10" />}
            </span>
          </div>
        )}

        {/* بج نوع */}
        <span className={cn(
          "absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm bg-white/90",
          `${tc.border} ${tc.text}`
        )}>
          {tc.icon} {TYPE_LABELS[item.type]}
        </span>

        {/* بج زنده */}
        {isLive && (
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" /> LIVE
          </div>
        )}

        {/* بج آنلاین/حضوری */}
        {item.type === "workshop" && item.liveEvent && !isLive && (
          <div className="absolute top-2.5 left-2.5">
            {item.liveEvent.isOnline ? (
              <span className="flex items-center gap-1 rounded-full bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                <Wifi className="h-2.5 w-2.5" /> آنلاین
              </span>
            ) : (
              <span className="flex items-center gap-1 rounded-full bg-zinc-700/90 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                <WifiOff className="h-2.5 w-2.5" /> حضوری
              </span>
            )}
          </div>
        )}

        {/* اکشن‌های hover */}
        <div className="absolute inset-0 flex items-center justify-center gap-2 opacity-0 transition-opacity group-hover:opacity-100 bg-black/30 backdrop-blur-[2px]">
          <button
            onClick={onEdit}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-foreground shadow-sm hover:bg-background-secondary transition-colors"
            title="ویرایش"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <Link
            href={href(locale, `/academy/${item.slug}`)}
            target="_blank"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-foreground shadow-sm hover:bg-background-secondary transition-colors"
            title="مشاهده در سایت"
          >
            <Eye className="h-4 w-4" />
          </Link>
          <button
            onClick={() => { if (confirm("این آیتم حذف شود؟")) onDelete(); }}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-red-500 shadow-sm hover:bg-red-50 transition-colors"
            title="حذف"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ── بدنه ── */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* وضعیت‌ها */}
        <div className="flex flex-wrap items-center gap-1.5">
          {item.draftStatus && item.draftStatus !== "published" && (
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold border", statusMeta.color)}>
              {statusMeta.label}
            </span>
          )}
          {liveStatusMeta && (
            <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold", liveStatusMeta.color)}>
              <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", liveStatusMeta.dot)} />
              {liveStatusMeta.label}
            </span>
          )}
        </div>

        {/* عنوان */}
        <h3 className="text-[13px] font-semibold leading-snug text-foreground line-clamp-2">
          {t(item.title, "fa")}
        </h3>

        {/* متادیتا */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
          {item.liveEvent ? (
            <>
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3 shrink-0" />
                {item.liveEvent.startsAt ? fmtDate(item.liveEvent.startsAt) : "تاریخ تعیین نشده"}
              </span>
              <span className="flex items-center gap-1 tabular-nums">
                <Users className="h-3 w-3 shrink-0" />
                {registeredCount.toLocaleString("fa-IR")}
                {item.liveEvent.capacity > 0 && `/${item.liveEvent.capacity.toLocaleString("fa-IR")}`}
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3 shrink-0" />
                {fmtDuration(item.durationMin)}
              </span>
              {(item.videoFiles?.length ?? 0) > 0 && (
                <span className="flex items-center gap-1 tabular-nums">
                  <Film className="h-3 w-3 shrink-0" />
                  {item.videoFiles!.length} ویدیو
                </span>
              )}
            </>
          )}
          <span className={cn(
            "font-medium",
            isFree ? "text-emerald-600" : "text-foreground"
          )}>
            {isFree ? "رایگان" : `${(item.price!.fa).toLocaleString("fa-IR")} ت`}
            {!isFree && item.paymentUrl ? (
              <span title="لینک پرداخت تعیین شده" className="ms-1 inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-700">
                <Wallet className="h-2.5 w-2.5" />
                آنلاین
              </span>
            ) : !isFree ? (
              <span title="پرداخت دستی؛ لینک پرداخت تعیین نشده" className="ms-1 text-[10px] font-medium text-[#9a4c1e]">
                دستی
              </span>
            ) : null}
          </span>
        </div>

        {/* فوتر: flag toggles + لینک جلسه */}
        <div className="mt-auto flex items-center gap-1.5 border-t border-[#f0f4f8] pt-3">
          <button
            onClick={() => onToggleFlag("featured")}
            className={cn(
              "flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors border",
              item.featured
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : "bg-[#f0f4f8] text-muted border-transparent hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200"
            )}
          >
            <Star className="h-2.5 w-2.5" /> منتخب
          </button>
          <button
            onClick={() => onToggleFlag("popular")}
            className={cn(
              "flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors border",
              item.popular
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : "bg-[#f0f4f8] text-muted border-transparent hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
            )}
          >
            <TrendingUp className="h-2.5 w-2.5" /> محبوب
          </button>
          {meetingUrl && (
            <a
              href={meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mr-auto flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
            >
              <LinkIcon className="h-2.5 w-2.5" /> لینک جلسه
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN — AcademyManager
   ═══════════════════════════════════════════════════════════════ */

/** The studio's own teacher — the owner of everything by default. */
const STUDIO_OWNER_ID = "artist-razieh-khairipour";

type PanelTab = "overview" | "course" | "workshop" | "webinar" | "testimonials" | "analytics";
type FilterStatus = "all" | "live" | "free" | "pending";

type PanelColor = "blue" | "emerald" | "rose" | "amber" | "purple" | "slate";

const PANEL_TABS: { id: PanelTab; label: string; icon: React.ReactNode; color: PanelColor }[] = [
  { id: "overview",     label: "نمای کلی",      icon: <Activity className="h-4 w-4" />,     color: "slate" },
  { id: "course",       label: "دوره‌های آموزشی", icon: <GraduationCap className="h-4 w-4" />, color: "blue" },
  { id: "workshop",     label: "ورکشاپ‌ها",       icon: <Mic2 className="h-4 w-4" />,         color: "emerald" },
  { id: "webinar",      label: "وبینارها",         icon: <Radio className="h-4 w-4" />,        color: "rose" },
  { id: "testimonials", label: "نقل‌قول هنرجویان", icon: <Quote className="h-4 w-4" />,     color: "amber" },
  { id: "analytics",    label: "آمار و گزارش",    icon: <BarChart2 className="h-4 w-4" />,    color: "purple" },
];


/* ═══════════════════════════════════════════════════════════════
   ACADEMY DESIGN SYSTEM
   ─────────────────────────────────────────────────────────────
   زبان بصری اختصاصی آکادمی — عمداً از داشبورد جدا است:
     · «نوار بیانیه» تیره با رشتهٔ خطوط موازی (استعارهٔ پارچه/بافت)
       به‌جای گرادیان و کارت خوشامد داشبورد
     · «خط تولید» افقی برای مسیر دوره‌ها به‌جای گرید کارت‌های KPI
     · «میز کار» با ریل عمودی و بلوک‌های دندانه‌دار برای رویدادها
       به‌جای گرید سه‌ستونهٔ یکسان داشبورد
     · رنگ‌بندی اختصاصی آکادمی (نیلی / زیتونی / اخرایی) به‌جای
       آبی/بنفش/سبز/کهربایی داشبورد
   ═══════════════════════════════════════════════════════════════ */

const ACADEMY_PALETTE = {
  /** نیلی — دوره‌های آموزشی */
  indigo: {
    bar: "bg-[#4c5fa8]",
    soft: "bg-[#eceef8]",
    text: "text-[#3b4a8a]",
    solid: "bg-[#4c5fa8]",
    track: "bg-[#e2e5f2]",
  },
  /** زیتونی — ورکشاپ‌ها */
  olive: {
    bar: "bg-[#6d7f4b]",
    soft: "bg-[#f0f2e8]",
    text: "text-[#55643a]",
    solid: "bg-[#6d7f4b]",
    track: "bg-[#e6e9da]",
  },
  /** اخرایی — وبینارها */
  ochre: {
    bar: "bg-[#b1842c]",
    soft: "bg-[#f8f1e2]",
    text: "text-[#8c6820]",
    solid: "bg-[#b1842c]",
    track: "bg-[#f0e5cd]",
  },
  /** صورتی محو — نقل‌قول‌ها */
  clay: {
    bar: "bg-[#a9756a]",
    soft: "bg-[#f7eeeb]",
    text: "text-[#8a5c52]",
    solid: "bg-[#a9756a]",
    track: "bg-[#efe0db]",
  },
  /** خاکستری آبی — کل ثبت‌نام */
  ink: {
    bar: "bg-[#3f4756]",
    soft: "bg-[#eef0f3]",
    text: "text-[#39404d]",
    solid: "bg-[#3f4756]",
    track: "bg-[#e3e6eb]",
  },
} as const;

type AcademyTone = keyof typeof ACADEMY_PALETTE;

const TONE_OF_TYPE: Record<EducationType, AcademyTone> = {
  course: "indigo",
  workshop: "olive",
  webinar: "ochre",
};

const TYPE_VERB: Record<EducationType, string> = {
  course: "دوره",
  workshop: "ورکشاپ",
  webinar: "وبینار",
};

/* ═══════════════════════════════════════════════════════════════
   ACADEMY OVERVIEW — نمای کلی آکادمی
   ═══════════════════════════════════════════════════════════════ */

function AcademyOverview({
  items,
  testimonialsCount,
  registrationCounts,
  onOpenTab,
  onAdd,
}: {
  items: EducationItem[];
  testimonialsCount: number;
  registrationCounts: Record<string, number> | null;
  onOpenTab: (tab: PanelTab, filter?: FilterStatus) => void;
  onAdd: (type: EducationType) => void;
}) {
  const now = Date.now();
  const published = publicEducationItems(items);

  const byType = (type: EducationType) => items.filter((i) => i.type === type);
  const pubByType = (type: EducationType) => published.filter((i) => i.type === type);

  const counts = {
    course: { total: byType("course").length, pub: pubByType("course").length },
    workshop: { total: byType("workshop").length, pub: pubByType("workshop").length },
    webinar: { total: byType("webinar").length, pub: pubByType("webinar").length },
  };

  const liveNow = items.filter((i) => Boolean(i.liveEvent && eventStatusOf(i.liveEvent, now) === "live"));
  const upcoming = items
    .filter((i) => i.type !== "course" && i.liveEvent && eventStatusOf(i.liveEvent, now) === "scheduled")
    .sort((a, b) => Date.parse(a.liveEvent!.startsAt) - Date.parse(b.liveEvent!.startsAt));
  const finished = items.filter((i) => i.type !== "course" && i.liveEvent && eventStatusOf(i.liveEvent, now) === "ended");

  const pendingEdu = items.filter((i) => i.draftStatus === "pending_review");
  const unreleased = items.filter((i) => i.publishAt && Date.parse(i.publishAt) > now);
  const drafts = items.length - published.length - pendingEdu.length;

  const freeEdu = published.filter((i) => isFreePrice(i.price)).length;
  const paidEdu = published.filter((i) => !isFreePrice(i.price)).length;
  const featuredEdu = published.filter((i) => i.featured).length;
  const totalVideos = items.reduce((s, i) => s + (i.videoFiles?.length ?? 0), 0);
  const totalLessons = items.reduce((s, i) => s + (i.type === "course" ? (i.lessonList?.length ?? 0) : 0), 0);
  const pubRate = items.length > 0 ? Math.round((published.length / items.length) * 100) : 0;

  const registeredFor = (item: EducationItem) => registrationCounts
    ? registrationCounts[item.slug] ?? 0
    : item.liveEvent?.registeredCount ?? 0;
  const eventItems = items.filter((i) => i.type !== "course" && i.liveEvent);
  const totalRegistered = items.reduce((s, i) => s + registeredFor(i), 0);
  const totalCapacity = eventItems.reduce((s, i) => s + (i.liveEvent?.capacity ?? 0), 0);
  const eventRegistered = eventItems.reduce((s, i) => s + registeredFor(i), 0);
  const capacityFill = totalCapacity > 0 ? Math.round((eventRegistered / totalCapacity) * 100) : 0;

  /* صف کار — نزدیک‌ترین کارهای باز */
  const queue = [
    ...pendingEdu.map((i) => ({
      id: i.id,
      tone: TONE_OF_TYPE[i.type],
      kind: "تأیید",
      title: t(i.title, "fa"),
      meta: `${TYPE_VERB[i.type]} · منتظر تأیید`,
      tab: i.type as PanelTab,
      filter: "pending" as FilterStatus,
    })),
    ...liveNow.map((i) => ({
      id: i.id,
      tone: TONE_OF_TYPE[i.type],
      kind: "زنده",
      title: t(i.title, "fa"),
      meta: i.liveEvent?.capacity
        ? `${registeredFor(i)} از ${i.liveEvent.capacity} نفر`
        : `${registeredFor(i)} نفر`,
      tab: i.type as PanelTab,
      filter: "live" as FilterStatus,
    })),
    ...upcoming.slice(0, 3).map((i) => ({
      id: i.id,
      tone: TONE_OF_TYPE[i.type],
      kind: "پیش‌رو",
      title: t(i.title, "fa"),
      meta: i.liveEvent?.startsAt ? fmtDate(i.liveEvent.startsAt) : "بدون تاریخ",
      tab: i.type as PanelTab,
      filter: "all" as FilterStatus,
    })),
    ...(testimonialsCount === 0
      ? [{
          id: "no-testimonials",
          tone: "clay" as AcademyTone,
          kind: "خالی",
          title: "نقل‌قول هنرجویان",
          meta: "بخش عمومی خالی می‌ماند",
          tab: "testimonials" as PanelTab,
          filter: "all" as FilterStatus,
        }]
      : []),
  ];

  /* خط تولید — سه ایستگاه دوره → ورکشاپ → وبینار */
  const pipeline: { type: EducationType; tone: AcademyTone }[] = [
    { type: "course", tone: "indigo" },
    { type: "workshop", tone: "olive" },
    { type: "webinar", tone: "ochre" },
  ];
  const pipelineMax = Math.max(1, ...pipeline.map(({ type }) => counts[type].total));

  return (
    <div className="space-y-5 max-w-6xl" dir="rtl">

      {/* ══════════════════════════════════════
          نوار بیانیه — بدون گرادیان آبی داشبورد
          ══════════════════════════════════════ */}
      <section className="relative overflow-hidden rounded-[20px] bg-[#171b23] px-6 py-6 text-white shadow-[0_2px_14px_rgba(15,20,30,0.18)]">
        {/* استعارهٔ بافت: رشته‌های موازی */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.5]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, rgba(255,255,255,0.055) 0 1px, transparent 1px 11px)",
          }}
        />
        <div aria-hidden className="pointer-events-none absolute -left-16 -top-24 h-56 w-56 rounded-full bg-[#b1842c]/10 blur-2xl" />

        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#b1842c]">
              آکادمی · آتلیه رزی
            </p>
            <h1 className="mt-2 text-[26px] font-bold leading-[1.25] tracking-tight">
              میز کار آکادمی
            </h1>
            <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-white/45">
              {items.length === 0
                ? "هنوز چیزی روی میز نیست — با افزودن اولین دوره شروع کنید."
                : `${published.length.toLocaleString("fa-IR")} محتوای منتشرشده از ${items.length.toLocaleString("fa-IR")} آیتم؛ ${liveNow.length > 0 ? `${liveNow.length.toLocaleString("fa-IR")} رویداد هم‌اکنون زنده است.` : `${upcoming.length.toLocaleString("fa-IR")} رویداد پیش‌رو دارید.`}`}
            </p>
          </div>

          <div className="flex items-stretch gap-px overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
            {[
              { label: "آیتم", value: items.length },
              { label: "منتشر", value: published.length },
              { label: "ثبت‌نام", value: totalRegistered },
              { label: "ویدیو", value: totalVideos },
            ].map(({ label, value }) => (
              <div key={label} className="px-4 py-2.5 text-center">
                <p className="text-[17px] font-bold leading-none tabular-nums">{value.toLocaleString("fa-IR")}</p>
                <p className="mt-1 text-[9px] tracking-wide text-white/35">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* رویداد زنده — نوار تمام‌عرض */}
        {liveNow.length > 0 && (
          <div className="relative mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-[#c0453c]/30 bg-[#c0453c]/10 px-3.5 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#ff9d94]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ff6a5e]" />
              زنده
            </span>
            <span className="h-3.5 w-px bg-white/15" />
            <p className="min-w-0 flex-1 truncate text-[12px] text-white/70">
              {liveNow.map((e) => t(e.title, "fa")).join(" · ")}
            </p>
            <button
              type="button"
              onClick={() => onOpenTab(liveNow[0].type as PanelTab, "live")}
              className="rounded-md px-2 py-1 text-[11px] font-semibold text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              مدیریت
            </button>
          </div>
        )}
      </section>

      {/* ══════════════════════════════════════
          خط تولید — به‌جای گرید ۴ کارت KPI یکسان
          ══════════════════════════════════════ */}
      <section className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <header className="flex items-center justify-between gap-3 border-b border-[#eef1f5] px-5 py-3.5">
          <h2 className="text-[13px] font-semibold text-foreground">خط تولید محتوا</h2>
          <span className="text-[11px] tabular-nums text-muted">
            {published.length.toLocaleString("fa-IR")} / {items.length.toLocaleString("fa-IR")} منتشر
          </span>
        </header>

        <div className="grid divide-y divide-[#eef1f5] sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:divide-x-reverse">
          {pipeline.map(({ type, tone }) => {
            const p = ACADEMY_PALETTE[tone];
            const { total, pub } = counts[type];
            const pct = total > 0 ? Math.round((pub / total) * 100) : 0;
            const typeItems = byType(type);
            const typeRegistered = typeItems.reduce((s, i) => s + registeredFor(i), 0);
            return (
              <div key={type} className="group relative px-5 py-4">
                {/* ستون عمودی نسبت به بزرگ‌ترین نوع */}
                <div className="absolute inset-y-3 right-0 w-[2px] rounded-full bg-[#eef1f5]">
                  <div
                    className={cn("w-full rounded-full transition-all duration-500", p.bar)}
                    style={{ height: `${Math.max(6, Math.round((total / pipelineMax) * 100))}%` }}
                  />
                </div>

                <div className="flex items-start justify-between gap-2 pr-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className={cn("h-1.5 w-1.5 rounded-full", p.solid)} />
                      <p className="text-[11px] font-medium text-muted">{TYPE_LABELS[type]}</p>
                    </div>
                    <p className="mt-1 text-[22px] font-bold leading-none tabular-nums text-foreground">
                      {pub.toLocaleString("fa-IR")}
                      <span className="text-[12px] font-medium text-muted">/{total.toLocaleString("fa-IR")}</span>
                    </p>
                  </div>
                  <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums", p.soft, p.text)}>
                    {pct}٪
                  </span>
                </div>

                <p className="mt-2 pr-3 text-[10.5px] text-muted">
                  {type === "course"
                    ? `${totalLessons.toLocaleString("fa-IR")} درس · ${totalVideos.toLocaleString("fa-IR")} ویدیو`
                    : `${typeRegistered.toLocaleString("fa-IR")} ثبت‌نام`}
                </p>

                {/* اقدام‌های ریز درون‌خطی */}
                <div className="mt-3 flex items-center gap-1 pr-3">
                  <button
                    type="button"
                    onClick={() => onOpenTab(type)}
                    className="rounded-md border border-[#e3e8ef] px-2 py-1 text-[10px] font-medium text-foreground-secondary transition-colors hover:border-[#d0d7e0] hover:text-foreground"
                  >
                    فهرست
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdd(type)}
                    className={cn("rounded-md px-2 py-1 text-[10px] font-semibold text-white transition-opacity hover:opacity-90", p.solid)}
                  >
                    + {TYPE_VERB[type]}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ══════════════════════════════════════
          میز کار + صف کار
          ══════════════════════════════════════ */}
      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">

        {/* میز کار */}
        <section className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <header className="flex items-center justify-between gap-3 px-5 py-3.5">
            <h2 className="text-[13px] font-semibold text-foreground">میز کار</h2>
            <button
              type="button"
              onClick={() => onOpenTab("analytics")}
              className="text-[11px] font-medium text-muted transition-colors hover:text-foreground"
            >
              گزارش کامل ←
            </button>
          </header>

          {/* ریل عمودی با بلوک‌های دندانه‌دار */}
          <div className="relative px-5 pb-5">
            <span aria-hidden className="absolute bottom-6 right-[26px] top-1 w-px bg-[#eef1f5]" />

            <ul className="space-y-2.5">
              {/* انتشار */}
              <li className="relative pr-7">
                <span className="absolute right-[3px] top-2.5 h-2 w-2 rounded-full border-2 border-white bg-[#3f4756] ring-1 ring-[#e3e8ef]" />
                <div className="rounded-r-xl rounded-l-md border border-[#eef1f5] border-r-[3px] border-r-[#3f4756] bg-[#fbfcfd] px-3.5 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[12px] font-semibold text-foreground">انتشار</p>
                    <p className="text-[12px] font-bold tabular-nums text-foreground">{pubRate}٪</p>
                  </div>
                  <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-[#eef1f5]">
                    <span className="bg-[#4c5fa8]" style={{ width: `${(counts.course.pub / Math.max(1, items.length)) * 100}%` }} />
                    <span className="bg-[#6d7f4b]" style={{ width: `${(counts.workshop.pub / Math.max(1, items.length)) * 100}%` }} />
                    <span className="bg-[#b1842c]" style={{ width: `${(counts.webinar.pub / Math.max(1, items.length)) * 100}%` }} />
                  </div>
                  <p className="mt-1.5 text-[10.5px] text-muted">
                    {published.length.toLocaleString("fa-IR")} منتشر · {pendingEdu.length.toLocaleString("fa-IR")} در انتظار · {Math.max(0, drafts).toLocaleString("fa-IR")} پیش‌نویس
                    {unreleased.length > 0 && ` · ${unreleased.length.toLocaleString("fa-IR")} زمان‌بندی‌شده`}
                  </p>
                </div>
              </li>

              {/* قیمت‌گذاری */}
              <li className="relative pr-7">
                <span className="absolute right-[3px] top-2.5 h-2 w-2 rounded-full border-2 border-white bg-[#b1842c] ring-1 ring-[#e3e8ef]" />
                <div className="rounded-r-xl rounded-l-md border border-[#eef1f5] border-r-[3px] border-r-[#b1842c] bg-[#fbfcfd] px-3.5 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[12px] font-semibold text-foreground">قیمت‌گذاری</p>
                    <p className="text-[12px] font-bold tabular-nums text-foreground">
                      {paidEdu.toLocaleString("fa-IR")} پولی
                    </p>
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    {Array.from({ length: Math.min(10, Math.max(1, published.length)) }).map((_, i) => (
                      <span
                        key={i}
                        className={cn("h-3 flex-1 rounded-[2px]", i < paidEdu ? "bg-[#b1842c]" : "bg-[#6d7f4b]/60")}
                        title={i < paidEdu ? "پولی" : "رایگان"}
                      />
                    ))}
                  </div>
                  <p className="mt-1.5 text-[10.5px] text-muted">
                    {freeEdu.toLocaleString("fa-IR")} رایگان · {paidEdu.toLocaleString("fa-IR")} پولی · {featuredEdu.toLocaleString("fa-IR")} ویژه
                  </p>
                </div>
              </li>

              {/* ظرفیت */}
              <li className="relative pr-7">
                <span className="absolute right-[3px] top-2.5 h-2 w-2 rounded-full border-2 border-white bg-[#6d7f4b] ring-1 ring-[#e3e8ef]" />
                <div className="rounded-r-xl rounded-l-md border border-[#eef1f5] border-r-[3px] border-r-[#6d7f4b] bg-[#fbfcfd] px-3.5 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[12px] font-semibold text-foreground">ظرفیت رویدادها</p>
                    <p className="text-[12px] font-bold tabular-nums text-foreground">
                      {totalCapacity > 0 ? `${capacityFill}٪` : "—"}
                    </p>
                  </div>
                  {totalCapacity > 0 ? (
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-[15px] font-bold tabular-nums text-foreground">
                        {eventRegistered.toLocaleString("fa-IR")}
                      </span>
                      <span className="text-[10.5px] text-muted">از {totalCapacity.toLocaleString("fa-IR")} صندلی</span>
                      <span className="mr-auto text-[10px] text-muted">
                        {Math.max(0, totalCapacity - eventRegistered).toLocaleString("fa-IR")} خالی
                      </span>
                    </div>
                  ) : (
                    <p className="mt-2 text-[10.5px] text-muted">ظرفیتی برای رویدادها تعریف نشده است.</p>
                  )}
                </div>
              </li>
            </ul>

            {/* پاورقی میز */}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 pr-7 text-[10.5px] text-muted">
              <span>{finished.length.toLocaleString("fa-IR")} رویداد پایان‌یافته</span>
              <span>{upcoming.length.toLocaleString("fa-IR")} رویداد پیش‌رو</span>
              <span>{totalLessons.toLocaleString("fa-IR")} درس</span>
            </div>
          </div>
        </section>

        {/* صف کار */}
        <section className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <header className="flex items-center justify-between gap-3 px-5 py-3.5">
            <h2 className="text-[13px] font-semibold text-foreground">صف کار</h2>
            <span className="rounded-md bg-[#f4f6f9] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-foreground-secondary">
              {queue.length.toLocaleString("fa-IR")}
            </span>
          </header>

          {queue.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 pb-7 pt-3 text-center">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eef3ee] text-[#6d7f4b]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <p className="text-[12px] font-semibold text-foreground">صف خالی است</p>
              <p className="text-[10.5px] leading-relaxed text-muted">
                چیزی برای تأیید یا پخش زنده در انتظار نیست.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#f2f4f7]">
              {queue.slice(0, 6).map((task) => {
                const tone = ACADEMY_PALETTE[task.tone];
                return (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => onOpenTab(task.tab, task.filter)}
                      className="group flex w-full items-start gap-2.5 px-4 py-2.5 text-start transition-colors hover:bg-[#fafbfc]"
                    >
                      <span className={cn("mt-1 h-4 w-[3px] shrink-0 rounded-full", tone.solid)} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className={cn("text-[9.5px] font-bold", tone.text)}>{task.kind}</span>
                          <span className="text-[9.5px] text-muted/50">|</span>
                          <span className="truncate text-[11.5px] font-medium text-foreground">{task.title}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-[10px] text-muted">{task.meta}</span>
                      </span>
                      <ChevronLeft className="mt-1 h-3 w-3 shrink-0 text-muted/25 transition-transform group-hover:-translate-x-0.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {testimonialsCount > 0 && (
            <div className="border-t border-[#eef1f5] px-4 py-2.5">
              <button
                type="button"
                onClick={() => onOpenTab("testimonials")}
                className="flex w-full items-center gap-1.5 text-[10.5px] text-muted transition-colors hover:text-foreground"
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", ACADEMY_PALETTE.clay.solid)} />
                {testimonialsCount.toLocaleString("fa-IR")} نقل‌قول هنرجو
                <ChevronLeft className="h-3 w-3" />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ACADEMY LIST HEADER — سربرگ فهرست هر نوع محتوا
   ═══════════════════════════════════════════════════════════════ */

const LIST_ACCENT: Record<EducationType, string> = {
  course: ACADEMY_PALETTE.indigo.solid,
  workshop: ACADEMY_PALETTE.olive.solid,
  webinar: ACADEMY_PALETTE.ochre.solid,
};

function ListHeader({
  icon,
  title,
  description,
  count,
  accent,
  onBack,
  onAdd,
  addLabel,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  count: number;
  accent: string;
  onBack: () => void;
  onAdd?: () => void;
  addLabel?: string;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onBack}
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#e3e8ef] bg-white text-muted transition-colors hover:border-[#d0d7e0] hover:text-foreground"
          title="بازگشت به نمای کلی"
          aria-label="بازگشت به نمای کلی"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
        <div>
          <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#b1842c]">
            <span className={cn("h-[3px] w-4 rounded-full", accent)} />
            آکادمی
          </span>
          <h2 className="mt-1.5 flex items-baseline gap-2 text-[22px] font-bold leading-tight tracking-tight text-foreground">
            {icon && <span className="translate-y-[2px] text-muted/70">{icon}</span>}
            {title}
            <span className="text-[12px] font-medium tabular-nums text-muted">
              {count.toLocaleString("fa-IR")} مورد
            </span>
          </h2>
          <p className="mt-1 text-[12.5px] text-muted">{description}</p>
        </div>
      </div>
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className={cn(
            "flex items-center gap-2 rounded-lg px-3.5 py-2 text-[12.5px] font-semibold text-white shadow-sm transition-opacity hover:opacity-90",
            accent,
          )}
        >
          <Plus className="h-3.5 w-3.5" />
          {addLabel}
        </button>
      )}
    </div>
  );
}

export function AcademyManager({
  data, persistedData, update, save, saveErrorMessage, locale,
}: {
  data: SiteContent; persistedData: SiteContent | null; update: (patch: Partial<SiteContent>) => void; save: () => Promise<void>; saveErrorMessage: string | null; locale: Locale;
}) {
  const [panel, setPanel] = useState<PanelTab>("overview");
  const isAnalytics = panel === "analytics";
  const isTestimonials = panel === "testimonials";
  const isOverview = panel === "overview";
  const isList = !isAnalytics && !isTestimonials && !isOverview;
  const listType = isList ? (panel as EducationType) : null;
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [search, setSearch] = useState("");
  const [editItem, setEditItem] = useState<EducationItem | null | "new">(null);
  const [newType, setNewType] = useState<EducationType>("course");
  const [registrationCounts, setRegistrationCounts] = useState<Record<string, number> | null>(null);
  const [statusNow, setStatusNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    const refreshCounts = async () => {
      try {
        const list = supabaseConfigured
          ? await loadReservations()
          : await fetch("/api/admin/reservations", { credentials: "include", cache: "no-store" }).then(async (response) => {
              if (!response.ok) throw new Error("reservations_unavailable");
              const payload = await response.json() as { reservations?: AcademyReservation[] };
              return payload.reservations ?? [];
            });
        const counts: Record<string, number> = {};
        for (const reservation of list) {
          if (reservation.status === "cancelled") continue;
          counts[reservation.eventSlug] = (counts[reservation.eventSlug] ?? 0) + 1;
        }
        if (active) setRegistrationCounts(counts);
      } catch {
        if (active) setRegistrationCounts(null);
      }
    };
    void refreshCounts();
    const interval = setInterval(() => {
      setStatusNow(Date.now());
      void refreshCounts();
    }, 30_000);
    return () => { active = false; clearInterval(interval); };
  }, []);

  const { education, artists, categories } = data;

  const filtered = useMemo(() => {
    let list = education.filter((i) => i.type === listType);
    if (filterStatus === "live") list = list.filter((i) => Boolean(i.liveEvent && eventStatusOf(i.liveEvent, statusNow) === "live"));
    else if (filterStatus === "free") list = list.filter((i) => isFreePrice(i.price));
    else if (filterStatus === "pending") list = list.filter((i) => i.draftStatus === "pending_review");
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((i) =>
        t(i.title, "fa").toLowerCase().includes(q) ||
        t(i.title, "en").toLowerCase().includes(q)
      );
    }
    return list;
  }, [education, listType, filterStatus, search, statusNow]);

  const handleSave = useCallback((saved: EducationItem, closeAfter = true) => {
    const exists = education.find((e) => e.id === saved.id);
    const next = exists ? education.map((e) => (e.id === saved.id ? saved : e)) : [...education, saved];
    update({ education: next });
    if (!closeAfter) {
      setEditItem(next.find((e) => e.id === saved.id) ?? saved);
      return;
    }
    setEditItem(null);
    // بعد از ایجاد محتوای جدید، فهرست همان نوع باز می‌شود.
    setPanel(saved.type);
  }, [education, update]);

  const handleDelete = useCallback((id: string) => {
    update({ education: education.filter((e) => e.id !== id) });
  }, [education, update]);

  const handleToggleFlag = useCallback((id: string, flag: "featured" | "popular") => {
    update({ education: education.map((e) => (e.id === id ? { ...e, [flag]: !e[flag] } : e)) });
  }, [education, update]);

  const pendingCount = education.filter((e) => e.draftStatus === "pending_review").length;

  const openTab = (tab: PanelTab, filter: FilterStatus = "all") => {
    setPanel(tab);
    setFilterStatus(filter);
    setSearch("");
  };

  const openNew = (type: EducationType) => {
    setNewType(type);
    setEditItem("new");
  };

  const panelDef = PANEL_TABS.find((p) => p.id === panel) ?? PANEL_TABS[0];

  const listHeaderMeta: Record<EducationType, { title: string; description: string; addLabel: string; colors: { bg: string; text: string; ring: string } }> = {
    course: {
      title: "دوره‌های آموزشی",
      description: "دوره‌ها، درس‌ها و ویدیوهای آکادمی را مدیریت کنید.",
      addLabel: "افزودن دوره آموزشی",
      colors: { bg: "bg-blue-50", text: "text-blue-600", ring: "ring-blue-100" },
    },
    workshop: {
      title: "ورکشاپ‌ها",
      description: "ورکشاپ‌های آنلاین و حضوری را با زمان‌بندی و ظرفیت مدیریت کنید.",
      addLabel: "افزودن ورکشاپ",
      colors: { bg: "bg-emerald-50", text: "text-emerald-600", ring: "ring-emerald-100" },
    },
    webinar: {
      title: "وبینارها",
      description: "وبینارهای زنده، اتاق پخش و لینک ورود شرکت‌کنندگان را مدیریت کنید.",
      addLabel: "افزودن وبینار",
      colors: { bg: "bg-rose-50", text: "text-rose-600", ring: "ring-rose-100" },
    },
  };

  return (
    <div className="space-y-6 max-w-6xl" dir="rtl">

      {/* ── سایدبار + محتوا: یک فهرست کنار، یک ستون محتوا ── */}
      <div className="grid gap-4 lg:grid-cols-[232px_minmax(0,1fr)] lg:items-start">
        <TabRail
          label="بخش‌های آکادمی"
          title="آکادمی"
          value={panel}
          onChange={openTab}
          items={PANEL_TABS.map((tab) => ({
            id: tab.id,
            label: tab.label,
            icon: <span className="[&>svg]:h-[15px] [&>svg]:w-[15px]">{tab.icon}</span>,
            count:
              tab.id === "analytics" || tab.id === "overview"
                ? education.length
                : tab.id === "testimonials"
                  ? (data.testimonials?.length ?? 0)
                  : education.filter((i) => i.type === tab.id).length,
            tone: tab.color === "emerald" ? "ok" : tab.color === "amber" ? "warn" : "neutral",
          }))}
          footer={
            <button
              type="button"
              onClick={() => {
                setPanel("course");
                setFilterStatus("pending");
              }}
              className="flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-start text-[11px] text-[#9a4c1e] transition-colors hover:bg-white/70"
            >
              <Clock className="h-3 w-3 shrink-0" />
              {pendingCount > 0
                ? `${pendingCount.toLocaleString("fa-IR")} در انتظار تأیید`
                : "چیزی در انتظار تأیید نیست"}
            </button>
          }
        />

        <section className="min-w-0">
          <div className="p-1 md:p-2">
        {/* ── سربرگ فهرست (فقط در تب‌های نوع محتوا) ── */}
        {listType && (
          <ListHeader
            icon={panelDef.icon}
            title={listHeaderMeta[listType].title}
            description={listHeaderMeta[listType].description}
            count={education.filter((i) => i.type === listType).length}
            accent={LIST_ACCENT[listType]}
            onBack={() => openTab("overview")}
            onAdd={() => openNew(listType)}
            addLabel={listHeaderMeta[listType].addLabel}
          />
        )}

        {/* ── بنرهای هشدار (فقط در تب‌های فهرست) ── */}
        {isList && pendingCount > 0 && (
          <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700 shadow-sm">
            <Clock className="h-4 w-4 shrink-0" />
            <strong className="font-semibold">{pendingCount} آیتم</strong>
            <span>در انتظار تأیید است.</span>
            <button
              onClick={() => setFilterStatus("pending")}
              className="mr-auto rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold hover:bg-amber-200 transition-colors"
            >
              نمایش
            </button>
          </div>
        )}
        {isList && registrationCounts === null && (
          <div role="status" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <TrendingUp className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <span>شمار رزروهای واقعی دریافت نشد؛ اعداد از محتوای ذخیره‌شده خوانده می‌شوند و ممکن است به‌روز نباشند.</span>
          </div>
        )}


          {/* نمای کلی */}
          {isOverview && (
            <AcademyOverview
              items={education}
              testimonialsCount={data.testimonials?.length ?? 0}
              registrationCounts={registrationCounts}
              onOpenTab={openTab}
              onAdd={openNew}
            />
          )}

          {/* نقل‌قول هنرجویان */}
          {isTestimonials && (
            <TestimonialsEditor
              testimonials={data.testimonials ?? []}
              education={education}
              onChange={(testimonials) => update({ testimonials })}
            />
          )}

          {/* آمار و گزارش */}
          {isAnalytics && (
            <AcademyAnalytics items={education} locale={locale} registrationsBySlug={registrationCounts} />
          )}

          {/* لیست آیتم‌ها */}
          {isList && listType && (
            <>
              {/* نوار فیلتر + جستجو */}
              <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e9edf2] bg-[#f7f9fb] p-1.5">
                {[
                  { id: "all" as FilterStatus, label: "همه" },
                  ...(listType !== "course" ? [
                    { id: "live" as FilterStatus, label: "🔴 زنده" },
                    { id: "free" as FilterStatus, label: "رایگان" },
                  ] : [{ id: "free" as FilterStatus, label: "رایگان" }]),
                  { id: "pending" as FilterStatus, label: "در انتظار تأیید" },
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    onClick={() => setFilterStatus(id)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                      filterStatus === id
                        ? "border-[#d9dee6] bg-white text-foreground shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
                        : "border-transparent text-muted hover:bg-white/70 hover:text-foreground-secondary"
                    )}
                  >
                    {label}
                  </button>
                ))}

                <div className="relative mr-auto min-w-[180px]">
                  <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted/70" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="جستجو در عنوان…"
                    className="w-full rounded-lg border border-[#e3e8ef] bg-white py-1.5 pr-8 pl-3 text-[12.5px] placeholder:text-muted focus:border-[#c9d0da] focus:outline-none focus:ring-2 focus:ring-[#4c5fa8]/15"
                    dir="rtl"
                  />
                </div>
              </div>

              {/* گرید آیتم‌ها */}
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#dfe4ec] bg-white py-16 text-center">
                  <div className={cn("flex h-11 w-11 items-center justify-center rounded-full", ACADEMY_PALETTE[TONE_OF_TYPE[listType]].soft, ACADEMY_PALETTE[TONE_OF_TYPE[listType]].text)}>
                    {panelDef.icon}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {education.filter((i) => i.type === listType).length === 0
                        ? `هنوز هیچ ${TYPE_LABELS[listType]}‌ای اضافه نشده`
                        : "نتیجه‌ای برای این فیلتر یافت نشد"}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {education.filter((i) => i.type === listType).length === 0
                        ? "برای شروع روی دکمه افزودن کلیک کنید."
                        : "فیلتر یا عبارت جستجو را تغییر دهید."}
                    </p>
                  </div>
                  {education.filter((i) => i.type === listType).length === 0 && (
                    <button
                      type="button"
                      onClick={() => openNew(listType)}
                      className={cn("flex items-center gap-2 rounded-lg px-3.5 py-2 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90", LIST_ACCENT[listType])}
                    >
                      <Plus className="h-4 w-4" />
                      افزودن {TYPE_LABELS[listType]}
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      locale={locale}
                      registeredCount={registrationCounts ? registrationCounts[item.slug] ?? 0 : item.liveEvent?.registeredCount ?? 0}
                      onEdit={() => setEditItem(item)}
                      onDelete={() => handleDelete(item.id)}
                      onToggleFlag={(flag) => handleToggleFlag(item.id, flag)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
          </div>
        </section>
      </div>

      {/* Drawer */}
      {editItem !== null && (
        <ItemDrawer
          item={editItem === "new" ? null : editItem}
          artists={artists}
          categories={categories}
          persistedData={persistedData}
          allItems={education}
          saveToServer={save}
          saveErrorMessage={saveErrorMessage}
          registeredCount={editItem === "new" ? 0 : registrationCounts ? registrationCounts[editItem.slug] ?? 0 : editItem.liveEvent?.registeredCount ?? 0}
          onSave={handleSave}
          onClose={() => setEditItem(null)}
          defaultType={editItem === "new" ? newType : panel === "analytics" || panel === "testimonials" || panel === "overview" ? "course" : panel}
        />
      )}
    </div>
  );
}