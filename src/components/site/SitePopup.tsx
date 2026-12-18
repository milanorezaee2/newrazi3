"use client";

/**
 * A pop-up you can place anywhere.
 *
 * Two modes, both driven by the panel:
 *   floating — a small launcher button sits in the chosen corner (and edge) of
 *              the page; clicking it opens the panel.
 *   inline   — the panel is part of the page flow at the chosen section, so it
 *              reads as a card and can sit on any edge (`corner`).
 *
 * Opening on load / scroll / exit is supported for the floating mode. Frequency
 * (once / per session / always) is remembered per record.
 */

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Banner } from "@/lib/types";
import type { Locale } from "@/lib/i18n/types";
import { BANNER_THEMES, bannerCtaLabel, popupSettings } from "@/lib/banners";
import { cn, t } from "@/lib/utils";
import { PopupFrame } from "@/components/site/PopupFrame";

const closeable = true;

const seenKey = (id: string) => `rosie:popup-seen:${id}`;
const sessionKey = (id: string) => `rosie:popup-session:${id}`;

const readKey = (key: string, storage: "local" | "session"): boolean => {
  try {
    return (storage === "local" ? window.localStorage : window.sessionStorage).getItem(key) === "1";
  } catch {
    return false;
  }
};

const writeKey = (key: string, storage: "local" | "session") => {
  try {
    (storage === "local" ? window.localStorage : window.sessionStorage).setItem(key, "1");
  } catch {
    /* private mode */
  }
};

/** Edge classes for the floating launcher and panel. */
const cornerClass = (corner: "start" | "end" | "full") =>
  corner === "start" ? "start-3 sm:start-5" : corner === "full" ? "inset-x-3 sm:inset-x-5" : "end-3 sm:end-5";

export function SitePopup({
  banner,
  locale,
  inline = false,
}: {
  banner: Banner;
  locale: Locale;
  /** `true` renders it in flow at its section; `false` as the floating panel. */
  inline?: boolean;
}) {
  const settings = popupSettings(banner);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  /** A visitor who already saw it never arms the trigger again. */
  const [spent, setSpent] = useState(false);
  const launcher = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (settings.frequency === "always") return;
    const seen =
      settings.frequency === "session" ? readKey(sessionKey(banner.id), "session") : readKey(seenKey(banner.id), "local");
    if (seen) setSpent(true);
  }, [banner.id, settings.frequency]);

  /* Inline panels are simply present; floating ones wait for their trigger. */
  useEffect(() => {
    if (inline) {
      setOpen(true);
      setReady(true);
    }
  }, [inline]);

  const remember = () => {
    if (settings.frequency === "session") writeKey(sessionKey(banner.id), "session");
    else if (settings.frequency !== "always") writeKey(seenKey(banner.id), "local");
  };

  const close = () => {
    setOpen(false);
    remember();
  };

  /* The three automatic triggers for a floating panel. */
  useEffect(() => {
    if (inline || spent || settings.trigger === "click") return;
    setReady(true);
    if (settings.trigger === "load") {
      const timer = setTimeout(() => setOpen(true), settings.delayMs);
      return () => clearTimeout(timer);
    }
    if (settings.trigger === "scroll") {
      const onScroll = () => {
        const total = document.documentElement.scrollHeight || 1;
        if (((window.scrollY + window.innerHeight) / total) * 100 >= settings.scrollPercent) setOpen(true);
      };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }
    const onLeave = (event: MouseEvent) => {
      if (event.clientY <= 0) setOpen(true);
    };
    document.addEventListener("mouseout", onLeave);
    return () => document.removeEventListener("mouseout", onLeave);
  }, [inline, spent, settings.trigger, settings.delayMs, settings.scrollPercent]);

  /* Escape closes; the page behind is locked only for a centred dialog. */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const locks = !inline && settings.position === "center";
    const previous = document.body.style.overflow;
    if (locks) document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      if (locks) document.body.style.overflow = previous;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, inline, settings.position]);

  const theme = BANNER_THEMES.find((entry) => entry.id === banner.theme) ?? BANNER_THEMES[0];
  const title = t(banner.title, locale);
  const launcherLabel = t(bannerCtaLabel(banner), locale) || title || (locale === "fa" ? "اطلاعات بیشتر" : "More info");

  /* The panel itself: one of the composed frames from the panel. */
  const content = (
    <PopupFrame banner={banner} locale={locale} inline={inline} showClose={closeable} onClose={close} />
  );

  /* ── inline: part of the page, aligned to the chosen edge ── */
  if (inline) {
    if (spent) return null;
    return (
      <div className="container-x py-4">
        <div
          className={cn(
            "flex",
            settings.corner === "start" ? "justify-start" : settings.corner === "full" ? "justify-stretch" : "justify-end",
          )}
        >
          <div className={settings.corner === "full" ? "w-full" : "w-full max-w-sm"}>{content}</div>
        </div>
      </div>
    );
  }

  /* ── floating: a launcher in the chosen corner, plus the panel ── */
  const centred = settings.position === "center";

  return (
    <>
      {!open && (
        <button
          ref={launcher}
          type="button"
          onClick={() => setOpen(true)}
          style={{ backgroundColor: theme.swatch, color: theme.ink }}
          className={cn(
            "fixed z-[70] inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11.5px] font-semibold shadow-lg transition-transform hover:-translate-y-0.5",
            cornerClass(settings.corner),
            "bottom-4",
            !ready && settings.trigger !== "click" && "hidden",
          )}
        >
          <Sparkles aria-hidden="true" className={cn("h-3.5 w-3.5", theme.onDark ? "text-[#a9cdc5]" : "text-[#0f6d61]")} />
          {launcherLabel}
        </button>
      )}

      {open && (
        <div
          className={cn(
            "fixed inset-0 z-[85]",
            centred ? "flex items-center justify-center p-4" : "pointer-events-none",
          )}
          role={centred ? "dialog" : undefined}
          aria-modal={centred ? "true" : undefined}
          aria-label={title}
        >
          {centred && (
            <button
              type="button"
              aria-label={locale === "fa" ? "بستن" : "Close"}
              onClick={close}
              className="absolute inset-0 bg-[#0c1018]/55 backdrop-blur-[2px]"
            />
          )}
          <div
            className={cn(
              "anim-fade-up",
              centred
                ? "relative w-full max-w-sm"
                : cn("pointer-events-auto absolute bottom-4 w-[calc(100%-1.5rem)] max-w-sm", cornerClass(settings.corner)),
            )}
          >
            {content}
          </div>
        </div>
      )}
    </>
  );
}
