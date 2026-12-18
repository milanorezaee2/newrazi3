"use client";

/**
 * A real webinar/workshop registration, opened from anywhere on the site.
 *
 * Announcement bars and pop-ups are mounted by the layout, not by the academy
 * page, so a CTA there cannot simply anchor to `#enroll`. This dialog is the
 * missing piece: it takes a published academy item and posts to the same
 * `/api/academy/enroll` endpoint the academy page uses, so the seat lands in
 * the admin panel exactly like an enrollment made on the course page.
 *
 * Why a dialog and not a new page: a dedicated `/academy/<slug>/register` page
 * would add a second indexable URL for content that already has one, and it
 * would still need the same form. One dialog serves every entry point.
 */

import Link from "next/link";
import { useEffect } from "react";
import { X } from "lucide-react";
import { EnrollForm } from "@/components/academy/EnrollForm";
import type { EducationItem } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";
import { cn, t } from "@/lib/utils";

export type EnrollTarget = Pick<EducationItem, "id" | "slug" | "title" | "type" | "price"> & {
  paymentLabel?: string;
};

export function EventEnrollDialog({
  target,
  locale,
  source,
  open,
  onClose,
}: {
  target: EnrollTarget | null;
  locale: Locale;
  /** Entry point recorded with the reservation (`portfolio`, `academy`, …). */
  source?: string;
  open: boolean;
  onClose: () => void;
}) {
  const fa = locale === "fa";

  /* Escape, the backdrop and the button all close it; the page behind is locked. */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open || !target) return null;

  const title = t(target.title, locale) || target.slug;

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center p-0 sm:items-center sm:p-6" dir={fa ? "rtl" : "ltr"}>
      <button
        type="button"
        aria-label={fa ? "بستن" : "Close"}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#0d1512]/70 backdrop-blur-[3px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-enroll-title"
        className={cn(
          "relative z-10 w-full max-w-lg overflow-hidden rounded-t-2xl border border-border bg-background shadow-elevated",
          "sm:rounded-2xl",
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 pb-4 pt-5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
              {fa ? "ثبت‌نام در رویداد" : "Event registration"}
            </p>
            <h2 id="event-enroll-title" className="mt-1 truncate font-display text-h4 text-foreground">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={fa ? "بستن" : "Close"}
            className="shrink-0 rounded-lg p-1.5 text-foreground-secondary transition-colors hover:bg-background-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70dvh] overflow-y-auto px-5 pb-5 pt-4">
          <EnrollForm
            item={{
              slug: target.slug,
              title: target.title,
              type: target.type,
              price: target.price,
              paymentLabel: target.paymentLabel,
            }}
            source={source}
            compact
          />
          <p className="mt-4 text-center text-[11px] text-foreground-secondary">
            {fa ? "جزئیات کامل رویداد:" : "Full event page:"}{" "}
            <Link href={`/academy/${target.slug}`} className="font-medium text-accent underline-offset-4 hover:underline">
              {fa ? "صفحهٔ رویداد" : "event page"}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
