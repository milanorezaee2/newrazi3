import { useEffect } from "react";
import type { SiteContent } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";

function upsertMeta(selector: string, attrs: Record<string, string>, content: string | null) {
  if (!content) return;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

export function usePageMeta(site: SiteContent | null, title: string | undefined, description: string | undefined, canonicalPath?: string, image?: string, locale: Locale = "fa") {
  useEffect(() => {
    const brand = locale === "fa" ? "Rosie Atelier" : "Rosie Atelier";
    document.title = title ? `${title} · ${brand}` : brand;
    if (description) upsertMeta('meta[name="description"]', { name: "description" }, description);
    upsertMeta('meta[property="og:title"]', { property: "og:title" }, document.title);
    if (description) upsertMeta('meta[property="og:description"]', { property: "og:description" }, description);
    upsertMeta('meta[property="og:locale"]', { property: "og:locale" }, locale === "fa" ? "fa_IR" : "en_US");
    if (image) upsertMeta('meta[property="og:image"]', { property: "og:image" }, image);

    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalPath) {
      if (!link) {
        link = document.createElement("link");
        link.setAttribute("rel", "canonical");
        document.head.appendChild(link);
      }
      link.href = window.location.origin + canonicalPath;
    }
    void site;
  }, [title, description, canonicalPath, image, locale, site]);
}
