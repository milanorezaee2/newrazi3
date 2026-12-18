"use client";

/**
 * One banner, rendered the way the site shows it.
 *
 * Three shapes, one model:
 *   bar   — a slim line under the header, for announcements
 *   card  — a composed panel (artwork + copy + button), for campaigns
 *   modal — a centred dialog that appears once, for launches and sign-up pushes
 *
 * Dismissal is remembered per banner id, so closing an announcement does not
 * bring it back on the next page. A modal also traps itself politely: Escape,
 * the backdrop and the close button all do the same thing.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Sparkles, X } from "lucide-react";
import type { Banner } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";
import { BANNER_THEMES, bannerCtaHref, bannerCtaLabel, popupSettings } from "@/lib/banners";
import { cn, contentHref, isExternalContentHref, t } from "@/lib/utils";
import { useEnroll } from "@/components/academy/EnrollProvider";

const storageKey = (id: string) => `rosie:banner-dismissed:${id}`;
const seenKey = (id: string) => `rosie:popup-seen:${id}`;
const sessionSeenKey = (id: string) => `rosie:popup-session:${id}`;

function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function readSessionFlag(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

const remember = (key: string, storage: "local" | "session") => {
  try {
    (storage === "local" ? window.localStorage : window.sessionStorage).setItem(key, "1");
  } catch {
    /* private mode — the banner simply reappears next visit */
  }
};

