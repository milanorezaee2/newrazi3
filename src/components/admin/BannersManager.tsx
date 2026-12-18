"use client";

/**
 * نوار بالا و پاپ‌آپ — two tabs, each a sidebar + a plain form.
 *
 * Tab 1 «نوار بالای سایت»: one bar, its look (static / marquee / countdown),
 * entrance, colour, button and window.
 * Tab 2 «پاپ‌آپ»: any number of panels, each anchored to a page, a section and a
 * corner — floating with a launcher, or inline inside the page.
 *
 * The form itself is a stack of collapsible sections: the preview stays in
 * view, every group of fields folds under its own header, so a long bar or
 * pop-up reads as an outline instead of one wall of controls.
 */

import { useMemo, useState, type ReactNode } from "react";
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  Image as ImageIcon,
  Link2,
  MousePointerClick,
  PanelTop,
  Plus,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import type { Banner, BannerCtaKind, BannerEvent, BannerOrnament, BannerPageKey, BannerPlacement, BannerTemplate } from "@/lib/types";
import {
  BAR_AUDIENCES,
  BAR_ENTRANCES,
  BAR_MOTIONS,
  BANNER_CTAS,
  BANNER_PLACEMENTS,
  BANNER_TABS,
  BANNER_THEMES,
  EVENT_DURATIONS,
  EVENT_KINDS,
  POPUP_CORNERS,
  POPUP_DIRECTIONS,
  POPUP_FREQUENCIES,
  POPUP_MOTIFS,
  POPUP_MODES,
  POPUP_PAGES,
  POPUP_SECTIONS,
  POPUP_TEMPLATES,
  ANIMATED_TEMPLATES,
  TEMPLATE_MOTIF,
  POPUP_TRIGGERS,
  bannerCtaLabel,
  bannerState,
  eventPreset,
  eventWhen,
  popupTemplate,
  bannerTab,
  isAnimatedTemplate,
  barStyle,
  isBar,
  popupSettings,
  toDateInput,
  normalizeBannerDate,
} from "@/lib/banners";
import { MediaUploadControl } from "@/components/admin/MediaUploadControl";
import { TabRail } from "@/components/admin/TabRail";
import { SiteBar } from "@/components/site/SiteBar";
import { SiteBanner } from "@/components/site/SiteBanner";
import { PopupFrame } from "@/components/site/PopupFrame";
import { EnrollProvider } from "@/components/academy/EnrollProvider";
import { bannerEventTarget, type AcademyPickerItem } from "@/lib/banners";
import { effectiveLiveStatus } from "@/lib/academy-live";
import { cn } from "@/lib/utils";

interface Props {
  banners: Banner[];
  onChange: (banners: Banner[]) => void;
  locale: "fa" | "en";
  /** Published sessions a registration CTA can be pinned to. */
  events?: AcademyPickerItem[];
}

const input =
  "w-full rounded-lg border border-[#e3e8ef] bg-white px-3 py-2 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted/70 focus:border-[#b1842c] focus:ring-2 focus:ring-[#b1842c]/10";

