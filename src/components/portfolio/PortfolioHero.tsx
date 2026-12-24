import { type CSSProperties } from "react";
import { CinematicBackdrop, type CinematicSlide } from "@/components/ui/CinematicBackdrop";
import { PortfolioHeroVideo } from "./PortfolioHeroVideo";
import type { Locale } from "@/lib/i18n/types";
import type { PortfolioHeroSettings } from "@/lib/types";
import { heroHeightStyle, heroTextEffect, type HeroTextEffect, type PageHeroSettings } from "@/lib/page-settings";
import { portfolioHero as defaultSettings } from "@/lib/data/seed";

interface Props {
  locale: Locale;
  background: string;
  /** The photographic sequence behind the headline (3–4 related frames). */
  slides?: CinematicSlide[];
  /** Auto-advance in ms (0 = still). */
  intervalMs?: number;
  /** Legibility scrim strength, 0–100. */
  scrim?: number;
  heroControls: PageHeroSettings;
  /**
   * Copy overrides from the page manager; empty values keep the CMS defaults.
   * The gallery plate carries one line only: line two is the gold tail of the
   * same sentence, so saving one line never silently removes the other.
   */
  copy?: {
    eyebrow?: string;
    titleLine1Fa?: string;
    titleLine1En?: string;
    titleLine2Fa?: string;
    titleLine2En?: string;
    subtitle?: string;
    /** هالهٔ نور پشت تیتر — the panel can switch it off. */
    glow?: boolean;
    /** Kept for stored documents; the gallery plate no longer renders buttons. */
    primary?: { label?: string; href?: string };
    secondary?: { label?: string; href?: string };
    /** نمایش متن — the headline's entrance; absent keeps the shipped one. */
    effect?: HeroTextEffect;
  };
  video: { src: string; poster: string };
  /** تنظیمات ظاهری از CMS — اگر ارسال نشود مقادیر پیش‌فرض استفاده می‌شود */
  settings?: PortfolioHeroSettings;
  /** Extra flow clearance for the isolated migration preview only. */
  previewOnly?: boolean;
}

/**
 * The studio's cover — «قاب گالری».
 *
 * The hero is no longer a full-bleed photograph. It is a print on a warm ink
 * mat: the sequence, its Ken Burns push and the film grain live inside a
 * rounded plate with a hairline of gold/ivory (#e4cba4) and a fine inner
 * bevel. The only copy inside the plate is one line — «از یک نقش، به یک جهان.»
 * — set in a light display weight; the second half turns italic gold.
 *
 * The preview film is a separate object: a small mounted print at the plate's
 * lower edge, with its own ivory mat, gold hairline, shorter 3:2 crop and a
 * slight tilt, so it is never confused with the gallery plate itself.
 *
 * Exclusive to /portfolio; never used for an artist's page.
 */
export function PortfolioHero({ locale, background, slides, intervalMs, scrim, heroControls, copy, video, settings, previewOnly = false }: Props) {
  const fa = locale === "fa";
  const cfg = { ...defaultSettings, ...settings };

  /* Page-manager copy wins; otherwise the CMS hero text; otherwise the seed. */
  const titleLine1 = (fa ? copy?.titleLine1Fa : copy?.titleLine1En) || (fa ? cfg.titleLine1Fa : cfg.titleLine1En);
  const titleLine2 = (fa ? copy?.titleLine2Fa : copy?.titleLine2En) || (fa ? cfg.titleLine2Fa : cfg.titleLine2En);

  const effect = heroTextEffect(copy?.effect);

  /* The panel's saved min-height wins; with none set, the cover fills the viewport. */
  const heightStyle: CSSProperties | undefined =
    heroHeightStyle(heroControls) ??
    ({
      "--hero-min-height-mobile": "100svh",
      "--hero-min-height-desktop": "100svh",
    } as CSSProperties);

  return (
    <section
      data-portfolio-hero
      data-hero
      className="portfolio-plate-hero hero-managed-height relative isolate overflow-hidden bg-[#0d1512] text-white"
      style={{ ...heightStyle, ...(previewOnly ? { marginBlockEnd: "2rem" } : {}) }}
    >
      {/* ── The mat: a narrow ink margin all round the print ── */}
      <div className="portfolio-plate-hero__mat">
        <div className="portfolio-plate" data-gallery-plate>
          {/* ── Inside the plate: sequence, push, grain and legibility ── */}
          <CinematicBackdrop
            slides={slides?.length ? slides : [{ src: background }]}
            scrim="light"
            tint={scrim}
            focusX={heroControls.focusX}
            focusY={heroControls.focusY}
            priority
            interval={intervalMs ?? 7000}
          />

          {/* A quiet central vignette so one line of type always holds. */}
          <div aria-hidden className="portfolio-plate__veil" />

          {/* هاله — a soft warm halo behind the headline; off means none at all. */}
          {copy?.glow !== false && <div aria-hidden className="portfolio-plate__halo" />}

          <div className="portfolio-plate__stage">
            <div className="portfolio-plate__title-row">
              <h1 className={`portfolio-plate__title ${effect.wrapper}`}>
                <span className={effect.line(0).className} style={effect.line(0).style}>
                  {titleLine1}
                </span>{" "}
                {titleLine2 && (
                  <span className={`portfolio-plate__title-accent ${effect.line(1).className}`} style={effect.line(1).style}>
                    <span className="portfolio-plate__title-accent-inner">{titleLine2}</span>
                  </span>
                )}
              </h1>
            </div>

            {/* ── The preview: a smaller, differently framed print on the plate ── */}
            <figure className="portfolio-plate__preview">
              <div className="portfolio-preview-frame">
                <div className="portfolio-preview-frame__inner">
                  <PortfolioHeroVideo src={video.src} poster={video.poster} locale={locale} />
                </div>
                <span aria-hidden className="portfolio-preview-frame__corner portfolio-preview-frame__corner--start" />
                <span aria-hidden className="portfolio-preview-frame__corner portfolio-preview-frame__corner--end" />
              </div>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