export function SiteBanner({
  banner,
  locale,
  surface = "card",
}: {
  banner: Banner;
  locale: Locale;
  surface?: "bar" | "card" | "footer" | "modal";
}) {
  const [closed, setClosed] = useState(false);
  /* Hooks first: the banner may return null below, so this cannot move. */
  const enroll = useEnroll();
  const modal = surface === "modal";
  const behaviour = popupSettings(banner);
  /* A pop-up opens on its own trigger, so it starts shut and waits. */
  const [armed, setArmed] = useState(!modal);

  /* Read after mount: the server must not guess what this browser dismissed. */
  useEffect(() => {
    if (banner.dismissible === false) return;
    if (modal) {
      /* Frequency first: a visitor who already saw it never arms the trigger. */
      const seen = behaviour.frequency === "session" ? readSessionFlag(sessionSeenKey(banner.id)) : behaviour.frequency === "always" ? false : readFlag(seenKey(banner.id));
      setClosed(seen);
      return;
    }
    setClosed(readFlag(storageKey(banner.id)));
  }, [banner.id, banner.dismissible, modal, behaviour.frequency]);

  /* The three triggers: a delay on load, a scroll depth, or leaving the page. */
  useEffect(() => {
    if (!modal || closed || armed) return;
    if (behaviour.trigger === "load") {
      const timer = setTimeout(() => setArmed(true), behaviour.delayMs);
      return () => clearTimeout(timer);
    }
    if (behaviour.trigger === "scroll") {
      const onScroll = () => {
        const scrolled = window.scrollY + window.innerHeight;
        const total = document.documentElement.scrollHeight || 1;
        if ((scrolled / total) * 100 >= behaviour.scrollPercent) setArmed(true);
      };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }
    /* Exit intent: the pointer leaves through the top of the viewport. */
    const onLeave = (event: MouseEvent) => {
      if (event.clientY <= 0) setArmed(true);
    };
    document.addEventListener("mouseout", onLeave);
    return () => document.removeEventListener("mouseout", onLeave);
  }, [modal, closed, armed, behaviour.trigger, behaviour.delayMs, behaviour.scrollPercent]);

  /* A dialog closes on Escape and locks the page behind it. */
  useEffect(() => {
    if (!modal || closed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal, closed]);

  if (closed) return null;
  if (modal && !armed) return null;

  const theme = BANNER_THEMES.find((entry) => entry.id === banner.theme) ?? BANNER_THEMES[0];
  const onDark = theme.onDark;
  const paper = theme.id === "paper";
  const title = t(banner.title, locale);
  const text = t(banner.text, locale);
  const eyebrow = banner.eyebrow ? t(banner.eyebrow, locale) : "";
  const badge = banner.badge ? t(banner.badge, locale) : "";
  const ctaText = banner.cta && banner.cta.kind !== "none" ? t(bannerCtaLabel(banner), locale) : "";
  /*
   * Cards and pop-ups share the registration dialog with the bar: a CTA that
   * enrols opens it in place, so the seat is stored by the same endpoint the
   * academy page uses. Anything else stays an ordinary link.
   */
  const resolved = enroll.resolve(banner, "banner");
  const registersInPlace = Boolean(resolved.target);
  const rawHref = resolved.target ? "" : bannerCtaHref(banner) || banner.href;
  const destination = resolved.target ? resolved.href : rawHref ? contentHref(locale, rawHref) : "";
  const external = destination ? isExternalContentHref(destination) : false;

  function close() {
    setClosed(true);
    if (modal) {
      if (behaviour.frequency === "session") remember(sessionSeenKey(banner.id), "session");
      else if (behaviour.frequency !== "always") remember(seenKey(banner.id), "local");
      return;
    }
    remember(storageKey(banner.id), "local");
  }

  const dismissButton = (className?: string) =>
    banner.dismissible !== false ? (
      <button
        type="button"
        onClick={close}
        aria-label={locale === "fa" ? "بستن اعلان" : "Dismiss announcement"}
        className={cn(
          "shrink-0 rounded-md p-1 transition-colors",
          onDark ? "text-white/45 hover:bg-white/10 hover:text-white/85" : "text-[#5c574c]/50 hover:bg-black/5 hover:text-[#5c574c]",
          className,
        )}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    ) : null;

  const callToAction = ctaText && destination && (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-transform group-hover:-translate-y-px",
        onDark ? "bg-white text-[#1e2230]" : "bg-[#2b2a26] text-white",
      )}
    >
      {ctaText}
      <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
    </span>
  );

  const eyebrowLine = eyebrow && (
    <span className={cn("block text-[9px] font-semibold uppercase tracking-[0.16em]", onDark ? "text-white/55" : "text-[#0f6d61]")}>
      {eyebrow}
    </span>
  );

  const badgePill = badge && (
    <span
      className={cn(
        "rounded-full px-1.5 py-px text-[9px] font-medium",
        onDark ? "bg-white/15 text-white/90" : "bg-[#0f6d61]/10 text-[#0f6d61]",
      )}
    >
      {badge}
    </span>
  );

  /* ── bar: one line, no artwork ── */
  if (surface === "bar") {
    return (
      <div
        style={{ backgroundColor: theme.swatch, color: theme.ink }}
        className={cn("relative overflow-hidden border-b", paper ? "border-[#e3ded3]" : "border-black/10")}
      >
        <div className="mx-auto flex w-full max-w-[1400px] items-center gap-2 px-3 py-2 sm:px-5">
          <Wrap>
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <Sparkles aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0", onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")} />
              <span className="min-w-0 flex-1">
                {eyebrowLine}
                <span className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 sm:justify-start">
                  <strong className="text-[12.5px] font-semibold">{title}</strong>
                  {badgePill}
                  {text && (
                    <span className={cn("hidden text-[11px] sm:inline", onDark ? "text-white/70" : "text-[#5c574c]")}>{text}</span>
                  )}
                </span>
              </span>
              {callToAction}
            </span>
          </Wrap>
          {dismissButton()}
        </div>
      </div>
    );
  }

  /* ── footer: a quiet card at the end of the page ── */
  if (surface === "footer") {
    return (
      <div className="px-4 pb-2 sm:px-6">
        <div
          className={cn("mx-auto w-full max-w-[1400px] overflow-hidden rounded-xl", paper && "border border-[#e3ded3]")}
          style={{ backgroundColor: theme.swatch, color: theme.ink }}
        >
          <div className="flex items-center gap-2.5 px-3 py-2.5">
            <Wrap>
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <Sparkles aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0", onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")} />
                <span className="min-w-0 flex-1">
                  {eyebrowLine}
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <strong className="text-[12.5px] font-semibold">{title}</strong>
                    {badgePill}
                    {text && <span className={cn("text-[11px]", onDark ? "text-white/70" : "text-[#5c574c]")}>{text}</span>}
                  </span>
                </span>
                {callToAction}
              </span>
            </Wrap>
            {dismissButton()}
          </div>
        </div>
      </div>
    );
  }

  /* ── modal: a composed dialog, once per visitor ── */
  if (modal) {
    return (
      <div
        className={cn(
          "fixed inset-0 z-[90] flex justify-center px-3",
          behaviour.position === "bottom" ? "items-end pb-4" : "items-end sm:items-center",
        )}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button
          type="button"
          aria-label="بستن"
          onClick={banner.dismissible !== false ? close : undefined}
          className="absolute inset-0 bg-[#0c1018]/60 backdrop-blur-[2px]"
        />
        <div
          className={cn(
            "anim-fade-up relative m-3 w-full max-w-lg overflow-hidden rounded-2xl shadow-[0_24px_60px_-20px_rgba(12,16,24,0.55)]",
            paper && "border border-[#e3ded3]",
          )}
          style={{ backgroundColor: theme.swatch, color: theme.ink }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-20 h-56 w-56 rounded-full opacity-40 blur-2xl"
            style={{ backgroundColor: theme.glow }}
          />
          {banner.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={banner.image} alt="" className="h-40 w-full object-cover" loading="lazy" />
          )}
          <div className="relative p-5">
            {dismissButton("absolute end-3 top-3")}
            {eyebrowLine}
            <p className="mt-1 flex flex-wrap items-center gap-2 pe-7 font-display text-[19px] font-semibold leading-snug">
              {title}
              {badgePill}
            </p>
            {text && (
              <p className={cn("mt-2 text-[12.5px] leading-relaxed", onDark ? "text-white/72" : "text-[#5c574c]")}>{text}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {ctaText && destination ? (
                <Wrap className="flex-1">
                  <span
                    className={cn(
                      "inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-[12.5px] font-semibold",
                      onDark ? "bg-white text-[#1e2230]" : "bg-[#2b2a26] text-white",
                    )}
                  >
                    {ctaText}
                    <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </span>
                </Wrap>
              ) : null}
              {banner.dismissible !== false && (
                <button
                  type="button"
                  onClick={close}
                  className={cn(
                    "rounded-lg px-3 py-2 text-[12px]",
                    onDark ? "text-white/60 hover:bg-white/10 hover:text-white" : "text-[#5c574c]/70 hover:bg-black/5",
                  )}
                >
                  بعداً
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── card: artwork + copy, the richest shape ── */
  return (
    <div className="px-4 pt-3 sm:px-6">
      <div
        className={cn(
          "relative mx-auto w-full max-w-[1400px] overflow-hidden rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]",
          paper ? "border border-[#e3ded3]" : "border border-transparent",
        )}
        style={{ backgroundColor: theme.swatch, color: theme.ink }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -end-10 -top-14 h-40 w-40 rounded-full opacity-40 blur-2xl"
          style={{ backgroundColor: theme.glow }}
        />
        <div className={cn("relative flex items-stretch", banner.image ? "flex-col sm:flex-row" : "flex-row")}>
          {banner.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={banner.image} alt="" className="h-32 w-full shrink-0 object-cover sm:h-auto sm:w-48" loading="lazy" />
          )}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 px-3.5 py-3">
            <Wrap>
              <span className="flex min-w-0 flex-1 items-center gap-2.5">
                <Sparkles aria-hidden="true" className={cn("h-4 w-4 shrink-0", onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")} />
                <span className="min-w-0 flex-1">
                  {eyebrowLine}
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <strong className="text-[13px] font-semibold">{title}</strong>
                    {badgePill}
                  </span>
                  {text && (
                    <span className={cn("mt-0.5 block text-[11px] leading-relaxed", onDark ? "text-white/70" : "text-[#5c574c]")}>
                      {text}
                    </span>
                  )}
                </span>
                {callToAction}
              </span>
            </Wrap>
            {dismissButton()}
          </div>
        </div>
      </div>
    </div>
  );

  /** Wrap the clickable part only, so the close button stays a button. */
  function Wrap({ children, className }: { children: React.ReactNode; className?: string }) {
    if (registersInPlace) {
      return (
        <button
          type="button"
          onClick={() => enroll.open(banner, "banner")}
          aria-haspopup="dialog"
          className={cn("group block min-w-0 flex-1 cursor-pointer text-start", className)}
        >
          {children}
        </button>
      );
    }
    return destination ? (
      external ? (
        <a href={destination} target="_blank" rel="noopener noreferrer" className={cn("group block min-w-0 flex-1", className)}>
          {children}
        </a>
      ) : (
        <Link href={destination} className={cn("group block min-w-0 flex-1", className)}>
          {children}
        </Link>
      )
    ) : (
      <div className={cn("group min-w-0 flex-1", className)}>{children}</div>
    );
  }
}
