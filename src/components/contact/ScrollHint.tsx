"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * ── نشانگر اسکرول ──────────────────────────────────────────────────────────
 *
 * The scroll cue that keeps the social strip's corner company from the
 * opposite side: a bare mouse glyph with no frame, floating while the hero
 * still fills the screen and gone the moment the visitor has scrolled past
 * the cover — exactly when the social icons take their place. Pages without
 * a cover never show it: there is no opening shot to scroll away from.
 */
export function ScrollHint({ className }: { className?: string }) {
  const [inHero, setInHero] = useState(false);

  useEffect(() => {
    let ticking = false;
    const measure = () => {
      const hero = document.querySelector("[data-hero]");
      if (!hero) {
        setInHero(false);
        return;
      }
      const rect = hero.getBoundingClientRect();
      setInHero(rect.bottom > 0 && rect.top < window.innerHeight);
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        measure();
        ticking = false;
      });
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div aria-hidden="true" data-shown={inHero} className={cn("scroll-hint print:hidden", className)}>
      <svg viewBox="0 0 24 36" width="26" height="39" fill="none" aria-hidden="true">
        <rect
          x="3"
          y="2"
          width="18"
          height="32"
          rx="9"
          stroke="currentColor"
          strokeWidth="1.8"
          opacity="0.9"
        />
        <circle className="scroll-hint__wheel" cx="12" cy="11" r="2.2" fill="currentColor" />
      </svg>
    </div>
  );
}
