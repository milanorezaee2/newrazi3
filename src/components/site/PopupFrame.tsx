"use client";

/**
 * The composed frames a pop-up can wear.
 *
 * Six real layouts, not six colour swaps:
 *   announce  — a slim note: eyebrow, title, one line, button
 *   event     — a session card: kind, date + time, seats, button
 *   split     — artwork on one side, copy on the other
 *   poster    — a full-bleed image with the copy laid over it
 *   coupon    — a ticket with a dashed edge and a code
 *   countdown — days / hours / minutes until the session
 *
 * Everything is drawn from the banner record: theme, image, event, CTA, code.
 * The panel previews the very same component, so what an admin sees is what a
 * visitor gets.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  Clock3,
  MapPin,
  Sparkles,
  Ticket,
  Users,
} from "lucide-react";
import type { Banner, BannerTemplate } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";
import {
  BANNER_THEMES,
  isAnimatedTemplate,
  TEMPLATE_DIRECTION,
  TEMPLATE_MOTIF,
  bannerCtaHref,
  bannerCtaLabel,
  eventCountdown,
  eventDuration,
  eventSeats,
  eventWhen,
  EVENT_KIND_LABEL,
  popupTemplate,
} from "@/lib/banners";
import { cn, contentHref, isExternalContentHref, t } from "@/lib/utils";
import { useEnroll } from "@/components/academy/EnrollProvider";
import { PopupOrnaments } from "@/components/site/PopupOrnaments";

export interface FrameProps {
  banner: Banner;
  locale: Locale;
  template?: BannerTemplate;
  /** Inline frames sit in the page; floating ones sit in a panel. */
  inline?: boolean;
  /** Rendered by the site (adds a close button) or by the panel (no close). */
  showClose?: boolean;
  onClose?: () => void;
}

