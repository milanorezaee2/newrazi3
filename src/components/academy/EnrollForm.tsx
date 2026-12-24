"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useLocale } from "@/components/providers/AppProviders";
import { cn, href } from "@/lib/utils";
import type { EducationItem } from "@/lib/types";
import { supabaseConfigured } from "@/lib/supabase/client";
import { enrollWithSupabase } from "@/lib/supabase/enroll";

interface EnrollResult {
  id: string;
  status: string;
  startsAt: string;
  paymentDue: boolean;
  accessGranted: boolean;
  checkout?: string | null;
}

/**
 * Real registration form.
 *
 * Posts to `/api/academy/enroll`, which stores the registration in the same
 * reservations store the admin panel reads — so an enrollment made here shows up
 * in the dashboard for real, with the seat count and the e-mail on file.
 */
export function EnrollForm({
  item,
  onDone,
  className,
  compact,
  source,
  previewOnly = false,
}: {
  item: Pick<EducationItem, "slug" | "title" | "type" | "price"> & {
    paymentLabel?: string;
    paymentNote?: string;
  };
  onDone?: () => void;
  className?: string;
  compact?: boolean;
  /** Entry point when the form is not on the academy page (bars, pop-ups). */
  source?: string;
  /** Read-only migration preview: never POST an enrollment to the production API. */
  previewOnly?: boolean;
}) {
  const { locale, dict } = useLocale();
  const fa = locale === "fa";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EnrollResult | null>(null);

  const isEvent = item.type === "workshop" || item.type === "webinar";
  const isPaid = Boolean(item.price && (item.price.fa > 0 || item.price.en > 0));

  /**
   * Entry-point attribution: `/academy?from=portfolio` and friends. Read at
   * submit time so it also survives client-side navigation.
   */
  function attributionSource(): string {
    if (source) return source;
    if (typeof window === "undefined") return "direct";
    return new URLSearchParams(window.location.search).get("from")?.trim().toLowerCase() || "direct";
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      const payload = {
        slug: item.slug,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        source: attributionSource(),
      };
      const data = supabaseConfigured
        ? await enrollWithSupabase(payload)
        : await fetch("/api/academy/enroll", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }).then(async (res) => {
            const json = (await res.json()) as { ok: boolean; enrollment?: EnrollResult; error?: string };
            return res.ok ? json : { ok: false, error: json?.error };
          });
      if (!data.ok || !data.enrollment) {
        setError(
          data.error === "event_full"
            ? fa
              ? "ظرفیت این رویداد تکمیل شده است."
              : "This event is full."
            : data.error === "event_closed"
              ? fa
                ? "این رویداد به پایان رسیده است."
                : "This event has ended."
              : fa
                ? "ثبت‌نام انجام نشد؛ لطفاً دوباره تلاش کنید."
                : "Registration failed — please try again.",
        );
        return;
      }
      setResult(data.enrollment);
      onDone?.();
    } catch {
      setError(fa ? "خطای شبکه. دوباره تلاش کنید." : "Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (result) {
    return (
      <div className={cn("rounded-xl border border-success/30 bg-success/5 p-5 text-center", className)}>
        <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-success" />
        <p className="font-display text-h4 text-foreground">{fa ? "ثبت‌نام شما ثبت شد" : "You're registered"}</p>
        <p className="mt-1 text-body-sm text-foreground-secondary">
          {result.paymentDue
            ? fa
              ? "ثبت‌نام شما دریافت شد؛ دسترسی تا تأیید پرداخت بسته می‌ماند."
              : "Your registration is recorded; access stays locked until payment is verified."
            : isEvent
              ? fa
                ? "صندلی شما رزرو شد و دسترسی رویداد فعال است."
                : "Your seat is reserved and event access is active."
              : isPaid
                ? fa
                  ? "پرداخت تأیید شده و دسترسی دوره فعال است."
                  : "Payment is verified and course access is active."
                : fa
                  ? "دسترسی رایگان فعال است؛ می‌توانید دوره را از همین صفحه شروع کنید."
                  : "Free access is active — start the course from this page."}
        </p>
        {result.paymentDue && (
          <div className="mt-2 space-y-2 text-caption text-warning">
            {/* A real checkout: the owner gave a payment link, so the seat opens with the payment. */}
            {result.checkout ? (
              <a
                href={result.checkout}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
              >
                {fa ? "پرداخت و فعال‌سازی دسترسی" : "Pay and unlock access"}
              </a>
            ) : null}
            <p>{result.checkout
              ? fa
                ? "با لینک بالا پرداخت را کامل کنید؛ پس از تأیید، دسترسی با همین ایمیل فعال می‌شود."
                : "Complete the payment above; access opens for this e-mail once it is confirmed."
              : fa
                ? "پس از بررسی پرداخت، مدیر آکادمی دسترسی را فعال می‌کند. برای ورود به درس‌ها با همین ایمیل حساب بسازید یا وارد شوید."
                : "After payment is verified, an academy admin will enable access. Create an account or sign in with this same email to watch lessons."}</p>
            <div className="flex justify-center gap-3">
              <Link href={href(locale, "/signup")} className="underline underline-offset-2">{fa ? "ساخت حساب" : "Create account"}</Link>
              <Link href={href(locale, "/login")} className="underline underline-offset-2">{fa ? "ورود" : "Sign in"}</Link>
            </div>
          </div>
        )}
        <p className="mt-3 text-caption text-muted" dir="ltr">
          {result.id}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          {isEvent && item.type !== "course" && result.accessGranted && (
            <Link
              href={href(locale, `/academy/${item.slug}/live`)}
              onClick={onDone}
              className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent/90"
            >
              {fa ? "ورود به رویداد" : "Enter the event"}
            </Link>
          )}
          <Link
            href={href(locale, `/academy/${item.slug}`)}
            onClick={onDone}
            className="rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:border-accent hover:text-accent"
          >
            {fa ? "صفحه دوره" : "Course page"}
          </Link>
        </div>
      </div>
    );
  }

  if (previewOnly) {
    return (
      <div className={cn("rounded-xl border border-dashed border-border bg-background-secondary p-4 text-center", className)}>
        <p className="text-sm font-medium text-foreground">{fa ? "ثبت‌نام در این پیش‌نمایش غیرفعال است" : "Enrollment is disabled in this preview"}</p>
        <p className="mt-1 text-caption leading-6 text-foreground-secondary">
          {fa ? "برای جلوگیری از ثبت دادهٔ آزمایشی در سامانهٔ زنده، فرم ثبت‌نام در این محیط فقط نمایشی است." : "This form is read-only so preview activity cannot create records in the live system."}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={cn("space-y-3", className)}>
      <div>
        <label className="mb-1.5 block text-caption text-foreground-secondary" htmlFor={`enroll-name-${item.slug}`}>
          {dict.common.name}
        </label>
        <input
          id={`enroll-name-${item.slug}`}
          required
          minLength={2}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={fa ? "نام و نام خانوادگی" : "Full name"}
          className="h-11 w-full rounded-lg border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
        />
      </div>
      <div>
        <label className="mb-1.5 block text-caption text-foreground-secondary" htmlFor={`enroll-email-${item.slug}`}>
          {dict.common.email}
        </label>
        <input
          id={`enroll-email-${item.slug}`}
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={fa ? "ایمیل شما" : "Your e-mail"}
          dir="ltr"
          className="h-11 w-full rounded-lg border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
        />
      </div>
      {/* A free session never mentions money; a priced one says exactly what it costs. */}
      {isPaid && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-background-secondary px-3 py-2 text-caption text-foreground-secondary">
          <span className="font-semibold text-foreground">
            {fa
              ? `${item.type === "course" ? "هزینهٔ دوره" : "هزینهٔ شرکت"}: ${item.paymentLabel ?? ""}`
              : `Fee: ${item.paymentLabel ?? ""}`}
          </span>
          <span>
            {item.paymentNote?.trim()
              ? item.paymentNote
              : fa
                ? "پس از ثبت‌نام، لینک پرداخت نمایش داده می‌شود."
                : "The payment link appears once you register."}
          </span>
        </p>
      )}
      <button
        type="submit"
        disabled={sending}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent/90 disabled:opacity-60"
      >
        {sending && <Loader2 className="h-4 w-4 animate-spin" />}
        {item.type === "course"
          ? isPaid
            ? fa
              ? "ثبت‌نام در دوره"
              : "Enroll in course"
            : fa
              ? "شروع رایگان دوره"
              : "Start free"
          : fa
            ? "رزرو صندلی"
            : "Reserve a seat"}
      </button>
      {error && (
        <p className="text-caption text-error" role="alert">
          {error}
        </p>
      )}
      {!compact && (
        <p className="text-caption text-muted">
          {fa
            ? "ثبت‌نام شما در پنل آکادمی ثبت و ذخیره می‌شود؛ ایمیل شما فقط برای اطلاع‌رسانی همین رویداد استفاده می‌شود."
            : "Your registration is stored in the academy panel; your e-mail is only used for this course's updates."}
        </p>
      )}
    </form>
  );
}
