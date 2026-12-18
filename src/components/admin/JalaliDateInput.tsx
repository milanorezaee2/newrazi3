"use client";

/**
 * JalaliDateInput — an Iranian-calendar date field.
 *
 * Type `۱۴۰۵/۰۹/۱۸` (Persian or Latin digits, or day-first), or open the small
 * picker and choose. What leaves the component is still the ISO string the
 * content stores, so nothing downstream knows the difference.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  JALALI_MONTHS,
  formatJalali,
  isoToJalali,
  jalaliAddDays,
  jalaliMonthLength,
  jalaliToIso,
  jalaliToday,
  parseJalaliInput,
  toFaDigits,
  toGregorian,
  type JalaliParts,
} from "@/lib/jalali";

const pad = (n: number) => String(n).padStart(2, "0");
const typed = (parts: JalaliParts) => `${parts.jy}/${pad(parts.jm)}/${pad(parts.jd)}`;
const typedTime = (parts: JalaliParts) => `${typed(parts)} ${pad(parts.hours)}:${pad(parts.minutes)}`;

/** 0 = شنبه … 6 = جمعه */
const WEEKDAY_LABELS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
const weekdayOf = (gy: number, gm: number, gd: number) => (new Date(gy, gm - 1, gd).getDay() + 1) % 7;

function monthStart(jy: number, jm: number): [number, number, number] {
  const { gy, gm, gd } = toGregorian(jy, jm, 1);
  return [gy, gm, gd];
}

function shiftMonth(view: { jy: number; jm: number }, delta: number) {
  let { jy, jm } = view;
  jm += delta;
  if (jm > 12) {
    jm = 1;
    jy += 1;
  } else if (jm < 1) {
    jm = 12;
    jy -= 1;
  }
  return { jy, jm };
}