const CTA_ICON: Record<BannerCtaKind, React.ReactNode> = {
  none: <X className="h-3.5 w-3.5" />,
  link: <Link2 className="h-3.5 w-3.5" />,
  signup: <UserPlus className="h-3.5 w-3.5" />,
  course: <Check className="h-3.5 w-3.5" />,
  webinar: <MousePointerClick className="h-3.5 w-3.5" />,
};

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12.5px] font-medium text-foreground">{label}</span>
        {hint && <span className="text-[11px] text-muted">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Pills<T extends string>({
  value,
  options,
  onChange,
  wrap = true,
}: {
  value: T;
  options: readonly { id: T; labelFa: string; hintFa?: string }[];
  onChange: (next: T) => void;
  wrap?: boolean;
}) {
  return (
    <div className={cn("grid gap-1.5", wrap ? "sm:grid-cols-3" : "grid-cols-3")}>
      {options.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            title={option.hintFa}
            className={cn(
              "rounded-lg border px-2 py-1.5 text-[12px] transition-colors",
              active
                ? "border-[#b1842c] bg-[#fdf8ee] font-semibold text-[#8c6820]"
                : "border-[#e3e8ef] text-foreground-secondary hover:bg-[#f9fafb]",
            )}
          >
            {option.labelFa}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Multi-select of the pages a bar or pop-up appears on. An empty selection is
 * «every page» — what records saved before page targeting existed read as.
 */
function PagesField({
  value,
  onChange,
}: {
  value: BannerPageKey[];
  onChange: (pages: BannerPageKey[]) => void;
}) {
  const selected = Array.isArray(value) ? value : [];
  const all = selected.length === 0 || selected.includes("any");
  const toggle = (key: BannerPageKey) => {
    if (key === "any") {
      onChange([]);
      return;
    }
    const next = all
      ? [key]
      : selected.includes(key)
        ? selected.filter((entry) => entry !== key)
        : [...selected, key];
    onChange(next);
  };
  const chip = (active: boolean) =>
    cn(
      "rounded-full border px-2.5 py-1 text-[11.5px] transition-colors",
      active
        ? "border-[#b1842c] bg-[#fdf8ee] font-semibold text-[#8c6820]"
        : "border-[#e3e8ef] bg-white text-foreground-secondary hover:bg-[#f9fafb]",
    );
  return (
    <div className="flex flex-wrap gap-1.5">
      <button type="button" onClick={() => onChange([])} aria-pressed={all} className={chip(all)}>
        همهٔ صفحات
      </button>
      {POPUP_PAGES.filter((entry) => entry.id !== "any").map((entry) => {
        const on = !all && selected.includes(entry.id);
        return (
          <button key={entry.id} type="button" onClick={() => toggle(entry.id)} aria-pressed={on} className={chip(on)}>
            {entry.labelFa}
          </button>
        );
      })}
    </div>
  );
}

/** The pages a record targets, as labels — one string for the list and previews. */
function pagesLabel(pages: BannerPageKey[] | undefined, fallback: string): string {
  if (!Array.isArray(pages) || pages.length === 0 || pages.includes("any")) return fallback;
  return pages.map((key) => POPUP_PAGES.find((entry) => entry.id === key)?.labelFa ?? key).join("، ");
}

/* ══════════════════════════════════════════════════════════════
   The session — a workshop or a webinar with its own time
   ══════════════════════════════════════════════════════════════ */
/**
 * One collapsible group of the form. The header carries the section's name
 * and folds the fields away; the previews live outside every section and
 * never fold. `name` keeps a single panel open at a time where the browser
 * supports exclusive disclosures — older browsers simply allow both.
 */
function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <details
      name="banner-form-section"
      className="group overflow-hidden rounded-xl border border-[#e3e8ef] bg-white"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-[12.5px] font-semibold text-foreground select-none [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-1.5">
          {icon}
          <span className="truncate">{title}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
        />
      </summary>
      <div className="space-y-3 border-t border-[#f2f4f7] px-4 py-3">{children}</div>
    </details>
  );
}

function EventFields({
  banner,
  onChange,
  locale,
}: {
  banner: Banner;
  onChange: (patch: Partial<Banner>) => void;
  locale: "fa" | "en";
}) {
  const event: BannerEvent = banner.event ?? { kind: "webinar" };
  const patchEvent = (next: Partial<BannerEvent>) => onChange({ event: { ...event, ...next } });

  return (
    <>

      <Row label="نوع">
        <div className="grid grid-cols-2 gap-1.5">
          {EVENT_KINDS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => {
                const preset = eventPreset(entry.id);
                onChange({
                  event: { ...event, kind: entry.id, durationMinutes: event.durationMinutes ?? preset.event?.durationMinutes },
                  template: banner.template ?? preset.template,
                  theme: banner.theme ?? preset.theme,
                });
              }}
              className={cn(
                "rounded-lg border px-2 py-2 text-[12px] transition-colors",
                event.kind === entry.id
                  ? "border-[#b1842c] bg-[#fdf8ee] font-semibold text-[#8c6820]"
                  : "border-[#e3e8ef] text-foreground-secondary hover:bg-[#f9fafb]",
              )}
            >
              {entry.labelFa}
              <span className="mt-0.5 block text-[10px] font-normal text-muted">{entry.hintFa}</span>
            </button>
          ))}
        </div>
      </Row>

      <Row label="عنوان نشست" hint="اگر خالی بماند، عنوان بنر استفاده می‌شود">
        <input
          dir="rtl"
          value={event.title?.fa ?? ""}
          onChange={(change) => patchEvent({ title: { fa: change.target.value, en: event.title?.en ?? "" } })}
          placeholder={event.kind === "webinar" ? "طراحی پترن، از اسکیس تا تکرار" : "کارگاه ساخت پارچه"}
          className={input}
        />
      </Row>

      <div className="grid gap-3 sm:grid-cols-2">
        <Row label="تاریخ و ساعت شروع" hint="زمان دقیق نشست">
          <input
            type="datetime-local"
            dir="ltr"
            value={toDateInput(event.sessionAt)}
            onChange={(change) => patchEvent({ sessionAt: normalizeBannerDate(change.target.value) })}
            className={cn(input, "tabular-nums")}
          />
        </Row>
        <Row label="مدت">
          <select
            value={String(event.durationMinutes ?? "")}
            onChange={(change) => patchEvent({ durationMinutes: change.target.value ? Number(change.target.value) : undefined })}
            className={input}
          >
            <option value="">—</option>
            {EVENT_DURATIONS.map((entry) => (
              <option key={entry.value} value={entry.value}>{entry.labelFa}</option>
            ))}
          </select>
        </Row>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Row label="محل برگزاری" hint="مثلاً آنلاین در زوم">
          <input
            dir="rtl"
            value={event.location?.fa ?? ""}
            onChange={(change) => patchEvent({ location: { fa: change.target.value, en: event.location?.en ?? "" } })}
            placeholder={event.kind === "webinar" ? "آنلاین، در زوم" : "استودیو آتلیه رزی"}
            className={input}
          />
        </Row>
        <Row label="صندلی باقی‌مانده" hint="خالی = نمایش نده">
          <input
            type="number"
            min={0}
            dir="ltr"
            value={event.seatsLeft ?? ""}
            onChange={(change) => patchEvent({ seatsLeft: change.target.value ? Math.max(0, Number(change.target.value)) : undefined })}
            placeholder="۱۲"
            className={cn(input, "tabular-nums")}
          />
        </Row>
      </div>

      {eventWhen(event, locale) && (
        <p className="rounded-lg bg-[#fdf8ee] px-2.5 py-1.5 text-[11px] text-[#8c6820]">
          روی سایت این‌طور دیده می‌شود: {eventWhen(event, locale)}
        </p>
      )}
    </>
  );
}

/* ══════════════════════════════════════════════════════════════
   Templates — the composed frames a pop-up can wear
   ══════════════════════════════════════════════════════════════ */
