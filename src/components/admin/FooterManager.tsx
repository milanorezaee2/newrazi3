"use client";

import { useMemo } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Input, Textarea } from "@/components/ui/Input";
import { PortfolioEditorialManager } from "@/components/admin/PortfolioEditorialManager";
import { SocialMediaManager } from "@/components/admin/SocialMediaManager";
import { DEFAULT_PORTFOLIO_PROFILE, resolveFooterContent, type FooterContent, type FooterLinkColumn, type FooterLinkItem } from "@/lib/portfolio-page-content";
import { publicEducationItems } from "@/lib/academy/publication";
import { isPublishedPortfolio, isStudioPortfolio } from "@/lib/artist/portfolio";
import { channelHref, liveChannels } from "@/lib/contact";
import type { Localized } from "@/lib/i18n/types";
import type { SiteContent } from "@/lib/types";

const localized = (fa = "", en = ""): Localized => ({ fa, en });
const id = () => `footer-${Math.random().toString(36).slice(2, 9)}`;

function initialColumns(footer: FooterContent, data: SiteContent): FooterLinkColumn[] {
  const works = data.portfolios.filter((item) => isStudioPortfolio(item) && isPublishedPortfolio(item));
  const sessions = publicEducationItems(data.education ?? []);
  const workCategories = (data.portfolioCategories?.length ? data.portfolioCategories : data.categories)
    .filter((category) => works.some((item) => item.categoryId === category.id));
  const academyCategories = data.categories.filter((category) => sessions.some((item) => item.categoryId === category.id));
  const contact = liveChannels(data.contact, "footer").map((channel, index) => ({
    id: `contact-${channel.id || index}`,
    label: localized(channel.label, channel.label),
    href: channelHref(channel, data.contact?.defaultMessage),
  })).filter((item) => item.href);

  return [
    {
      id: "studio",
      title: footer.studioColumnTitle,
      links: [
        { id: "studio-portfolio", label: footer.studioPortfolioLabel, href: "/portfolio" },
        { id: "studio-start", label: footer.studioStartLabel, href: "/start" },
        { id: "studio-signin", label: footer.signInLabel, href: "/login" },
      ],
    },
    {
      id: "works",
      title: footer.worksColumnTitle,
      links: [
        { id: "works-all", label: footer.allWorksLabel, href: "/portfolio" },
        ...workCategories.slice(0, 3).map((category) => ({ id: `work-${category.id}`, label: category.name, href: `/portfolio/category/${category.slug}` })),
      ],
    },
    {
      id: "academy",
      title: footer.academyColumnTitle,
      links: [
        { id: "academy-all", label: footer.allCoursesLabel, href: "/academy" },
        ...(academyCategories.length
          ? academyCategories.slice(0, 3).map((category) => ({ id: `academy-${category.id}`, label: category.name, href: `/academy/category/${category.slug}` }))
          : [{ id: "academy-events", label: footer.eventsLabel, href: "/academy#courses" }]),
      ],
    },
    {
      id: "contact",
      title: footer.contactColumnTitle,
      links: contact.length ? contact : [{ id: "contact-email", label: localized(footer.contactEmail, footer.contactEmail), href: `mailto:${footer.contactEmail}` }],
    },
  ];
}

function move<T>(rows: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= rows.length) return rows;
  const next = [...rows];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function LocalizedInputs({ label, value, onChange, multiline = false }: {
  label: string;
  value: Localized;
  onChange: (value: Localized) => void;
  multiline?: boolean;
}) {
  const Field = multiline ? Textarea : Input;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="block space-y-1"><span className="text-[10px] font-medium text-foreground-secondary">{label} · فارسی</span><Field value={value.fa} onChange={(event) => onChange({ ...value, fa: event.target.value })} dir="rtl" /></label>
      <label className="block space-y-1"><span className="text-[10px] font-medium text-foreground-secondary">{label} · English</span><Field value={value.en} onChange={(event) => onChange({ ...value, en: event.target.value })} dir="ltr" /></label>
    </div>
  );
}

