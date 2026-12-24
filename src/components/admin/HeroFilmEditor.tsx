"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Link2,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Input } from "@/components/ui/Input";
import { MediaUploadControl } from "@/components/admin/MediaUploadControl";
import { isSafeFilmSource } from "@/lib/page-settings";
import { supabaseConfigured } from "@/lib/supabase/client";
import { uploadVideoFile } from "@/lib/supabase/media";
import { cn } from "@/lib/utils";

/**
 * Film plate — the one editor for the clip inside a hero's video frame.
 *
 * It is used twice, deliberately: inline in «هیرو سینمایی» (so the film lives
 * with the hero it belongs to) and again in «فیلم‌های پیش‌نمایش» (so the library
 * view stays complete). Editing either one writes the same value.
 */

export function makeFilmId() {
  return `film-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function fileLabel(src: string): string {
  const clean = src.split("?")[0];
  const name = clean.split("/").filter(Boolean).pop() ?? clean;
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  return ext && ext.length <= 4 ? ext.toUpperCase() : "ویدیو";
}

function fmtDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const total = Math.round(seconds);
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return min > 0 ? `${min}:${String(sec).padStart(2, "0")}` : `0:${String(sec).padStart(2, "0")}`;
}

/* ──────────────────────────────────────────────────────────────
   Player
   ────────────────────────────────────────────────────────────── */

export function FilmPlayer({ src, poster, title }: { src: string; poster?: string; title?: string }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [failed, setFailed] = useState(false);
  const [duration, setDuration] = useState(0);

  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => setFailed(true));
    else video.pause();
  };

  const toggleMute = () => {
    const video = ref.current;
    if (!video) return;
    const next = !muted;
    video.muted = next;
    setMuted(next);
  };

  const retry = () => {
    const video = ref.current;
    if (!video) return;
    setFailed(false);
    video.load();
    void video.play().catch(() => setFailed(true));
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[#e3e8ef] bg-[#12161f]">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2 text-[10.5px] text-white/55">
        <span className="inline-flex items-center gap-1.5 font-semibold text-white/80">
          <Film className="h-3 w-3 text-[#b1842c]" />
          پیش‌نمایش
        </span>
        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9.5px]" dir="ltr">
          {fileLabel(src)}
        </span>
        {duration > 0 && <span className="tabular-nums" dir="ltr">{fmtDuration(duration)}</span>}
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="mr-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          فایل
          <ArrowUpRight className="h-2.5 w-2.5" />
        </a>
      </div>

      <div className="relative aspect-video w-full bg-black">
        <video
          ref={ref}
          src={src}
          poster={poster || undefined}
          playsInline
          muted={muted}
          preload="metadata"
          className="h-full w-full object-contain"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setFailed(true)}
          onLoadedMetadata={(event) => {
            setDuration(event.currentTarget.duration);
            setFailed(false);
          }}
          onDurationChange={(event) => setDuration(event.currentTarget.duration)}
        />

        {failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/85 px-4 text-center">
            <AlertTriangle className="h-5 w-5 text-[#e0a33c]" />
            <p className="text-[11px] font-semibold text-white">این فیلم در دسترس نیست</p>
            <p className="max-w-[260px] text-[10px] leading-relaxed text-white/50">
              فایل پیدا نشد یا فرمت آن پشتیبانی نمی‌شود. آدرس را بررسی کنید یا فیلم را دوباره آپلود کنید.
            </p>
            <button
              type="button"
              onClick={retry}
              className="mt-1 inline-flex items-center gap-1 rounded-md border border-white/20 px-2 py-1 text-[10px] font-medium text-white/80 transition-colors hover:bg-white/10"
            >
              <RotateCcw className="h-3 w-3" />
              تلاش دوباره
            </button>
          </div>
        )}

        {!playing && !failed && (
          <button
            type="button"
            onClick={toggle}
            aria-label="پخش پیش‌نمایش"
            className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors hover:bg-black/15"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-[#12161f] shadow-lg transition-transform hover:scale-105">
              <Play className="h-4 w-4 translate-x-[1px] fill-current" />
            </span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 border-t border-white/10 px-3 py-2">
        <button
          type="button"
          onClick={toggle}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10.5px] font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        >
          {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          {playing ? "توقف" : "پخش"}
        </button>
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? "روشن کردن صدا" : "بی‌صدا کردن"}
          className="ml-0.5 rounded-md p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          {muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
        </button>
        {title && <span className="mr-auto truncate text-[10px] text-white/35">{title}</span>}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Video upload (shared endpoint)
   ────────────────────────────────────────────────────────────── */

export function UploadFilmButton({
  onUploaded,
  label = "آپلود فیلم",
  className,
}: {
  onUploaded: (url: string) => void;
  label?: string;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file?: File) {
    if (!file || uploading) return;
    setUploading(true);
    setError("");
    try {
      let result: { ok?: boolean; url?: string; error?: string };
      if (supabaseConfigured) {
        const uploaded = await uploadVideoFile(file);
        result = uploaded.ok && uploaded.video
          ? { ok: true, url: uploaded.video.url }
          : { ok: false, error: uploaded.error };
      } else {
        const form = new FormData();
        form.append("file", file);
        form.append("fileType", "video");
        const response = await fetch("/api/admin/academy/upload-video", {
          method: "POST",
          credentials: "same-origin",
          body: form,
        });
        const json = (await response.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
        result = json && response.ok ? json : { ok: false, error: json?.error ?? "upload_failed" };
      }
      if (!result.ok || !result.url) {
        throw new Error(
          result.error === "unsupported_video_type"
            ? "فقط MP4 یا WebM پذیرفته می‌شود."
            : result.error === "file_too_large"
              ? "حجم فایل بیش از حد مجاز است."
              : result.error === "unauthorized"
                ? "برای آپلود باید مدیر باشید."
                : "آپلود انجام نشد؛ دوباره تلاش کنید.",
        );
      }
      onUploaded(result.url as string);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "آپلود انجام نشد.");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <span className="inline-flex items-center gap-1.5">
        <input
          ref={input}
          type="file"
          accept="video/mp4,video/webm"
          className="sr-only"
          onChange={(event) => void upload(event.target.files?.[0])}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => input.current?.click()}
          className={cn(
            "inline-flex h-7 items-center gap-1 rounded-md border border-[#d9dee6] bg-white px-2 text-[10.5px] font-semibold text-foreground transition-colors hover:border-[#4c5fa8] hover:text-[#3b4a8a] disabled:cursor-wait disabled:opacity-60",
            className,
          )}
        >
          {uploading ? <LoaderCircle className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
          {uploading ? "در حال آپلود…" : label}
        </button>
      </span>
      {error && <span role="alert" className="text-[10px] text-[#a13c2f]">{error}</span>}
    </span>
  );
}

/* ──────────────────────────────────────────────────────────────
   Film plate editor
   ────────────────────────────────────────────────────────────── */

export interface FilmDraft {
  src: string;
  poster?: string;
  captionFa?: string;
  captionEn?: string;
}

/**
 * The full film control: upload / path, poster, captions, live player and a
 * reset back to the page's shipped film. `builtIn` is what the page plays when
 * nothing is chosen, so the panel always shows a real, playing film.
 */
export function HeroFilmEditor({
  value,
  builtIn,
  title,
  captionHint,
  showCaptions = true,
  onChange,
  onReset,
  className,
}: {
  /** The saved choice; `undefined`/empty src means «the shipped film». */
  value: FilmDraft | undefined;
  builtIn: { src: string; poster: string; captionFa?: string; captionEn?: string } & {
    sourceLabel: string;
  };
  /** Optional film title, edited where the page shows one. */
  title?: { value: string; onChange: (next: string) => void };
  captionHint?: string;
  showCaptions?: boolean;
  onChange: (patch: Partial<FilmDraft>) => void;
  onReset: () => void;
  className?: string;
}) {
  const src = value?.src?.trim() ?? "";
  const poster = value?.poster?.trim() ?? "";
  const usingBuiltIn = !src;
  const valid = usingBuiltIn || isSafeFilmSource(src);
  const effectiveSrc = usingBuiltIn ? builtIn.src : src;
  const effectivePoster = poster || builtIn.poster;

  return (
    <div className={cn("space-y-3", className)}>
      {/* وضعیت */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border px-3 py-2 text-[11px]",
          usingBuiltIn
            ? "border-[#e3e8ef] bg-[#fafbfc] text-foreground-secondary"
            : valid
              ? "border-[#cfe0cd] bg-[#f3f8f1] text-[#55643a]"
              : "border-[#e9c7c2] bg-[#fdf3f2] text-[#a13c2f]",
        )}
      >
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            usingBuiltIn ? "bg-[#c3cad4]" : valid ? "bg-[#6d7f4b]" : "bg-[#c9564a]",
          )}
        />
        {usingBuiltIn ? (
          <span>
            فیلم پیش‌فرض صفحه: <span className="font-mono text-[10px] text-foreground" dir="ltr">{builtIn.src}</span>
            <span className="text-muted"> · {builtIn.sourceLabel}</span>
          </span>
        ) : valid ? (
          <span>
            فیلم انتخابی شما روی صفحه پخش می‌شود
            <span className="font-mono text-[10px] opacity-70" dir="ltr"> · {fileLabel(src)}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" />
            آدرس فیلم معتبر نیست؛ تا اصلاح نشود صفحه از فیلم پیش‌فرض استفاده می‌کند.
          </span>
        )}
        {!usingBuiltIn && (
          <button
            type="button"
            onClick={onReset}
            className="mr-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-foreground-secondary transition-colors hover:bg-white"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            بازگشت به فیلم پیش‌فرض
          </button>
        )}
      </div>

      {/* عنوان فیلم (اختیاری، فقط جایی که صفحه عنوان دارد) */}
      {title && (
        <label className="block">
          <span className="mb-1 block text-[10.5px] font-medium text-foreground-secondary">عنوان فیلم</span>
          <Input dir="rtl" value={title.value} onChange={(event) => title.onChange(event.target.value)} className="text-[12px]" />
        </label>
      )}

      {/* فایل */}
      <div className="rounded-lg border border-[#e3e8ef] bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Link2 className="h-3.5 w-3.5 text-muted" />
            <span className="text-[11px] font-semibold text-foreground">فایل فیلم</span>
            <span className="rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[9px] text-muted">MP4 / WebM</span>
          </div>
          <UploadFilmButton
            onUploaded={(url) => onChange({ src: url })}
            label={usingBuiltIn ? "آپلود فیلم جدید" : "جایگزینی فیلم"}
          />
        </div>

        {/* آدرس دستی حذف شد: فایل فقط با آپلود یا انتخاب از کتابخانهٔ فیلم‌ها تعیین می‌شود. */}
        <p className="mt-2 flex flex-wrap items-center gap-1 text-[10px] leading-relaxed text-muted">
          {usingBuiltIn ? "فیلم فعلی صفحه" : "فیلم انتخابی شما"}
          {!usingBuiltIn && <span className="font-mono opacity-70" dir="ltr">{fileLabel(src)}</span>}
          {usingBuiltIn && <span className="font-mono opacity-70" dir="ltr">{fileLabel(builtIn.src)}</span>}
        </p>

        {/* پوستر */}
        <div className="mt-3 border-t border-[#f2f4f7] pt-3">
          <div className="flex items-center gap-1.5">
            <ImageIcon className="h-3.5 w-3.5 text-muted" />
            <span className="text-[11px] font-semibold text-foreground">تصویر کاور (پوستر)</span>
            <span className="text-[9.5px] text-muted">— تا شروع پخش دیده می‌شود</span>
          </div>
          <div className="mt-2 flex flex-wrap items-start gap-2">
            {effectivePoster ? (
              <span className="relative h-14 w-24 shrink-0 overflow-hidden rounded-md border border-[#e3e8ef] bg-[#f3f4f6]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={effectivePoster}
                  alt=""
                  className={cn("h-full w-full object-cover", !poster && "opacity-60")}
                />
                {poster && (
                  <button
                    type="button"
                    onClick={() => onChange({ poster: "" })}
                    aria-label="حذف پوستر"
                    className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center rounded bg-black/60 text-white hover:bg-black/80"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                )}
              </span>
            ) : (
              <span className="flex h-14 w-24 shrink-0 items-center justify-center rounded-md border border-dashed border-[#d9dee6] bg-[#fafbfc] text-[#c3cad4]">
                <ImageIcon className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <MediaUploadControl mediaType="image" onUploaded={(next) => onChange({ poster: next })} />
              {poster && (
                <button
                  type="button"
                  onClick={() => onChange({ poster: "" })}
                  className="text-[10px] text-muted underline-offset-2 hover:text-foreground hover:underline"
                >
                  حذف پوستر انتخابی
                </button>
              )}
            </div>
          </div>
          {!poster && (
            <p className="mt-1 text-[10px] text-muted">
              پوستر خالی یعنی همان کاور فعلی صفحه ({builtIn.poster}).
            </p>
          )}
        </div>

        {/* زیرنویس */}
        {showCaptions && (
          <div className="mt-3 border-t border-[#f2f4f7] pt-3">
            <label className="block">
              <span className="mb-1 block text-[10.5px] font-medium text-foreground-secondary">زیرنویس</span>
              <Input
                dir="rtl"
                value={value?.captionFa ?? ""}
                placeholder={builtIn.captionFa ?? captionHint ?? ""}
                onChange={(event) => onChange({ captionFa: event.target.value })}
                className="text-[12px]"
              />
            </label>
          </div>
        )}
      </div>

      {/* پلیر */}
      {valid && effectiveSrc && (
        <FilmPlayer src={effectiveSrc} poster={effectivePoster} title={usingBuiltIn ? "فیلم پیش‌فرض صفحه" : undefined} />
      )}
      {!valid && usingBuiltIn === false && (
        <p className="rounded-lg border border-dashed border-[#e9c7c2] bg-[#fdf3f2] px-3 py-2 text-[10.5px] text-[#a13c2f]">
          پلیر وقتی آدرس معتبر باشد اینجا نمایش داده می‌شود.
        </p>
      )}
    </div>
  );
}

/** Small badge describing where the live film comes from. */
export function FilmSourceBadge({ source }: { source: "built-in" | "lesson" | "panel" }) {
  const label = source === "panel" ? "از پنل" : source === "lesson" ? "پیش‌نمایش درس شاخص" : "فیلم پیش‌فرض سایت";
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#f3f4f6] px-2 py-0.5 text-[9.5px] font-medium text-foreground-secondary">
      <CheckCircle2 className="h-2.5 w-2.5 text-[#6d7f4b]" />
      {label}
    </span>
  );
}