function TemplateGallery({
  banner,
  onChange,
  locale,
}: {
  banner: Banner;
  onChange: (patch: Partial<Banner>) => void;
  locale: "fa" | "en";
}) {
  const current = popupTemplate(banner);
  return (
    <>
      {/*
        Every card wears the site's own frame, scaled down and frozen for the
        pointer: picking «گلبرگ» shows the real petal sky, not a text hint.
      */}
      <EnrollProvider items={[]} locale={locale}>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {POPUP_TEMPLATES.map((entry) => {
            const active = current === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onChange({ template: entry.id as BannerTemplate })}
                aria-pressed={active}
                className={cn(
                  "rounded-lg border p-2 text-start transition-colors",
                  active ? "border-[#b1842c] bg-[#fdf8ee]" : "border-[#e3e8ef] hover:bg-[#f9fafb]",
                )}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none relative block h-32 overflow-hidden rounded-md border border-[#eef1f5] bg-[#f4f6f9]"
                >
                  <span className="absolute inset-x-0 top-0 mx-auto block w-[300px] origin-top scale-[0.46]">
                    <PopupFrame banner={banner} locale={locale} template={entry.id} />
                  </span>
                </span>
                <span className={cn("mt-1.5 block text-[12px]", active ? "font-semibold text-[#8c6820]" : "text-foreground")}>
                  {entry.labelFa}
                </span>
                <span className="mt-0.5 block text-[10.5px] leading-relaxed text-muted">{entry.hintFa}</span>
              </button>
            );
          })}
        </div>
      </EnrollProvider>
      {current === "coupon" && (
        <Row label="کد" hint="روی بلیت چاپ می‌شود">
          <input
            dir="ltr"
            value={banner.code ?? ""}
            onChange={(change) => onChange({ code: change.target.value.toUpperCase() })}
            placeholder="ROSIE20"
            className={cn(input, "font-mono tracking-[0.12em]")}
          />
        </Row>
      )}
    </>
  );
}

/* ── حرکت — قالب‌های انیمیشنی: چه چیزی، کدام جهت، تک‌تک یا دسته‌ای ── */
function OrnamentControls({ banner, onChange }: { banner: Banner; onChange: (patch: Partial<Banner>) => void }) {
  const ornament: BannerOrnament = {
    spread: "mixed",
    density: 12,
    speed: 6,
    enabled: true,
    ...banner.ornament,
  };
  /*
   * The ornaments are the pop-up's own layer, not a reward for finding an
   * animated template first: they are always on offer. Picking a motif while a
   * plain template is selected switches to the animated frame that wears it, so
   * the choice is never a no-op.
   */
  const animated = isAnimatedTemplate(popupTemplate(banner));
  const set = (patch: Partial<BannerOrnament>) => {
    const next: Partial<Banner> = { ornament: { ...ornament, ...patch } };
    if (patch.motif && !animated) {
      const wearing = POPUP_TEMPLATES.find(
        (entry) => ANIMATED_TEMPLATES.includes(entry.id) && TEMPLATE_MOTIF[entry.id] === patch.motif,
      );
      next.template = wearing?.id ?? "petal";
    }
    onChange(next);
  };
  return (
    <>
      <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-[#f9fafb] px-3 py-2">
        <input
          type="checkbox"
          checked={ornament.enabled !== false}
          onChange={(event) => set({ enabled: event.target.checked })}
          className="mt-0.5 h-4 w-4 accent-[#b1842c]"
        />
        <span className="min-w-0">
          <span className="block text-[12px] font-medium text-foreground">المان‌ها نمایش داده شوند</span>
          <span className="block text-[10.5px] leading-relaxed text-muted">خاموش = کادر ثابت، بدون حرکت.</span>
        </span>
      </label>
      <div className="space-y-1.5">
        <span className="text-[12px] font-medium text-foreground">المان</span>
        <div className="flex flex-wrap gap-1.5">
          {POPUP_MOTIFS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => set({ motif: entry.id })}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                ornament.motif === entry.id
                  ? "border-[#b1842c] bg-[#fdf8ee] font-semibold text-[#8c6820]"
                  : "border-[#e3e8ef] text-foreground-secondary hover:bg-[#f9fafb]",
              )}
            >
              {entry.labelFa}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <span className="text-[12px] font-medium text-foreground">جهت حرکت</span>
        <div className="flex flex-wrap gap-1.5">
          {POPUP_DIRECTIONS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => set({ direction: entry.id })}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                (ornament.direction ?? "down") === entry.id
                  ? "border-[#b1842c] bg-[#fdf8ee] font-semibold text-[#8c6820]"
                  : "border-[#e3e8ef] text-foreground-secondary hover:bg-[#f9fafb]",
              )}
            >
              {entry.labelFa}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Row label="پخش">
          <div className="flex gap-1.5">
            {([["mixed", "پراکنده"], ["group", "دسته‌ای"]] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => set({ spread: value })}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                  ornament.spread === value
                    ? "border-[#b1842c] bg-[#fdf8ee] font-semibold text-[#8c6820]"
                    : "border-[#e3e8ef] text-foreground-secondary hover:bg-[#f9fafb]",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </Row>
        <Row label={`تعداد — ${ornament.density}`}>
          <input
            type="range"
            min={4}
            max={24}
            step={1}
            value={ornament.density ?? 12}
            onChange={(event) => set({ density: Number(event.target.value) })}
            className="mt-2 w-full accent-[#b1842c]"
          />
        </Row>
        <Row label={`سرعت — ${ornament.speed} ثانیه`}>
          <input
            type="range"
            min={2}
            max={10}
            step={1}
            value={ornament.speed ?? 6}
            onChange={(event) => set({ speed: Number(event.target.value) })}
            className="mt-2 w-full accent-[#b1842c]"
          />
        </Row>
      </div>
      <p className="text-[10.5px] leading-relaxed text-muted">
        «دسته‌ای» المان‌ها را در یک باند باریک نگه می‌دارد؛ «پراکنده» کل کادر را پر می‌کند.
        برای کاربری که حرکت کمتر می‌خواهد، انیمیشن خودکار متوقف می‌شود.
      </p>
    </>
  );
}

