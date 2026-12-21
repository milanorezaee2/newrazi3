import { useLocation, useNavigate, useParams as useRouterParams } from "react-router-dom";

/** Small client-only subset of next/navigation used by the shared chrome. */
export function usePathname(): string {
  return useLocation().pathname;
}

export function useRouter() {
  const navigate = useNavigate();
  return {
    push: (to: string) => navigate(to),
    replace: (to: string) => navigate(to, { replace: true }),
    refresh: () => window.location.reload(),
    back: () => navigate(-1),
    forward: () => navigate(1),
  };
}

export function useSearchParams(): URLSearchParams {
  return new URLSearchParams(useLocation().search);
}

export const useParams = useRouterParams;
