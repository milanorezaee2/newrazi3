import { ArrowDown, ArrowUpRight } from "lucide-react";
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
   * The headline is edited as two lines — the second one is the gold line, so
   * saving only the first never silently removes it.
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
    /** Button labels + targets; empty strings keep the shipped ones. */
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
 * The original editorial hero is kept intact: the eyebrow, the two CMS title
 * lines, the subtitle, both CTAs and the film column are all still here, in
 * their original hierarchy and type. The only change is the mount: the whole
 * composition now sits inside an inset, rounded plate with a narrow mat and a
 * hairline of gold/ivory (#e4cba4). The sequence, Ken Burns push and grain stay
 * inside the plate; the film stays in its responsive column as before.
 *
 * Exclusive to /portfolio; never used for an artist's page.
 */
export function PortfolioHero({ locale, background, slides, intervalMs, scrim, heroControls, copy, video, settings, previewOnly = false }: Props) {
  const fa = locale === "fa";
  const cfg = { ...defaultSettings, ...settings };

  /* Page-manager copy wins; otherwise the CMS hero text; otherwise the seed. */
  const eyebrow = copy?.eyebrow || (fa ? cfg.eyebrowFa : cfg.eyebrowEn);
  const titleLine1 = (fa ? copy?.titleLine1Fa : copy?.titleLine1En) || (fa ? cfg.titleLine1Fa : cfg.titleLine1En);
  const titleLine2 = (fa ? copy?.titleLine2Fa : copy?.titleLine2En) || (fa ? cfg.titleLine2Fa : cfg.titleLine2En);
  const desc = copy?.subtitle || (fa ? cfg.descFa : cfg.descEn);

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
      <div className="portfolio-plate-hero__mat">
        <div className="portfolio-plate" data-gallery-plate>
          {/* ── Backdrop: the sequence, its push and grain stay inside the frame ── */}
          <CinematicBackdrop
            slides={slides?.length ? slides : [{ src: background }]}
            scrim="light"
            tint={scrim}
            focusX={heroControls.focusX}
            focusY={heroControls.focusY}
            priority
            interval={intervalMs ?? 7000}
          />
          {/* هاله — a soft halo behind the headline; off means no halo at all. */}
          {copy?.glow !== false && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 start-0 w-[70%] bg-[radial-gradient(60%_55%_at_25%_45%,rgba(143,208,196,0.16)_0%,rgba(13,21,18,0)_70%)]"
            />
          )}

          {/* The original editorial hero, unchanged, now centred inside the plate. */}
          <div className="portfolio-plate__content">
            <div className="container-x w-full">
              <div className="portfolio-hero-grid">
                {/* ── Editorial column: one column of copy, start-aligned ── */}
                <div className={`min-w-0 ${effect.wrapper}`}>
                  <div className="flex items-center gap-4">
                    <span className="h-px w-10 shrink-0 bg-[#8fd0c4]/70" aria-hidden />
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8fd0c4]">{eyebrow}</p>
                  </div>

                  <h1 className="public-hero-title public-portfolio-hero-title mt-5 font-display text-[clamp(2.05rem,7.4vw,5.25rem)] leading-[1.16] tracking-tight md:mt-6 md:leading-[1.14] lg:text-[clamp(1.9rem,5.3vw,5.25rem)]">
                    <span className="block">{titleLine1}</span>
                    {titleLine2 && <span className="mt-1 block text-[#8fd0c4]">{titleLine2}</span>}
                  </h1>

                  <p className="public-hero-copy mt-5 max-w-[46ch] text-[15px] leading-8 text-white/70 md:mt-6 md:text-base lg:mt-4">{desc}</p>

                  <div className="public-hero-actions mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3 md:mt-9 lg:mt-4">
                    <a
                      href={copy?.primary?.href || "#works"}
                      className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#0f6d61] px-7 text-sm font-semibold text-white shadow-[0_14px_34px_-18px_rgba(15,109,97,0.85)] transition-colors hover:bg-[#128275] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                    >
                      {copy?.primary?.label || (fa ? "کشف آثار و پروژه‌ها" : "Explore the work")}
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 rtl-flip" aria-hidden />
                    </a>
                    <a
                      href={copy?.secondary?.href || "#about"}
                      className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full border border-white/20 px-6 text-sm text-white/85 transition-colors hover:border-white/40 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                    >
                      {copy?.secondary?.label || (fa ? "آشنایی با مدرس" : "Meet the instructor")}
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  </div>
                </div>

                {/* ── The film: the opposite column, the left in Persian ── */}
                <div className="portfolio-hero-video-column">
                  <PortfolioHeroVideo
                    src={video.src}
                    poster={video.poster}
                    locale={locale}
                    offsetLeft={cfg.videoOffsetLeft}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