/* ── shared: text, button, window ── */
function TextFields({
  banner,
  onChange,
  isPopup,
}: {
  banner: Banner;
  onChange: (patch: Partial<Banner>) => void;
  isPopup: boolean;
}) {
  return (
    <div className="space-y-3">
      <Row label="عنوان">
        <input
          dir="rtl"
          value={banner.title.fa}
          onChange={(event) => onChange({ title: { ...banner.title, fa: event.target.value } })}
          placeholder={isPopup ? "مثلاً: راهنمای شروع" : "مثلاً: ثبت‌نام دورهٔ دی"}
          className={input}
        />
      </Row>
      <Row label="توضیح" hint="اختیاری">
        <textarea
          dir="rtl"
          rows={2}
          value={banner.text.fa}
          onChange={(event) => onChange({ text: { ...banner.text, fa: event.target.value } })}
          placeholder="یک جمله"
          className={cn(input, "resize-y leading-relaxed")}
        />
      </Row>
      <Row label="خط بالای عنوان" hint="اختیاری">
        <input
          dir="rtl"
          value={banner.eyebrow?.fa ?? ""}
          onChange={(event) => onChange({ eyebrow: { fa: event.target.value, en: banner.eyebrow?.en ?? "" } })}
          placeholder="مثلاً: ظرفیت محدود"
          className={input}
        />
      </Row>
    </div>
  );
}

function CtaFields({
  banner,
  onChange,
  events = [],
}: {
  banner: Banner;
  onChange: (patch: Partial<Banner>) => void;
  events?: AcademyPickerItem[];
}) {
  const kind: BannerCtaKind = banner.cta?.kind ?? "none";
  /*
   * Where the registration button lands. Resolved with the very same helper the
   * site uses, so the panel states what a visitor will actually get instead of
   * leaving the operator to guess.
   */
  const target = bannerEventTarget(banner, events);
  const registrable = kind === "webinar" || kind === "course";
  /** The sessions a registration CTA can be pinned to. */
  const candidates = events.filter((item) => {
    if (item.type !== "webinar" && item.type !== "workshop") return false;
    const status = effectiveLiveStatus(item.liveEvent);
    return status === null || status === "scheduled" || status === "live";
  });
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-5 gap-1.5">
        {BANNER_CTAS.map((entry) => (
          <button
            key={entry.kind}
            type="button"
            onClick={() => onChange({ cta: { kind: entry.kind, href: entry.kind === "signup" ? "/signup" : banner.cta?.href } })}
            className={cn(
              "flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[10.5px] transition-colors",
              kind === entry.kind
                ? "border-[#b1842c] bg-[#fdf8ee] font-semibold text-[#8c6820]"
                : "border-[#e3e8ef] text-foreground-secondary hover:bg-[#f9fafb]",
            )}
          >
            {CTA_ICON[entry.kind]}
            {entry.labelFa}
          </button>
        ))}
      </div>
      {kind !== "none" && (
        <Row label="متن دکمه" hint={bannerCtaLabel(banner).fa}>
          <input
            dir="rtl"
            value={banner.cta?.label?.fa ?? ""}
            onChange={(event) =>
              onChange({ cta: { ...banner.cta, kind, label: { fa: event.target.value, en: banner.cta?.label?.en ?? "" } } })
            }
            placeholder={bannerCtaLabel(banner).fa}
            className={input}
          />
        </Row>
      )}
      {registrable && (
        <Row
          label="ثبت‌نام برای کدام رویداد"
          hint={target ? `دکمه ثبت‌نام «${target.title.fa}» را باز می‌کند.` : "رویداد منتشرشدهٔ باز پیدا نشد."}
        >
          <select
            value={banner.cta?.eventId ?? banner.cta?.courseId ?? ""}
            onChange={(event) =>
              onChange({
                cta: { ...banner.cta, kind, eventId: event.target.value || undefined, courseId: undefined },
              })
            }
            className={input}
          >
            <option value="">خودکار (نزدیک‌ترین رویداد باز)</option>
            {candidates.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title.fa} — {item.type === "webinar" ? "وبینار" : "کارگاه"}
              </option>
            ))}
          </select>
          <p
            className={cn(
              "mt-1.5 rounded-lg px-2.5 py-1.5 text-[11px]",
              target ? "bg-[#f0f7ef] text-[#43603a]" : "bg-[#fdf3ec] text-[#9a4c1e]",
            )}
          >
            {target
              ? `دکمه روی سایت، فرم ثبت‌نام را باز می‌کند و صندلی در همان لحظه در پنل آکادمی ذخیره می‌شود.`
              : `رویداد باز و منتشرشده‌ای نیست؛ دکمه فعلاً بازدیدکننده را به آکادمی می‌فرستد.`}
          </p>
        </Row>
      )}
      {kind === "link" && (
        <Row label="لینک" hint="مثلاً /academy">
          <input
            dir="ltr"
            value={banner.cta?.href ?? ""}
            onChange={(event) => onChange({ cta: { ...banner.cta, kind, href: event.target.value } })}
            placeholder="/academy"
            className={input}
          />
        </Row>
      )}
    </div>
  );
}

/** Short cuts an operator actually uses when scheduling a session. */
function schedulePresets(): { labelFa: string; startsAt: string; expiresAt?: string }[] {
  const at = (dayOffset: number, hour: number) => {
    const date = new Date();
    date.setDate(date.getDate() + dayOffset);
    date.setHours(hour, 0, 0, 0);
    return date;
  };
  return [
    { labelFa: "همین حالا", startsAt: new Date().toISOString() },
    { labelFa: "تا پایان امروز", startsAt: new Date().toISOString(), expiresAt: at(1, 0).toISOString() },
    { labelFa: "تا پایان هفته", startsAt: new Date().toISOString(), expiresAt: at(7, 0).toISOString() },
    { labelFa: "تا پایان ماه", startsAt: new Date().toISOString(), expiresAt: at(30, 0).toISOString() },
  ];
}

