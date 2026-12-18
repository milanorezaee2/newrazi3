"use client";

/**
 * The site-wide announcement bar, above the header.
 *
 * One record, four behaviours taken from the panel: static, a gentle marquee, or
 * a countdown to a deadline — plus an entrance animation and a per-language
 * audience. Dismissal is remembered per banner id.
 *
 * It renders inside the shell *before* the fixed header, so it must be in the
 * flow: it publishes its own height as `--announce-h` and the header is offset
 * by that variable instead of sitting on top of the bar.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, Sparkles, X } from "lucide-react";
import type { Banner } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";
import {
  BANNER_THEMES,
  barStyle,
  bannerCtaHref,
  bannerCtaLabel,
  eventCountdown,
  eventWhen,
  EVENT_KIND_LABEL,
  faNumber,
  pagesServePath,
} from "@/lib/banners";
import { cn, contentHref, isExternalContentHref, t } from "@/lib/utils";
import { useEnroll } from "@/components/academy/EnrollProvider";

const storageKey = (id: string) => `rosie:bar-closed:${id}`;

/* Measure before the browser paints, so the header never jumps a frame late. */
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const readClosed = (id: string): boolean => {
  try {
    return window.localStorage.getItem(storageKey(id)) === "1";
  } catch {
    return false;
  }
};

/** Remaining time as a short phrase — `d h m`, whichever parts matter. */
function remaining(to?: string): string | null {
  const left = eventCountdown({ kind: "webinar", sessionAt: to });
  if (!left) return null;
  if (left.days > 0) return `${faNumber(left.days)} روز و ${faNumber(left.hours)} ساعت`;
  if (left.hours > 0) return `${faNumber(left.hours)} ساعت و ${faNumber(left.minutes)} دقیقه`;
  return `${faNumber(Math.max(left.minutes, 1))} دقیقه`;
}

/**
 * The layout cannot know the URL, so this gate reads it and mounts the bar
 * only on the pages the panel chose (absent = every page). The admin preview
 * renders `SiteBar` directly and keeps its full look whatever is selected.
 */
export function SiteBarGate({ banner, locale }: { banner: Banner; locale: Locale }) {
  const pathname = usePathname() ?? "";
  if (!pagesServePath(banner.pages, pathname)) return null;
  return <SiteBar banner={banner} locale={locale} />;
}