function useCountdown(sessionAt: string | undefined, active: boolean) {
  const [left, setLeft] = useState(() => eventCountdown({ kind: "webinar", sessionAt }));
  useEffect(() => {
    if (!active || !sessionAt) return;
    const tick = () => setLeft(eventCountdown({ kind: "webinar", sessionAt }));
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, [sessionAt, active]);
  return left;
}

export function PopupFrame({ banner, locale, template, inline = false, showClose = false, onClose }: FrameProps) {
  const frame = template ?? popupTemplate(banner);
  const theme = BANNER_THEMES.find((entry) => entry.id === banner.theme) ?? BANNER_THEMES[0];
  const onDark = theme.onDark;
  const paper = theme.id === "paper";
  const title = t(banner.title, locale);
  const body = t(banner.text, locale);
  const eyebrow = banner.eyebrow ? t(banner.eyebrow, locale) : "";
  const badge = banner.badge ? t(banner.badge, locale) : "";
  const event = banner.event;
  const kindLabel = event ? t(EVENT_KIND_LABEL[event.kind], locale) : "";
  const when = eventWhen(event, locale);
  const duration = eventDuration(event, locale);
  const seats = eventSeats(event, locale);
  const location = event?.location ? t(event.location, locale) : "";
  const sessionTitle = event?.title ? t(event.title, locale) : title;
  const ctaText = banner.cta && banner.cta.kind !== "none" ? t(bannerCtaLabel(banner), locale) : "";
  /*
   * A registration CTA opens the real registration dialog (see EnrollProvider)
   * instead of walking the visitor to a page where they must find the form.
   */
  const enroll = useEnroll();
  const resolved = enroll.resolve(banner, "popup");
  const registersInPlace = Boolean(resolved.target);
  const rawHref = resolved.target ? "" : bannerCtaHref(banner);
  const destination = resolved.target ? resolved.href : rawHref ? contentHref(locale, rawHref) : "";
  const external = destination ? isExternalContentHref(destination) : false;
  const left = useCountdown(event?.sessionAt, frame === "countdown");

  /*
   * The ornament layer: the panel's own choice, else the frame's signature
   * motif. Only animated frames draw it, and a switched-off layer draws nothing.
   */
  const animated = isAnimatedTemplate(frame);
  const ornament = animated && banner.ornament?.enabled !== false
    ? {
        ...banner.ornament,
        motif: banner.ornament?.motif ?? TEMPLATE_MOTIF[frame],
        direction: banner.ornament?.direction ?? TEMPLATE_DIRECTION[frame],
      }
    : null;
  /* A stable seed per banner, so the sky does not reshuffle on every render. */
  const ornamentSeed = (banner.id || banner.title?.fa || "rosie")
    .split("")
    .reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 997, 7);

  /* shared bits */
  const ink = { color: theme.ink };
  const muted = onDark ? "text-white/65" : "text-[#4a5865]";
  const pill = onDark ? "bg-white/15 text-white/90" : "bg-[#0f6d61]/10 text-[#0f6d61]";

  const Cta = ({ className }: { className?: string }) =>
    ctaText && destination && registersInPlace ? (
      <button
        type="button"
        onClick={() => enroll.open(banner, "popup")}
        aria-haspopup="dialog"
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-semibold transition-transform hover:-translate-y-px",
          onDark ? "bg-white text-[#1e2230]" : "bg-[#16212b] text-white",
          className,
        )}
      >
        {ctaText}
        <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
    ) : ctaText && destination ? (
      external ? (
        <a
          href={destination}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-semibold transition-transform hover:-translate-y-px",
            onDark ? "bg-white text-[#1e2230]" : "bg-[#16212b] text-white",
            className,
          )}
        >
          {ctaText}
          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
        </a>
      ) : (
        <Link
          href={destination}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-semibold transition-transform hover:-translate-y-px",
            onDark ? "bg-white text-[#1e2230]" : "bg-[#16212b] text-white",
            className,
          )}
        >
          {ctaText}
          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      )
    ) : null;

  const Close = () =>
    showClose ? (
      <button
        type="button"
        onClick={onClose}
        aria-label={locale === "fa" ? "بستن" : "Close"}
        className={cn(
          "absolute end-2 top-2 z-10 rounded-md p-1 transition-colors",
          onDark ? "text-white/60 hover:bg-white/10 hover:text-white" : "text-[#5c574c]/60 hover:bg-black/5",
        )}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
        </svg>
      </button>
    ) : null;

  const shell = cn(
    "relative overflow-hidden rounded-2xl border shadow-[0_18px_44px_-24px_rgba(12,16,24,0.5)]",
    paper ? "border-[#e3ded3]" : "border-black/5",
  );

  /* Drawn inside the frame, under the copy; never in the way of a click. */
  const Sky = () =>
    ornament ? (
      <PopupOrnaments
        ornament={ornament}
        seed={ornamentSeed}
        tone={onDark ? "light" : "dark"}
        className="z-0"
      />
    ) : null;

  /**
   * An animated frame is a real frame of its own — a sky, one line of copy and
   * the button — not a colour swap of «اعلان ساده», so it is drawn here rather
   * than borrowing another template's layout.
   */
  if (
    frame === "petal" ||
    frame === "starfall" ||
    frame === "sunrise" ||
    frame === "confetti" ||
    frame === "dandelion"
  ) {
    return (
      <div className={cn(shell, "isolate")} style={{ backgroundColor: theme.swatch, ...ink }}>
        <Sky />
        <Close />
        <div className="relative z-[1] flex min-h-[132px] flex-col justify-end p-4">
          {(eyebrow || badge) && (
            <p className={cn("text-[10px] font-semibold uppercase tracking-[0.14em]", onDark ? "text-white/60" : "text-[#0f6d61]")}>
              {eyebrow || badge}
            </p>
          )}
          <p className="mt-1 font-display text-[17px] font-semibold leading-snug">{sessionTitle}</p>
          {body && <p className={cn("mt-1.5 text-[11.5px] leading-relaxed", muted)}>{body}</p>}
          {when && (
            <p className={cn("mt-1.5 flex items-center gap-1.5 text-[11px]", muted)}>
              <CalendarDays aria-hidden="true" className="h-3 w-3 opacity-70" /> {when}
            </p>
          )}
          <Cta className="mt-3" />
        </div>
      </div>
    );
  }

  /* ── 1. announce ────────────────────────────────────────── */
  if (frame === "announce") {
    return (
      <div className={shell} style={{ backgroundColor: theme.swatch, ...ink }}>
        <Sky />
        <Close />
        <div className="relative z-[1] p-4">
          {eyebrow && (
            <p className={cn("text-[10px] font-semibold uppercase tracking-[0.14em]", onDark ? "text-white/55" : "text-[#0f6d61]")}>
              {eyebrow}
            </p>
          )}
          <p className="mt-1 flex flex-wrap items-center gap-2 pe-6 font-display text-[17px] font-semibold leading-snug">
            {title}
            {badge && <span className={cn("rounded-full px-1.5 py-px text-[9.5px] font-medium", pill)}>{badge}</span>}
          </p>
          {body && <p className={cn("mt-1.5 text-[12px] leading-relaxed", muted)}>{body}</p>}
          <Cta className="mt-3" />
        </div>
      </div>
    );
  }

  /* ── 2. event ───────────────────────────────────────────── */
  if (frame === "event") {
    return (
      <div className={shell} style={{ backgroundColor: theme.swatch, ...ink }}>
        <Sky />
        <Close />
        <div className="relative z-[1] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold", pill)}>
              <Sparkles aria-hidden="true" className="h-3 w-3" />
              {kindLabel || (locale === "fa" ? "رویداد" : "Event")}
            </span>
            {seats && <span className={cn("text-[10px] font-medium", onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")}>{seats}</span>}
          </div>
          <p className="mt-2 font-display text-[18px] font-semibold leading-snug pe-4">{sessionTitle}</p>
          {body && <p className={cn("mt-1 text-[11.5px] leading-relaxed", muted)}>{body}</p>}
          <div className={cn("mt-3 space-y-1 text-[11px]", muted)}>
            {when && (
              <p className="flex items-center gap-1.5">
                <CalendarDays aria-hidden="true" className="h-3 w-3 shrink-0 opacity-70" /> {when}
              </p>
            )}
            {duration && (
              <p className="flex items-center gap-1.5">
                <Clock3 aria-hidden="true" className="h-3 w-3 shrink-0 opacity-70" /> {duration}
              </p>
            )}
            {location && (
              <p className="flex items-center gap-1.5">
                <MapPin aria-hidden="true" className="h-3 w-3 shrink-0 opacity-70" /> {location}
              </p>
            )}
          </div>
          <Cta className="mt-3" />
        </div>
      </div>
    );
  }

  /* ── 3. split ───────────────────────────────────────────── */
  if (frame === "split") {
    return (
      <div className={cn(shell, "flex flex-col sm:flex-row")} style={{ backgroundColor: theme.swatch, ...ink }}>
        <Sky />
        <Close />
        {banner.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={banner.image} alt="" loading="lazy" className={cn("h-32 w-full object-cover sm:h-auto sm:w-2/5", inline && "h-36")} />
        )}
        <div className="relative z-[1] flex-1 p-4">
          {eyebrow && (
            <p className={cn("text-[10px] font-semibold uppercase tracking-[0.14em]", onDark ? "text-white/55" : "text-[#0f6d61]")}>
              {eyebrow}
            </p>
          )}
          <p className="mt-1 font-display text-[16px] font-semibold leading-snug pe-5">{title}</p>
          {body && <p className={cn("mt-1.5 text-[11.5px] leading-relaxed", muted)}>{body}</p>}
          {when && (
            <p className={cn("mt-2 flex items-center gap-1.5 text-[11px]", muted)}>
              <CalendarDays aria-hidden="true" className="h-3 w-3 opacity-70" /> {when}
            </p>
          )}
          <Cta className="mt-3" />
        </div>
      </div>
    );
  }

  /* ── 4. poster ──────────────────────────────────────────── */
  if (frame === "poster") {
    return (
      <div className={cn(shell, "relative")} style={{ backgroundColor: theme.swatch, ...ink }}>
        <Sky />
        <Close />
        {banner.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={banner.image} alt="" loading="lazy" className={cn("w-full object-cover", inline ? "h-56" : "h-44")} />
        )}
        <div
          className="relative z-[1] p-4"
          style={{ backgroundImage: banner.image ? `linear-gradient(to top, ${theme.swatch} 12%, transparent)` : undefined }}
        >
          {(kindLabel || eyebrow) && (
            <p className={cn("text-[10px] font-semibold uppercase tracking-[0.14em]", onDark ? "text-white/60" : "text-[#0f6d61]")}>
              {kindLabel ? `${kindLabel}${when ? ` · ${when}` : ""}` : eyebrow}
            </p>
          )}
          <p className="mt-1 font-display text-[19px] font-semibold leading-snug">{sessionTitle}</p>
          {body && <p className={cn("mt-1.5 text-[11.5px] leading-relaxed", muted)}>{body}</p>}
          <Cta className="mt-3" />
        </div>
      </div>
    );
  }

  /* ── 5. coupon ──────────────────────────────────────────── */
  if (frame === "coupon") {
    return (
      <div className={cn(shell, "flex flex-col sm:flex-row")} style={{ backgroundColor: theme.swatch, ...ink }}>
        <Sky />
        <Close />
        <div className="relative z-[1] flex-1 p-4">
          <p className={cn("text-[10px] font-semibold uppercase tracking-[0.14em]", onDark ? "text-white/55" : "text-[#0f6d61]")}>
            {kindLabel || eyebrow || (locale === "fa" ? "کد ویژه" : "Special code")}
          </p>
          <p className="mt-1 font-display text-[16px] font-semibold leading-snug pe-6">{title}</p>
          {body && <p className={cn("mt-1 text-[11.5px] leading-relaxed", muted)}>{body}</p>}
          <Cta className="mt-3" />
        </div>
        <div
          className={cn(
            "relative z-[1] flex shrink-0 flex-col items-center justify-center gap-1 border-dashed px-5 py-4 sm:border-s",
            onDark ? "border-white/25" : "border-[#0f6d61]/30",
          )}
        >
          <Ticket aria-hidden="true" className={cn("h-4 w-4", onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")} />
          <span
            className={cn(
              "select-all rounded-md px-2 py-1 font-mono text-[12px] font-bold tracking-[0.12em]",
              onDark ? "bg-white/15 text-white" : "bg-[#0f6d61]/10 text-[#0f6d61]",
            )}
          >
            {banner.code || "ROSIE"}
          </span>
          {when && <span className={cn("text-[9.5px]", muted)}>{when}</span>}
        </div>
      </div>
    );
  }

  /* ── 6. countdown ───────────────────────────────────────── */
  const blocks = left
    ? [
        { value: left.days, labelFa: "روز", labelEn: "days" },
        { value: left.hours, labelFa: "ساعت", labelEn: "hrs" },
        { value: left.minutes, labelFa: "دقیقه", labelEn: "min" },
      ]
    : [];

  return (
    <div className={shell} style={{ backgroundColor: theme.swatch, ...ink }}>
      <Sky />
      <Close />
      <div className="relative z-[1] p-4">
        {(kindLabel || eyebrow) && (
          <p className={cn("text-[10px] font-semibold uppercase tracking-[0.14em]", onDark ? "text-white/55" : "text-[#0f6d61]")}>
            {kindLabel || eyebrow}
          </p>
        )}
        <p className="mt-1 font-display text-[17px] font-semibold leading-snug pe-5">{sessionTitle}</p>
        {when && <p className={cn("mt-1 text-[11px]", muted)}>{when}</p>}
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {blocks.map((block) => (
            <div
              key={block.labelFa}
              className={cn("rounded-lg py-2 text-center", onDark ? "bg-white/10" : "bg-[#0f6d61]/10")}
            >
              <span className="block font-display text-[18px] font-semibold tabular-nums leading-none">
                {String(block.value).replace(/\d/g, (digit) => (locale === "fa" ? "۰۱۲۳۴۵۶۷۸۹"[Number(digit)] : digit))}
              </span>
              <span className={cn("mt-1 block text-[9.5px]", muted)}>{locale === "fa" ? block.labelFa : block.labelEn}</span>
            </div>
          ))}
          {!blocks.length && (
            <p className={cn("col-span-3 text-center text-[11px]", muted)}>
              {locale === "fa" ? "موعد رویداد را در پنل تنظیم کنید." : "Set the session time in the panel."}
            </p>
          )}
        </div>
        {seats && (
          <p className={cn("mt-2 flex items-center gap-1 text-[10.5px]", onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")}>
            <Users aria-hidden="true" className="h-3 w-3" /> {seats}
          </p>
        )}
        <Cta className="mt-3 w-full" />
      </div>
    </div>
  );
}
