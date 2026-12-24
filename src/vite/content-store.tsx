import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AcademyReservation, SiteContent } from "@/lib/types";
import type { SessionUser } from "@/lib/session";
import fallbackSite from "virtual:rosie-public-seed";
import { supabaseConfigured } from "@/lib/supabase/client";
import { loadBootstrap } from "@/lib/supabase/content";

interface BootstrapPayload {
  ok: boolean;
  site: SiteContent;
  reservations: AcademyReservation[];
  session: SessionUser | null;
}

interface SiteDataContextValue {
  site: SiteContent | null;
  reservations: AcademyReservation[];
  session: SessionUser | null;
  initialLoaded: boolean;
  refresh: () => Promise<void>;
}

const SiteDataContext = createContext<SiteDataContextValue>({
  site: null,
  reservations: [],
  session: null,
  initialLoaded: false,
  refresh: async () => {},
});

export function useSiteData(): SiteDataContextValue {
  return useContext(SiteDataContext);
}

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const [site, setSite] = useState<SiteContent | null>(null);
  const [reservations, setReservations] = useState<AcademyReservation[]>([]);
  const [session, setSession] = useState<SessionUser | null>(null);
  const [initialLoaded, setInitialLoaded] = useState(false);

  const inFlight = useRef<Promise<void> | null>(null);
  const lastDoneAt = useRef(0);

  const doFetch = useCallback(async () => {
    try {
      // اگر Supabase تنظیم شده باشد، مستقیم از آن می‌خوانیم (بدون PHP).
      // در غیر این صورت همان مسیر قدیمی /api/content/public.
      const data: BootstrapPayload | null = supabaseConfigured
        ? await loadBootstrap()
        : await fetch("/api/content/public", {
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json" },
          }).then(async (res) => {
            if (!res.ok) throw new Error("bootstrap_failed");
            return (await res.json()) as BootstrapPayload;
          });
      if (!data || !data.site || typeof data.site !== "object") throw new Error("invalid_bootstrap");
      setSite(data.site);
      setReservations(Array.isArray(data.reservations) ? data.reservations : []);
      setSession(data.session ?? null);
    } catch {
      // If this is the first request, render the sanitized shipped content so
      // a database outage does not turn the whole public site into a blank
      // page. A later refresh replaces it with live content; an existing live
      // document is deliberately kept during a temporary refresh failure.
      setSite((current) => current ?? fallbackSite);
    } finally {
      lastDoneAt.current = Date.now();
      setInitialLoaded(true);
      inFlight.current = null;
    }
  }, []);

  const refresh = useCallback(async () => {
    if (inFlight.current) return inFlight.current;
    if (Date.now() - lastDoneAt.current < 350) {
      setInitialLoaded(true);
      return;
    }
    inFlight.current = doFetch();
    return inFlight.current;
  }, [doFetch]);

  useEffect(() => {
    void doFetch();
  }, [doFetch]);

  useEffect(() => {
    const onRefresh = () => {
      lastDoneAt.current = 0;
      void refresh();
    };
    window.addEventListener("rosie:router-refresh", onRefresh);
    return () => window.removeEventListener("rosie:router-refresh", onRefresh);
  }, [refresh]);

  // هر وقت عملیات تغییر دهنده در مرورگر انجام شد (ورود، خروج، ثبت‌نام یا ذخیرهٔ ادمین)، محتوا و دسترسی تازه می‌شود.
  useEffect(() => {
    const origFetch = window.fetch.bind(window);
    let timer: number | undefined;

    const patched: typeof window.fetch = async (...args) => {
      const response = await origFetch(...args);
      try {
        const first = args[0];
        const url = typeof first === "string" ? first : first instanceof URL ? first.toString() : first?.url || "";
        const init = args[1];
        const method = (init?.method || (first instanceof Request ? first.method : "GET")).toUpperCase();
        const relevant =
          url.includes("/api/auth/login") ||
          url.includes("/api/auth/logout") ||
          url.includes("/api/auth/signup") ||
          url.includes("/api/auth/email/verify") ||
          url.includes("/api/academy/enroll") ||
          url.includes("/api/admin/content") ||
          (url.includes("/api/webinar/") && method === "POST");

        if (relevant && response.ok) {
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            void refresh();
          }, 120);
        }
      } catch {
        // ignore analytics side-channel
      }
      return response;
    };

    window.fetch = patched;
    return () => {
      window.fetch = origFetch;
      window.clearTimeout(timer);
    };
  }, [refresh]);

  const value = useMemo<SiteDataContextValue>(
    () => ({ site, reservations, session, initialLoaded, refresh }),
    [site, reservations, session, initialLoaded, refresh],
  );

  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>;
}
