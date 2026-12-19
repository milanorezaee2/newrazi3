"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A statistic that counts up when it scrolls into view.
 *
 * The server always renders the finished figure («+۱۵», "1,200+") so the first
 * HTML — and any crawler or text-mode browser — carries the real number. The
 * animation runs only in the client, only once, never above the fold, and
 * never when the visitor prefers reduced motion. A value that cannot be parsed
 * simply stays as it is.
 */

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

function toFa(value: number): string {
  return String(value).replace(/\d/g, (digit) => FA_DIGITS[Number(digit)]);
}

interface Parsed {
  prefix: string;
  suffix: string;
  target: number;
}

/** «+۱۵» / "15+" / «۱۲۰۰+» / "1,200+" / "1.2k+" → { prefix, suffix, target }. */
function parse(raw: string): Parsed | null {
  const normalized = raw
    .replace(/[۰-۹]/g, (digit) => String(FA_DIGITS.indexOf(digit)))
    .replace(/٫/g, ".")
    .replace(/,/g, "");
  const match = /(\d+(?:\.\d+)?)/.exec(normalized);
  if (!match) return null;
  const target = Number(match[1]);
  if (!Number.isFinite(target) || target <= 0) return null;
  const prefix = normalized.slice(0, match.index);
  const rest = normalized.slice(match.index + match[1].length);
  const scale = /[kK]/.test(rest) ? 1000 : 1;
  const suffix = rest.replace(/[kK]/g, "");
  return { prefix, suffix, target: target * scale };
}

interface Props {
  /** The finished figure, exactly as it should read at rest. */
  raw: string;
  /** Persian digits for `fa`, grouped Latin digits for everything else. */
  fa: boolean;
  className?: string;
}

export function StatCounter({ raw, fa, className }: Props) {
  const [text, setText] = useState(raw);
  const ref = useRef<HTMLSpanElement>(null);

  /* A locale switch brings a new figure — drop any in-flight animation. */
  useEffect(() => {
    setText(raw);
  }, [raw]);

  useEffect(() => {
    const el = ref.current;
    const parsed = parse(raw);
    if (!el || !parsed) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (typeof IntersectionObserver === "undefined") return;
    /* Already above the fold: the final figure is on screen, nothing to do. */
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;

    const format = (value: number) => {
      const rounded = Math.round(value);
      const body = fa ? toFa(rounded) : rounded.toLocaleString("en-US");
      return `${parsed.prefix}${body}${parsed.suffix}`;
    };

    let frame = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        const started = performance.now();
        const duration = 1100;
        const tick = (now: number) => {
          const progress = Math.min(1, (now - started) / duration);
          const eased = 1 - (1 - progress) ** 3;
          setText(format(parsed.target * eased));
          if (progress < 1) {
            frame = requestAnimationFrame(tick);
          } else {
            setText(raw);
          }
        };
        setText(format(0));
        frame = requestAnimationFrame(tick);
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.35 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [raw, fa]);

  return (
    <span ref={ref} aria-label={raw} className={className}>
      {text}
    </span>
  );
}
