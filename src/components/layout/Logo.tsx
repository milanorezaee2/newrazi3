type LogoProps = {
  className?: string;
  variant?: "wordmark" | "mark";
  size?: number;
  /**
   * Two tones, chosen by the surface the lockup stands on.
   *
   * "paper" is the studio's everyday ink-and-jade lockup. "photo" is the
   * version that lives on a hero photograph: the name turns white, «Atelie»
   * and the crest turn pale jade, and the rule follows. The colours are set
   * inline so a photograph always gets a white name — no cascade, no cached
   * stylesheet, and the switch animates in step with the header.
   */
  tone?: "paper" | "photo";
};

/**
 * RosyAtelie — animated, responsive brand lockup.
 *
 * The SVG crest draws on as the page appears, then a fine glint orbits it while
 * a satin-like highlight occasionally sweeps the wordmark. The mark-only
 * variant is used in the compact auth panels.
 */
const TONES = {
  paper: { ink: "currentColor", jade: "var(--accent)" },
  photo: { ink: "#ffffff", jade: "#8fd0c4" },
} as const;

export function Logo({ className = "", variant = "wordmark", size, tone = "paper" }: LogoProps) {
  const isMark = variant === "mark";
  const palette = TONES[tone];
  /* The crest's own strokes are inline too: a photo needs the paler jade. */
  const crest = { stroke: palette.jade, fill: palette.jade };

  return (
    <span
      className={`atelier-logo ${isMark ? "atelier-logo--mark" : "atelier-logo--wordmark"} ${tone === "photo" ? "atelier-logo--on-photo" : ""} ${className}`.trim()}
      style={{
        ...(isMark && size ? { width: size, height: size } : {}),
        color: palette.ink,
        /* The crest and the studio half read from this. */
        ["--accent" as string]: palette.jade,
      }}
      role="img"
      aria-label="RosyAtelie"
      dir="ltr"
    >
      <svg
        className="atelier-logo__symbol"
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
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
          dy=".34em"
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
        <span className="atelier-logo__wordmark" aria-hidden="true">
          <span className="atelier-logo__name" style={{ color: palette.ink }}>Rosy</span>
          <span className="atelier-logo__studio" style={{ color: palette.jade }}>Atelie</span>
          <span className="atelier-logo__rule" />
        </span>
      )}
    </span>
  );
}
