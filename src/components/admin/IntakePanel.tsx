"use client";

/**
 * ورودی‌ها — a workspace, not a table.
 *
 * Structure, top to bottom:
 *
 *   header      title, live state, refresh, export of the current list
 *   pulse       three stream cards: one number, its own metric, its own icon
 *   funnel      where this week's rows came from, as a share bar
 *   board       the selected stream only — filters, search, and rows that
 *               expand into the details an operator actually needs
 *   rail        per-session seats, and the separation rule in plain Persian
 *
 * The three streams never share a list. Everything is driven by the selected
 * stream, so a workshop can never be read as an academy enrolment.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  Check,
  CheckCircle2,
  CircleSlash,
  Clock3,
  GraduationCap,
  Inbox,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Ticket,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { withCsrf } from "@/lib/security/csrf-client";
import { supabaseConfigured } from "@/lib/supabase/client";
import { loadIntake, patchReservation } from "@/lib/supabase/intake";
import { TabRail } from "@/components/admin/TabRail";
import {
  INTAKE_SOURCE_LABEL,
  INTAKE_STATE_LABEL,
  INTAKE_STREAMS,
  matches,
  summarize,
  toCsv,
  type IntakeRow,
  type IntakeStream,
} from "@/lib/intake";

interface IntakePayload {
  streams: Record<IntakeStream, IntakeRow[]>;
  items: { slug: string; title: { fa: string; en: string } | null; stream: IntakeStream; startsAt?: string; total: number; pending: number }[];
  counts: { site: number; workshop: number; academy: number; pending: number };
}

const STREAM_META: Record<
  IntakeStream,
  { icon: React.ReactNode; accent: string; ring: string; soft: string; meter: string; metricLabel: string }
> = {
  site: {
    icon: <Users className="h-[18px] w-[18px]" />,
    accent: "#3f4f8f",
    ring: "#d9dff0",
    soft: "#f2f5fc",
    meter: "#3f4f8f",
    metricLabel: "حساب تازه در ۷ روز",
  },
  workshop: {
    icon: <Wrench className="h-[18px] w-[18px]" />,
    accent: "#5c6b3f",
    ring: "#dee4d4",
    soft: "#f4f6ef",
    meter: "#5c6b3f",
    metricLabel: "صندلی رزروشده",
  },
  academy: {
    icon: <GraduationCap className="h-[18px] w-[18px]" />,
    accent: "#a87d28",
    ring: "#eee2c8",
    soft: "#fbf6ea",
    meter: "#a87d28",
    metricLabel: "ثبت‌نام دوره و وبینار",
  },
};

const STATE_STYLE: Record<IntakeRow["state"], { chip: string; icon: React.ReactNode }> = {
  new: { chip: "bg-[#eef4fb] text-[#2f5d8a]", icon: <Inbox className="h-3 w-3" /> },
  pending: { chip: "bg-[#fdf3ec] text-[#9a4c1e]", icon: <Clock3 className="h-3 w-3" /> },
  confirmed: { chip: "bg-[#f0f7ef] text-[#43603a]", icon: <CheckCircle2 className="h-3 w-3" /> },
  attended: { chip: "bg-[#eef0f8] text-[#3b4a8a]", icon: <Check className="h-3 w-3" /> },
  cancelled: { chip: "bg-[#f5f0ef] text-[#8a5c52]", icon: <CircleSlash className="h-3 w-3" /> },
};

const faDate = (iso?: string) => {
  if (!iso) return "—";
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return "—";
  return new Date(time).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" });
};

const faShort = (iso?: string) => {
  if (!iso) return "—";
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return "—";
  return new Date(time).toLocaleString("fa-IR", { dateStyle: "short" });
};

/** Rows that arrived together through the same door, as a share bar. */
function SourceFunnel({ rows }: { rows: IntakeRow[] }) {
  const groups = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of rows) map.set(row.source, (map.get(row.source) ?? 0) + 1);
    const total = [...map.values()].reduce((sum, value) => sum + value, 0) || 1;
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([source, count]) => ({ source, count, share: Math.round((count / total) * 100) }));
  }, [rows]);

  if (rows.length === 0) {
    return <p className="text-[12px] text-foreground-secondary">هنوز ورودی‌ای ثبت نشده است.</p>;
  }

  const colors = ["#141921", "#a87d28", "#5c6b3f", "#3f4f8f", "#8a5c52"];

  return (
    <div className="space-y-3">
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#eef1f5]">
        {groups.map((group, index) => (
          <span
            key={group.source}
            title={`${INTAKE_SOURCE_LABEL[group.source] ?? group.source} — ${group.count}`}
            style={{ width: `${group.share}%`, backgroundColor: colors[index % colors.length] }}
            className="h-full"
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
        {groups.map((group, index) => (
          <li key={group.source} className="flex items-center gap-1.5 text-[11.5px] text-foreground-secondary">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} />
            {INTAKE_SOURCE_LABEL[group.source] ?? group.source}
            <span className="tabular-nums text-[#141921]">{group.count}</span>
            <span className="text-[10.5px] text-muted">{group.share}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function IntakePanel({
  refreshKey = 0,
  initialStream = "workshop",
}: {
  refreshKey?: number;
  /** Which list opens first — a push notification can preselect it. */
  initialStream?: IntakeStream;
}) {
  const [payload, setPayload] = useState<IntakePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [stream, setStream] = useState<IntakeStream>(initialStream);
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<"all" | IntakeRow["state"]>("all");
  const [openRow, setOpenRow] = useState<string | null>(null);

  useEffect(() => setStream(initialStream), [initialStream]);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      if (supabaseConfigured) {
        setPayload(await loadIntake());
        setError(null);
        return;
      }
      const response = await fetch("/api/admin/intake", { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      setPayload((await response.json()) as IntakePayload);
      setError(null);
    } catch {
      setError("خواندن ورودی‌ها ممکن نشد. یک بار دیگر تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  /* Live enough to feel like a console: a quiet poll every 30s. */
  useEffect(() => {
    const timer = setInterval(() => void load(true), 30_000);
    return () => clearInterval(timer);
  }, [load]);

  const summary = useMemo(
    () => (payload ? summarize([...payload.streams.site, ...payload.streams.workshop, ...payload.streams.academy]) : []),
    [payload],
  );

  const rows = payload?.streams[stream] ?? [];
  const meta = STREAM_META[stream];
  const current = INTAKE_STREAMS.find((entry) => entry.id === stream) ?? INTAKE_STREAMS[0];
  const currentSummary = summary.find((entry) => entry.stream === stream);

  const visible = useMemo(
    () =>
      (payload?.streams[stream] ?? [])
        .filter((row) => (stateFilter === "all" ? true : row.state === stateFilter))
        .filter((row) => matches(row, query))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [payload, stream, stateFilter, query],
  );

  const groups = useMemo(
    () => (payload?.items ?? []).filter((entry) => entry.stream === stream),
    [payload, stream],
  );

  const exportCsv = () => {
    const blob = new Blob(["\ufeff" + toCsv(visible)], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `intake-${stream}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  /**
   * Confirm or cancel one row.
   *
   * Site accounts are a different door: their row is not a seat, so there is
   * nothing to confirm there and the action is simply not offered.
   */
  const patch = async (row: IntakeRow, body: { status?: string; accessGranted?: boolean }) => {
    if (row.stream === "site") return;
    setSaving(row.id);
    try {
      if (supabaseConfigured) {
        const patched = await patchReservation(row.id, body);
        if (!patched.ok) throw new Error(patched.error ?? "patch_failed");
      } else {
        const response = await fetch("/api/admin/reservations", withCsrf({
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: row.id, ...body }),
        }));
        if (!response.ok) throw new Error(String(response.status));
      }
      await load(true);
    } catch {
      setError("تغییر وضعیت انجام نشد.");
    } finally {
      setSaving(null);
    }
  };

  const total = payload ? payload.counts.site + payload.counts.workshop + payload.counts.academy : 0;

  return (
    <div className="space-y-6 pb-6">
      {/* ══ header ═══════════════════════════════════════════════ */}
      <header className="relative overflow-hidden rounded-2xl bg-[#141921] px-5 py-5 text-white sm:px-6 sm:py-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 h-56 w-56 rounded-full opacity-30 blur-3xl"
          style={{ background: "radial-gradient(circle,#a87d28,transparent 70%)" }}
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-white/45">
              <Inbox className="h-3.5 w-3.5" /> ورودی‌ها
            </p>
            <h1 className="mt-1.5 font-display text-[26px] leading-tight sm:text-[30px]">سه درِ ورود، سه فهرست جدا</h1>
            <p className="mt-1.5 max-w-xl text-[12.5px] leading-relaxed text-white/60">
              حساب‌های سایت، رزرو ورکشاپ‌ها و ثبت‌نام‌های آکادمی. هر ردیف فقط در یک فهرست می‌نشیند و هیچ‌وقت با دیگری جمع زده نمی‌شود.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] tabular-nums text-white/70">
              مجموع {total.toLocaleString("fa-IR")} ورودی
            </span>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              aria-label="به‌روزرسانی"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white/75 transition-colors hover:bg-white/20 hover:text-white disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-[#f3d9cd] bg-[#fdf3ec] px-4 py-3 text-[12.5px] text-[#9a4c1e]">
          <span className="mt-0.5"><X className="h-3.5 w-3.5" /></span>
          {error}
        </div>
      )}

      {/* ══ three streams as a rail — never a merged list ════════ */}
      <div className="grid gap-4 lg:grid-cols-[264px_minmax(0,1fr)] lg:items-start">
        <aside className="space-y-3 lg:sticky lg:top-4">
          <TabRail
            label="جریان‌های ورود"
            title="سه درِ ورود"
            value={stream}
            onChange={(next) => {
              setStream(next);
              setStateFilter("all");
              setQuery("");
              setOpenRow(null);
            }}
            items={INTAKE_STREAMS.map((entry) => {
              const stats = summary.find((row) => row.stream === entry.id);
              return {
                id: entry.id,
                label: entry.labelFa,
                hint: entry.unitFa,
                icon: STREAM_META[entry.id].icon,
                count: stats?.total ?? 0,
                tone: (stats?.pending ?? 0) > 0 ? "warn" : "neutral",
              } as const;
            })}
            footer={
              <div className="space-y-1">
                {summary.map((stats) => (
                  <div key={stats.stream} className="flex items-center gap-1.5 text-[10.5px] text-muted">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: STREAM_META[stats.stream].meter }}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {INTAKE_STREAMS.find((entry) => entry.id === stats.stream)?.labelFa}
                    </span>
                    <span className="tabular-nums">
                      {total > 0 ? Math.round((stats.total / total) * 100) : 0}%
                    </span>
                  </div>
                ))}
              </div>
            }
          />
        </aside>

        <div className="min-w-0 space-y-4">
          {/* ── the selected stream, at a glance ── */}
          <section className="rounded-xl border border-[#e8ecf1] bg-white px-4 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted">
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded"
                    style={{ backgroundColor: meta.soft, color: meta.accent }}
                  >
                    {meta.icon}
                  </span>
                  {current.labelFa}
                </p>
                <p className="mt-2 flex flex-wrap items-baseline gap-1.5">
                  <span className="font-display text-[34px] leading-none tabular-nums text-[#141921]">
                    {(currentSummary?.total ?? 0).toLocaleString("fa-IR")}
                  </span>
                  <span className="text-[11.5px] text-foreground-secondary">{current.unitFa}</span>
                </p>
                <p className="mt-1 text-[11px] text-foreground-secondary">{meta.metricLabel}</p>
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: "۷ روز", value: currentSummary?.week ?? 0, tone: "text-[#141921]" },
                  { label: "در انتظار", value: currentSummary?.pending ?? 0, tone: "text-[#9a4c1e]" },
                  { label: "لغو", value: currentSummary?.cancelled ?? 0, tone: "text-[#8a5c52]" },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-lg bg-[#f7f9fb] px-3 py-2">
                    <dt className="text-[10px] text-muted">{stat.label}</dt>
                    <dd className={cn("mt-0.5 text-[15px] font-semibold tabular-nums", stat.tone)}>
                      {stat.value.toLocaleString("fa-IR")}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="mt-3 border-t border-[#f2f4f7] pt-3">
              <p className="mb-2 text-[11px] text-foreground-secondary">محل ورود این فهرست</p>
              <SourceFunnel rows={rows} />
            </div>
          </section>

          {/* ── the list ── */}
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_262px]">
            <section className="min-w-0 overflow-hidden rounded-xl border border-[#e8ecf1] bg-white">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#eef1f5] px-4 py-3">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg"
              style={{ backgroundColor: meta.soft, color: meta.accent }}
            >
              {meta.icon}
            </span>
            <h2 className="text-[12.5px] font-semibold text-[#141921]">{current.labelFa}</h2>
            <span className="rounded-full bg-[#f4f6f8] px-2 py-0.5 text-[11px] tabular-nums text-[#39404d]">{visible.length}</span>

            <div className="ms-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={exportCsv}
                disabled={visible.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e3e8ef] px-2.5 py-1.5 text-[11.5px] font-medium text-[#39404d] transition-colors hover:bg-[#f9fafb] disabled:opacity-40"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" /> خروجی
              </button>
            </div>
          </div>

          {/* filters: states, never streams */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#eef1f5] px-4 py-2.5">
            {(["all", "confirmed", "pending", "attended", "cancelled"] as const).map((value) => {
              const count = value === "all" ? rows.length : rows.filter((row) => row.state === value).length;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStateFilter(value)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] transition-colors",
                    stateFilter === value ? "bg-[#141921] text-white" : "bg-[#f4f6f8] text-[#4b5563] hover:bg-[#eef1f5]",
                  )}
                >
                  {value === "all" ? "همه" : INTAKE_STATE_LABEL[value]}
                  <span className={cn("tabular-nums", stateFilter === value ? "text-white/60" : "text-muted")}>{count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 border-b border-[#eef1f5] px-4 py-2.5">
            <Search className="h-3.5 w-3.5 text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جست‌وجوی نام، ایمیل، رویداد یا منبع…"
              className="w-full bg-transparent text-[12.5px] text-foreground outline-none placeholder:text-muted/70"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="پاک کردن جست‌وجو" className="text-muted hover:text-foreground">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {loading && !payload ? (
            <div className="flex items-center justify-center gap-2 px-4 py-20 text-[12.5px] text-foreground-secondary">
              <Loader2 className="h-4 w-4 animate-spin" /> در حال خواندن…
            </div>
          ) : visible.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#f4f6f8] text-[#4b5563]">
                {meta.icon}
              </span>
              <p className="mt-3 text-[13px] font-medium text-[#141921]">
                {query || stateFilter !== "all" ? "با این فیلتر چیزی پیدا نشد." : "این فهرست هنوز خالی است."}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-[12px] leading-relaxed text-foreground-secondary">
                {stream === "site"
                  ? "وقتی کسی در سایت حساب بسازد، همین‌جا و جدا از ثبت‌نام‌ها ظاهر می‌شود."
                  : stream === "workshop"
                    ? "رزرو کارگاه‌ها این‌جاست؛ ثبت‌نام دوره‌ها و وبینارها در فهرست آکادمی است."
                    : "ثبت‌نام دوره‌ها و وبینارها این‌جاست؛ صندلی کارگاه‌ها در فهرست خودش است."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#eef1f5]">
              {visible.map((row) => {
                const expanded = openRow === row.id;
                const style = STREAM_META[row.stream];
                return (
                  <li key={row.id} className={cn("transition-colors", expanded ? "bg-[#fbfcfd]" : "hover:bg-[#fbfcfd]")}>
                    <button
                      type="button"
                      onClick={() => setOpenRow(expanded ? null : row.id)}
                      aria-expanded={expanded}
                      className="flex w-full items-center gap-3 px-4 py-3 text-start"
                    >
                      <span
                        className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:flex"
                        style={{ backgroundColor: style.soft, color: style.accent }}
                      >
                        {style.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-[13px] font-medium text-[#141921]">{row.name}</span>
                          <span className={cn("inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px]", STATE_STYLE[row.state].chip)}>
                            {STATE_STYLE[row.state].icon}
                            {INTAKE_STATE_LABEL[row.state]}
                          </span>
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-foreground-secondary">
                          <span dir="ltr" className="truncate">{row.email}</span>
                          {row.itemTitle?.fa && <span className="truncate">· {row.itemTitle.fa}</span>}
                          {row.stream === "site" && row.method && (
                            <span>· {row.method === "google" ? "گوگل" : row.method === "email" ? "کد ایمیلی" : "فرم"}</span>
                          )}
                          {row.stream !== "site" && (
                            <>
                              <span className="text-muted/70">·</span>
                              <span className={cn("tabular-nums", row.paymentDue ? "text-[#9a4c1e]" : "text-foreground-secondary")}>
                                {row.itemPrice === 0
                                  ? "رایگان"
                                  : typeof row.itemPrice === "number"
                                    ? `${row.itemPrice.toLocaleString("fa-IR")} تومان`
                                    : "قیمت نامشخص"}
                              </span>
                              {row.capacity ? (
                                <span className="tabular-nums text-foreground-secondary">
                                  {row.registered ?? 0}/{row.capacity} صندلی
                                </span>
                              ) : null}
                              {row.teacherName && <span className="truncate text-foreground-secondary">{row.teacherName}</span>}
                            </>
                          )}
                        </span>
                      </span>
                      <span className="hidden shrink-0 text-[11px] tabular-nums text-muted sm:block">{faShort(row.createdAt)}</span>
                      <span className="shrink-0 text-[10.5px] text-muted">{expanded ? "−" : "+"}</span>
                    </button>

                    {expanded && (
                      <div className="border-t border-dashed border-[#e3e8ef] px-4 pb-4 pt-3 sm:ps-[60px]">
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11.5px] sm:grid-cols-3">
                          <div>
                            <dt className="text-muted">منبع ورود</dt>
                            <dd className="mt-0.5 text-[#141921]">{INTAKE_SOURCE_LABEL[row.source] ?? row.source}</dd>
                          </div>
                          <div>
                            <dt className="text-muted">تاریخ ثبت</dt>
                            <dd className="mt-0.5 tabular-nums text-[#141921]">{faDate(row.createdAt)}</dd>
                          </div>
                          {row.stream !== "site" && (
                            <>
                              <div>
                                <dt className="text-muted">نشست</dt>
                                <dd className="mt-0.5 tabular-nums text-[#141921]">{faDate(row.startsAt)}</dd>
                              </div>
                              <div>
                                <dt className="text-muted">قیمت</dt>
                                <dd className="mt-0.5 tabular-nums text-[#141921]">
                                  {row.itemPrice === 0
                                    ? "رایگان"
                                    : typeof row.itemPrice === "number"
                                      ? `${row.itemPrice.toLocaleString("fa-IR")} تومان`
                                      : "—"}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-muted">صندلی</dt>
                                <dd className="mt-0.5 tabular-nums text-[#141921]">
                                  {row.capacity ? `${row.registered ?? 0} از ${row.capacity}` : "بدون ظرفیت"}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-muted">مدرس</dt>
                                <dd className="mt-0.5 text-[#141921]">{row.teacherName ?? "—"}</dd>
                              </div>
                              <div>
                                <dt className="text-muted">پرداخت</dt>
                                <dd className={cn("mt-0.5", row.paymentDue ? "text-[#9a4c1e]" : "text-[#43603a]")}>
                                  {row.paymentDue ? "در انتظار تأیید" : "لازم نیست"}
                                </dd>
                              </div>
                            </>
                          )}
                          {row.stream === "site" && (
                            <div>
                              <dt className="text-muted">نوع حساب</dt>
                              <dd className="mt-0.5 text-[#141921]">
                                {row.method === "google" ? "ورود با گوگل" : row.method === "email" ? "کد ایمیلی" : "فرم ثبت‌نام"}
                              </dd>
                            </div>
                          )}
                          <div>
                            <dt className="text-muted">شناسه</dt>
                            <dd className="mt-0.5 truncate text-[10.5px] text-muted" dir="ltr">{row.id}</dd>
                          </div>
                        </dl>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] text-foreground-secondary">
                            <Mail className="h-3 w-3" />
                            <a href={`mailto:${row.email}`} className="underline-offset-4 hover:underline">{row.email}</a>
                          </span>
                          {row.stream !== "site" && (
                            <span className="ms-auto flex items-center gap-1.5">
                              {row.paymentDue && (
                                <button
                                  type="button"
                                  disabled={saving === row.id}
                                  onClick={() => void patch(row, { accessGranted: true })}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#43603a] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                                >
                                  {saving === row.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                                  تأیید دسترسی
                                </button>
                              )}
                              {row.state === "confirmed" && (
                                <button
                                  type="button"
                                  disabled={saving === row.id}
                                  onClick={() => void patch(row, { status: "attended" })}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#e3e8ef] px-2.5 py-1.5 text-[11px] font-medium text-[#39404d] transition-colors hover:bg-white disabled:opacity-50"
                                >
                                  <Ticket className="h-3 w-3" /> حاضر شد
                                </button>
                              )}
                              {row.state !== "cancelled" && (
                                <button
                                  type="button"
                                  disabled={saving === row.id}
                                  onClick={() => void patch(row, { status: "cancelled" })}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#f0dcd5] px-2.5 py-1.5 text-[11px] font-medium text-[#8a5c52] transition-colors hover:bg-[#fdf3ec] disabled:opacity-50"
                                >
                                  <CircleSlash className="h-3 w-3" /> لغو
                                </button>
                              )}
                              {row.state === "cancelled" && (
                                <button
                                  type="button"
                                  disabled={saving === row.id}
                                  onClick={() => void patch(row, { status: "reserved" })}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#e3e8ef] px-2.5 py-1.5 text-[11px] font-medium text-[#39404d] transition-colors hover:bg-white disabled:opacity-50"
                                >
                                  <RefreshCw className="h-3 w-3" /> بازگردانی
                                </button>
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ══ rail: seats per session ══════════════════════════ */}
        <aside className="space-y-3">
          <section className="rounded-xl border border-[#e8ecf1] bg-white px-4 py-4">
            <h2 className="text-[12.5px] font-semibold text-[#141921]">
              {stream === "site" ? "بدون نشست" : "صندلی‌ها به تفکیک نشست"}
            </h2>
            {stream === "site" ? (
              <p className="mt-2 text-[11.5px] leading-relaxed text-foreground-secondary">
                حساب‌های سایت به هیچ رویدادی وصل نیستند. اگر همان ایمیل بعداً رزرو کند، در فهرست ورکشاپ یا آکادمی جداگانه ثبت می‌شود و این‌جا هم می‌ماند.
              </p>
            ) : groups.length === 0 ? (
              <p className="mt-2 text-[11.5px] text-foreground-secondary">هنوز رزروی در این بخش ثبت نشده است.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {groups.map((group) => {
                  const capacityShare = Math.min(100, group.total * 10);
                  return (
                    <li key={`${group.stream}:${group.slug}`}>
                      <p className="truncate text-[12px] font-medium text-[#141921]">{group.title?.fa || group.slug}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-[11px] text-foreground-secondary">
                        <span className="tabular-nums">{group.total} {current.unitFa}</span>
                        {group.pending > 0 && <span className="text-[#9a4c1e]">{group.pending} در انتظار</span>}
                      </p>
                      <span className="mt-1 flex h-1 w-full overflow-hidden rounded-full bg-[#eef1f5]">
                        <span className="h-full rounded-full" style={{ width: `${capacityShare}%`, backgroundColor: meta.meter }} />
                      </span>
                      {group.startsAt && <p className="mt-1 text-[10.5px] text-muted">{faDate(group.startsAt)}</p>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-[#e8ecf1] bg-[#fbfcfd] px-4 py-4">
            <h2 className="text-[12.5px] font-semibold text-[#141921]">قاعدهٔ تفکیک</h2>
            <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-foreground-secondary">
              <li className="flex gap-1.5"><span className="text-[#a87d28]">·</span> دوره و وبینار ← ورودی آکادمی</li>
              <li className="flex gap-1.5"><span className="text-[#5c6b3f]">·</span> کارگاه ← ورودی ورکشاپ</li>
              <li className="flex gap-1.5"><span className="text-[#3f4f8f]">·</span> ساخت حساب ← ورودی سایت، بدون نشست</li>
            </ul>
          </section>

          <section className="rounded-xl border border-[#e8ecf1] bg-white px-4 py-4">
            <h2 className="text-[12.5px] font-semibold text-[#141921]">خروجی و بایگانی</h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-foreground-secondary">
              خروجی همیشه فقط از همین فهرست گرفته می‌شود؛ سه جریان در یک فایل جمع نمی‌شوند.
            </p>
            <button
              type="button"
              onClick={exportCsv}
              disabled={visible.length === 0}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#141921] px-3 py-2 text-[12px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              CSV — {current.labelFa}
            </button>
          </section>
        </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