function WindowFields({ banner, onChange }: { banner: Banner; onChange: (patch: Partial<Banner>) => void }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Row label="از تاریخ و ساعت" hint="خالی = همین حالا">
          <input
            type="datetime-local"
            dir="ltr"
            value={toDateInput(banner.startsAt)}
            onChange={(event) => onChange({ startsAt: normalizeBannerDate(event.target.value) })}
            className={cn(input, "tabular-nums")}
          />
        </Row>
        <Row label="تا تاریخ و ساعت" hint="خالی = بدون پایان">
          <input
            type="datetime-local"
            dir="ltr"
            value={toDateInput(banner.expiresAt)}
            onChange={(event) => onChange({ expiresAt: normalizeBannerDate(event.target.value) })}
            className={cn(input, "tabular-nums")}
          />
        </Row>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {schedulePresets().map((preset) => (
          <button
            key={preset.labelFa}
            type="button"
            onClick={() => onChange({ startsAt: preset.startsAt, expiresAt: preset.expiresAt })}
            className="rounded-md border border-[#e3e8ef] px-2 py-1 text-[11px] text-foreground-secondary transition-colors hover:bg-[#f9fafb]"
          >
            {preset.labelFa}
          </button>
        ))}
        {banner.event?.sessionAt && (
          <button
            type="button"
            onClick={() =>
              onChange({ startsAt: new Date().toISOString(), expiresAt: banner.event?.sessionAt })
            }
            className="rounded-md border border-[#b1842c]/40 bg-[#fdf8ee] px-2 py-1 text-[11px] font-medium text-[#8c6820]"
          >
            تا شروع رویداد
          </button>
        )}
      </div>
    </div>
  );
}

function ColourField({ banner, onChange }: { banner: Banner; onChange: (patch: Partial<Banner>) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {BANNER_THEMES.map((theme) => (
        <button
          key={theme.id}
          type="button"
          onClick={() => onChange({ theme: theme.id })}
          className={cn(
            "flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11.5px] transition-colors",
            (banner.theme ?? "ink") === theme.id
              ? "border-[#b1842c] font-semibold text-foreground"
              : "border-[#e3e8ef] text-muted hover:bg-[#f9fafb]",
          )}
        >
          <span className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10" style={{ backgroundColor: theme.swatch }} />
          {theme.labelFa}
        </button>
      ))}
    </div>
  );
}

function ImageField({
  banner,
  onChange,
  locale,
  label,
}: {
  banner: Banner;
  onChange: (patch: Partial<Banner>) => void;
  locale: "fa" | "en";
  label: string;
}) {
  return (
    <Row label={label} hint="اختیاری">
      <div className="flex items-center gap-3">
        {banner.image ? (
          <span className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={banner.image} alt="" className="h-14 w-20 rounded-lg object-cover" loading="lazy" />
            <button
              type="button"
              onClick={() => onChange({ image: undefined })}
              aria-label="حذف تصویر"
              className="absolute -end-1.5 -top-1.5 rounded-full bg-white p-0.5 text-muted shadow ring-1 ring-[#e3e8ef] hover:text-red-600"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ) : (
          <span className="flex h-14 w-20 items-center justify-center rounded-lg border border-dashed border-[#dfe4ea] text-muted">
            <ImageIcon className="h-4 w-4" />
          </span>
        )}
        <MediaUploadControl mediaType="image" locale={locale} onUploaded={(image) => onChange({ image })} />
      </div>
    </Row>
  );
}

