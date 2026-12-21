"use client";

/**
 * Registration, available from anywhere on the public site.
 *
 * Announcement bars, pop-ups and campaign cards are mounted by the layout, not
 * by the academy page, so their «ثبت‌نام در وبینار» button cannot just be an
 * anchor to `#enroll`. This provider owns one real registration dialog and the
 * list of published sessions it can register for, so every banner asks the same
 * question — «what does this button actually do?» — and gets the same answer.
 *
 * The fallbacks are deliberate: a CTA that names an ended session, or a site
 * with no open session at all, still leads somewhere real (the academy
 * catalogue) instead of a dead link.
 */

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { EventEnrollDialog, type EnrollTarget } from "@/components/academy/EventEnrollDialog";
import { bannerCtaHref, bannerEventTarget, type AcademyPickerItem } from "@/lib/banners";
import type { Banner } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";

interface EnrollCtx {
  /** The registration a banner's CTA points at, if any. */
  resolve: (banner: Banner, source?: string) => { target: EnrollTarget | null; href: string };
  open: (banner: Banner, source?: string) => void;
  /** Session list, so the panel's preview can resolve targets the same way. */
  items: AcademyPickerItem[];
}

const Context = createContext<EnrollCtx | null>(null);

export function useEnroll(): EnrollCtx {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("useEnroll outside EnrollProvider");
  return ctx;
}

export function EnrollProvider({
  items,
  locale,
  children,
  previewOnly = false,
}: {
  items: AcademyPickerItem[] | undefined;
  locale: Locale;
  children: React.ReactNode;
  previewOnly?: boolean;
}) {
  const [pending, setPending] = useState<{ target: EnrollTarget; source?: string } | null>(null);

  const resolve = useCallback(
    (banner: Banner, source?: string) => {
      /* Only the registration kinds talk to the dialog; links stay links. */
      const kind = banner.cta?.kind;
      if (kind !== "webinar" && kind !== "course") {
        return { target: null, href: bannerCtaHref(banner) };
      }
      const hit = bannerEventTarget(banner, items);
      if (!hit) return { target: null, href: "/academy" };
      // Read-only preview CTAs link to the detail page; never open a dead registration dialog.
      if (previewOnly) return { target: null, href: `/academy/${hit.slug}` };
      return {
        target: {
          id: hit.id,
          slug: hit.slug,
          title: hit.title,
          type: hit.type as EnrollTarget["type"],
          price: hit.price,
        },
        href: `/academy/${hit.slug}`,
        source,
      };
    },
    [items, previewOnly],
  );

  const value = useMemo<EnrollCtx>(
    () => ({
      items: (items ?? []) as AcademyPickerItem[],
      resolve,
      open: (banner, source) => {
        if (previewOnly) return;
        const { target } = resolve(banner, source);
        if (target) setPending({ target, source });
      },
    }),
    [items, resolve, previewOnly],
  );

  return (
    <Context.Provider value={value}>
      {children}
      {!previewOnly && <EventEnrollDialog
        target={pending?.target ?? null}
        locale={locale}
        source={pending?.source}
        open={Boolean(pending)}
        onClose={() => setPending(null)}
      />}
    </Context.Provider>
  );
}
