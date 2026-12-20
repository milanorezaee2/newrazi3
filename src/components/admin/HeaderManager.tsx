"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Image as ImageIcon, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { MediaPicker } from "@/components/admin/PageHeroManager";
import SiteImage from "@/components/ui/SiteImage";
import { Logo } from "@/components/layout/Logo";
import { DEFAULT_HEADER_CONTENT, resolveHeaderContent, type HeaderContent, type HeaderNavItem } from "@/lib/site-chrome-content";
import type { Localized } from "@/lib/i18n/types";
import type { SiteContent } from "@/lib/types";

const id = () => `header-${Math.random().toString(36).slice(2, 9)}`;

function LocalizedInputs({ label, value, onChange }: { label: string; value: Localized; onChange: (value: Localized) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="block space-y-1"><span className="text-[10px] font-medium text-foreground-secondary">{label} · فارسی</span><Input value={value.fa} onChange={(event) => onChange({ ...value, fa: event.target.value })} dir="rtl" /></label>
      <label className="block space-y-1"><span className="text-[10px] font-medium text-foreground-secondary">{label} · English</span><Input value={value.en} onChange={(event) => onChange({ ...value, en: event.target.value })} dir="ltr" /></label>
    </div>
  );
}

export function HeaderManager({ data, update }: { data: SiteContent; update: (patch: Partial<SiteContent>) => void }) {
  const content = resolveHeaderContent(data.headerContent);
  const [mediaOpen, setMediaOpen] = useState(false);
  const patch = (changes: Partial<HeaderContent>) => update({ headerContent: { ...content, ...changes } });
  const patchLink = (index: number, changes: Partial<HeaderNavItem>) => patch({ links: content.links.map((link, i) => i === index ? { ...link, ...changes } : link) });
  const moveLink = (index: number, direction: -1 | 1) => {
    const to = index + direction;
    if (to < 0 || to >= content.links.length) return;
    const next = [...content.links];
    [next[index], next[to]] = [next[to], next[index]];
    patch({ links: next });
  };

  return (
    <div className="space-y-4">
      <header className="rounded-2xl border border-[#e3e8ef] bg-white p-4">
        <h2 className="text-lg font-bold">هدر سایت</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">نام برند، پیش‌نمایش زندهٔ لوگوموشن هدر، فایل لوگو و پیوندهای ناوبری را ویرایش کنید. نشان R در مرکز قاب بزرگ‌تر دیده می‌شود، پس از یک ثانیه مکث به جایگاهش می‌رود و حروف یکی‌یکی ظاهر می‌شوند؛ حرکت هر ۱۰ ثانیه تکرار می‌شود.</p>
      </header>

      <section className="space-y-4 rounded-2xl border border-[#e3e8ef] bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-16 min-w-[190px] items-center justify-center rounded-lg bg-[#111a19] px-4"><Logo motion tone="photo" name={content.brandName} studio={content.brandStudio} ariaLabel={`${content.brandName}${content.brandStudio}`} className="text-[17px]" /></div>
          <div className="min-w-0 flex-1"><p className="text-xs font-semibold">پیش‌نمایش زندهٔ لوگوموشن هدر</p><p className="mt-1 text-[10px] leading-relaxed text-muted">R در قاب مرکز می‌شود، یک ثانیه مکث می‌کند و به جایگاه هدر می‌رود؛ بعد حروف نام ظاهر می‌شوند.</p><p className="mt-1 break-all text-[10px] text-muted" dir="ltr">فایل لوگوی انتخاب‌شده: {content.photoLogoSrc || "هیچ‌کدام"}</p>{content.photoLogoSrc && content.photoLogoSrc !== DEFAULT_HEADER_CONTENT.photoLogoSrc && <SiteImage src={content.photoLogoSrc} alt="پیش‌نمایش فایل انتخاب‌شده" width={120} height={32} className="mt-2 max-h-8 max-w-[120px] rounded bg-[#111a19] object-contain" />}</div>
          <button type="button" onClick={() => setMediaOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[10px] font-medium hover:border-accent hover:text-accent"><ImageIcon className="h-3.5 w-3.5" />افزودن یا جایگزینی لوگو</button>
          <button type="button" disabled={!content.photoLogoSrc} onClick={() => patch({ photoLogoSrc: "" })} title="حذف لوگو از هدر" aria-label="حذف لوگو از هدر" className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-[10px] text-red-600 hover:bg-red-50 disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" />حذف</button>
          <button type="button" onClick={() => patch({ photoLogoSrc: DEFAULT_HEADER_CONTENT.photoLogoSrc })} aria-label="بازنشانی لوگو" title="بازنشانی لوگو" className="rounded-lg p-2 text-muted hover:bg-background-secondary"><RotateCcw className="h-3.5 w-3.5" /></button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1"><span className="text-[10px] font-medium text-foreground-secondary">نام لوگو</span><Input value={content.brandName} onChange={(event) => patch({ brandName: event.target.value })} /></label>
          <label className="block space-y-1"><span className="text-[10px] font-medium text-foreground-secondary">پسوند/نام آتلیه</span><Input value={content.brandStudio} onChange={(event) => patch({ brandStudio: event.target.value })} /></label>
          <label className="block space-y-1 sm:col-span-2"><span className="text-[10px] font-medium text-foreground-secondary">مقصد کلیک روی لوگو (مسیر داخلی یا HTTPS امن)</span><Input value={content.brandHref} onChange={(event) => patch({ brandHref: event.target.value })} dir="ltr" /></label>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-[#e3e8ef] bg-white p-4">
        <header className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">لینک‌های ناوبری</h3><p className="mt-1 text-[10px] text-muted">این فهرست هم در نوار دسکتاپ و هم در منوی موبایل نمایش داده می‌شود.</p></div><button type="button" onClick={() => patch({ links: [...content.links, { id: id(), label: { fa: "پیوند جدید", en: "New link" }, href: "/portfolio" }] })} className="inline-flex items-center gap-1 rounded-lg bg-[#eef3ee] px-3 py-2 text-[10px] font-semibold text-[#43512d]"><Plus className="h-3.5 w-3.5" />افزودن لینک</button></header>
        {content.links.length === 0 && <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted">لینکی در هدر نیست؛ با «افزودن لینک» مورد تازه بسازید.</p>}
        {content.links.map((link, index) => (
          <article key={link.id} className="space-y-3 rounded-xl border border-[#edf0f3] bg-[#fcfcfd] p-3">
            <div className="flex items-center justify-between"><strong className="text-[10px]">لینک {index + 1}</strong><div className="flex items-center gap-1">
              <button type="button" disabled={index === 0} onClick={() => moveLink(index, -1)} aria-label="انتقال لینک به بالا" className="rounded p-1.5 text-muted hover:bg-white disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button type="button" disabled={index === content.links.length - 1} onClick={() => moveLink(index, 1)} aria-label="انتقال لینک به پایین" className="rounded p-1.5 text-muted hover:bg-white disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => patch({ links: content.links.filter((_, i) => i !== index) })} aria-label="حذف لینک" className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button>
            </div></div>
            <LocalizedInputs label="عنوان لینک" value={link.label} onChange={(label) => patchLink(index, { label })} />
            <label className="block space-y-1"><span className="text-[10px] font-medium text-foreground-secondary">مقصد لینک (مسیر داخلی یا HTTPS امن)</span><Input value={link.href} onChange={(event) => patchLink(index, { href: event.target.value })} dir="ltr" placeholder="/portfolio یا https://example.com" /></label>
          </article>
        ))}
      </section>

      <section className="space-y-3 rounded-2xl border border-[#e3e8ef] bg-white p-4">
        <div><h3 className="text-sm font-semibold">متن‌های منو و حساب</h3><p className="mt-1 text-[10px] text-muted">برچسب‌های قابل مشاهده و دسترس‌پذیری نوار منو.</p></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <LocalizedInputs label="عنوان دسترس‌پذیری ناوبری" value={content.navigationLabel} onChange={(navigationLabel) => patch({ navigationLabel })} />
          <LocalizedInputs label="عنوان باز کردن منوی موبایل" value={content.menuLabel} onChange={(menuLabel) => patch({ menuLabel })} />
          <LocalizedInputs label="عنوان بستن منوی موبایل" value={content.closeMenuLabel} onChange={(closeMenuLabel) => patch({ closeMenuLabel })} />
          <LocalizedInputs label="برچسب ورود" value={content.loginLabel} onChange={(loginLabel) => patch({ loginLabel })} />
          <LocalizedInputs label="برچسب حساب کاربری" value={content.accountLabel} onChange={(accountLabel) => patch({ accountLabel })} />
          <LocalizedInputs label="برچسب خروج" value={content.signOutLabel} onChange={(signOutLabel) => patch({ signOutLabel })} />
          <label className="flex items-center gap-2 rounded-lg border border-border p-3 text-[11px] sm:col-span-2"><input type="checkbox" checked={content.showLogin} onChange={(event) => patch({ showLogin: event.target.checked })} className="h-4 w-4 accent-[#65794b]" />نمایش دکمهٔ ورود (در حال حاضر غیرفعال است)</label>
          <label className="block space-y-1 sm:col-span-2"><span className="text-[10px] font-medium text-foreground-secondary">مقصد ورود کاربر به حساب</span><Input value={content.accountHref} onChange={(event) => patch({ accountHref: event.target.value })} dir="ltr" /></label>
        </div>
      </section>

      <MediaPicker open={mediaOpen} onClose={() => setMediaOpen(false)} onPick={(photoLogoSrc) => { patch({ photoLogoSrc }); setMediaOpen(false); }} />
    </div>
  );
}