/* ── status switch ── */
function Status({ banner, onChange }: { banner: Banner; onChange: (patch: Partial<Banner>) => void }) {
  const live = bannerState(banner) === "published";
  return (
    <button
      type="button"
      onClick={() => onChange({ status: live ? "paused" : "published", enabled: !live })}
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors",
        live ? "bg-emerald-50 text-emerald-700" : "bg-[#f0f4f8] text-muted",
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", live ? "bg-emerald-500" : "bg-[#c0c8d0]")} />
      {live ? "روی سایت" : "خاموش"}
    </button>
  );
}

/* ══════════════════════════════════════════════════════════════
   The bar
   ══════════════════════════════════════════════════════════════ */
function BarForm({
  banner,
  onChange,
  locale,
  events,
}: {
  banner: Banner;
  onChange: (patch: Partial<Banner>) => void;
  locale: "fa" | "en";
  events: AcademyPickerItem[];
}) {
  const style = barStyle(banner);
  const bar = isBar(banner);
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#e3e8ef] bg-[#fafbfc] p-3">
        <EnrollProvider items={[]} locale={locale}>
          {bar ? <SiteBar banner={banner} locale={locale} measure={false} /> : <SiteBanner banner={banner} locale={locale} surface="card" />}
        </EnrollProvider>
      </div>

      {bar && (
        <Section title="نمایش در صفحات">
          <PagesField value={banner.pages ?? []} onChange={(pages) => onChange({ pages })} />
          <p className="text-[11px] leading-relaxed text-muted">
            نوار فقط روی صفحات انتخاب‌شده بالا می‌آید؛ «همهٔ صفحات» یعنی کل سایت.
          </p>
        </Section>
      )}

      {!bar && (
        <Section title="کجا باشد">
          <Row label="جای کارت" hint="یک کارت در همان صفحه">
            <select
              value={banner.placement ?? "home"}
              onChange={(event) => onChange({ placement: event.target.value as BannerPlacement })}
              className={input}
            >
              {BANNER_PLACEMENTS.filter((entry) => entry.id !== "top").map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.labelFa} — {entry.hintFa}</option>
              ))}
            </select>
          </Row>
          <ImageField banner={banner} onChange={onChange} locale={locale} label="تصویر کارت" />
        </Section>
      )}

      <Section title="متن">
        <TextFields banner={banner} onChange={onChange} isPopup={false} />
      </Section>

      <Section title="رویداد (کارگاه یا وبینار)" icon={<CalendarClock className="h-3.5 w-3.5" />}>
        <EventFields banner={banner} onChange={onChange} locale={locale} />
      </Section>

      {bar && <Section title="حرکت نوار">
        <Pills
          value={style.motion}
          options={BAR_MOTIONS}
          onChange={(motion) => onChange({ bar: { ...banner.bar, motion } })}
        />
        {style.motion === "countdown" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Row label="موعد شمارش" hint={banner.event?.sessionAt ? "خالی = زمان شروع رویداد" : undefined}>
              <input
                type="datetime-local"
                dir="ltr"
                value={toDateInput(style.countdownTo)}
                onChange={(event) => onChange({ bar: { ...banner.bar, countdownTo: normalizeBannerDate(event.target.value) } })}
                className={cn(input, "tabular-nums")}
              />
            </Row>
            <Row label="برچسب پیش از زمان" hint="مثلاً: باقی‌مانده">
              <input
                dir="rtl"
                value={style.countdownLabel ?? ""}
                onChange={(event) => onChange({ bar: { ...banner.bar, countdownLabel: event.target.value } })}
                placeholder="باقی‌مانده"
                className={input}
              />
            </Row>
          </div>
        )}
        <Row label="ورود نوار">
          <Pills
            value={style.entrance}
            options={BAR_ENTRANCES}
            onChange={(entrance) => onChange({ bar: { ...banner.bar, entrance } })}
          />
        </Row>
      </Section>}

      <Section title="ظاهر">
        <Row label="رنگ">
          <ColourField banner={banner} onChange={onChange} />
        </Row>
        <Row label="زبان">
          <Pills
            value={style.audience}
            options={BAR_AUDIENCES}
            onChange={(audience) => onChange({ bar: { ...banner.bar, audience } })}
          />
        </Row>
        <button
          type="button"
          onClick={() => onChange({ bar: { ...banner.bar, dismissible: !style.dismissible } })}
          className="flex items-center gap-2 text-[12px] text-foreground-secondary"
        >
          <span className={cn("relative h-4 w-7 rounded-full transition-colors", style.dismissible ? "bg-[#6d7f4b]" : "bg-[#dfe4ea]")}>
            <span
              className={cn("absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all", style.dismissible ? "start-3.5" : "start-0.5")}
            />
          </span>
          بازدیدکننده می‌تواند ببندد
        </button>
      </Section>

      <Section title="دکمه">
        <CtaFields banner={banner} onChange={onChange} events={events} />
      </Section>

      <Section title="زمان نمایش روی سایت" icon={<CalendarClock className="h-3.5 w-3.5" />}>
        <WindowFields banner={banner} onChange={onChange} />
        {banner.event?.sessionAt && (
          <button
            type="button"
            onClick={() =>
              onChange({ bar: { ...banner.bar, motion: "countdown", countdownTo: banner.event?.sessionAt } })
            }
            className="text-[11px] text-[#8c6820] underline decoration-dotted"
          >
            شمارش معکوس نوار را روی زمان شروع رویداد بگذار
          </button>
        )}
      </Section>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   The pop-up
   ══════════════════════════════════════════════════════════════ */
