/**
 * Security headers applied at the edge via middleware.
 *
 *   - Per-request script nonce. The middleware forwards the CSP to Next.js so
 *     the App Router can nonce its streaming/hydration scripts; strict-dynamic
 *     then allows only those trusted roots and scripts they load.
 *   - Inline styles are allowed for React style props and CSS variables.
 *   - HSTS with preload for HTTPS deployments.
 *   - Anti-clickjacking, with same-origin framing for embedded previews.
 *   - Referrer-Policy, Permissions-Policy, and X-Content-Type-Options.
 */

import { NextResponse, type NextRequest } from "next/server";

function isEmbeddedPreviewHost(hostname: string): boolean {
  return [
    ".e2b.app",
    ".e2b.dev",
    /* The sandbox's own host, e.g. `e2b.local` or a bare sandbox id. */
    "e2b.local",
    ".webcontainer-api.io",
    ".local-credentialless.webcontainer-api.io",
    ".stackblitz.io",
  ].some((suffix) => hostname.endsWith(suffix));
}

/**
 * Preview hosts that must not carry HSTS.
 *
 * A preview is served over the sandbox's own host; pinning HSTS there would
 * force `https://` on a proxy that only speaks plain HTTP, and the browser then
 * refuses to load the page at all — the panel would look like nothing shipped.
 */
function isPreviewHost(hostname: string): boolean {
  return isEmbeddedPreviewHost(hostname) || hostname === "e2b.local";
}

function requestHostname(req: NextRequest): string {
  return (req.headers.get("x-forwarded-host")?.split(",")[0] || req.headers.get("host") || "")
    .replace(/:\d+$/, "")
    .toLowerCase();
}

/** CSP used for both the forwarded request (Next.js nonce extraction) and response. */
export function createContentSecurityPolicy(req: NextRequest, nonce?: string): string {
  const isEmbedded = isEmbeddedPreviewHost(requestHostname(req));
  const isDev = process.env.NODE_ENV !== "production";
  const scriptSources = nonce
    ? ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(isDev ? ["'unsafe-eval'"] : [])]
    // JSON/API responses do not render scripts. Page requests always receive a nonce in middleware.
    : ["'self'"];

  const cspDirectives: [string, string[]][] = [
    ["default-src", ["'self'"]],
    ["script-src", scriptSources],
    ["style-src", ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"]],
    ["font-src", ["'self'", "https://fonts.gstatic.com", "data:"]],
    ["img-src", ["'self'", "blob:", "data:", "https:", "http:"]],
    ["media-src", ["'self'", "blob:", "data:", "https:"]],
    ["connect-src", ["'self'", "https:", "wss:", "ws:"]],
    ["frame-src", ["'self'", "https://www.youtube.com", "https://player.vimeo.com"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    /*
     * A sandbox preview is embedded by the workspace (arena.ai), not by the
     * app itself — `'self'` would refuse that frame and the browser would show
     * an empty (or stale-looking) panel. Only preview hosts relax this.
     */
    ["frame-ancestors", isEmbedded ? ["*"] : ["'none'"]],
    ["upgrade-insecure-requests", []],
  ];

  return cspDirectives
    .map(([name, values]) => (values.length ? `${name} ${values.join(" ")}` : name))
    .join("; ");
}

export function applySecurityHeaders(req: NextRequest, res: NextResponse, nonce?: string): NextResponse {
  const hostname = requestHostname(req);
  const isEmbedded = isEmbeddedPreviewHost(hostname);
  const isDev = process.env.NODE_ENV !== "production";
  const headers = res.headers;

  // We never let any other origin frame this site except the preview hosts.
  headers.set("X-Content-Type-Options", "nosniff");
  /*
   * X-Frame-Options cannot express "any parent", and it is the header a browser
   * trusts first. On a preview host it is left off entirely so the workspace's
   * iframe can load the app; production keeps DENY.
   */
  if (!isEmbedded) headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), interest-cohort=()");

  if (!isDev && !isPreviewHost(hostname)) {
    /* HSTS — 1 year + preload. Production only; never on a plain-HTTP preview. */
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  }

  headers.set("Content-Security-Policy", createContentSecurityPolicy(req, nonce));
  return res;
}