export function JalaliDateInput({
  value,
  onChange,
  withTime = false,
  ariaLabel,
  className,
  compact,
}: {
  /** ISO string, or empty. */
  value?: string;
  onChange: (iso: string | undefined) => void;
  withTime?: boolean;
  ariaLabel?: string;
  className?: string;
  /** A shorter field for tight rows. */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [view, setView] = useState(() => {
    const today = jalaliToday();
    return { jy: today.jy, jm: today.jm };
  });
  const root = useRef<HTMLDivElement>(null);

  const parts = useMemo(() => (value ? isoToJalali(value) : null), [value]);
  const today = jalaliToday();
  /* A time of day that survives an empty field. */
  const defaultHours = parts ? parts.hours : 16;
  const defaultMinutes = parts ? parts.minutes : 0;

  /* Keep the typed text in step with the value, without fighting the typist. */
  useEffect(() => {
    setText(parts ? (withTime ? typedTime(parts) : typed(parts)) : "");
  }, [parts, withTime]);

  const viewYear = parts ? parts.jy : null;
  const viewMonth = parts ? parts.jm : null;
  useEffect(() => {
    if (viewYear && viewMonth) setView({ jy: viewYear, jm: viewMonth });
  }, [viewYear, viewMonth]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const commit = (raw: string) => {
    if (!raw.trim()) {
      setInvalid(false);
      onChange(undefined);
      return;
    }
    const parsed = parseJalaliInput(raw);
    if (!parsed) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onChange(
      jalaliToIso(
        {
          ...parsed,
          hours: withTime ? parsed.hours : 0,
          minutes: withTime ? parsed.minutes : 0,
        },
        withTime,
      ),
    );
  };

  const pick = (day: number) => {
    setInvalid(false);
    onChange(jalaliToIso({ jy: view.jy, jm: view.jm, jd: day, hours: defaultHours, minutes: defaultMinutes }, withTime));
  };

  const setTime = (hours: number, minutes: number) => {
    const base = parts ?? jalaliToday(hours, minutes);
    onChange(jalaliToIso({ ...base, hours, minutes }, true));
  };

  const firstWeekday = weekdayOf(...monthStart(view.jy, view.jm));
  const length = jalaliMonthLength(view.jy, view.jm);
  const selectedDay = parts && parts.jy === view.jy && parts.jm === view.jm ? parts.jd : null;

  return (
    <div ref={root} className={cn("relative", className)}>
      <div
        className={cn(
          "flex items-center gap-1 rounded-md border bg-white px-2 transition-colors focus-within:border-accent",
          invalid ? "border-red-300" : "border-border",
        )}
      >
        <input
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setInvalid(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit(text);
              setOpen(false);
            }
          }}
          onBlur={() => commit(text)}
          placeholder={withTime ? "۱۴۰۵/۰۹/۱۸ ۱۶:۰۰" : "۱۴۰۵/۰۹/۱۸"}
          aria-label={ariaLabel}
          aria-invalid={invalid}
          dir="ltr"
          inputMode="numeric"
          className={cn(
            "min-w-0 flex-1 bg-transparent py-2 text-start text-[13px] tabular-nums outline-none placeholder:text-muted/60",
            compact && "py-1.5 text-[12px]",
          )}
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange(undefined);
              setText("");
            }}
            aria-label="پاک کردن تاریخ"
            className="text-muted/60 transition-colors hover:text-foreground"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((state) => !state)}
          aria-label="تقویم شمسی"
          aria-expanded={open}
          className="text-muted transition-colors hover:text-foreground"
        >
          <CalendarDays className="h-4 w-4" />
        </button>
      </div>

      {withTime && (
        <p className="mt-1 text-[10.5px] text-muted">
          {parts ? formatJalali(value, true) : "ساعت را هم می‌توانید بعد از تاریخ بنویسید: ۱۶:۳۰"}
        </p>
      )}
      {invalid && <p className="mt-1 text-[10.5px] text-red-600">تاریخ شمسی معتبر نیست؛ مثل ۱۴۰۵/۰۹/۱۸</p>}

      {open && (
        <div className="absolute end-0 z-30 mt-1 w-[250px] rounded-xl border border-[#e3e8ef] bg-white p-2.5 shadow-[0_12px_32px_rgba(16,24,40,0.16)]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setView(shiftMonth(view, -1))}
              aria-label="ماه قبل"
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-[#f4f6f8] hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <span className="flex-1 text-center text-[12px] font-semibold text-foreground">
              {JALALI_MONTHS[view.jm - 1]}{" "}
              <span className="tabular-nums text-muted">{toFaDigits(view.jy)}</span>
            </span>
            <button
              type="button"
              onClick={() => setView(shiftMonth(view, 1))}
              aria-label="ماه بعد"
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-[#f4f6f8] hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-1.5 grid grid-cols-7 gap-0.5 text-center">
            {WEEKDAY_LABELS.map((label, index) => (
              <span key={index} className="py-1 text-[10px] text-muted">
                {label}
              </span>
            ))}
            {Array.from({ length: firstWeekday }).map((_, index) => (
              <span key={`pad-${index}`} />
            ))}
            {Array.from({ length }).map((_, index) => {
              const day = index + 1;
              const isToday = view.jy === today.jy && view.jm === today.jm && day === today.jd;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => pick(day)}
                  className={cn(
                    "flex h-7 items-center justify-center rounded-md text-[12px] tabular-nums transition-colors",
                    day === selectedDay
                      ? "bg-[#141921] font-semibold text-white"
                      : isToday
                        ? "bg-[#f4f6f8] font-semibold text-foreground"
                        : "text-foreground-secondary hover:bg-[#f4f6f8]",
                  )}
                >
                  {toFaDigits(day)}
                </button>
              );
            })}
          </div>

          {withTime && (
            <div className="mt-2 flex items-center gap-1.5 border-t border-[#eef1f5] pt-2">
              <span className="text-[11px] text-muted">ساعت</span>
              <input
                type="number"
                min={0}
                max={23}
                value={defaultHours}
                onChange={(event) => setTime(Math.min(23, Math.max(0, Number(event.target.value))), defaultMinutes)}
                aria-label="ساعت"
                className="h-7 w-14 rounded-md border border-border bg-white px-1.5 text-center text-[12px] tabular-nums outline-none focus:border-accent"
              />
              <span className="text-[12px] text-muted">:</span>
              <input
                type="number"
                min={0}
                max={59}
                step={5}
                value={defaultMinutes}
                onChange={(event) => setTime(defaultHours, Math.min(59, Math.max(0, Number(event.target.value))))}
                aria-label="دقیقه"
                className="h-7 w-14 rounded-md border border-border bg-white px-1.5 text-center text-[12px] tabular-nums outline-none focus:border-accent"
              />
            </div>
          )}

          <div className="mt-2 flex items-center gap-1 border-t border-[#eef1f5] pt-2">
            <button
              type="button"
              onClick={() => {
                setInvalid(false);
                onChange(jalaliToIso(jalaliToday(defaultHours, defaultMinutes), withTime));
              }}
              className="rounded-md px-2 py-1 text-[11px] text-foreground-secondary hover:bg-[#f4f6f8]"
            >
              امروز
            </button>
            <button
              type="button"
              onClick={() => {
                setInvalid(false);
                onChange(jalaliToIso(jalaliAddDays(parts ?? jalaliToday(defaultHours, defaultMinutes), 1), withTime));
              }}
              className="flex items-center gap-0.5 rounded-md px-2 py-1 text-[11px] text-foreground-secondary hover:bg-[#f4f6f8]"
            >
              <Plus className="h-3 w-3" /> فردا
            </button>
            <button
              type="button"
              onClick={() => {
                setInvalid(false);
                onChange(jalaliToIso(jalaliAddDays(parts ?? jalaliToday(defaultHours, defaultMinutes), 7), withTime));
              }}
              className="rounded-md px-2 py-1 text-[11px] text-foreground-secondary hover:bg-[#f4f6f8]"
            >
              یک هفته بعد
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
