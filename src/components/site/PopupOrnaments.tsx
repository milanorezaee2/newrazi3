"use client";

/**
 * The moving layer inside an animated pop-up frame.
 *
 * One small canvas of decorative elements, drawn as inline SVG so they cost no
 * request and inherit the frame's colours: petals, dandelion seeds, stars, a
 * sun, fruit and sparks. The panel chooses the motif, the travel direction
 * (چپ→راست / راست→چپ / بالا→پایین / پایین→بالا) and whether the elements move
 * as one cluster or scattered — that is all this component does.
 *
 * Everything is decorative: `aria-hidden`, `pointer-events-none`, and it stops
 * moving entirely for a visitor who asked for reduced motion.
 */

import { useMemo } from "react";
import type { BannerOrnament, PopupDirection, PopupMotif } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Deterministic placement: the same banner draws the same sky every time. */
function pseudo(seed: number, index: number): number {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function Motif({ motif, className }: { motif: PopupMotif; className?: string }) {
  const common = { className, viewBox: "0 0 24 24", "aria-hidden": true as const, focusable: "false" as const };
  switch (motif) {
    case "dandelion":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
          <path d="M12 21V11" />
          <path d="M12 11 7.5 6M12 11l4.5-5M12 11V5.5M12 11 8 9M12 11l4-2M12 11l-3.5 2.5M12 11l3.5 2.5" />
          <circle cx="12" cy="4.2" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case "star":
      return (
        <svg {...common} fill="currentColor">
          <path d="M12 2.6l2.6 6.1 6.6.6-5 4.4 1.5 6.5L12 16.9 6.3 20.2l1.5-6.5-5-4.4 6.6-.6z" />
        </svg>
      );
    case "sun":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <circle cx="12" cy="12" r="4.6" fill="currentColor" stroke="none" />
          <path d="M12 2.6v2.4M12 19v2.4M2.6 12H5M19 12h2.4M5.4 5.4 7 7M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6" />
        </svg>
      );
    case "fruit":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
          <circle cx="12" cy="14" r="6.2" fill="currentColor" stroke="none" opacity="0.9" />
          <path d="M12 7.8c0-2 1.1-3.4 3-4M12 7.8C10.7 6.2 9 5.6 7.4 6.3" />
        </svg>
      );
    case "spark":
      return (
        <svg {...common} fill="currentColor">
          <path d="M12 3c.5 4.2 2.3 6 6.5 6.5-4.2.5-6 2.3-6.5 6.5-.5-4.2-2.3-6-6.5-6.5C9.7 9 11.5 7.2 12 3z" />
        </svg>
      );
    case "circle":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="12" cy="12" r="7.5" opacity="0.85" />
          <circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none" opacity="0.6" />
        </svg>
      );
    case "petal":
    default:
      return (
        <svg {...common} fill="currentColor">
          <path d="M12 2.8c3.6 2 5.4 4.6 5.4 7.6 0 3.4-2.4 6-5.4 8.8-3-2.8-5.4-5.4-5.4-8.8 0-3 1.8-5.6 5.4-7.6z" opacity="0.92" />
          <path d="M12 5.6v11.2" stroke="currentColor" strokeWidth="0.7" opacity="0.45" />
        </svg>
      );
  }
}

export function PopupOrnaments({
  ornament,
  seed,
  tone = "dark",
  className,
}: {
  ornament: BannerOrnament | undefined;
  /** Stable number so a banner keeps its own arrangement. */
  seed: number;
  /** `light` motifs read on a dark frame, `ink` motifs on a paper one. */
  tone?: "dark" | "light";
  className?: string;
}) {
  const motif: PopupMotif = ornament?.motif ?? "petal";
  const direction: PopupDirection = ornament?.direction ?? "down";
  const density = Math.min(24, Math.max(4, ornament?.density ?? 12));
  const speed = Math.min(10, Math.max(2, ornament?.speed ?? 6));
  const grouped = ornament?.spread === "group";

  const items = useMemo(
    () =>
      Array.from({ length: density }, (_, index) => {
        const a = pseudo(seed, index);
        const b = pseudo(seed + 7, index);
        const c = pseudo(seed + 13, index);
        return {
          key: `${seed}-${index}`,
          /* Grouped elements stay inside a narrow centre band; mixed ones use
             the whole frame. */
          cross: grouped ? 38 + a * 24 : 4 + a * 92,
          size: grouped ? 10 + b * 8 : 8 + b * 16,
          delay: a * speed,
          duration: speed + b * 3,
          opacity: 0.25 + c * 0.55,
          tilt: grouped ? -12 + c * 24 : -30 + c * 60,
        };
      }),
    [density, grouped, seed, speed],
  );

  return (
    <div
      aria-hidden="true"
      data-popup-ornaments={motif}
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden",
        className,
      )}
    >
      {items.map((item) => {
        const style: React.CSSProperties & Record<string, string | number> = {
          /* `start` travels along the travel axis; `cross` places it sideways. */
          ["--popup-offset" as string]: `${item.cross}%`,
          ["--popup-size" as string]: `${item.size}px`,
          ["--popup-tilt" as string]: `${item.tilt}deg`,
          opacity: item.opacity,
          animationDuration: `${item.duration}s`,
          animationDelay: `-${item.delay}s`,
        };
        return (
          <span
            key={item.key}
            className={cn(
              "popup-ornament",
              `popup-ornament--${direction}`,
              tone === "light" ? "text-[#f6efdf]" : "text-[#0f6d61]",
            )}
            style={style}
          >
            <Motif motif={motif} className="h-full w-full" />
          </span>
        );
      })}
    </div>
  );
}
