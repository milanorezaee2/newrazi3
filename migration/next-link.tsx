import type { AnchorHTMLAttributes } from "react";
import { Link as RouterLink } from "react-router-dom";

interface CompatLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
}

const EXTERNAL_HREF = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

/** Vite-only adapter; the production Next Link implementation is unchanged. */
export default function CompatLink({ href, prefetch, replace, scroll, ...props }: CompatLinkProps) {
  void prefetch;
  void scroll;
  if (EXTERNAL_HREF.test(href)) return <a href={href} {...props} />;
  return <RouterLink to={href} replace={replace} {...props} />;
}
