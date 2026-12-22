import type { AnchorHTMLAttributes, Ref } from "react";
import { Link as RouterLink } from "react-router-dom";

export interface CompatLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  ref?: Ref<HTMLAnchorElement>;
  prefetch?: boolean | string | null;
  replace?: boolean;
  scroll?: boolean;
  shallow?: boolean;
  passHref?: boolean;
}

const EXTERNAL_HREF = /^(?:[a-z][a-z\d+.-]*:|\/\/|tel:|mailto:)/i;

/** React Router link exposing Next's Link props (including ref forwarding). */
export default function CompatLink({ href, ref, prefetch, replace, scroll, shallow, passHref, onClick, target, ...props }: CompatLinkProps) {
  void prefetch;
  void shallow;
  void passHref;
  if (EXTERNAL_HREF.test(href) || target === "_blank") {
    return <a ref={ref} href={href} target={target} onClick={onClick} {...props} />;
  }

  const handleClick: React.MouseEventHandler<HTMLAnchorElement> = (e) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (scroll !== false && href.startsWith("/")) {
      const current = window.location.pathname + window.location.search;
      const targetPath = href.split("#")[0];
      if (current !== targetPath) {
        window.setTimeout(() => {
          if (!href.includes("#")) window.scrollTo(0, 0);
        }, 0);
      }
    }
  };

  return <RouterLink ref={ref} to={href} replace={replace} target={target} onClick={handleClick} {...props} />;
}
