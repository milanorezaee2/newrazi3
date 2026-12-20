"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Plus, RotateCcw, Trash2, Image as ImageIcon } from "lucide-react";
import { Input, Textarea } from "@/components/ui/Input";
import { MediaPicker } from "@/components/admin/PageHeroManager";
import SiteImage from "@/components/ui/SiteImage";
import { Logo } from "@/components/layout/Logo";
import type { PortfolioProfileContent, FooterContent } from "@/lib/portfolio-page-content";
import { splitFooterWordmark } from "@/lib/portfolio-page-content";
import type { Localized } from "@/lib/i18n/types";
import { DEFAULT_FOOTER_CONTENT, DEFAULT_PORTFOLIO_PROFILE } from "@/lib/portfolio-page-content";
import { isSafeHeroHref } from "@/lib/page-settings";
import { cn } from "@/lib/utils";

function LocaleField({
  label,
  value,
  onChange,
  multiline = false,
  placeholder,
}: {
  label: string;
  value: Localized;
  onChange: (next: Localized) => void;
  multiline?: boolean;
  placeholder?: string;
}) {
  const field = (locale: "fa" | "en") => {
    const props = {
      dir: locale === "fa" ? "rtl" as const : "ltr" as const,
      value: value[locale] ?? "",
      placeholder,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...value, [locale]: event.target.value }),
      className: "text-[12px]",
    };
    return multiline ? <Textarea {...props} rows={3} /> : <Input {...props} />;
  };
  return (
    <div className="block min-w-0 space-y-1.5">
      <span className="block text-[10.5px] font-medium text-foreground-secondary">{label}</span>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block min-w-0 space-y-1">
          <span className="text-[9px] text-muted">فارسی</span>{field("fa")}
        </label>
        <label className="block min-w-0 space-y-1">
          <span className="text-[9px] text-muted">English</span>{field("en")}
        </label>
      </div>
    </div>
  );
}

function SafeHrefField({
  label,
  value,
  onChange,
  hint,
  allowMailto = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint: string;
  allowMailto?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const valid = !draft.trim() || isSafeHeroHref(draft) || (allowMailto && /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(draft.trim()));
  return (
    <label className="block space-y-1">
      <span className="text-[10.5px] font-medium text-foreground-secondary">{label}</span>
      <Input
        dir="ltr"
        value={draft}
        placeholder="/portfolio"
        aria-invalid={!valid}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          if (!next.trim() || isSafeHeroHref(next) || (allowMailto && /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(next.trim()))) onChange(next);
        }}
        onBlur={() => { if (!valid) setDraft(value); }}
        className={cn("text-[11px]", !valid && "border-red-400")}
      />
      <span className={cn("block text-[9.5px] leading-relaxed", valid ? "text-muted" : "text-red-600")}>
        {valid ? hint : "مسیر ناامن است؛ از مسیر داخلی /…، لنگر #… یا https:// استفاده کنید."}
      </span>
    </label>
  );
}

