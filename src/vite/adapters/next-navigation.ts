import { useLocation, useNavigate, useParams as useRouterParams } from "react-router-dom";

/** Client subset of next/navigation backed by react-router-dom. */
export function usePathname(): string {
  return useLocation().pathname;
}

export function useRouter() {
  const navigate = useNavigate();
  return {
    push: (to: string, options?: { scroll?: boolean }) => {
      const cleanTo = to.startsWith("/") ? to.replace(/\/{2,}/g, "/") : to;
      navigate(cleanTo);
      if (options?.scroll !== false && !cleanTo.startsWith("#")) {
        window.setTimeout(() => window.scrollTo(0, 0), 0);
      }
    },
    replace: (to: string, options?: { scroll?: boolean }) => {
      const cleanTo = to.startsWith("/") ? to.replace(/\/{2,}/g, "/") : to;
      navigate(cleanTo, { replace: true });
      if (options?.scroll !== false && !cleanTo.startsWith("#")) {
        window.setTimeout(() => window.scrollTo(0, 0), 0);
      }
    },
    refresh: () => {
      window.dispatchEvent(new CustomEvent("rosie:router-refresh"));
    },
    back: () => navigate(-1),
    forward: () => navigate(1),
    prefetch: (_to: string) => Promise.resolve(),
  };
}

export function useSearchParams(): URLSearchParams {
  return new URLSearchParams(useLocation().search);
}

export function useParams<T extends Record<string, string | string[]> = Record<string, string>>(): T {
  return useRouterParams() as unknown as T;
}

export function useSelectedLayoutSegment(): string | null {
  const { pathname } = useLocation();
  const seg = pathname.split("/").filter(Boolean)[0];
  return seg ?? null;
}