function FooterColumnsEditor({ columns, onChange }: { columns: FooterLinkColumn[]; onChange: (columns: FooterLinkColumn[]) => void }) {
  const patchColumn = (index: number, patch: Partial<FooterLinkColumn>) => onChange(columns.map((column, i) => i === index ? { ...column, ...patch } : column));
  const patchLink = (columnIndex: number, linkIndex: number, patch: Partial<FooterLinkItem>) =>
    patchColumn(columnIndex, { links: columns[columnIndex].links.map((link, i) => i === linkIndex ? { ...link, ...patch } : link) });

  return (
    <section className="space-y-3 rounded-2xl border border-[#e3e8ef] bg-white p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="text-sm font-semibold">ستون‌ها و پیوندهای فوتر</h3><p className="mt-1 text-[10px] text-muted">ستون یا پیوند اضافه، حذف، ویرایش و مرتب کنید؛ پیوندهای پیش‌فرض فعلی از دسته‌بندی‌ها هم وارد شده‌اند.</p></div>
        <button type="button" onClick={() => onChange([...columns, { id: id(), title: localized("ستون جدید", "New column"), links: [] }])} className="inline-flex items-center gap-1 rounded-lg bg-[#eef3ee] px-3 py-2 text-[10px] font-semibold text-[#43512d]"><Plus className="h-3.5 w-3.5" />افزودن ستون</button>
      </header>
      {columns.length === 0 && <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted">ستونی برای نمایش وجود ندارد.</p>}
      {columns.map((column, columnIndex) => (
        <article key={column.id} className="space-y-3 rounded-xl border border-[#edf0f3] bg-[#fcfcfd] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-[11px]">ستون {columnIndex + 1}</strong>
            <div className="flex items-center gap-1">
              <button type="button" disabled={columnIndex === 0} onClick={() => onChange(move(columns, columnIndex, -1))} aria-label="انتقال ستون به بالا" className="rounded p-1.5 text-muted hover:bg-white disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button type="button" disabled={columnIndex === columns.length - 1} onClick={() => onChange(move(columns, columnIndex, 1))} aria-label="انتقال ستون به پایین" className="rounded p-1.5 text-muted hover:bg-white disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => onChange(columns.filter((_, i) => i !== columnIndex))} aria-label="حذف ستون" className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          </div>
          <LocalizedInputs label="عنوان ستون" value={column.title} onChange={(title) => patchColumn(columnIndex, { title })} />
          <div className="space-y-2">
            {column.links.map((link, linkIndex) => (
              <div key={link.id} className="space-y-2 rounded-lg border border-[#edf0f3] bg-white p-3">
                <div className="flex items-center justify-between"><span className="text-[10px] font-medium text-muted">پیوند {linkIndex + 1}</span><div className="flex items-center gap-1">
                  <button type="button" disabled={linkIndex === 0} onClick={() => patchColumn(columnIndex, { links: move(column.links, linkIndex, -1) })} aria-label="انتقال پیوند به بالا" className="rounded p-1 text-muted hover:bg-background-secondary disabled:opacity-30"><ArrowUp className="h-3 w-3" /></button>
                  <button type="button" disabled={linkIndex === column.links.length - 1} onClick={() => patchColumn(columnIndex, { links: move(column.links, linkIndex, 1) })} aria-label="انتقال پیوند به پایین" className="rounded p-1 text-muted hover:bg-background-secondary disabled:opacity-30"><ArrowDown className="h-3 w-3" /></button>
                  <button type="button" onClick={() => patchColumn(columnIndex, { links: column.links.filter((_, i) => i !== linkIndex) })} aria-label="حذف پیوند" className="rounded p-1 text-red-600 hover:bg-red-50"><Trash2 className="h-3 w-3" /></button>
                </div></div>
                <LocalizedInputs label="متن پیوند" value={link.label} onChange={(label) => patchLink(columnIndex, linkIndex, { label })} />
                <label className="block space-y-1"><span className="text-[10px] font-medium text-foreground-secondary">مقصد پیوند (مسیر داخلی یا HTTPS)</span><Input value={link.href} onChange={(event) => patchLink(columnIndex, linkIndex, { href: event.target.value })} dir="ltr" placeholder="/portfolio یا https://example.com" /></label>
              </div>
            ))}
            <button type="button" onClick={() => patchColumn(columnIndex, { links: [...column.links, { id: id(), label: localized("پیوند جدید", "New link"), href: "/portfolio" }] })} className="inline-flex items-center gap-1 rounded-lg border border-dashed border-border px-3 py-2 text-[10px] font-medium text-foreground-secondary hover:border-accent"><Plus className="h-3 w-3" />افزودن پیوند</button>
          </div>
        </article>
      ))}
    </section>
  );
}

export function FooterManager({ data, update, openAdminSection }: {
  data: SiteContent;
  update: (patch: Partial<SiteContent>) => void;
  openAdminSection?: (section: "portfolios" | "education" | "contact") => void;
}) {
  const footer = resolveFooterContent(data.footerContent);
  const columns = useMemo(() => footer.columns ?? initialColumns(footer, data), [footer, data]);
  const profile = data.portfolioProfile ?? DEFAULT_PORTFOLIO_PROFILE;
  const publishedWorks = data.portfolios.filter((item) => isStudioPortfolio(item) && isPublishedPortfolio(item));
  const academyItems = publicEducationItems(data.education ?? []);

  const updateFooter = (next: FooterContent) => {
    const fields = { ...next };
    delete fields.columns;
    update({ footerContent: data.footerContent?.columns ? { ...fields, columns: data.footerContent.columns } : fields });
  };
  const updateColumns = (next: FooterLinkColumn[]) => update({ footerContent: { ...footer, columns: next } });

  return (
    <div className="space-y-4">
      <header className="rounded-2xl border border-[#e3e8ef] bg-white p-4">
        <h2 className="text-lg font-bold">فوتر سایت</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">متن‌ها، لوگو و پیش‌نمایش زندهٔ لوگوموشن فوتر، نمادها، ستون‌ها، پیوندها و شبکه‌های اجتماعی را اینجا مدیریت کنید.</p>
      </header>
      <PortfolioEditorialManager
        profile={profile}
        footer={{ ...footer, columns }}
        onProfileChange={(portfolioProfile) => update({ portfolioProfile })}
        onFooterChange={updateFooter}
        onOpenManager={openAdminSection}
        sourceCounts={{ works: publishedWorks.length, academy: academyItems.length, contact: data.contact?.channels?.filter((channel) => channel.enabled).length ?? 0 }}
        scope="footer"
      />
      <FooterColumnsEditor columns={columns} onChange={updateColumns} />
      <section className="space-y-3 rounded-2xl border border-[#e3e8ef] bg-white p-4">
        <div><h3 className="text-sm font-semibold">شبکه‌های اجتماعی و راه‌های تماس فوتر</h3><p className="mt-1 text-[10px] text-muted">فعال‌بودن، ترتیب و مقصد کانال‌ها را تنظیم کنید؛ همین تنظیمات در تب «ارتباط با ما» نیز مشترک است.</p></div>
        <SocialMediaManager contact={data.contact} onChange={(contact) => update({ contact })} />
      </section>
    </div>
  );
}
