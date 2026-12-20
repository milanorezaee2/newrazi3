"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

type LogoProps = {
  className?: string;
  /** Replay the mark-first, letter-by-letter reveal every ten seconds. */
  motion?: boolean;
  variant?: "wordmark" | "mark";
  size?: number;
  /**
   * Two tones, chosen by the surface the lockup stands on.
   *
   * "paper" is the studio's everyday ink-and-jade lockup. "photo" is the
   * version that lives on a hero photograph: the name turns white, «Atelier»
   * and the crest turn pale jade, and the rule follows. The colours are set
   * inline so a photograph always gets a white name — no cascade, no cached
   * stylesheet, and the switch animates in step with the header.
   */
  tone?: "paper" | "photo";
  name?: string;
  studio?: string;
  ariaLabel?: string;
};

/**
 * Rosy Atelier — animated, responsive brand lockup.
 *
 * The SVG crest draws on as the page appears, then a fine glint orbits it while
 * a satin-like highlight occasionally sweeps the wordmark. The mark-only
 * variant is used in the compact auth panels.
 */
const TONES = {
  paper: { ink: "currentColor", jade: "var(--p-jade-700)" },
  photo: { ink: "#ffffff", jade: "#8fd0c4" },
} as const;

export function Logo({ className = "", variant = "wordmark", size, tone = "paper", name = "Rosy", studio = "Atelier", ariaLabel, motion = false }: LogoProps) {
  const isMark = variant === "mark";
  const [motionCycle, setMotionCycle] = useState(0);

  useEffect(() => {
    if (!motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setMotionCycle((cycle) => cycle + 1), 10_000);
    return () => window.clearInterval(timer);
  }, [motion]);

  const glyphs = (text: string, startAt: number) => Array.from(text).map((glyph, index) => (
    <span
      className="atelier-logo__glyph"
      key={`${startAt + index}-${glyph}`}
      style={{ "--atelier-glyph-delay": `${2.5 + (startAt + index) * 0.14}s` } as CSSProperties}
    >
      {glyph === " " ? "\u00a0" : glyph}
    </span>
  ));
  const palette = TONES[tone];
  /* The crest's own strokes are inline too: a photo needs the paler jade. */
  const crest = { stroke: palette.jade };

  return (
    <span
      className={`atelier-logo ${isMark ? "atelier-logo--mark" : "atelier-logo--wordmark"} ${motion ? "atelier-logo--motion" : ""} ${tone === "photo" ? "atelier-logo--on-photo" : ""} ${className}`.trim()}
      style={{
        ...(isMark && size ? { width: size, height: size } : {}),
        color: palette.ink,
        /* The crest and the studio half read from this. */
        ["--accent" as string]: palette.jade,
      }}
      role="img"
      aria-label={ariaLabel ?? `${name}${studio}`}
      dir="ltr"
    >
      <svg
        key={motion ? `crest-${motionCycle}` : "crest"}
        className="atelier-logo__symbol"
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <circle
          className="atelier-logo__badge-fill"
          cx="24"
          cy="24"
          r="20"
          style={{ fill: palette.jade }}
        />
        <circle
          className="atelier-logo__ring"
          cx="24"
          cy="24"
          r="20"
          pathLength="100"
          style={crest}
        />
        <circle
          className="atelier-logo__orbit"
          cx="24"
          cy="24"
          r="20"
          pathLength="100"
          style={{ stroke: palette.jade }}
        />
        <text
          className="atelier-logo__monogram"
          x="24"
          y="24"
          textAnchor="middle"
            dy=".30em"
            style={{ fill: "#ffffff" }}
          >
          R
        </text>
        <path
          className="atelier-logo__leaf"
          d="M29.8 13.7c.8-4.6 4.1-7.3 7.2-7.1.2 3.2-2.1 6.3-7.2 7.1Z"
          style={{ fill: tone === "photo" ? "#a9e0d6" : palette.jade, stroke: tone === "photo" ? "#a9e0d6" : palette.jade }}
        />
        <path className="atelier-logo__leaf-vein" d="M30.7 13.1c1.5-1.8 3.2-3.3 5.2-4.5" />
        <circle className="atelier-logo__seed" cx="9.1" cy="24" r="1.05" style={{ fill: tone === "photo" ? "#a9e0d6" : palette.jade }} />
      </svg>

      {!isMark && (
        <span className="atelier-logo__wordmark" key={motion ? `wordmark-${motionCycle}` : "wordmark"} aria-hidden="true">
          <span className="atelier-logo__name" style={{ color: palette.ink }}>{motion ? glyphs(name, 0) : name}</span>
          <span className="atelier-logo__studio" style={{ color: palette.jade }}>{motion ? glyphs(studio, Array.from(name).length) : studio}</span>
          <span className="atelier-logo__rule" />
        </span>
      )}
    </span>
  );
}
