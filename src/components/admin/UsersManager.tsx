"use client";

/**
 * بخش «کاربران» پنل ادمین.
 *
 * فهرست حساب‌هایی که در سایت ثبت‌نام کرده‌اند (Supabase auth) + نقش هر کدام.
 * ادمین می‌تواند یک کاربر را به ادمین ارتقا بدهد یا دسترسی ادمین را بگیرد.
 * حذف کامل حساب انجام نمی‌شود؛ حذف هویت را باید از داشبورد Supabase انجام داد.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, Search, ShieldCheck, UserMinus } from "lucide-react";
import { listAdminUsers, setAdminUserRole, type AdminUser, type AdminUserRole } from "@/lib/supabase/users";

const ROLE_LABEL: Record<AdminUserRole, string> = {
  admin: "ادمین",
  artist: "هنرمند",
  user: "کاربر",
};

const ROLE_STYLE: Record<AdminUserRole, string> = {
  admin: "bg-[#1e2230] text-white",
  artist: "bg-amber-100 text-amber-800",
  user: "bg-[#e3e8ef] text-[#3c4357]",
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return value.slice(0, 10);
  }
}

function formatDateTime(value: string | null): string {
  if (!value) return "هرگز";
  try {
    return new Date(value).toLocaleString("fa-IR", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value.slice(0, 16).replace("T", " ");
  }
}

export function UsersManager({ currentUserId }: { currentUserId?: string }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await listAdminUsers();
    if (result.ok) {
      setUsers(result.data);
    } else {
      setError(
        result.error === "unauthorized"
          ? "این حساب دسترسی ادمین ندارد."
          : result.error === "supabase_not_configured"
            ? "Supabase پیکربندی نشده است."
            : `خطا در خواندن فهرست کاربران: ${result.error}`,
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return users;
    return users.filter(
      (user) => user.email.toLowerCase().includes(needle) || user.name.toLowerCase().includes(needle),
    );
  }, [query, users]);

  const counts = useMemo(
    () => ({
      total: users.length,
      admins: users.filter((user) => user.role === "admin").length,
    }),
    [users],
  );

  const changeRole = async (user: AdminUser, role: AdminUserRole) => {
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    const result = await setAdminUserRole(user.id, role);
    setBusyId(null);
    if (!result.ok) {
      setError(
        result.error === "cannot_demote_self"
          ? "نقش خودتان را نمی‌توانید پایین بیاورید."
          : result.error === "unauthorized"
            ? "این حساب دسترسی ادمین ندارد."
            : `تغییر نقش انجام نشد: ${result.error}`,
      );
      return;
    }
    setUsers((list) => list.map((row) => (row.id === user.id ? { ...row, role } : row)));
    setNotice(
      role === "admin"
        ? `«${user.name || user.email}» ادمین شد.`
        : `دسترسی ادمین «${user.name || user.email}» گرفته شد.`,
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">کاربران</h2>
          <p className="mt-0.5 text-xs text-muted">
            {counts.total.toLocaleString("fa-IR")} حساب ثبت‌شده · {counts.admins.toLocaleString("fa-IR")} ادمین
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2 text-xs font-medium text-foreground-secondary transition-colors hover:text-foreground disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          به‌روزرسانی
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="جست‌وجوی نام یا ایمیل…"
          className="w-full rounded-lg border border-border bg-white py-2.5 pr-10 pl-3 text-sm outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-error/10 px-3 py-2.5 text-sm text-error">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-border bg-white">
        {loading && users.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" /> در حال خواندن…
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted">کاربری پیدا نشد.</p>
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((user) => {
              const isSelf = currentUserId === user.id;
              const isAdmin = user.role === "admin";
              return (
                <li key={user.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e3e8ef] text-[13px] font-bold text-[#3c4357]">
                      {(user.name || user.email || "?").trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {user.name || "بدون نام"}
                        {isSelf && <span className="mr-1.5 text-[10px] text-muted">(شما)</span>}
                      </p>
                      <p className="truncate text-xs text-muted" dir="ltr">{user.email}</p>
                      <p className="mt-0.5 text-[10px] text-muted">
                        عضویت: {formatDate(user.created_at)} · آخرین ورود: {formatDateTime(user.last_sign_in_at)}
                      </p>
                    </div>
                  </div>

                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${ROLE_STYLE[user.role]}`}>
                    {ROLE_LABEL[user.role]}
                  </span>

                  <div className="flex items-center gap-2">
                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={() => void changeRole(user, "user")}
                        disabled={busyId === user.id || isSelf}
                        title={isSelf ? "نقش خودتان را نمی‌توانید تغییر دهید" : undefined}
                        className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-medium text-foreground-secondary transition-colors hover:text-error disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {busyId === user.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserMinus className="h-3.5 w-3.5" />}
                        گرفتن دسترسی ادمین
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void changeRole(user, "admin")}
                        disabled={busyId === user.id}
                        className="flex items-center gap-1.5 rounded-lg bg-[#1e2230] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#2a3045] disabled:opacity-50"
                      >
                        {busyId === user.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                        ارتقا به ادمین
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-muted">
        حساب‌ها از ثبت‌نام خودِ سایت می‌آیند. حذف کامل یک حساب از پنل انجام نمی‌شود؛
        برای حذف باید از داشبورد Supabase (بخش Authentication) اقدام شود.
      </p>
    </div>
  );
}
