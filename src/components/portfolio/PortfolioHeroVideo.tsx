"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Play, RotateCcw } from "lucide-react";
import type { Locale } from "@/lib/i18n/types";

/** Click-to-play: no autoplay, modal, sound surprises or continuous background download. */
export function PortfolioHeroVideo({
  src,
  poster,
  locale,
  offsetLeft = 0,
}: {
  src: string;
  poster: string;
  locale: Locale;
  /** Expands the preview toward the left on desktop, without shifting the copy. */
  offsetLeft?: number;
}) {
  const fa = locale === "fa";
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [duration, setDuration] = useState("");

  /* Metadata can arrive before hydration reads the element; catch it either way. */
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const apply = () => {
      const seconds = video.duration;
      if (seconds && Number.isFinite(seconds))
        setDuration(
          `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`,
        );
    };
    if (video.readyState >= 1) apply();
    else video.addEventListener("loadedmetadata", apply, { once: true });
    return () => video.removeEventListener("loadedmetadata", apply);
  }, []);

  async function play() {
    const video = videoRef.current;
    if (!video || loading) return;
    setLoading(true);
    try {
      if (failed) video.load();
      setFailed(false);
      await video.play();
      setStarted(true);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      data-video-offset={Math.max(0, offsetLeft)}
      style={{ "--portfolio-video-offset": `${Math.max(0, offsetLeft)}px` } as CSSProperties}
      className="portfolio-hero-video-frame relative aspect-video overflow-hidden rounded-[20px] bg-black shadow-[0_30px_70px_-45px_rgba(0,0,0,0.9)]"
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        controls={started && !failed}
        playsInline
        preload="metadata"
        /*
         * Browser extensions tag media elements (e.g. `jm_neat`) before React
         * hydrates; without this, React 19 reports a permanent hydration
         * mismatch against attributes the app never rendered.
         */
        suppressHydrationWarning
        aria-label={
          fa ? "ویدئوی پیش‌نمایش آتلیه رزی" : "Rosie Atelier preview video"
        }
        className={`h-full w-full ${started ? "object-contain" : "object-cover"}`}
        onError={() => {
          setFailed(true);
          setLoading(false);
        }}
        onEnded={() => setStarted(false)}
      />

      {/* مدت زمان — a small chip over the plate, before and during playback. */}
      {duration && (
        <span
          className="pointer-events-none absolute top-3 end-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium tabular-nums text-white backdrop-blur-sm"
          dir="ltr"
        >
          {duration}
        </span>
      )}

      {(!started || failed) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/25 px-5">
          <button
            type="button"
            onClick={play}
            disabled={loading}
            aria-label={
              failed
                ? fa
                  ? "تلاش دوباره برای پخش"
                  : "Retry video"
                : fa
                  ? "پخش پیش‌نمایش ویدئو"
                  : "Play video preview"
            }
            className="group flex h-[76px] w-[76px] items-center justify-center rounded-full border border-white/70 bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white hover:text-[#0f6d61] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-wait"
          >
            {failed ? (
              <RotateCcw className="h-6 w-6" aria-hidden />
            ) : (
              <Play className="ms-1 h-7 w-7 fill-current" aria-hidden />
            )}
          </button>
          {loading && (
            <p role="status" className="mt-3 text-xs text-white">
              {fa ? "در حال بارگذاری…" : "Loading…"}
            </p>
          )}
          {failed && (
            <p
              role="alert"
              className="mt-3 rounded-lg bg-[#16212b]/80 px-3 py-2 text-center text-xs text-white"
            >
              {fa
                ? "ویدئو بارگذاری نشد؛ دوباره تلاش کنید."
                : "The video could not load. Please try again."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