function PopupForm({
  banner,
  onChange,
  locale,
  events,
}: {
  banner: Banner;
  onChange: (patch: Partial<Banner>) => void;
  locale: "fa" | "en";
  events: AcademyPickerItem[];
}) {
  const settings = popupSettings(banner);
  /* The multi-select wins; a record saved with only the legacy `page` still reads as one chip. */
  const pages: BannerPageKey[] =
    settings.pages.length > 0 ? settings.pages : settings.page === "any" ? [] : [settings.page];
  const singlePage = pages.length === 1 && pages[0] !== "any" ? pages[0] : null;
  const sections = singlePage ? POPUP_SECTIONS[singlePage] ?? POPUP_SECTIONS.any : POPUP_SECTIONS.any;
  const setPopup = (next: Parameters<typeof popupSettings>[0] extends never ? never : Partial<typeof settings>) =>
    onChange({ popup: { ...banner.popup, ...next } });

  return (
    <div className="space-y-4">
      {/*
        The real frame, sticky under the topbar: the site's own PopupFrame with
        this record's content and motion, so the render stays in view while the
        template and the controls below are edited.
      */}
      <div className="sticky top-[68px] z-10 rounded-xl border border-[#e3e8ef] bg-[#f4f6f9] p-4 shadow-[0_12px_32px_-20px_rgba(16,24,40,0.4)]">
        <div className="mx-auto w-full max-w-[340px]">
          <EnrollProvider items={[]} locale={locale}>
            <PopupFrame banner={banner} locale={locale} />
          </EnrollProvider>
        </div>
        <p className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-center text-[10.5px] text-muted">
          <span className="inline-flex items-center gap-1 font-semibold text-[#2c6b4f]">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
            پیش‌نمایش زنده
          </span>
          <span aria-hidden="true">—</span>
          <span>
            همان چیزی که روی سایت دیده می‌شود؛ قالب «{POPUP_TEMPLATES.find((entry) => entry.id === popupTemplate(banner))?.labelFa}»
            {settings.mode === "inline" ? " · داخل صفحه می‌نشیند" : " · شناور باز می‌شود"}
          </span>
        </p>
      </div>

      <Section title="قالب — پیش‌نمایش واقعی هر قالب" icon={<Sparkles className="h-3.5 w-3.5" />}>
        <TemplateGallery banner={banner} onChange={onChange} locale={locale} />
      </Section>
      <Section title="حرکت المان‌ها" icon={<MousePointerClick className="h-3.5 w-3.5" />}>
        <OrnamentControls banner={banner} onChange={onChange} />
      </Section>

      <Section title="رویداد (کارگاه یا وبینار)" icon={<CalendarClock className="h-3.5 w-3.5" />}>
        <EventFields banner={banner} onChange={onChange} locale={locale} />
      </Section>

      <Section title="متن">
        <TextFields banner={banner} onChange={onChange} isPopup />
      </Section>

      <Section title="کجا باشد">
        <Row label="حالت">
          <Pills value={settings.mode} options={POPUP_MODES} onChange={(mode) => setPopup({ mode })} />
        </Row>
        {settings.mode === "floating" && (
          <Row label="جای پنجره">
            <Pills
              value={settings.position}
              options={[
                { id: "center" as const, labelFa: "وسط صفحه" },
                { id: "bottom" as const, labelFa: "پایین صفحه" },
              ]}
              onChange={(position) => setPopup({ position })}
            />
          </Row>
        )}
        <Row label="صفحه‌ها" hint="خالی = همهٔ صفحات">
          <PagesField
            value={pages}
            onChange={(next) => {
              const single = next.length === 1 && next[0] !== "any" ? next[0] : null;
              const keepSection = single
                ? (POPUP_SECTIONS[single] ?? POPUP_SECTIONS.any).some((entry) => entry.id === settings.section)
                : false;
              setPopup({
                pages: next,
                /* Keep the legacy anchor in step so old readers agree with the chips. */
                page: single ?? "any",
                section: keepSection ? settings.section : "any",
              });
            }}
          />
        </Row>
        {singlePage && (
          <Row label="بخش">
            <select value={settings.section} onChange={(event) => setPopup({ section: event.target.value })} className={input}>
              {sections.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.labelFa}</option>
              ))}
            </select>
          </Row>
        )}
        <Row label="جهت">
          <Pills value={settings.corner} options={POPUP_CORNERS} onChange={(corner) => setPopup({ corner })} />
        </Row>
      </Section>

      <Section title="چه وقت باز شود">
        <Pills
          value={settings.trigger}
          options={POPUP_TRIGGERS}
          onChange={(trigger) => setPopup({ trigger })}
          wrap={false}
        />
        {settings.trigger === "load" && (
          <Row label="تأخیر" hint={`${(settings.delayMs / 1000).toFixed(1)} ثانیه`}>
            <input
              type="range"
              min={0}
              max={6000}
              step={200}
              value={settings.delayMs}
              onChange={(event) => setPopup({ delayMs: Number(event.target.value) })}
              className="w-full accent-[#b1842c]"
            />
          </Row>
        )}
        {settings.trigger === "scroll" && (
          <Row label="عمق اسکرول" hint={`${settings.scrollPercent.toLocaleString("fa-IR")}٪`}>
            <input
              type="range"
              min={10}
              max={90}
              step={5}
              value={settings.scrollPercent}
              onChange={(event) => setPopup({ scrollPercent: Number(event.target.value) })}
              className="w-full accent-[#b1842c]"
            />
          </Row>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Row label="تکرار">
            <select
              value={settings.frequency}
              onChange={(event) => setPopup({ frequency: event.target.value as typeof settings.frequency })}
              className={input}
            >
              {POPUP_FREQUENCIES.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.labelFa}</option>
              ))}
            </select>
          </Row>

        </div>
      </Section>

      <Section title="تصویر و ظاهر">
        <ImageField banner={banner} onChange={onChange} locale={locale} label="تصویر" />
        <Row label="رنگ">
          <ColourField banner={banner} onChange={onChange} />
        </Row>
      </Section>

      <Section title="دکمه">
        <CtaFields banner={banner} onChange={onChange} events={events} />
      </Section>

      <Section title="زمان نمایش روی سایت" icon={<CalendarClock className="h-3.5 w-3.5" />}>
        <WindowFields banner={banner} onChange={onChange} />
        {banner.event?.sessionAt && (
          <button
            type="button"
            onClick={() =>
              onChange({ bar: { ...banner.bar, motion: "countdown", countdownTo: banner.event?.sessionAt } })
            }
            className="text-[11px] text-[#8c6820] underline decoration-dotted"
          >
            شمارش معکوس نوار را روی زمان شروع رویداد بگذار
          </button>
        )}
      </Section>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   Shell: two tabs, sidebar list, plain content
   ══════════════════════════════════════════════════════════════ */
