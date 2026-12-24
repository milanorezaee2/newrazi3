"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Film,
  Image as ImageIcon,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Input";
import { MediaUploadControl } from "@/components/admin/MediaUploadControl";
import { HeroFilmEditor, FilmSourceBadge, type FilmDraft } from "@/components/admin/HeroFilmEditor";
import { HERO_TEXT_EFFECTS, heroTextEffect } from "@/lib/page-settings";
import { AdminAcademyHeroPreview } from "@/components/admin/AdminAcademyHeroPreview";
import { PortfolioHeroVideo } from "@/components/portfolio/PortfolioHeroVideo";
import { CinematicBackdrop } from "@/components/ui/CinematicBackdrop";
import { useLocale } from "@/components/providers/AppProviders";
import type { PageHeroFilm, PageHeroSettings, PageHeroSlide, ResolvedHeroFilm } from "@/lib/page-settings";
import type { PortfolioHeroSettings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { supabaseConfigured } from "@/lib/supabase/client";
import { listMediaLibrary } from "@/lib/supabase/media";

const INTERVAL_OPTIONS = [
  { value: 0, label: "بدون چرخش (تصویر ثابت)" },
  { value: 5000, label: "۵ ثانیه" },
  { value: 7000, label: "۷ ثانیه" },
  { value: 7500, label: "۷٫۵ ثانیه" },
  { value: 9000, label: "۹ ثانیه" },
  { value: 12000, label: "۱۲ ثانیه" },
];

/** Library images, fetched once per panel session. */
export function useMediaLibrary(enabled: boolean) {
  const [files, setFiles] = useState<{ path: string; name: string; folder: string }[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled || files || failed) return;
    let active = true;
    const request = supabaseConfigured
      ? listMediaLibrary().then((files) => ({ files }))
      : fetch("/api/admin/media-library", { credentials: "same-origin", cache: "no-store" })
          .then((response) => (response.ok ? response.json() : Promise.reject(new Error("unavailable"))));
    request
      .then((payload: { files?: { path: string; name: string; folder: string }[] }) => {
        if (active) setFiles(payload.files ?? []);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [enabled, failed, files]);

  return { files, failed };
}

/** Image picker dialog: shipped library + upload. */
export function MediaPicker({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (path: string) => void;
}) {
  const { files, failed } = useMediaLibrary(open);
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    if (!files) return [];
    const q = query.trim().toLowerCase();
    return q ? files.filter((file) => file.path.toLowerCase().includes(q)) : files;
  }, [files, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ImageIcon className="h-4 w-4 text-accent" />
            انتخاب تصویر
          </h3>
          <button onClick={onClose} className="rounded-md p-1 text-muted hover:bg-background-secondary" aria-label="بستن">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جستجو در کتابخانهٔ تصاویر…"
              className="w-full rounded-lg border border-border bg-white py-2 pr-8 pl-3 text-sm focus:outline-none focus:ring-2 focus:ring-accent/30"
              dir="rtl"
            />
          </div>
          <MediaUploadControl
            mediaType="image"
            onUploaded={(url) => {
              onPick(url);
              onClose();
            }}
          />
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {failed && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              فهرست کتابخانه دریافت نشد؛ می‌توانید مسیر تصویر را دستی وارد کنید یا فایل را آپلود کنید.
            </p>
          )}
          {!files && !failed && (
            <p className="flex items-center justify-center gap-2 py-12 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" /> در حال بارگذاری…
            </p>
          )}
          {files && filtered.length === 0 && (
            <p className="py-12 text-center text-sm text-muted">تصویری پیدا نشد.</p>
          )}
          {filtered.length > 0 && (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {filtered.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => {
                    onPick(file.path);
                    onClose();
                  }}
                  className="group overflow-hidden rounded-lg border border-border text-right transition-colors hover:border-accent"
                  title={file.path}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={file.path} alt={file.name} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                  <span className="block truncate px-2 py-1 text-[10px] text-muted group-hover:text-accent">{file.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Cinematic hero control: the slide sequence, its pace, its scrim, and the copy
 * overrides. Every change is previewed live on the right before it is saved.
 */
export function PageHeroManager({
  hero,
  onChange,
  page,
  liveFilm,
  portfolioSettings,
  filmOptions,
}: {
  hero: PageHeroSettings;
  onChange: (next: PageHeroSettings) => void;
  page: "portfolio" | "academy";
  /** The clip this hero actually plays when nothing is chosen. */
  liveFilm?: ResolvedHeroFilm;
  /** Typography and film framing already configured in the portfolio style tab. */
  portfolioSettings?: PortfolioHeroSettings;
  /** Other films already in the page's library, offered as one-click presets. */
  filmOptions?: { id: string; title: string; src: string; poster?: string }[];
}) {
  const { locale, dir } = useLocale();
  const [picking, setPicking] = useState<number | null>(null);
  const [preview, setPreview] = useState(0);
  const [advanced, setAdvanced] = useState(true);

  const patch = (value: Partial<PageHeroSettings>) => onChange({ ...hero, ...value });

  const updateSlide = (index: number, value: Partial<PageHeroSlide>) => {
    patch({ slides: hero.slides.map((slide, i) => (i === index ? { ...slide, ...value } : slide)) });
  };

  const removeSlide = (index: number) => {
    if (page === "portfolio" && !window.confirm(`فریم ${index + 1} حذف شود؟ این کار از CMS ذخیره‌شده پس از زدن «ذخیره تغییرات» اعمال می‌شود.`)) return;
    const nextSlides = hero.slides.filter((_, i) => i !== index);
    patch({ slides: nextSlides });
    setPreview((current) => {
      if (!nextSlides.length) return 0;
      if (current > index) return current - 1;
      if (current === index) return Math.min(index, nextSlides.length - 1);
      return current;
    });
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= hero.slides.length) return;
    const next = [...hero.slides];
    [next[index], next[target]] = [next[target], next[index]];
    patch({ slides: next });
    setPreview((current) => current === index ? target : current === target ? index : current);
  };

  const addSlide = (src = "") => {
    const nextIndex = hero.slides.length;
    patch({
      slides: [
        ...hero.slides,
        { id: `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, src, captionFa: "", captionEn: "" },
      ],
    });
    setPreview(nextIndex);
  };

  const active = hero.slides[Math.min(preview, Math.max(0, hero.slides.length - 1))];
  const scrimAlpha = (Math.min(90, Math.max(0, hero.scrim)) / 100).toFixed(2);
  const textEffect = heroTextEffect(hero.textEffect);
  const academyFilmSrc = hero.film?.src || liveFilm?.src || "/videos/academy/preview.mp4";
  const academyFilmPoster = hero.film?.poster || liveFilm?.poster || active?.src || "";
  const portfolioFilmSrc = hero.film?.src || liveFilm?.src || "/videos/academy/preview.mp4";
  const portfolioFilmPoster = hero.film?.poster || liveFilm?.poster || active?.src || "/images/portfolios/pf-process.jpg";
  const portfolioEyebrow = (locale === "fa" ? hero.eyebrowFa : hero.eyebrowEn) || (locale === "fa" ? portfolioSettings?.eyebrowFa : portfolioSettings?.eyebrowEn) || "";
  const portfolioTitleLine1 = (locale === "fa" ? hero.titleFa : hero.titleEn) || (locale === "fa" ? portfolioSettings?.titleLine1Fa : portfolioSettings?.titleLine1En) || "";
  const portfolioTitleLine2 = (locale === "fa" ? hero.titleLine2Fa : hero.titleLine2En) || (locale === "fa" ? portfolioSettings?.titleLine2Fa : portfolioSettings?.titleLine2En) || "";
  const portfolioSubtitle = (locale === "fa" ? hero.subtitleFa : hero.subtitleEn) || (locale === "fa" ? portfolioSettings?.descFa : portfolioSettings?.descEn) || "";
  const portfolioSlides = hero.slides.filter((slide) => slide.src).map((slide) => ({
    src: slide.src,
    caption: (locale === "fa" ? slide.captionFa : slide.captionEn) || slide.captionFa || slide.captionEn,
  }));
  const portfolioSlideIndexes = hero.slides.flatMap((slide, index) => slide.src ? [index] : []);
  const selectedPortfolioSlideIndex = portfolioSlideIndexes.findIndex((index) => index >= preview);
  const portfolioPreviewFrameIndex = selectedPortfolioSlideIndex < 0
    ? Math.max(0, portfolioSlideIndexes.length - 1)
    : selectedPortfolioSlideIndex;
  const portfolioTextField = (
    label: string,
    value: string | undefined,
    onValue: (next: string) => void,
    placeholder: string,
  ) => (
    <Field label={label}>
      <div className="flex min-w-0 items-center gap-1.5">
        <Input value={value ?? ""} onChange={(event) => onValue(event.target.value)} placeholder={placeholder} />
        <button
          type="button"
          onClick={() => onValue("")}
          disabled={!value}
          aria-label={`پاک‌کردن ${label} و بازگشت به پیش‌فرض`}
          title="حذف متن سفارشی و بازگشت به پیش‌فرض"
          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-border px-2 text-[10px] text-muted transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-35"
        >
          <RotateCcw className="h-3 w-3" />
          پاک‌کردن
        </button>
      </div>
    </Field>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        {/* Sequence */}
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">توالی سینمایی هیرو</h3>
              <p className="mt-1 text-xs text-muted">
                {hero.slides.length.toLocaleString("fa-IR")} فریم — با کراس‌فید و حرکت آهسته نمایش داده می‌شوند. اگر خالی باشد، تصویر ثابت پیش‌فرض صفحه می‌ماند؛ حذف فریم، فایل اصلی کتابخانه را پاک نمی‌کند.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setPicking(-1)} className="flex items-center gap-1.5">
                <ImageIcon className="h-4 w-4" /> افزودن از کتابخانه
              </Button>
              <Button onClick={() => addSlide()} className="flex items-center gap-1.5">
                <Plus className="h-4 w-4" /> فریم خالی
              </Button>
            </div>
          </div>

          {hero.slides.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-border bg-[#fbfcfd] px-4 py-7 text-center">
              <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-white text-accent shadow-sm"><ImageIcon className="h-5 w-5" /></span>
              <p className="mt-3 text-sm font-medium text-foreground">توالی تصویر هنوز ساخته نشده</p>
              <p className="mx-auto mt-1 max-w-sm text-[11px] leading-5 text-muted">یک تصویر از کتابخانه انتخاب یا آپلود کنید، یا ابتدا یک فریم خالی بسازید و بعد تصویرش را تعیین کنید. تا آن زمان تصویر پیش‌فرض صفحه نمایش داده می‌شود.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button variant="outline" onClick={() => setPicking(-1)} className="flex items-center gap-1.5"><ImageIcon className="h-3.5 w-3.5" />افزودن تصویر</Button>
                <Button onClick={() => addSlide()} className="flex items-center gap-1.5"><Plus className="h-3.5 w-3.5" />ساخت فریم خالی</Button>
              </div>
            </div>
          ) : (
            <ul className="mt-4 space-y-2">
              {hero.slides.map((slide, index) => (
                <li
                  key={slide.id}
                  className={cn(
                    "flex flex-wrap items-center gap-3 rounded-lg border p-2 transition-colors",
                    index === preview ? "border-accent/60 bg-accent/[0.04]" : "border-border",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setPreview(index)}
                    className="relative h-14 w-20 shrink-0 overflow-hidden rounded-md bg-background-secondary"
                    aria-label={`نمایش فریم ${index + 1} در پیش‌نمایش`}
                    aria-pressed={index === preview}
                    title={`نمایش فریم ${index + 1} در پیش‌نمایش زنده`}
                  >
                    {slide.src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={slide.src} alt="" className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <ImageIcon className="mx-auto h-5 w-5 text-muted" />
                    )}
                    <span className="absolute bottom-0 left-0 bg-black/60 px-1 text-[9px] tabular text-white">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    {/* آدرس دستی حذف شد؛ تصویر فریم فقط از دکمهٔ «انتخاب» می‌آید. */}
                    <div className="flex min-w-0 items-center gap-2">
                      <p className="truncate text-[11px] text-foreground-secondary" dir="ltr">
                        {slide.src || "تصویری برای این فریم انتخاب نشده"}
                      </p>
                      {index === preview && <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[9px] font-medium text-accent">در پیش‌نمایش</span>}
                    </div>
                    {page === "academy" && (
                      <div className="mt-1.5">
                        <Input
                          value={slide.captionFa ?? ""}
                          onChange={(event) => updateSlide(index, { captionFa: event.target.value })}
                          placeholder="عنوان فریم"
                          className="text-xs"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPicking(index)}
                      title={slide.src ? "جایگزینی تصویر این فریم" : "انتخاب تصویر برای این فریم"}
                      className="rounded-md border border-border px-2 py-1 text-[11px] text-muted hover:border-accent hover:text-accent"
                    >
                      {slide.src ? "جایگزینی تصویر" : "انتخاب تصویر"}
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSlide(index, -1)}
                      disabled={index === 0}
                      className="rounded-md border border-border p-1 text-muted hover:bg-background-secondary disabled:opacity-30"
                      aria-label="بالا"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSlide(index, 1)}
                      disabled={index === hero.slides.length - 1}
                      className="rounded-md border border-border p-1 text-muted hover:bg-background-secondary disabled:opacity-30"
                      aria-label="پایین"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSlide(index)}
                      className="rounded-md border border-red-200 p-1 text-red-600 hover:bg-red-50"
                      aria-label={`حذف فریم ${index + 1}`}
                      title="حذف این فریم از توالی"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ── فیلم هیرو: همان کادری که روی صفحه پخش می‌شود ── */}
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f8f1e2] text-[#8c6820]">
                <Film className="h-3.5 w-3.5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-foreground">فیلم کادر هیرو</h3>
                <p className="mt-0.5 text-xs leading-6 text-muted">
                  فیلمی که داخل کادر پیش‌نمایش هیرو پخش می‌شود. بدون انتخاب، همان فیلم فعلی صفحه می‌ماند.
                </p>
              </div>
            </div>
            {liveFilm && <FilmSourceBadge source={liveFilm.source} />}
          </div>

          {filmOptions && filmOptions.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-muted">از کتابخانه:</span>
              {filmOptions.map((film) => (
                <button
                  key={film.id}
                  type="button"
                  onClick={() => patch({ film: { src: film.src, ...(film.poster ? { poster: film.poster } : {}) } })}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] transition-colors",
                    hero.film?.src === film.src
                      ? "border-[#cfe0cd] bg-[#f3f8f1] text-[#55643a]"
                      : "border-[#e3e8ef] text-foreground-secondary hover:border-accent/60",
                  )}
                >
                  <Film className="h-2.5 w-2.5" />
                  {film.title}
                </button>
              ))}
            </div>
          )}

          <HeroFilmEditor
            className="mt-3"
            showCaptions={false}
            value={hero.film as FilmDraft | undefined}
            builtIn={{
              src: liveFilm?.src ?? "/videos/academy/preview.mp4",
              poster: liveFilm?.poster ?? "",
              captionFa: liveFilm?.captionFa,
              captionEn: liveFilm?.captionEn,
              sourceLabel:
                liveFilm?.source === "lesson" ? "پیش‌نمایش درس شاخص" : "فیلم پیش‌فرض سایت",
            }}
            onChange={(next) =>
              patch({ film: next.src?.trim() ? ({ ...hero.film, ...next } as PageHeroFilm) : undefined })
            }
            onReset={() => patch({ film: undefined })}
          />
        </div>

        {/* Pace + scrim */}
        <div className="grid gap-4 rounded-xl border border-border bg-white p-4 sm:grid-cols-2">
          <Field label="سرعت چرخش">
            <Select value={hero.intervalMs} onChange={(event) => patch({ intervalMs: Number(event.target.value) })}>
              {INTERVAL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
          </Field>
          <Field label={`شدت پوشش تیرگی — ${hero.scrim}٪`}>
            <input
              type="range"
              min={10}
              max={90}
              step={5}
              value={hero.scrim}
              onChange={(event) => patch({ scrim: Number(event.target.value) })}
              className="mt-2 w-full accent-accent"
            />
            <p className="mt-1 text-[11px] text-muted">کمتر = عکس روشن‌تر؛ بیشتر = متن خواناتر.</p>
          </Field>
        </div>

        {/* Responsive size and photo framing. Zero minimum keeps the original layout. */}
        <div className="rounded-xl border border-border bg-white p-4">
          <h3 className="text-sm font-semibold text-foreground">اندازه و قاب پس‌زمینه</h3>
          <p className="mt-1 text-xs leading-6 text-muted">
            ارتفاع، حداقل اندازه است؛ هیرو برای نمایش کامل محتوا در صورت نیاز بزرگ‌تر می‌شود. صفر یعنی اندازهٔ خودکار فعلی.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="حداقل ارتفاع در موبایل (پیکسل)">
              <Input type="number" min={0} max={2200} step={10} value={hero.minHeightMobile}
                onChange={(event) => patch({ minHeightMobile: Math.min(2200, Math.max(0, Number(event.target.value) || 0)) })} />
            </Field>
            <Field label="حداقل ارتفاع در دسکتاپ و تبلت (پیکسل)">
              <Input type="number" min={0} max={2200} step={10} value={hero.minHeightDesktop}
                onChange={(event) => patch({ minHeightDesktop: Math.min(2200, Math.max(0, Number(event.target.value) || 0)) })} />
            </Field>
            <Field label={`موقعیت افقی تصویر — ${hero.focusX}٪`}>
              <input type="range" min={0} max={100} value={hero.focusX}
                onChange={(event) => patch({ focusX: Number(event.target.value) })} className="mt-2 w-full accent-accent" />
            </Field>
            <Field label={`موقعیت عمودی تصویر — ${hero.focusY}٪`}>
              <input type="range" min={0} max={100} value={hero.focusY}
                onChange={(event) => patch({ focusY: Number(event.target.value) })} className="mt-2 w-full accent-accent" />
            </Field>
          </div>
          <p className="mt-3 text-[11px] text-muted">موقعیت ۵۰٪، تصویر را در مرکز قاب نگه می‌دارد. این تنظیمات برای تمام فریم‌های این صفحه اعمال می‌شوند.</p>
        </div>

        {/* Copy overrides */}
        <div className="rounded-xl border border-border bg-white p-4">
          <button
            type="button"
            onClick={() => setAdvanced((value) => !value)}
            className="flex w-full items-center justify-between text-sm font-semibold text-foreground"
          >
            <span className="flex items-center gap-2">
              متن، افکت و دکمه‌های هیرو
              <span className="rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[9.5px] font-normal text-muted">اختیاری</span>
            </span>
            <ChevronDown className={cn("h-4 w-4 text-muted transition-transform", advanced && "rotate-180")} />
          </button>
          {advanced && (
            <>
            {page === "portfolio" ? (
              <div className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  {portfolioTextField("برچسب بالا", hero.eyebrowFa, (value) => patch({ eyebrowFa: value }), portfolioSettings?.eyebrowFa || "روایت یک نگاه، از نقش تا فضا")}
                  {portfolioTextField("تیتر — خط اول", hero.titleFa, (value) => patch({ titleFa: value }), portfolioSettings?.titleLine1Fa || "از یک نقش،")}
                  <Field label="تیتر — خط دوم سبزآبی">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Input value={hero.titleLine2Fa ?? ""} onChange={(event) => patch({ titleLine2Fa: event.target.value })} placeholder={portfolioSettings?.titleLine2Fa || "به یک جهان."} />
                      <button type="button" onClick={() => patch({ titleLine2Fa: "" })} disabled={!hero.titleLine2Fa} aria-label="پاک‌کردن خط دوم و بازگشت به پیش‌فرض" title="حذف متن سفارشی و بازگشت به پیش‌فرض" className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-border px-2 text-[10px] text-muted transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-35">
                        <RotateCcw className="h-3 w-3" />پاک‌کردن
                      </button>
                    </div>
                  </Field>
                  {portfolioTextField("زیرتیتر", hero.subtitleFa, (value) => patch({ subtitleFa: value }), portfolioSettings?.descFa || "توضیح کوتاه هیرو")}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#f7f8fa] px-3 py-2">
                  <p className="text-[10.5px] leading-relaxed text-muted">فیلد خالی یعنی استفاده از متن پیش‌فرض فعلی. پاک‌کردن، محتوای اصلی را حذف نمی‌کند؛ فقط بازنویسی سفارشی را برمی‌گرداند.</p>
                  <button type="button" onClick={() => patch({ eyebrowFa: "", titleFa: "", titleLine2Fa: "", subtitleFa: "" })} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium text-accent hover:bg-white">
                    <RotateCcw className="h-3 w-3" />بازنشانی همهٔ متن‌ها
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field label="برچسب بالا">
                  <Input value={hero.eyebrowFa ?? ""} onChange={(event) => patch({ eyebrowFa: event.target.value })} placeholder="مقدار پیش‌فرض" />
                </Field>
                <Field label="تیتر — خط اول">
                  <Input value={hero.titleFa ?? ""} onChange={(event) => patch({ titleFa: event.target.value })} placeholder="مقدار پیش‌فرض" />
                </Field>
                <Field label="تیتر — خط دوم برجسته">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <Input value={hero.titleLine2Fa ?? ""} onChange={(event) => patch({ titleLine2Fa: event.target.value })} placeholder="یاد بگیر، بساز، بفروش." />
                    <button type="button" onClick={() => patch({ titleLine2Fa: "" })} disabled={!hero.titleLine2Fa} aria-label="بازگشت خط دوم تیتر به متن پیش‌فرض" className="inline-flex h-9 shrink-0 items-center rounded-lg border border-border px-2 text-[10px] text-muted hover:border-accent hover:text-accent disabled:opacity-35"><RotateCcw className="h-3 w-3" /></button>
                  </div>
                </Field>
                <Field label="زیرتیتر">
                  <Input value={hero.subtitleFa ?? ""} onChange={(event) => patch({ subtitleFa: event.target.value })} placeholder="مقدار پیش‌فرض" />
                </Field>
                <p className="text-[10.5px] leading-relaxed text-muted sm:col-span-2">
                  فیلد خالی = همان متن فعلی سایت. ویرایشگر روی متن هیروی صفحه اثر می‌گذارد.
                </p>
              </div>
            )}

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {/* نمایش متن — six entrances, one choice. */}
              <div className="rounded-lg border border-border bg-[#fbfcfd] p-3 sm:col-span-2">
                <p className="mb-2 text-[12px] font-medium text-foreground">افکت نمایش متن هیرو</p>
                <div className="flex flex-wrap gap-1.5">
                  {HERO_TEXT_EFFECTS.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => patch({ textEffect: entry.id })}
                      title={entry.hintFa}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                        (hero.textEffect ?? "fade") === entry.id
                          ? "border-accent bg-accent-soft font-semibold text-accent"
                          : "border-border text-foreground-secondary hover:bg-white",
                      )}
                    >
                      {entry.labelFa}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                  فقط روی متن هیرو اثر می‌گذارد؛ برای کاربری که حرکت کمتر می‌خواهد، انیمیشن بدون اجرا نمایش داده می‌شود.
                </p>
              </div>

              {/* هاله — one switch, no extra cards. */}
              <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-[#fbfcfd] px-3 py-2 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={hero.glow !== false}
                  onChange={(event) => patch({ glow: event.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-accent"
                />
                <span className="min-w-0">
                  <span className="block text-[12px] font-medium text-foreground">هالهٔ نور پشت تیتر</span>
                  <span className="block text-[10.5px] leading-relaxed text-muted">
                    خاموش = هیرو بدون هاله؛ تصویر و متن دست‌نخورده می‌مانند.
                  </span>
                </span>
              </label>

              {/* دکمه‌ها — label and target for each of the two buttons. */}
              {(["primary", "secondary"] as const).map((which) => {
                const cta = which === "primary" ? hero.primaryCta : hero.secondaryCta;
                const setCta = (value: { labelFa?: string; href?: string }) =>
                  patch(which === "primary" ? { primaryCta: value } : { secondaryCta: value });
                return (
                  <div key={which} className="grid gap-3 rounded-lg border border-border bg-[#fbfcfd] p-3 sm:col-span-2 sm:grid-cols-3">
                    <div className="flex items-center justify-between gap-2 sm:col-span-3">
                      <p className="text-[11px] font-semibold text-foreground">
                        {which === "primary" ? "دکمهٔ اصلی" : "دکمهٔ دوم"}
                        <span className="ms-1 font-normal text-muted">— خالی = متن و مقصد پیش‌فرض</span>
                      </p>
                      <button type="button" onClick={() => setCta({ ...cta, labelFa: "", href: "" })} disabled={!cta?.labelFa && !cta?.href} className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10px] text-muted hover:bg-white hover:text-accent disabled:opacity-35">
                        <RotateCcw className="h-3 w-3" />بازنشانی
                      </button>
                    </div>
                    <Field label="نام دکمه">
                      <Input
                        value={cta?.labelFa ?? ""}
                        onChange={(event) => setCta({ ...cta, labelFa: event.target.value })}
                        placeholder={which === "primary" ? (page === "portfolio" ? "کشف آثار و پروژه‌ها" : "شروع یادگیری") : page === "portfolio" ? "آشنایی با مدرس" : "دورهٔ شاخص"}
                      />
                    </Field>
                    <Field label="لینک دکمه" hint="مسیر داخلی مثل /academy یا لنگر مثل #works">
                      <Input
                        dir="ltr"
                        value={cta?.href ?? ""}
                        onChange={(event) => setCta({ ...cta, href: event.target.value })}
                        placeholder={which === "primary" ? (page === "portfolio" ? "#works" : "#courses") : page === "portfolio" ? "#about" : "/academy"}
                      />
                    </Field>
                    <div className="flex items-end">
                      <span className="text-[10.5px] leading-relaxed text-muted">
                        لینک باید با <code dir="ltr">#</code>، <code dir="ltr">/</code> یا <code dir="ltr">https://</code> شروع شود.
                      </span>
                    </div>
                  </div>
                );
              })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Live preview */}
      <div className="lg:sticky lg:top-4 lg:self-start">
        <div className="overflow-hidden rounded-xl border border-border bg-[#0d1512]">
          <div className="relative aspect-[4/5] overflow-hidden sm:aspect-[16/10]">
            {page === "portfolio" ? (
              <>
                <CinematicBackdrop
                  slides={portfolioSlides.length ? portfolioSlides : [{ src: "/images/hero/hero-back.webp" }]}
                  selectedIndex={portfolioPreviewFrameIndex}
                  onSelect={(frameIndex) => {
                    const slideIndex = portfolioSlideIndexes[frameIndex];
                    if (slideIndex !== undefined) setPreview(slideIndex);
                  }}
                  interval={hero.intervalMs}
                  scrim="light"
                  tint={hero.scrim}
                  focusX={hero.focusX}
                  focusY={hero.focusY}
                />
                {hero.glow !== false && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 start-0 z-[1] w-[70%] bg-[radial-gradient(60%_55%_at_25%_45%,rgba(143,208,196,0.16)_0%,rgba(13,21,18,0)_70%)]"
                  />
                )}
                <div className="pointer-events-none relative z-10 grid h-full grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] items-center gap-2 p-3 text-white sm:gap-3 sm:p-4" dir={dir}>
                  <div className={cn("min-w-0", textEffect.wrapper)}>
                    <div className="flex items-center gap-2">
                      <span className="h-px w-5 shrink-0 bg-[#8fd0c4]/70" aria-hidden />
                      <p className="text-[7px] font-semibold uppercase tracking-[0.12em] text-[#8fd0c4] sm:text-[8px]">
                        {portfolioEyebrow}
                      </p>
                    </div>
                    <h1 className="mt-2 font-display text-[clamp(13px,2.6vw,21px)] leading-[1.2] tracking-tight">
                      <span className={cn("block", textEffect.line(0).className)} style={textEffect.line(0).style}>{portfolioTitleLine1}</span>
                      {portfolioTitleLine2 && (
                        <span className={cn("mt-0.5 block text-[#8fd0c4]", textEffect.line(1).className)} style={textEffect.line(1).style}>
                          {portfolioTitleLine2}
                        </span>
                      )}
                    </h1>
                    <p className={cn("mt-2 line-clamp-3 text-[7px] leading-[1.6] text-white/70 sm:text-[8px]", textEffect.line(2).className)} style={textEffect.line(2).style}>
                      {portfolioSubtitle}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:mt-3">
                      <span className="inline-flex min-h-6 items-center justify-center gap-1 rounded-full bg-[#0f6d61] px-2 text-[7px] font-semibold text-white shadow-sm">
                        {((locale === "fa" ? hero.primaryCta?.labelFa : hero.primaryCta?.labelEn) || (locale === "fa" ? "کشف آثار و پروژه‌ها" : "Explore the work"))}
                        <ArrowUpRight className="h-2.5 w-2.5 rtl-flip" aria-hidden />
                      </span>
                      <span className="inline-flex min-h-6 items-center justify-center gap-1 rounded-full border border-white/25 px-2 text-[7px] text-white/85">
                        {((locale === "fa" ? hero.secondaryCta?.labelFa : hero.secondaryCta?.labelEn) || (locale === "fa" ? "آشنایی با مدرس" : "Meet the instructor"))}
                        <ArrowDown className="h-2.5 w-2.5" aria-hidden />
                      </span>
                    </div>
                  </div>
                  <div className="pointer-events-auto mx-auto w-full min-w-0">
                    <PortfolioHeroVideo
                      src={portfolioFilmSrc}
                      poster={portfolioFilmPoster}
                      locale={locale}
                      offsetLeft={portfolioSettings?.videoOffsetLeft ?? 0}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                {active?.src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={active.src} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${hero.focusX}% ${hero.focusY}%` }} />
                ) : (
                  <div className="absolute inset-0 grid place-items-center text-xs text-white/40">بدون فریم</div>
                )}
                <div className="absolute inset-0" style={{ backgroundColor: `rgba(13,21,18,${scrimAlpha})` }} />
                {hero.glow !== false && (
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(75%_55%_at_80%_0%,rgba(201,162,39,0.16)_0%,transparent_60%)]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d1512]/75 via-transparent to-transparent" />
                <div className="relative grid h-full grid-cols-[1.05fr_.95fr] items-center gap-2.5 p-3 text-white sm:gap-4 sm:p-5" dir="rtl">
                  <div className={cn("min-w-0", textEffect.wrapper)}>
                    <p className="text-[8px] font-semibold text-[#8fd0c4] sm:text-[9px]">
                      {hero.eyebrowFa || "آکادمی"}
                    </p>
                    <h1 className={cn("mt-2 text-balance text-[clamp(14px,2.1vw,22px)] font-bold leading-[1.35]", textEffect.line(0).className)} style={textEffect.line(0).style}>
                      <><span className="block">{hero.titleFa || "آکادمی آتلیه رزی"}</span><span className="mt-0.5 block text-[#e4cba4]">{hero.titleLine2Fa || "یاد بگیر، بساز، بفروش."}</span></>
                    </h1>
                    <p className={cn("mt-2 line-clamp-3 text-[8px] leading-[1.8] text-white/75 sm:text-[9px]", textEffect.line(1).className)} style={textEffect.line(1).style}>
                      {hero.subtitleFa || "دوره‌های تخصصی طراحی پترن، ورکشاپ‌های زنده و وبینارهای حرفه‌ای — از مبانی تا عرضه بین‌المللی."}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-[#0f6d61] px-2.5 py-1 text-[8px] font-semibold text-white">
                        {hero.primaryCta?.labelFa || "شروع یادگیری"}
                      </span>
                      <span className="rounded-full border border-white/30 bg-white/[0.04] px-2.5 py-1 text-[8px] text-white/90">
                        {hero.secondaryCta?.labelFa || "دورهٔ شاخص"}
                      </span>
                    </div>
                  </div>
                  <AdminAcademyHeroPreview
                    src={academyFilmSrc}
                    poster={academyFilmPoster}
                    className="aspect-[4/3] min-h-0 rounded-lg shadow-none sm:rounded-xl"
                  />
                </div>
                {hero.slides.length > 1 && (
                  <div className="absolute inset-x-3 bottom-2 z-30 flex items-center gap-1.5" dir="ltr">
                    {hero.slides.map((slide, index) => (
                      <button key={slide.id} type="button" onClick={() => setPreview(index)} aria-label={`پیش‌نمایش فریم ${index + 1}`} className="flex h-4 items-center">
                        <span className={cn("h-px transition-all", index === preview ? "w-7 bg-[#8fd0c4]" : "w-3 bg-white/45")} />
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted">
          پیش‌نمایش تقریبی قاب تصویر — اندازهٔ واقعی پس از ذخیره در صفحهٔ زنده دیده می‌شود.
        </p>
      </div>

      <MediaPicker
        open={picking !== null}
        onClose={() => setPicking(null)}
        onPick={(src) => {
          if (picking === -1) addSlide(src);
          else if (picking !== null) {
            updateSlide(picking, { src });
            setPreview(picking);
          }
          setPicking(null);
        }}
      />
    </div>
  );
}
