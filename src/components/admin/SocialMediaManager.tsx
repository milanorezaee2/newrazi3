"use client";

import { ArrowDown, ArrowUp, Check, Share2, Sparkles } from "lucide-react";
import { ChannelIcon } from "@/components/contact/ChannelIcon";
import {
  DEFAULT_CONTACT,
  DEFAULT_SOCIALS,
  isSocialLive,
  resolveSocials,
  SOCIAL_NETWORKS,
  socialHref,
  type ContactSettings,
  type SocialLink,
} from "@/lib/contact";
import { cn } from "@/lib/utils";

/**
 * ── Social Media ─────────────────────────────────────────────────────────────
 *
 * The panel's social tab: ten fixed slots, each with a real network mark, a
 * link and a switch. A slot is on the site only when it is switched on *and*
 * has a link, so no dead icon is ever published, and the studio can show
 * anywhere between zero and ten.
 *
 * The site draws them as the small glass corner strip (`SocialBar`); the
 * preview below shows the very same marks so nothing is published unseen.
 * Changes follow the panel's own `update` — no separate save button here.
 */

function AdminField({
  label,
  hint,
  compact,
  children,
}: {
  label: string;
  hint?: string;
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className={cn("mb-1 block font-medium text-[#4a5865]", compact ? "text-[11px]" : "text-[11.5px]")}>
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[10.5px] leading-4 text-[#94a0ad]">{hint}</span>}
    </label>
  );
}

export function SocialMediaManager({
  contact,
  onChange,
}: {
  contact?: ContactSettings;
  onChange: (next: ContactSettings) => void;
}) {
  const settings: ContactSettings = contact ?? DEFAULT_CONTACT;
  const socials: SocialLink[] = resolveSocials(contact);
  const liveSocials = socials.filter(isSocialLive);

  const setSocial = (network: SocialLink["network"], patch: Partial<SocialLink>) => {
    onChange({
      ...settings,
      socials: socials.map((row) => (row.network === network ? { ...row, ...patch } : row)),
    });
  };

  const moveSocial = (network: SocialLink["network"], direction: -1 | 1) => {
    const index = socials.findIndex((row) => row.network === network);
    const swap = index + direction;
    if (index < 0 || swap < 0 || swap >= socials.length) return;
    const next = [...socials];
    [next[index], next[swap]] = [next[swap], next[index]];
    onChange({ ...settings, socials: next.map((row, order) => ({ ...row, order: order * 10 })) });
  };

  return (
    <div className="space-y-5">
      {/* ── چکیده ── */}
      <section className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#e3e8ef] px-5 py-4 md:px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Share2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-foreground">Social Media</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              شبکه‌های اجتماعی سایت — هر تعداد را روشن کنید و لینکش را بدهید؛ آیکون‌های شیشه‌ای
              در گوشهٔ همهٔ صفحه‌ها نمایش داده می‌شوند.
            </p>
          </div>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-semibold",
              liveSocials.length ? "bg-emerald-50 text-emerald-700" : "bg-[#f0f4f8] text-[#7c8896]",
            )}
          >
            {liveSocials.length.toLocaleString("fa-IR")} از ۱۰ فعال
          </span>
        </div>
      </section>

      {/* ── شبکه‌های اجتماعی: ده خانه، هر کدام یک روشن/خاموش ── */}
      <section className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-[#e3e8ef] px-5 py-3.5 md:px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <Share2 className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[13.5px] font-semibold text-foreground">شبکه‌های اجتماعی</h3>
            <p className="text-[11px] text-muted">
              ده شبکه؛ هر کدام را روشن کنید و لینکش را بدهید. فقط روشن‌های دارای لینک روی سایت دیده می‌شوند.
            </p>
          </div>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-semibold",
              liveSocials.length ? "bg-emerald-50 text-emerald-700" : "bg-[#f0f4f8] text-[#7c8896]",
            )}
          >
            {liveSocials.length.toLocaleString("fa-IR")} از ۱۰ فعال
          </span>
        </div>

        <ul className="divide-y divide-[#eef1f5]">
          {socials.map((row, index) => {
            const meta = SOCIAL_NETWORKS.find((entry) => entry.network === row.network)!;
            const liveNow = isSocialLive(row);
            const href = liveNow ? socialHref(row) : "";
            return (
              <li key={row.network} className={cn("px-4 py-3 transition-colors md:px-5", liveNow && "bg-[#fbfcfd]")}>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={row.enabled}
                    onClick={() => setSocial(row.network, { enabled: !row.enabled })}
                    className={cn(
                      "relative h-6 w-11 shrink-0 rounded-full transition-colors",
                      row.enabled ? "bg-accent" : "bg-[#d8dee7]",
                    )}
                    title={row.enabled ? "خاموش کردن" : "روشن کردن"}
                  >
                    <span
                      className={cn(
                        "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all",
                        row.enabled ? "start-[1.375rem]" : "start-0.5",
                      )}
                    />
                  </button>

                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors",
                      liveNow
                        ? "border-accent/25 bg-accent/10 text-accent"
                        : row.enabled
                          ? "border-[#e3e8ef] bg-[#f7f9fb] text-[#4a5865]"
                          : "border-[#e3e8ef] bg-[#f7f9fb] text-[#9aa4b2]",
                    )}
                  >
                    <ChannelIcon kind={row.network} />
                  </span>

                  <div className="min-w-0 flex-1 basis-28">
                    <p className="flex items-center gap-1.5 text-[13px] font-semibold text-foreground">
                      {meta.label}
                      {liveNow ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-medium text-emerald-700">
                          <Check className="h-2.5 w-2.5" /> روی سایت
                        </span>
                      ) : row.enabled ? (
                        <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-medium text-amber-700">
                          لینک ندارد
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted" dir={href.startsWith("http") ? "ltr" : undefined}>
                      {href || meta.placeholder}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveSocial(row.network, -1)}
                      disabled={index === 0}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-[#9aa4b2] transition-colors hover:bg-[#f0f4f8] hover:text-foreground disabled:opacity-30"
                      title="بالاتر"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSocial(row.network, 1)}
                      disabled={index === socials.length - 1}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-[#9aa4b2] transition-colors hover:bg-[#f0f4f8] hover:text-foreground disabled:opacity-30"
                      title="پایین‌تر"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {row.enabled && (
                  <div className="mt-3 grid gap-2.5 ps-14 sm:grid-cols-2">
                    <AdminField label="لینک یا شناسه" compact>
                      <input
                        value={row.value}
                        onChange={(event) => setSocial(row.network, { value: event.target.value })}
                        className="admin-input"
                        placeholder={meta.placeholder}
                        dir="ltr"
                      />
                    </AdminField>
                    <AdminField label="برچسب (اختیاری)" compact>
                      <input
                        value={row.label ?? ""}
                        onChange={(event) => setSocial(row.network, { label: event.target.value })}
                        className="admin-input"
                        placeholder={meta.label}
                      />
                    </AdminField>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── پیش‌نمایش نوار شیشه‌ای گوشهٔ سایت ── */}
      <section className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#e3e8ef] px-5 py-3.5 md:px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <Sparkles className="h-4 w-4" />
          </div>
          <h3 className="text-[13.5px] font-semibold text-foreground">پیش‌نمایش گوشهٔ سایت</h3>
        </div>
        <div className="bg-[#f7f3ea] p-5 md:p-6">
          <div className="relative mx-auto h-40 w-full max-w-[30rem] overflow-hidden rounded-xl border border-[#e3ded3] bg-gradient-to-br from-[#fdfbf7] to-[#f1ede3]">
            <p className="absolute start-4 top-3 text-[10px] tracking-[0.2em] text-[#b3ac9b]">ROSIE ATELIE</p>
            <ul className="absolute bottom-3 end-3 flex flex-col items-center gap-2">
              {liveSocials.length > 0 ? (
                liveSocials.map((row) => (
                  <li key={row.network}>
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/60 bg-white/70 text-[#16212b] shadow-[0_10px_28px_-14px_rgba(22,33,43,0.35)] backdrop-blur-md"
                      title={row.label?.trim() || SOCIAL_NETWORKS.find((entry) => entry.network === row.network)?.label}
                    >
                      <ChannelIcon kind={row.network} className="h-[17px] w-[17px]" />
                    </span>
                  </li>
                ))
              ) : (
                <li className="rounded-lg border border-dashed border-[#d8d2c4] bg-white/60 px-3 py-2 text-[10.5px] text-[#8b8578]">
                  هنوز شبکه‌ای روشن نیست
                </li>
              )}
            </ul>
          </div>
          <p className="mt-3 text-center text-[10.5px] text-[#8b8578]">
            همین آیکون‌های کوچک شیشه‌ای، در گوشهٔ همهٔ صفحه‌های سایت دیده می‌شوند.
          </p>
        </div>
      </section>

      {/* ── بازگشت به پیش‌فرض ── */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#e3e8ef] bg-white px-5 py-3.5">
        <p className="text-[11.5px] text-muted">
          بازگردانی، هر ده خانه را خاموش می‌کند؛ لینک‌های تایپ‌شده حفظ می‌مانند.
        </p>
        <button
          type="button"
          onClick={() => onChange({ ...settings, socials: DEFAULT_SOCIALS.map((row) => ({ ...row })) })}
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#e3e8ef] px-3 py-1.5 text-[11.5px] font-medium text-[#4a5865] transition-colors hover:border-[#cfc7b8] hover:text-foreground"
        >
          خاموش کردن همه
        </button>
      </div>
    </div>
  );
}
