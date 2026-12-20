"use client";

import { useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { useLocale } from "@/components/providers/AppProviders";
import { href } from "@/lib/utils";

/**
 * The live public route itself, embedded without recreating or restyling any of
 * its section components. Refresh after saving to inspect the persisted draft.
 */
export function PortfolioExactPreview() {
  const [revision, setRevision] = useState(0);
  const { locale } = useLocale();
  const portfolioUrl = href(locale, "/portfolio");

  return (
    <details className="overflow-hidden rounded-xl border border-[#dfe7e5] bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-foreground">پیش‌نمایش کامل و عین صفحهٔ اصلی</span>
          <span className="mt-0.5 block text-[10px] leading-relaxed text-muted">
            همان صفحه و همان اجزا و طراحی سایت؛ پس از ذخیره، برای بارگذاری تغییرات تازه‌سازی کنید.
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <a href={portfolioUrl} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[10px] font-medium text-foreground-secondary hover:text-foreground">
            <ExternalLink className="h-3 w-3" /> بازکردن جداگانه
          </a>
          <button type="button" onClick={(event) => { event.preventDefault(); event.stopPropagation(); setRevision((value) => value + 1); }} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[10px] font-medium text-foreground-secondary hover:text-foreground">
            <RefreshCw className="h-3 w-3" /> تازه‌سازی
          </button>
        </span>
      </summary>
      <div className="border-t border-border bg-[#f5f6f7] p-2 sm:p-3">
        <iframe key={revision} src={`${portfolioUrl}?admin-preview=${revision}`} title="پیش‌نمایش عین صفحهٔ اصلی پورتفولیو" loading="lazy" className="h-[min(82vh,1100px)] min-h-[620px] w-full rounded-lg border border-border bg-white" />
      </div>
    </details>
  );
}