function EditableList<T>({
  title,
  rows,
  onAdd,
  onRemove,
  onMove,
  renderRow,
  emptyText,
}: {
  title: string;
  rows: T[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  renderRow: (row: T, index: number) => React.ReactNode;
  emptyText: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-[#fbfcfd] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold text-foreground">{title}<span className="mr-1 font-normal text-muted">({rows.length.toLocaleString("fa-IR")})</span></p>
        <button type="button" onClick={onAdd} className="inline-flex items-center gap-1 rounded-md border border-border bg-white px-2 py-1 text-[10px] font-medium text-accent hover:border-accent">
          <Plus className="h-3 w-3" />افزودن ردیف
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-white px-3 py-4 text-center text-[10px] text-muted">{emptyText}</p>
      ) : (
        <div className="space-y-2">
          {rows.map((row, index) => (
            <div key={index} className="rounded-lg border border-border bg-white p-3">
              <div className="mb-2 flex items-center justify-end gap-1">
                <span className="ml-auto text-[9px] text-muted">ردیف {index + 1}</span>
                <button type="button" onClick={() => onMove(index, -1)} disabled={index === 0} aria-label="انتقال به بالا" className="grid h-6 w-6 place-items-center rounded border border-border text-muted hover:text-foreground disabled:opacity-30"><ChevronUp className="h-3 w-3" /></button>
                <button type="button" onClick={() => onMove(index, 1)} disabled={index === rows.length - 1} aria-label="انتقال به پایین" className="grid h-6 w-6 place-items-center rounded border border-border text-muted hover:text-foreground disabled:opacity-30"><ChevronDown className="h-3 w-3" /></button>
                <button type="button" onClick={() => onRemove(index)} aria-label="حذف ردیف" className="grid h-6 w-6 place-items-center rounded border border-red-200 text-red-600 hover:bg-red-50"><Trash2 className="h-3 w-3" /></button>
              </div>
              {renderRow(row, index)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Accordion({ title, description, children, defaultOpen = false }: { title: string; description: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="overflow-hidden rounded-xl border border-border bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0"><span className="block text-sm font-semibold text-foreground">{title}</span><span className="mt-0.5 block text-[10px] leading-relaxed text-muted">{description}</span></span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform [details[open]_&]:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border bg-[#fcfcfd] p-4">{children}</div>
    </details>
  );
}

export function PortfolioEditorialManager({
  profile,
  footer,
  onProfileChange,
  onFooterChange,
  onOpenManager,
  sourceCounts,
  scope = "all",
}: {
  profile: PortfolioProfileContent;
  footer: FooterContent;
  onProfileChange: (next: PortfolioProfileContent) => void;
  onFooterChange: (next: FooterContent) => void;
  onOpenManager?: (section: "portfolios" | "education" | "contact") => void;
  sourceCounts: { works: number; academy: number; contact: number };
  scope?: "all" | "footer";
}) {
  const [mediaTarget, setMediaTarget] = useState<"portrait" | "footer-logo" | null>(null);
  const profilePatch = (patch: Partial<PortfolioProfileContent>) => onProfileChange({ ...profile, ...patch });
  const footerLogoWords = splitFooterWordmark(footer.wordmark);
  const footerPatch = (patch: Partial<FooterContent>) => onFooterChange({ ...footer, ...patch });
  const changeBio = (index: number, next: Localized) => profilePatch({ bio: profile.bio.map((item, i) => i === index ? next : item) });
  const addBio = () => profilePatch({ bio: [...profile.bio, { fa: "", en: "" }] });
  const removeBio = (index: number) => profilePatch({ bio: profile.bio.length <= 1 ? [{ fa: "", en: "" }] : profile.bio.filter((_, i) => i !== index) });
  const moveBio = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= profile.bio.length) return;
    const rows = [...profile.bio];
    [rows[index], rows[target]] = [rows[target], rows[index]];
    profilePatch({ bio: rows });
  };
  const changeList = <T,>(rows: T[], index: number, next: T, update: (rows: T[]) => void) => update(rows.map((row, i) => i === index ? next : row));
  const moveList = <T,>(rows: T[], index: number, direction: -1 | 1, update: (rows: T[]) => void) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    update(next);
  };
  const localizedPlaceholder = { fa: "", en: "" };

  return (
    <div className="mt-5 space-y-3">
      {scope === "all" && (
        <>
      <div className="rounded-xl border border-[#dfe7e5] bg-[#f5f8f7] px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground">محتوای کامل پورتفولیو و فوتر</h3>
        <p className="mt-1 text-[10.5px] leading-relaxed text-muted">متن‌ها و تصاویر فعلی به‌عنوان مقدار اولیه نگه داشته شده‌اند. کارت‌های آثار، دسته‌بندی‌ها، آکادمی و کانال‌های ارتباطی از مدیرهای تخصصی خودشان خوانده می‌شوند؛ فوتر اینجا مشترک و سراسری است.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {([
          { id: "portfolios", title: "آثار و نوار اعتماد", detail: "کارت‌ها، تصویرها و دسته‌بندی‌ها از مدیر پورتفولیو؛ نوار اعتماد از کارفرماها و حوزه‌های همین آثار ساخته می‌شود.", count: sourceCounts.works },
          { id: "education", title: "پل آکادمی و کارت‌ها", detail: "کارت‌های دوره از آکادمی منتشرشده می‌آیند؛ در این صفحه فقط متن پل و CTA مدیریت می‌شود.", count: sourceCounts.academy },
          { id: "contact", title: "شبکه‌ها و راه‌های تماس", detail: "کانال‌های فوتر از تنظیمات ارتباط با ما خوانده می‌شوند؛ لوگو و متن فوتر در همین تب قابل ویرایش است.", count: sourceCounts.contact },
        ] as const).map((source) => (
          <div key={source.id} className="rounded-xl border border-border bg-white p-3">
            <div className="flex items-center justify-between gap-2"><p className="text-[11px] font-semibold text-foreground">{source.title}</p><span className="rounded-full bg-[#f3f5f4] px-2 py-0.5 text-[9px] tabular-nums text-muted">{source.count.toLocaleString("fa-IR")}</span></div>
            <p className="mt-1.5 min-h-10 text-[9.5px] leading-relaxed text-muted">{source.detail}</p>
            <button type="button" onClick={() => onOpenManager?.(source.id)} className="mt-2 text-[10px] font-medium text-accent hover:underline">رفتن به مدیر مربوط ←</button>
          </div>
        ))}
      </div>
        </>
      )}

      {scope === "all" && (
        <>
      <Accordion title="۰۱ · معرفی آتلیه و پرتره" description="بالانویس، تصویر، متن جایگزین، زیرنویس عکس و تاریخ شروع فعالیت." defaultOpen>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1"><span className="text-[10.5px] font-medium text-foreground-secondary">نام لاتین بنیان‌گذار</span><Input dir="ltr" value={profile.latin} onChange={(event) => profilePatch({ latin: event.target.value })} /></label>
          <LocaleField label="عنوان فصل درباره" value={profile.aboutTitle} onChange={(next) => profilePatch({ aboutTitle: next })} />
          <LocaleField label="نقش لاتین کنار تصویر" value={profile.latinRole} onChange={(next) => profilePatch({ latinRole: next })} />
          <LocaleField label="بالانویس معرفی" value={profile.eyebrow} onChange={(next) => profilePatch({ eyebrow: next })} />
          <LocaleField label="مدت/نشان شروع فعالیت" value={profile.since} onChange={(next) => profilePatch({ since: next })} />
          <LocaleField label="توضیح دسترس‌پذیری تصویر" value={profile.portraitAlt} onChange={(next) => profilePatch({ portraitAlt: next })} multiline />
          <LocaleField label="زیرنویس پرتره" value={profile.portraitCaption} onChange={(next) => profilePatch({ portraitCaption: next })} multiline />
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-white p-3">
          <div className="h-24 w-20 overflow-hidden rounded-t-[40px] rounded-b-lg bg-background-secondary">
            <SiteImage src={profile.portraitSrc} alt="" width={120} height={156} className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0 flex-1"><p className="text-[11px] font-semibold">تصویر پرترهٔ اصلی</p><p className="mt-1 truncate text-[10px] text-muted" dir="ltr">{profile.portraitSrc}</p><p className="mt-1 text-[9.5px] text-muted">تصویر فعلی صفحه؛ فایل کتابخانه با حذف/جایگزینی از اینجا پاک نمی‌شود.</p></div>
          <button type="button" onClick={() => setMediaTarget("portrait")} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[10px] font-medium hover:border-accent hover:text-accent"><ImageIcon className="h-3.5 w-3.5" />انتخاب یا آپلود تصویر</button>
          <button type="button" onClick={() => profilePatch({ portraitSrc: DEFAULT_PORTFOLIO_PROFILE.portraitSrc })} className="rounded-md p-2 text-muted hover:bg-background-secondary" title="بازگشت به پرترهٔ پیش‌فرض" aria-label="بازگشت به پرترهٔ پیش‌فرض"><RotateCcw className="h-3.5 w-3.5" /></button>
        </div>
        <p className="text-[10px] text-muted">نام و سمت مدرس از بخش «معرفی آتلیه و مدرس» در فهرست سکشن‌ها ویرایش می‌شود تا دو منبع متنی موازی ساخته نشود.</p>
      </Accordion>

      <Accordion title="۰۲ · بیانیه و متن معرفی" description="جملهٔ بیانیه، پاراگراف‌های زندگی‌نامه و نقل‌قول شخصی؛ افزودن، حذف و جابه‌جایی ردیف‌ها.">
        <LocaleField label="جملهٔ بیانیهٔ تصویری" value={profile.pullQuote} onChange={(next) => profilePatch({ pullQuote: next })} multiline />
        <EditableList
          title="پاراگراف‌های زندگی‌نامه"
          rows={profile.bio}
          onAdd={addBio}
          onRemove={removeBio}
          onMove={moveBio}
          emptyText="متنی ثبت نشده است. برای حفظ ساختار صفحه، دست‌کم یک پاراگراف نگه دارید."
          renderRow={(row, index) => <LocaleField label={index === 0 ? "پاراگراف آغازین" : index === 1 ? "پاراگراف تخصص/روش" : `پاراگراف ${index + 1}`} value={row} onChange={(next) => changeBio(index, next)} multiline />}
        />
        <LocaleField label="نقل‌قول اول‌شخص بنیان‌گذار" value={profile.firstPerson} onChange={(next) => profilePatch({ firstPerson: next })} multiline />
        <LocaleField label="امضای نقل‌قول" value={profile.firstPersonSig} onChange={(next) => profilePatch({ firstPersonSig: next })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <LocaleField label="متن پیوند آثار" value={profile.ctaWorks} onChange={(next) => profilePatch({ ctaWorks: next })} />
          <LocaleField label="متن پیوند شروع همکاری" value={profile.ctaStart} onChange={(next) => profilePatch({ ctaStart: next })} />
          <LocaleField label="متن پیوند آکادمی" value={profile.ctaAcademy} onChange={(next) => profilePatch({ ctaAcademy: next })} />
          <SafeHrefField label="مقصد پیوند شروع همکاری" value={profile.ctaStartHref} onChange={(ctaStartHref) => profilePatch({ ctaStartHref: ctaStartHref || "/start" })} hint="مسیر داخلی یا لنگر امن" />
        </div>
      </Accordion>

      <Accordion title="۰۳ · حاشیه‌نویسی‌ها و آمار" description="یادداشت‌های کنار متن و شمارنده‌های فعلی صفحه؛ همهٔ ردیف‌ها قابل ویرایش، مرتب‌سازی و حذف‌اند.">
        <EditableList
          title="یادداشت‌های حاشیه‌ای"
          rows={profile.sideNotes}
          onAdd={() => profilePatch({ sideNotes: [...profile.sideNotes, { k: { ...localizedPlaceholder }, v: { ...localizedPlaceholder } }] })}
          onRemove={(index) => profilePatch({ sideNotes: profile.sideNotes.filter((_, i) => i !== index) })}
          onMove={(index, direction) => moveList(profile.sideNotes, index, direction, (rows) => profilePatch({ sideNotes: rows }))}
          emptyText="یادداشتی وجود ندارد."
          renderRow={(row, index) => <div className="grid gap-2 sm:grid-cols-2"><LocaleField label={`عنوان یادداشت ${index + 1}`} value={row.k} onChange={(next) => changeList(profile.sideNotes, index, { ...row, k: next }, (rows) => profilePatch({ sideNotes: rows }))} /><LocaleField label="متن یادداشت" value={row.v} onChange={(next) => changeList(profile.sideNotes, index, { ...row, v: next }, (rows) => profilePatch({ sideNotes: rows }))} multiline /></div>}
        />
        <EditableList
          title="شمارنده‌ها"
          rows={profile.stats}
          onAdd={() => profilePatch({ stats: [...profile.stats, { value: { ...localizedPlaceholder }, label: { ...localizedPlaceholder } }] })}
          onRemove={(index) => profilePatch({ stats: profile.stats.filter((_, i) => i !== index) })}
          onMove={(index, direction) => moveList(profile.stats, index, direction, (rows) => profilePatch({ stats: rows }))}
          emptyText="شمارنده‌ای نمایش داده نمی‌شود."
          renderRow={(row, index) => <div className="grid gap-2 sm:grid-cols-2"><LocaleField label={`عدد/مقدار ${index + 1}`} value={row.value} onChange={(next) => changeList(profile.stats, index, { ...row, value: next }, (rows) => profilePatch({ stats: rows }))} /><LocaleField label="عنوان شمارنده" value={row.label} onChange={(next) => changeList(profile.stats, index, { ...row, label: next }, (rows) => profilePatch({ stats: rows }))} /></div>}
        />
      </Accordion>

      <Accordion title="۰۴ · مسیر حرفه‌ای و در یک نگاه" description="عنوان فصل‌ها و ردیف‌های تایم‌لاین و اطلاعات کلیدی.">
        <LocaleField label="عنوان بخش مسیر حرفه‌ای" value={profile.timelineTitle} onChange={(next) => profilePatch({ timelineTitle: next })} />
        <EditableList
          title="نقاط مسیر حرفه‌ای"
          rows={profile.timeline}
          onAdd={() => profilePatch({ timeline: [...profile.timeline, { period: { ...localizedPlaceholder }, title: { ...localizedPlaceholder }, text: { ...localizedPlaceholder } }] })}
          onRemove={(index) => profilePatch({ timeline: profile.timeline.filter((_, i) => i !== index) })}
          onMove={(index, direction) => moveList(profile.timeline, index, direction, (rows) => profilePatch({ timeline: rows }))}
          emptyText="نقطه‌ای برای مسیر حرفه‌ای ثبت نشده است."
          renderRow={(row, index) => <div className="grid gap-2 sm:grid-cols-2"><LocaleField label="سال/دوره" value={row.period} onChange={(next) => changeList(profile.timeline, index, { ...row, period: next }, (rows) => profilePatch({ timeline: rows }))} /><LocaleField label="عنوان مرحله" value={row.title} onChange={(next) => changeList(profile.timeline, index, { ...row, title: next }, (rows) => profilePatch({ timeline: rows }))} /><div className="sm:col-span-2"><LocaleField label="توضیح مرحله" value={row.text} onChange={(next) => changeList(profile.timeline, index, { ...row, text: next }, (rows) => profilePatch({ timeline: rows }))} multiline /></div></div>}
        />
        <LocaleField label="عنوان بخش اطلاعات کلیدی" value={profile.factsTitle} onChange={(next) => profilePatch({ factsTitle: next })} />
        <EditableList
          title="اطلاعات کلیدی"
          rows={profile.facts}
          onAdd={() => profilePatch({ facts: [...profile.facts, { label: { ...localizedPlaceholder }, value: { ...localizedPlaceholder } }] })}
          onRemove={(index) => profilePatch({ facts: profile.facts.filter((_, i) => i !== index) })}
          onMove={(index, direction) => moveList(profile.facts, index, direction, (rows) => profilePatch({ facts: rows }))}
          emptyText="اطلاعاتی ثبت نشده است."
          renderRow={(row, index) => <div className="grid gap-2 sm:grid-cols-2"><LocaleField label={`برچسب ${index + 1}`} value={row.label} onChange={(next) => changeList(profile.facts, index, { ...row, label: next }, (rows) => profilePatch({ facts: rows }))} /><LocaleField label="مقدار" value={row.value} onChange={(next) => changeList(profile.facts, index, { ...row, value: next }, (rows) => profilePatch({ facts: rows }))} /></div>}
        />
      </Accordion>

        </>
      )}

      {scope === "all" && (
      <Accordion title="۰۵ · پل آکادمی، همکاری و نوار چسبان" description="متن و پیوند بخش‌های پایانی پورتفولیو؛ کارت‌های آموزشی از مدیر آکادمی می‌آیند.">
        <div className="grid gap-3 sm:grid-cols-2">
          <LocaleField label="عنوان پل آکادمی" value={profile.academyBridge.label} onChange={(next) => profilePatch({ academyBridge: { ...profile.academyBridge, label: next } })} />
          <LocaleField label="متن پل آکادمی" value={profile.academyBridge.note} onChange={(next) => profilePatch({ academyBridge: { ...profile.academyBridge, note: next } })} multiline />
          <LocaleField label="متن دکمهٔ آکادمی" value={profile.academyBridge.cta} onChange={(next) => profilePatch({ academyBridge: { ...profile.academyBridge, cta: next } })} />
          <SafeHrefField label="مقصد پل آکادمی" value={profile.academyBridge.href} onChange={(href) => profilePatch({ academyBridge: { ...profile.academyBridge, href: href || "/academy" } })} hint="مسیر داخلی امن مثل /academy" />
          <LocaleField label="متن نوار چسبان" value={profile.stickyCta.label} onChange={(next) => profilePatch({ stickyCta: { ...profile.stickyCta, label: next } })} />
          <LocaleField label="متن دکمهٔ اصلی نوار" value={profile.stickyCta.primaryLabel} onChange={(next) => profilePatch({ stickyCta: { ...profile.stickyCta, primaryLabel: next } })} />
          <SafeHrefField label="مقصد دکمهٔ اصلی" value={profile.stickyCta.primaryHref} onChange={(primaryHref) => profilePatch({ stickyCta: { ...profile.stickyCta, primaryHref: primaryHref || "/academy?from=portfolio" } })} hint="مسیر داخلی یا لنگر امن" />
          <LocaleField label="متن دکمهٔ دوم نوار" value={profile.stickyCta.secondaryLabel} onChange={(next) => profilePatch({ stickyCta: { ...profile.stickyCta, secondaryLabel: next } })} />
          <SafeHrefField label="مقصد دکمهٔ دوم" value={profile.stickyCta.secondaryHref} onChange={(secondaryHref) => profilePatch({ stickyCta: { ...profile.stickyCta, secondaryHref: secondaryHref || "/start?from=portfolio" } })} hint="مسیر داخلی یا لنگر امن" />
        </div>
        <LocaleField label="عنوان دعوت به همکاری" value={profile.collaboration.title} onChange={(next) => profilePatch({ collaboration: { ...profile.collaboration, title: next } })} />
        <LocaleField label="توضیح دعوت به همکاری" value={profile.collaboration.text} onChange={(next) => profilePatch({ collaboration: { ...profile.collaboration, text: next } })} multiline />
        <EditableList
          title="پیوندهای همکاری"
          rows={profile.collaboration.links}
          onAdd={() => profilePatch({ collaboration: { ...profile.collaboration, links: [...profile.collaboration.links, { label: { ...localizedPlaceholder }, path: "/start" }] } })}
          onRemove={(index) => profilePatch({ collaboration: { ...profile.collaboration, links: profile.collaboration.links.filter((_, i) => i !== index) } })}
          onMove={(index, direction) => moveList(profile.collaboration.links, index, direction, (rows) => profilePatch({ collaboration: { ...profile.collaboration, links: rows } }))}
          emptyText="پیوند همکاری ثبت نشده است."
          renderRow={(row, index) => <div className="grid gap-2 sm:grid-cols-2"><LocaleField label="نام پیوند" value={row.label} onChange={(next) => changeList(profile.collaboration.links, index, { ...row, label: next }, (rows) => profilePatch({ collaboration: { ...profile.collaboration, links: rows } }))} /><SafeHrefField label="مقصد" value={row.path} allowMailto onChange={(path) => changeList(profile.collaboration.links, index, { ...row, path: path || "/start" }, (rows) => profilePatch({ collaboration: { ...profile.collaboration, links: rows } }))} hint="مسیر داخلی، https یا ایمیل امن" /></div>}
        />
      </Accordion>

      )}

      {(scope === "all" || scope === "footer") && (
      <Accordion title="۰۶ · فوتر مشترک سایت" description="متن دعوت، لوگو، معرفی برند، نمادهای نمایشی و امضای پایانی؛ تغییر فوتر در تمام صفحات دیده می‌شود.">
        <div className="grid gap-3 sm:grid-cols-2">
          <LocaleField label="بالانویس دعوت فوتر" value={footer.invitationEyebrow} onChange={(next) => footerPatch({ invitationEyebrow: next })} />
          <LocaleField label="عنوان اصلی دعوت فوتر" value={footer.invitationTitle} onChange={(next) => footerPatch({ invitationTitle: next })} />
          <div className="sm:col-span-2"><LocaleField label="توضیح دعوت فوتر" value={footer.invitationText} onChange={(next) => footerPatch({ invitationText: next })} multiline /></div>
          <LocaleField label="متن دکمهٔ اصلی" value={footer.primaryLabel} onChange={(next) => footerPatch({ primaryLabel: next })} />
          <SafeHrefField label="مقصد دکمهٔ اصلی" value={footer.primaryHref} onChange={(primaryHref) => footerPatch({ primaryHref: primaryHref || "/start" })} hint="مسیر داخلی، لنگر یا https امن" />
          <LocaleField label="متن دکمهٔ دوم" value={footer.secondaryLabel} onChange={(next) => footerPatch({ secondaryLabel: next })} />
          <SafeHrefField label="مقصد دکمهٔ دوم" value={footer.secondaryHref} onChange={(secondaryHref) => footerPatch({ secondaryHref: secondaryHref || "/academy" })} hint="مسیر داخلی، لنگر یا https امن" />
          <div className="sm:col-span-2"><LocaleField label="معرفی برند در فوتر" value={footer.brandDescription} onChange={(next) => footerPatch({ brandDescription: next })} multiline /></div>
          <LocaleField label="عنوان بخش نمادها و مجوزها" value={footer.trustHeading} onChange={(next) => footerPatch({ trustHeading: next })} />
          <LocaleField label="عنوان جایگاه نماد اعتماد" value={footer.trustMarkTitle} onChange={(next) => footerPatch({ trustMarkTitle: next })} />
          <LocaleField label="توضیح جایگاه نماد" value={footer.trustMarkDescription} onChange={(next) => footerPatch({ trustMarkDescription: next })} multiline />
          <LocaleField label="عنوان جایگاه مجوزها" value={footer.permitsTitle} onChange={(next) => footerPatch({ permitsTitle: next })} />
          <LocaleField label="توضیح جایگاه مجوزها" value={footer.permitsDescription} onChange={(next) => footerPatch({ permitsDescription: next })} multiline />
          <LocaleField label="امضای بنیان‌گذار" value={footer.signatureName} onChange={(next) => footerPatch({ signatureName: next })} />
          <LocaleField label="سمت بنیان‌گذار" value={footer.signatureRole} onChange={(next) => footerPatch({ signatureRole: next })} />
          <LocaleField label="متن مکان/پایان‌بندی" value={footer.location} onChange={(next) => footerPatch({ location: next })} />
          <label className="block space-y-1"><span className="text-[10.5px] font-medium text-foreground-secondary">ایمیل نمایش‌داده‌شده در فوتر</span><Input type="email" value={footer.contactEmail} onChange={(event) => footerPatch({ contactEmail: event.target.value })} dir="ltr" /></label>
          <LocaleField label="متن حقوق نشر" value={footer.copyrightText} onChange={(next) => footerPatch({ copyrightText: next })} />
          <label className="block space-y-1"><span className="text-[10.5px] font-medium text-foreground-secondary">متن نمایشی لوگوتایپ فوتر</span><div className="flex items-center gap-2"><Input value={footer.wordmark} onChange={(event) => footerPatch({ wordmark: event.target.value })} placeholder="Rosy Atelier" /><button type="button" onClick={() => footerPatch({ wordmark: DEFAULT_FOOTER_CONTENT.wordmark })} className="rounded-md border border-border px-2 py-2 text-[9px] text-muted">بازنشانی</button></div><p className="text-[9.5px] text-muted">این متن در پیش‌نمایش زنده به حروف لوگوموشن تبدیل می‌شود؛ واژهٔ اول نام اصلی و ادامهٔ متن پسوند برند است.</p></label>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-white p-3">
          <div className="flex h-14 min-w-[170px] items-center justify-center rounded-md bg-[#0d1512] px-3"><Logo motion tone="photo" name={footerLogoWords.name} studio={footerLogoWords.studio} ariaLabel={footer.wordmark} className="text-[17px]" /></div>
          <div className="min-w-0 flex-1"><p className="text-[11px] font-semibold">پیش‌نمایش زندهٔ لوگوموشن فوتر</p><p className="mt-1 text-[10px] text-muted">R بزرگ‌تر در مرکز قاب می‌آید، پس از یک ثانیه مکث به جایگاهش می‌رود و حروف نام یکی‌یکی ظاهر می‌شوند؛ هر ۱۰ ثانیه تکرار می‌شود.</p><p className="mt-1 truncate text-[10px] text-muted" dir="ltr">فایل لوگوی انتخاب‌شده: {footer.logoSrc || "هیچ‌کدام"}</p>{footer.logoSrc && footer.logoSrc !== DEFAULT_FOOTER_CONTENT.logoSrc && <SiteImage src={footer.logoSrc} alt="پیش‌نمایش فایل انتخاب‌شده" width={120} height={32} className="mt-2 max-h-8 max-w-[120px] rounded bg-[#0d1512] object-contain" />}</div>
          <button type="button" onClick={() => setMediaTarget("footer-logo")} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[10px] font-medium hover:border-accent hover:text-accent"><ImageIcon className="h-3.5 w-3.5" />افزودن یا جایگزینی لوگو</button>
          <button type="button" disabled={!footer.logoSrc} onClick={() => footerPatch({ logoSrc: "" })} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-[10px] text-red-600 hover:bg-red-50 disabled:opacity-40" title="حذف لوگو از فوتر" aria-label="حذف لوگو از فوتر"><Trash2 className="h-3.5 w-3.5" />حذف</button>
          <button type="button" onClick={() => footerPatch({ logoSrc: DEFAULT_FOOTER_CONTENT.logoSrc })} className="rounded-md p-2 text-muted hover:bg-background-secondary" title="بازگشت به لوگوی پیش‌فرض" aria-label="بازگشت به لوگوی پیش‌فرض"><RotateCcw className="h-3.5 w-3.5" /></button>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] leading-relaxed text-amber-900">
          جایگاه‌های اینماد و مجوز در فوتر، فقط محل نمایش گواهی‌های واقعی‌اند؛ تصویر یا نشان رسمی تأییدنشده به آن‌ها اضافه نشده است. سرفصل‌های لینک و کانال‌های تماس از دسته‌بندی‌ها و تب ارتباط با ما خوانده می‌شوند.
        </div>
        <p className="text-[10px] text-muted">عنوان ستون‌ها و تمام پیوندهای آن‌ها از بخش «ستون‌ها و پیوندهای فوتر» مدیریت می‌شوند.</p>
      </Accordion>
      )}

      <MediaPicker
        open={mediaTarget !== null}
        onClose={() => setMediaTarget(null)}
        onPick={(src) => {
          if (mediaTarget === "portrait") profilePatch({ portraitSrc: src });
          else if (mediaTarget === "footer-logo") footerPatch({ logoSrc: src });
          setMediaTarget(null);
        }}
      />
    </div>
  );
}
