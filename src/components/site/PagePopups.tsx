"use client";

/**
 * Mounts the page-scoped pop-ups.
 *
 * The layout cannot know the URL, so this tiny client host reads it and asks the
 * same resolver the panel previews: inline panels land at their section, and one
 * floating panel per page is allowed.
 */

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import type { Banner } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";
import { floatingPopupFor, inlinePopupsFor, pageKeyFor } from "@/lib/banners";
import { SitePopup } from "@/components/site/SitePopup";

export function PagePopups({
  banners,
  locale,
  section,
}: {
  banners: Banner[];
  locale: Locale;
  /** Set when the host is placed at a named section, for inline panels. */
  section?: string;
}) {
  const pathname = usePathname() ?? "";
  const page = useMemo(() => pageKeyFor(pathname), [pathname]);

  const inline = useMemo(
    () => (section ? inlinePopupsFor(banners, page, section, { pathname }) : []),
    [banners, page, section, pathname],
  );
  const floating = useMemo(
    () => (section ? null : floatingPopupFor(banners, page, { pathname })),
    [banners, page, section, pathname],
  );

  return (
    <>
      {inline.map((banner) => (
        <SitePopup key={banner.id} banner={banner} locale={locale} inline />
      ))}
      {floating && <SitePopup key={floating.id} banner={floating} locale={locale} />}
    </>
  );
}