export function BannersManager({ banners, onChange, locale, events = [] }: Props) {
  /*
   * Open on the tab that has work in it: a site with only pop-ups should not
   * land on an empty bar form. Lazy initialiser, so it reads once.
   */
  const [tab, setTab] = useState<"bar" | "popup">(() =>
    banners.some((banner) => bannerTab(banner) === "bar") || !banners.some((banner) => bannerTab(banner) === "popup")
      ? "bar"
      : "popup",
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const records = useMemo(
    () =>
      banners
        .filter((banner) => (tab === "bar" ? bannerTab(banner) === "bar" : bannerTab(banner) === "popup"))
        .sort((a, b) => (isBar(a) === isBar(b) ? 0 : isBar(a) ? -1 : 1)),
    [banners, tab],
  );
  const current = records.find((banner) => banner.id === selectedId) ?? records[0] ?? null;

  const patch = (next: Partial<Banner>) =>
    current && onChange(banners.map((banner) => (banner.id === current.id ? { ...banner, ...next } : banner)));

  const addPopup = () => {
    const banner: Banner = {
      id: `popup-${Date.now().toString(36)}`,
      title: { fa: "", en: "" },
      text: { fa: "", en: "" },
      href: "",
      enabled: false,
      placement: "top",
      status: "draft",
      theme: "paper",
      layout: "modal",
      priority: 0,
      dismissible: true,
      cta: { kind: "signup" },
      popup: { mode: "floating", page: "any", section: "any", corner: "end", trigger: "click", frequency: "once", position: "center" },
    };
    onChange([...banners, banner]);
    setSelectedId(banner.id);
  };

  const addBar = () => {
    const banner: Banner = {
      id: `bar-${Date.now().toString(36)}`,
      title: { fa: "", en: "" },
      text: { fa: "", en: "" },
      href: "",
      enabled: false,
      placement: "top",
      status: "draft",
      theme: "ink",
      layout: "bar",
      priority: 0,
      dismissible: true,
      cta: { kind: "none" },
      bar: { motion: "static", entrance: "slide", audience: "all", dismissible: true },
    };
    onChange([...banners, banner]);
    setSelectedId(banner.id);
  };

  const remove = () => {
    if (!current) return;
    onChange(banners.filter((banner) => banner.id !== current.id));
    setSelectedId(null);
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-[248px_minmax(0,1fr)]">
        {/* sidebar: the two kinds of banner are tabs, and the records of the
            selected kind sit right under them */}
        <aside className="space-y-2 lg:sticky lg:top-4 lg:self-start">
          <TabRail
            label="نوع بنر"
            title="بنرها"
            value={tab}
            onChange={(next) => {
              setTab(next);
              setSelectedId(null);
            }}
            items={BANNER_TABS.map((entry) => ({
              id: entry.id,
              label: entry.labelFa,
              hint: entry.hintFa,
              icon:
                entry.id === "bar" ? <PanelTop className="h-[15px] w-[15px]" /> : <MousePointerClick className="h-[15px] w-[15px]" />,
              count: banners.filter((banner) => bannerTab(banner) === entry.id).length,
            }))}
          />

          <div className="rounded-xl border border-[#e3e8ef] bg-white">
            <div className="flex items-center justify-between gap-2 border-b border-[#f2f4f7] px-3 py-2">
              <span className="text-[11px] uppercase tracking-[0.12em] text-muted">
                {tab === "bar" ? "نوار بالای سایت" : "پاپ‌آپ‌ها"}
              </span>
              <button
                type="button"
                onClick={tab === "popup" ? addPopup : addBar}
                className="inline-flex items-center gap-1 rounded-md bg-[#6d7f4b] px-1.5 py-0.5 text-[11px] font-medium text-white"
              >
                <Plus className="h-3 w-3" /> تازه
              </button>
            </div>

            {records.length === 0 ? (
              <p className="px-3 py-6 text-center text-[12px] leading-relaxed text-muted">
                {tab === "bar" ? "هنوز نواری نساخته‌اید." : "هنوز پاپ‌آپی نساخته‌اید."}
              </p>
            ) : (
              <ul className="max-h-[62vh] space-y-0.5 overflow-y-auto p-1.5">
                {records.map((banner) => {
                  const here = current?.id === banner.id;
                  const settings = popupSettings(banner);
                  const pageLabel =
                    tab === "popup"
                      ? pagesLabel(
                          settings.pages.length > 0
                            ? settings.pages
                            : settings.page === "any"
                              ? []
                              : [settings.page],
                          "همهٔ صفحه‌ها",
                        )
                      : isBar(banner)
                        ? pagesLabel(banner.pages, "کل سایت")
                        : BANNER_PLACEMENTS.find((entry) => entry.id === banner.placement)?.labelFa ?? "";
                  return (
                    <li key={banner.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(banner.id)}
                        className={cn(
                          "w-full rounded-lg px-2.5 py-2 text-start transition-colors",
                          here ? "bg-[#f5f7fa] ring-1 ring-[#e3e8ef]" : "hover:bg-[#f9fafb]",
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={cn(
                              "h-2 w-2 shrink-0 rounded-full",
                              bannerState(banner) === "published" ? "bg-emerald-500" : "bg-[#d7dde5]",
                            )}
                          />
                          <span className={cn("min-w-0 flex-1 truncate text-[12.5px]", here && "font-semibold")}>
                            {banner.title.fa || "بدون عنوان"}
                          </span>
                          <ChevronRight className="h-3 w-3 shrink-0 text-muted/50" />
                        </span>
                        <span className="mt-0.5 block truncate text-[10.5px] text-muted">
                          {tab === "bar" ? pageLabel : `${settings.mode === "inline" ? "داخل صفحه" : "شناور"} · ${pageLabel}`}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* status flips live here so nothing hides in a menu */}
            {current && (
              <div className="flex items-center justify-between gap-2 border-t border-[#f2f4f7] px-3 py-2">
                <Status banner={current} onChange={patch} />
                <button
                  type="button"
                  onClick={remove}
                  className="inline-flex items-center gap-1 text-[11px] text-red-600 hover:underline"
                >
                  <Trash2 className="h-3 w-3" /> حذف
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* content */}
        <section className="min-w-0">
          {current ? (
            tab === "bar" ? (
              <BarForm banner={current} onChange={patch} locale={locale} events={events} />
            ) : (
              <PopupForm banner={current} onChange={patch} locale={locale} events={events} />
            )
          ) : (
            <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-[#e3e8ef] bg-white px-6 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f8f1e2] text-[#8c6820]">
                {tab === "bar" ? <PanelTop className="h-5 w-5" /> : <MousePointerClick className="h-5 w-5" />}
              </span>
              <p className="mt-3 text-[13px] font-semibold text-foreground">
                {tab === "bar" ? "نواری ساخته نشده" : "هیچ پاپ‌آپی نیست"}
              </p>
              <p className="mt-1 max-w-xs text-[12px] leading-relaxed text-muted">
                {tab === "bar" ? "یک نوار بسازید؛ بالای همهٔ صفحه‌ها می‌نشیند." : "صفحه، بخش و جهت را انتخاب کنید و متن را بنویسید."}
              </p>
              <button
                type="button"
                onClick={tab === "bar" ? addBar : addPopup}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#6d7f4b] px-3.5 py-2 text-[12.5px] font-semibold text-white"
              >
                <Plus className="h-4 w-4" /> {tab === "bar" ? "نوار تازه" : "پاپ‌آپ تازه"}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