export function SiteBar({
  banner,
  locale,
  /* The panel renders a preview of the bar; that copy must not touch the
     page's `--announce-h`, or the admin chrome would shift. */
  measure = true,
}: {
  banner: Banner;
  locale: Locale;
  measure?: boolean;
}) {
  const [closed, setClosed] = useState(false);
  const [armed, setArmed] = useState(false);
  const [left, setLeft] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  /* Hooks first: the bar may return null below, so this cannot move. */
  const enroll = useEnroll();

  const style = barStyle(banner);
  /* A workshop/webinar bar counts down to the session itself. */
  const deadline = banner.event?.sessionAt ?? style.countdownTo;
  const kind = banner.event ? t(EVENT_KIND_LABEL[banner.event.kind], locale) : "";
  const when = eventWhen(banner.event, locale);

  /* Read after mount: the server must not guess what this browser dismissed. */
  useEffect(() => {
    if (!style.dismissible) return;
    setClosed(readClosed(banner.id));
  }, [banner.id, style.dismissible]);

  /* Entrance animation is CSS, but only after the first paint. */
  useEffect(() => {
    const frame = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  /*
   * Publish the bar's real height. The header (and every hero that clears it)
   * is positioned with `--announce-h`, so a wrapped line on a phone or a taller
   * marquee never hides content underneath the header.
   */
  const visible = !closed && (style.audience === "all" || style.audience === locale);
  useIsomorphicLayoutEffect(() => {
    if (!measure) return;
    const root = document.documentElement;
    if (!visible) {
      root.style.setProperty("--announce-h", "0px");
      return;
    }
    const node = rootRef.current;
    if (!node) return;
    const publish = () => root.style.setProperty("--announce-h", `${Math.round(node.getBoundingClientRect().height)}px`);
    publish();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(publish) : null;
    observer?.observe(node);
    window.addEventListener("resize", publish);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", publish);
      root.style.setProperty("--announce-h", "0px");
    };
  }, [visible, measure]);

  /* A countdown ticks once a minute — plenty for a day/hour/minute label. */
  useEffect(() => {
    if (style.motion !== "countdown" || !deadline) return;
    const tick = () => setLeft(remaining(deadline));
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, [style.motion, deadline]);

  /* Audience targeting: a Persian-only bar never shows on /en. */
  if (style.audience !== "all" && style.audience !== locale) return null;
  if (closed) return null;

  const theme = BANNER_THEMES.find((entry) => entry.id === banner.theme) ?? BANNER_THEMES[0];
  const onDark = theme.onDark;
  const paper = theme.id === "paper";
  const title = t(banner.title, locale);
  const text = t(banner.text, locale);
  const eyebrow = banner.event ? (banner.eyebrow ? `${kind} · ${t(banner.eyebrow, locale)}` : kind) : banner.eyebrow ? t(banner.eyebrow, locale) : "";
  const badge = banner.badge ? t(banner.badge, locale) : "";
  const ctaText = banner.cta && banner.cta.kind !== "none" ? t(bannerCtaLabel(banner), locale) : "";
  /*
   * A «ثبت‌نام در وبینار» CTA must register the visitor, not merely scroll for
   * them. When the provider can resolve a published, still-open session the
   * button opens the real registration dialog; otherwise it still leads to a
   * real page (the session's own page, or the academy catalogue).
   */
  const resolved = enroll.resolve(banner, "bar");
  const registersInPlace = Boolean(resolved.target);
  const rawHref = resolved.target ? "" : bannerCtaHref(banner);
  const destination = resolved.target ? resolved.href : rawHref ? contentHref(locale, rawHref) : "";
  const external = destination ? isExternalContentHref(destination) : false;
  const activate = () => {
    if (registersInPlace) enroll.open(banner, "bar");
  };

  const close = () => {
    setClosed(true);
    try {
      window.localStorage.setItem(storageKey(banner.id), "1");
    } catch {
      /* private mode */
    }
  };

  /*
   * One line, always. The eyebrow used to be its own block above the title,
   * which doubled the bar's height (10px line + 12.5px line + padding); here it
   * rides inline in front of the title, separated by a hairline dot.
   */
  const label = (
    <span className="flex min-w-0 flex-wrap items-center justify-center gap-x-2 gap-y-0.5 leading-[1.45] sm:justify-start">
      {eyebrow && (
        <>
          <span className={cn("hidden text-[10px] font-semibold uppercase tracking-[0.12em] sm:inline", onDark ? "text-white/55" : "text-[#0f6d61]")}>
            {eyebrow}
          </span>
          <span aria-hidden="true" className={cn("hidden h-1 w-1 shrink-0 rounded-full sm:block", onDark ? "bg-white/35" : "bg-[#0f6d61]/40")} />
        </>
      )}
      <strong className="text-[12.5px] font-semibold leading-[1.45]">{title}</strong>
      {badge && (
        <span
          className={cn(
            "rounded-full px-1.5 py-px text-[9.5px] font-medium",
            onDark ? "bg-white/15 text-white/90" : "bg-[#0f6d61]/10 text-[#0f6d61]",
          )}
        >
          {badge}
        </span>
      )}
      {style.motion === "countdown" && left && (
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-md px-1.5 py-px text-[10.5px] tabular-nums",
            onDark ? "bg-white/15 text-white" : "bg-[#16212b]/10 text-[#16212b]",
          )}
        >
          {style.countdownLabel || (locale === "fa" ? "باقی‌مانده" : "Ends in")}: {left}
        </span>
      )}
      {when && (
        <span className={cn("hidden items-center gap-1 text-[11px] sm:inline-flex", onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")}>
          {when}
        </span>
      )}
      {text && style.motion !== "marquee" && (
        <span className={cn("hidden text-[11px] lg:inline", onDark ? "text-white/70" : "text-[#4a5865]")}>{text}</span>
      )}
    </span>
  );

  /* The marquee needs one continuous line, so it repeats the whole sentence. */
  const marqueeLine = (
    <span className="inline-flex shrink-0 items-center gap-2 leading-[1.45] pe-10">
      <Sparkles aria-hidden="true" className={cn("h-3.5 w-3.5", onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")} />
      <strong className="text-[12.5px] font-semibold">{title}</strong>
      {when && <span className={cn("text-[11px]", onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")}>{when}</span>}
      {text && <span className={cn("text-[11px]", onDark ? "text-white/70" : "text-[#4a5865]")}>{text}</span>}
      {style.motion === "countdown" && left && <span className="text-[11px] tabular-nums">{left}</span>}
      {ctaText && destination && (
        <span className={cn("rounded px-1.5 py-px text-[10.5px] font-semibold", onDark ? "bg-white text-[#16212b]" : "bg-[#16212b] text-white")}>
          {ctaText}
        </span>
      )}
    </span>
  );

  /*
   * When the CTA registers in place the whole strip opens the dialog, so the
   * copy and the button behave as one target — and no anchor is rendered around
   * a button (which would be invalid HTML).
   */
  const clickable = (children: React.ReactNode) =>
    registersInPlace ? (
      <button
        type="button"
        onClick={activate}
        aria-haspopup="dialog"
        className="group flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-start"
      >
        {children}
      </button>
    ) : destination ? (
      external ? (
        <a href={destination} target="_blank" rel="noopener noreferrer" className="group flex min-w-0 flex-1 items-center gap-2">
          {children}
        </a>
      ) : (
        <Link href={destination} className="group flex min-w-0 flex-1 items-center gap-2">
          {children}
        </Link>
      )
    ) : (
      <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
    );

  return (
    <div
      ref={rootRef}
      style={{ backgroundColor: theme.swatch, color: theme.ink }}
      data-motion={style.motion}
      className={cn(
        "announce-bar relative z-30 overflow-hidden border-b transition-all duration-500",
        paper ? "border-[#e3ded3]" : "border-black/10",
        style.entrance === "slide" && (armed ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0"),
        style.entrance === "fade" && (armed ? "opacity-100" : "opacity-0"),
      )}
    >
      {style.motion === "marquee" ? (
        <div className="flex items-center gap-2 py-1.5">
          <div className="rosie-marquee relative flex min-w-0 flex-1 overflow-hidden">
            <div className="rosie-marquee__track flex items-center">
              {clickable(
                <>
                  {marqueeLine}
                  {marqueeLine}
                </>,
              )}
            </div>
          </div>
          {style.dismissible && (
            <button
              type="button"
              onClick={close}
              aria-label={locale === "fa" ? "بستن نوار" : "Close bar"}
              className={cn("me-3 shrink-0 rounded p-1", onDark ? "text-white/45 hover:bg-white/10 hover:text-white/85" : "text-[#4a5865]/50 hover:bg-black/5")}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-[1400px] items-center gap-2 px-3 py-1.5 leading-[1.45] sm:px-5">
          {clickable(
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <Sparkles aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0", onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")} />
              <span className="min-w-0 flex-1 text-center sm:text-start">{label}</span>
              {/*
                * Always a span: the CTA sits inside the strip's own button/anchor,
                * and a button inside a button is invalid HTML — the browser
                * reparents it and React then drops the server HTML for the page.
                */}
              {ctaText && destination && (
                <span
                  className={cn(
                    "hidden shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold sm:inline-flex",
                    onDark ? "bg-white text-[#16212b]" : "bg-[#16212b] text-white",
                  )}
                >
                  {ctaText}
                  <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
                </span>
              )}
            </span>,
          )}
          {style.dismissible && (
            <button
              type="button"
              onClick={close}
              aria-label={locale === "fa" ? "بستن نوار" : "Close bar"}
              className={cn(
                "shrink-0 rounded-md p-1 transition-colors",
                onDark ? "text-white/45 hover:bg-white/10 hover:text-white/85" : "text-[#4a5865]/50 hover:bg-black/5",
              )}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
