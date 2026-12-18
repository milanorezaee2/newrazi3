"use client";

import { useEffect, useMemo, useState } from "react";
import { ChannelIcon } from "@/components/contact/ChannelIcon";
import {
  isSocialLive,
  resolveSocials,
  SOCIAL_NETWORKS,
  socialHref,
  type ContactSettings,
} from "@/lib/contact";
import { cn } from "@/lib/utils";

/**
 * ── نوار شبکه‌های اجتماعی ───────────────────────────────────────────────────
 *
 * The corner strip that replaced the chat dock: bare marks with no disc and
 * no ring, one per live social slot, each wearing its network's real colour.
 * Nothing is hard-coded — a slot appears only when the panel switched it on
 * *and* gave it a link, so the strip shows anywhere between zero and ten
 * icons and renders nothing at all when none is live.
 *
 * The strip also waits at the door: it stays hidden while the hero still
 * fills the screen and slides in only once the visitor has scrolled past the
 * cover, so the opening shot keeps its corner clear. Routes without a cover
 * never hold it back.
 */
export function SocialBar({ contact, className }: { contact?: ContactSettings; className?: string }) {
  const networks = useMemo(() => resolveSocials(contact).filter(isSocialLive), [contact]);
  const [pastHero, setPastHero] = useState(false);

  useEffect(() => {
    let ticking = false;
    const measure = () => {
      const hero = document.querySelector("[data-hero]");
      if (!hero) {
        setPastHero(true);
        return;
      }
      setPastHero(hero.getBoundingClientRect().bottom <= 0);
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        measure();
        ticking = false;
      });
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  if (!networks.length) return null;

  return (
    <nav
      className={cn("social-bar fixed z-[60] print:hidden", className)}
      aria-label="شبکه‌های اجتماعی"
      data-shown={pastHero}
    >
      <ul className="flex flex-col items-center gap-2">
        {networks.map((row, index) => {
          const href = socialHref(row);
          if (!href) return null;
          const external = href.startsWith("http");
          const label =
            row.label?.trim() ||
            SOCIAL_NETWORKS.find((entry) => entry.network === row.network)?.label ||
            "";
          return (
            <li key={row.network}>
              <a
                href={href}
                target={external ? "_blank" : undefined}
                rel={external ? "noreferrer noopener" : undefined}
                aria-label={label}
                title={label}
                data-brand={row.network}
                className="social-btn social-pop backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                style={{ animationDelay: `${index * 0.07}s` }}
              >
                <ChannelIcon kind={row.network} className="h-10 w-10" />
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
