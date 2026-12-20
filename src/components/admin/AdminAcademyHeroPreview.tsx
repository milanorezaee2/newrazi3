"use client";

import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/providers/AppProviders";
import { cn } from "@/lib/utils";

/** Simple film plate used by the academy hero and its admin preview. */
export function AdminAcademyHeroPreview({
  src,
  poster,
  className,
}: {
  src: string;
  poster: string;
  className?: string;
}) {
  const { locale } = useLocale();
  const fa = locale === "fa";
  const ref = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [failed, setFailed] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onMetadata = () => setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    const onTime = () => setCurrentTime(video.currentTime || 0);
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("loadedmetadata", onMetadata);
    video.addEventListener("durationchange", onMetadata);
    video.addEventListener("timeupdate", onTime);
    video.muted = true;
    video.play().catch(() => setPlaying(false));
    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("loadedmetadata", onMetadata);
      video.removeEventListener("durationchange", onMetadata);
      video.removeEventListener("timeupdate", onTime);
    };
  }, [src]);

  const toggle = useCallback(() => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) {
      video.muted = false;
      setMuted(false);
      video.play().catch(() => setPlaying(false));
    } else {
      video.pause();
    }
  }, []);

  const toggleMute = useCallback(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }, []);

  const seek = (value: number) => {
    const video = ref.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = value;
    setCurrentTime(value);
  };

  const timeLabel = (seconds: number) => {
    const total = Math.max(0, Math.floor(seconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  };

  return (
    <div className={cn("group/preview relative aspect-[4/3] overflow-hidden rounded-xl border border-white/15 bg-black/30 shadow-[0_28px_80px_-42px_rgba(0,0,0,.8)] sm:aspect-[16/10]", className)}>
      {failed && poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : src ? (
        <video
          ref={ref}
          className="absolute inset-0 h-full w-full object-cover"
          src={src}
          poster={poster || undefined}
          loop
          playsInline
          autoPlay
          preload="metadata"
          onError={() => setFailed(true)}
          onLoadedMetadata={() => {
            const video = ref.current;
            if (video && Number.isFinite(video.duration)) setDuration(video.duration);
          }}
        />
      ) : poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : null}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08110f]/65 via-transparent to-[#08110f]/10" />

      <span className="absolute start-3 top-3 z-20 rounded-full border border-white/20 bg-black/45 px-2.5 py-1 text-[10px] font-medium tabular-nums text-white/90 backdrop-blur-md" dir="ltr">
        {duration > 0 ? timeLabel(duration) : "—:—"}
      </span>

      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? (fa ? "توقف پیش‌نمایش" : "Pause preview") : fa ? "پخش پیش‌نمایش" : "Play preview"}
        className="absolute inset-0 z-10 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <span className={cn(
          "flex h-16 w-16 items-center justify-center rounded-full border border-white/35 bg-black/25 text-white shadow-lg backdrop-blur-sm transition-all duration-300 hover:scale-105 hover:bg-black/40",
          playing && "opacity-0 group-hover/preview:opacity-100",
        )}>
          {playing ? <Pause className="h-6 w-6 fill-white" /> : <Play className="ms-1 h-7 w-7 fill-white" />}
        </span>
      </button>

      {!failed && (
        <div className="absolute inset-x-3 bottom-3 z-20 flex items-center gap-2 rounded-lg border border-white/10 bg-black/45 px-2.5 py-2 text-white/90 backdrop-blur-md sm:inset-x-4 sm:bottom-4 sm:gap-3 sm:px-3">
          <button type="button" onClick={toggle} aria-label={playing ? (fa ? "توقف" : "Pause") : (fa ? "پخش" : "Play")} className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-white/10">
            {playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="ms-0.5 h-3.5 w-3.5 fill-current" />}
          </button>
          <input
            aria-label={fa ? "موقعیت ویدیو" : "Video position"}
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            onChange={(event) => seek(Number(event.target.value))}
            className="h-1 min-w-0 flex-1 cursor-pointer accent-[#8fd0c4]"
          />
          <button type="button" onClick={toggleMute} aria-label={muted ? (fa ? "پخش صدا" : "Unmute") : (fa ? "بی‌صدا" : "Mute")} className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-white/10">
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      )}
    </div>
  );
}
