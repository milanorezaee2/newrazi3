"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Link2,
  Play,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { MediaUploadControl } from "@/components/admin/MediaUploadControl";
import {
  fileLabel,
  FilmPlayer,
  makeFilmId,
  UploadFilmButton,
} from "@/components/admin/HeroFilmEditor";
import { isSafeFilmSource, type PagePreviewFilm } from "@/lib/page-settings";
import { cn } from "@/lib/utils";

/**
 * «فیلم‌های پیش‌نمایش» — the preview films shown at the top of a public page.
 *
 * Everything here is optional: an empty list keeps the clip the page already
 * ships with. Films can be uploaded (MP4/WebM) or pointed at a same-origin file,
 * and previewed inside the panel before they go live.
 */

/* ──────────────────────────────────────────────────────────────
   One film row
   ────────────────────────────────────────────────────────────── */

function FilmRow({
  film,
  index,
  total,
  isLive,
  onChange,
  onRemove,
  onMove,
  onMakeLive,
}: {
  film: PagePreviewFilm;
  index: number;
  total: number;
  isLive: boolean;
  onChange: (patch: Partial<PagePreviewFilm>) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  onMakeLive: () => void;
}) {
  /* A film without a file opens straight away, so an added entry is ready to fill in. */
  const [open, setOpen] = useState(!film.src);
  const enabled = film.enabled !== false;
  const validSource = isSafeFilmSource(film.src);

  return (
    <li
      className={cn(
        "border-b border-[#f2f4f7] last:border-b-0",
        !enabled && "bg-[#fbfbfc]",
      )}
    >
      {/* ردیف خلاصه */}
      <div className="flex items-center gap-2.5 px-4 py-2.5">
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold tabular-nums",
            isLive ? "bg-[#8c1f1a] text-white" : enabled ? "bg-[#eef3ee] text-[#6d7f4b]" : "bg-[#f1f3f5] text-muted",
          )}
        >
          {isLive ? <Play className="h-3 w-3 fill-current" /> : index + 1}
        </span>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-start"
        >
          <span className="min-w-0 flex-1">
            <span className={cn("block truncate text-[12px] font-medium", enabled ? "text-foreground" : "text-muted")}>
              {film.titleFa || "بدون عنوان"}
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-muted">
              {isLive ? (
                <span className="font-semibold text-[#8c1f1a]">روی صفحه</span>
              ) : enabled ? (
                <span>فعال، ذخیره در انتظار</span>
              ) : (
                <span>غیرفعال</span>
              )}
              <span className="text-muted/40">|</span>
              <span className="truncate font-mono" dir="ltr">{fileLabel(film.src)}</span>
              {!validSource && (
                <span className="inline-flex items-center gap-0.5 font-sans font-semibold text-[#a13c2f]">
                  <AlertTriangle className="h-2.5 w-2.5" /> آدرس نامعتبر
                </span>
              )}
            </span>
          </span>
          <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-muted transition-transform", open && "rotate-180")} />
        </button>

        {/* اقدام‌های سریع */}
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onChange({ enabled: !enabled })}
            title={enabled ? "غیرفعال کردن" : "فعال کردن"}
            aria-label={enabled ? "غیرفعال کردن فیلم" : "فعال کردن فیلم"}
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded transition-colors",
              enabled ? "text-[#6d7f4b] hover:bg-[#eef3ee]" : "text-muted hover:bg-[#f1f3f5]",
            )}
          >
            {enabled ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            title="بالا"
            aria-label="جابه‌جایی به بالا"
            className="flex h-6 w-6 items-center justify-center rounded text-muted transition-colors hover:bg-[#f1f3f5] disabled:opacity-25"
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            title="پایین"
            aria-label="جابه‌جایی به پایین"
            className="flex h-6 w-6 items-center justify-center rounded text-muted transition-colors hover:bg-[#f1f3f5] disabled:opacity-25"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            title="حذف"
            aria-label="حذف فیلم"
            className="flex h-6 w-6 items-center justify-center rounded text-[#c9564a] transition-colors hover:bg-[#fbf0ee]"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* فرم بازشو */}
      {open && (
        <div className="space-y-3 border-t border-[#f2f4f7] bg-[#fcfcfd] px-4 py-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="عنوان فیلم *">
              <Input
                dir="rtl"
                value={film.titleFa}
                placeholder="فیلم معرفی آکادمی"
                onChange={(event) => onChange({ titleFa: event.target.value })}
              />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="زیرنویس">
              <Input
                dir="rtl"
                value={film.captionFa ?? ""}
                placeholder="۴۵ ثانیه از کارگاه ساخت"
                onChange={(event) => onChange({ captionFa: event.target.value })}
              />
            </Field>
          </div>

          {/* منبع فیلم */}
          <div className="rounded-lg border border-[#e3e8ef] bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5 text-muted" />
                <span className="text-[11px] font-semibold text-foreground">فایل فیلم</span>
                <span className="rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[9px] text-muted">MP4 / WebM</span>
              </div>
              <UploadFilmButton onUploaded={(url) => onChange({ src: url })} />
            </div>

            <div className="mt-2">
              <Input
                dir="ltr"
                value={film.src}
                placeholder="/videos/academy/preview.mp4"
                onChange={(event) => onChange({ src: event.target.value })}
                className={cn(!validSource && film.src && "border-[#e3b4ae] focus:border-[#c9564a]")}
              />
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-muted">
              آدرس باید یک مسیر داخلی سایت باشد (مثل <span className="font-mono" dir="ltr">/videos/…</span>) یا
              فایل آپلودشده در <span className="font-mono" dir="ltr">/api/media/…</span>.
            </p>

            {/* تصویر پوستر */}
            <div className="mt-3 border-t border-[#f2f4f7] pt-3">
              <div className="flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-muted" />
                <span className="text-[11px] font-semibold text-foreground">تصویر کاور (پوستر)</span>
                <span className="text-[9.5px] text-muted">— تا شروع پخش دیده می‌شود</span>
              </div>
              <div className="mt-2 flex flex-wrap items-start gap-2">
                {film.poster ? (
                  <span className="relative h-14 w-24 shrink-0 overflow-hidden rounded-md border border-[#e3e8ef] bg-[#f3f4f6]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={film.poster} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => onChange({ poster: "" })}
                      aria-label="حذف پوستر"
                      className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center rounded bg-black/60 text-white hover:bg-black/80"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ) : (
                  <span className="flex h-14 w-24 shrink-0 items-center justify-center rounded-md border border-dashed border-[#d9dee6] bg-[#fafbfc] text-[#c3cad4]">
                    <ImageIcon className="h-4 w-4" />
                  </span>
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Input
                    dir="ltr"
                    value={film.poster ?? ""}
                    placeholder="/images/education/e04.jpg"
                    onChange={(event) => onChange({ poster: event.target.value })}
                  />
                  <MediaUploadControl mediaType="image" onUploaded={(poster) => onChange({ poster })} />
                </div>
              </div>
            </div>
          </div>

          {/* پلیر پیش‌نمایش */}
          {film.src && validSource && <FilmPlayer src={film.src} poster={film.poster} title={film.titleFa} />}

          {/* اقدام‌های فیلم */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onMakeLive}
              disabled={!enabled || !validSource || isLive}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors",
                isLive
                  ? "cursor-default bg-[#eef3ee] text-[#55643a]"
                  : "bg-[#171b23] text-white hover:bg-[#2a303c] disabled:cursor-not-allowed disabled:bg-[#e3e6eb] disabled:text-[#9aa3b0]",
              )}
            >
              {isLive ? <CheckCircle2 className="h-3 w-3" /> : <Film className="h-3 w-3" />}
              {isLive ? "هم‌اکنون روی صفحه" : "نمایش این فیلم روی صفحه"}
            </button>
            <span className="text-[10px] text-muted">
              فیلم اولِ فعال روی صفحه پخش می‌شود.
            </span>
            <button
              type="button"
              onClick={onRemove}
              className="mr-auto inline-flex items-center gap-1 rounded-lg border border-[#e9c7c2] px-2 py-1.5 text-[10.5px] font-medium text-[#a13c2f] transition-colors hover:bg-[#fbf0ee]"
            >
              <Trash2 className="h-3 w-3" />
              حذف فیلم
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/* ──────────────────────────────────────────────────────────────
   Section
   ────────────────────────────────────────────────────────────── */

export function PagePreviewFilmsEditor({
  films,
  pageLabel,
  livePath,
  onChange,
}: {
  films: PagePreviewFilm[];
  pageLabel: string;
  livePath: string;
  onChange: (films: PagePreviewFilm[]) => void;
}) {
  const liveFilm = films.find((film) => film.enabled !== false && isSafeFilmSource(film.src)) ?? null;

  const patch = (id: string, next: Partial<PagePreviewFilm>) => {
    onChange(films.map((film) => (film.id === id ? { ...film, ...next } : film)));
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= films.length) return;
    const list = [...films];
    [list[index], list[target]] = [list[target], list[index]];
    onChange(list);
  };

  const add = () => {
    onChange([
      ...films,
      {
        id: makeFilmId(),
        titleFa: `فیلم پیش‌نمایش ${films.length + 1}`,
        titleEn: "",
        src: "",
        poster: "",
        captionFa: "",
        captionEn: "",
        enabled: true,
      },
    ]);
  };

  const makeLive = (id: string) => {
    const index = films.findIndex((film) => film.id === id);
    if (index <= 0) return;
    const list = [...films];
    const [film] = list.splice(index, 1);
    list.unshift({ ...film, enabled: true });
    onChange(list);
  };

  const enabledCount = films.filter((film) => film.enabled !== false).length;

  return (
    <section className="space-y-3">
      {/* سربرگ */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f8f1e2] text-[#8c6820]">
            <Film className="h-4 w-4" />
          </span>
          <div>
            <h3 className="flex items-baseline gap-2 text-[14px] font-semibold text-foreground">
              فیلم‌های پیش‌نمایش
              <span className="text-[11px] font-medium tabular-nums text-muted">
                {films.length.toLocaleString("fa-IR")} فیلم
              </span>
            </h3>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
              فیلم معرفی صفحهٔ {pageLabel} — آپلود کنید، پیش‌نمایش بگیرید و انتخاب کنید کدام روی صفحه پخش شود.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={livePath}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-[#e3e8ef] bg-white px-2.5 py-1.5 text-[11px] font-medium text-foreground-secondary transition-colors hover:border-[#c9d0da] hover:text-foreground"
          >
            <ArrowUpRight className="h-3 w-3" />
            دیدن صفحه
          </a>
          <button
            type="button"
            onClick={add}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#171b23] px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2a303c]"
          >
            <Plus className="h-3 w-3" />
            افزودن فیلم
          </button>
        </div>
      </div>

      {/* وضعیت فعلی صفحه */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border px-3 py-2 text-[11px]",
          liveFilm
            ? "border-[#cfe0cd] bg-[#f3f8f1] text-[#55643a]"
            : "border-[#e3e8ef] bg-[#fafbfc] text-muted",
        )}
      >
        <span className={cn("h-1.5 w-1.5 rounded-full", liveFilm ? "bg-[#6d7f4b]" : "bg-[#c3cad4]")} />
        {liveFilm ? (
          <>
            <span>روی صفحه: <span className="font-semibold text-foreground">{liveFilm.titleFa}</span></span>
            <span className="font-mono text-[10px] opacity-70" dir="ltr">{fileLabel(liveFilm.src)}</span>
          </>
        ) : (
          <>
            <span>هیچ فیلمی انتخاب نشده — صفحه از فیلم پیش‌فرض خودش استفاده می‌کند.</span>
          </>
        )}
        {enabledCount > 1 && (
          <span className="mr-auto inline-flex items-center gap-1 text-[10px] opacity-80">
            <Clock className="h-2.5 w-2.5" />
            {enabledCount.toLocaleString("fa-IR")} فیلم فعال؛ اولی پخش می‌شود
          </span>
        )}
      </div>

      {/* فهرست */}
      {films.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[#d9dee6] bg-white px-5 py-10 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f8f1e2] text-[#8c6820]">
            <Film className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[12.5px] font-semibold text-foreground">هنوز فیلمی اضافه نشده است</p>
            <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-muted">
              صفحهٔ {pageLabel} با فیلم پیش‌فرض خودش کار می‌کند. برای نمایش فیلم اختصاصی، یکی اضافه کنید.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={add}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#171b23] px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#2a303c]"
            >
              <Plus className="h-3 w-3" />
              افزودن اولین فیلم
            </button>
            <Button variant="outline" size="sm" onClick={add} className="gap-1.5">
              <Upload className="h-3.5 w-3.5" />
              آپلود ویدیو
            </Button>
          </div>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-[#e3e8ef] bg-white">
          {films.map((film, index) => (
            <FilmRow
              key={film.id}
              film={film}
              index={index}
              total={films.length}
              isLive={liveFilm?.id === film.id}
              onChange={(next) => patch(film.id, next)}
              onRemove={() => onChange(films.filter((entry) => entry.id !== film.id))}
              onMove={(direction) => move(index, direction)}
              onMakeLive={() => makeLive(film.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
