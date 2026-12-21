# Migration architecture decisions (Phase 1)

**Status:** Phase 1 decisions captured with the owner on 2026-12-18. Accepted constraints are binding for implementation. Remaining open items are explicitly marked; none authorizes a production cutover.

## Accepted constraints

| ID | Decision | Consequence |
| --- | --- | --- |
| D-01 | Next.js remains the production entry point until parity, security, backup, and rollback gates pass. | Vite remains an isolated, noindex, read-only preview. No live API proxy is enabled from preview. |
| D-02 | Preserve current public/admin URLs, locale behavior, redirects, query semantics, and media URL compatibility. | New route maps and API adapters must be tested against `route-contract.json` and `routing-behavior-contract.json`. |
| D-03 | Preserve the existing site-content JSON shape in the first migration. Do not normalize the CMS document merely because PostgreSQL is available. | Keep content in the private JSONB store with ETag compare-and-set initially; model high-integrity transactions separately only when required and proven. |
| D-04 | Migrate the backend behind stable API contracts before changing the production frontend. | First make the current Next app use the migrated backend in staging; then point Vite at that same compatibility surface. This keeps the current UI as a rollback client. |
| D-05 | Do not dual-write old and new production stores as a cutover shortcut. | Select one authoritative write store per stage; use an explicit freeze/delta import or a tested compatibility adapter. |
| D-06 | Supabase service-role credentials and other privileged secrets are server-only. Public browser access uses the anon/publishable key under restrictive RLS. | No service-role value in `VITE_*`, browser bundles, Git, or chat. |
| D-07 | Public asset paths remain stable by default; private books, course videos, and protected uploads remain entitlement-gated. | No public bucket conversion for protected assets; use server authorization plus controlled streaming or short-lived scoped URLs. |
| D-08 | The final production Redis/content and external object-storage backup is deferred until immediately before final sync, when the owner can provide secure access. | Local snapshots are not represented as a complete production backup. Verify hashes/counts and restore before cutover. |

## Owner-approved target architecture for the next migration stages

| ID | Decision | Why it matters / acceptance test |
| --- | --- | --- |
| D-09 | **Hosting and same-origin APIs:** keep the existing domain and URL paths; serve Vite and the API compatibility layer behind a same-origin gateway/rewrite. The Vite preview must never fall through to production APIs. | Before release, verify route precedence, cookies, CSRF, cache controls, range responses, dynamic API execution, and rollback to Next on the same domain. |
| D-10 | **Rendering and SEO:** keep Next SSR while the backend migrates. Do not cut over to a client-only SPA. Replace Next only after Vite SSR or a deterministic prerender/revalidation approach proves parity for detail pages, locale, canonical/OG metadata, JSON-LD, sitemap, and 404s. | Crawler-style response tests must inspect initial HTML, not only hydrated browser state. |
| D-11 | **Live events:** preserve the existing WebRTC viewer/broadcast behavior as the parity target, but migrate signaling/room state to durable infrastructure. Evaluate chat/Q&A separately; do not assume Supabase Realtime transports WebRTC media. Keep media transport/SFU and TURN as an independent design decision. | Staging must test authorized signaling, multi-attendee state, short-lived ICE/TURN credentials, reconnects, moderation, provider failure, and multi-instance behavior. The current process-local room map is not a production-scale target. |
| D-12 | **PWA in preview:** do not register the production service worker or install prompt in the isolated Vite preview. Revisit PWA support only with the final same-origin hosting/cutover plan. | Prevents a preview-origin service worker from caching or controlling the user's sandbox preview. Production PWA behavior remains a cutover acceptance item. |
| P-04 | **Private storage (proposed):** use private Supabase Storage or another approved private object store only after policies, ownership, range streaming, upload verification, and restore tests pass. | Signed URLs must be short-lived and scoped; private storage keys must never appear in public content projections. |
| P-05 | **Auth migration (proposed):** map current user/admin/artist identity and session semantics to Supabase Auth only after a staging proof. Server-side role checks remain authoritative; client-supplied role claims are never trusted. | Test login, logout, callback/deep-link behavior, account mapping, MFA/admin policy if required, session expiry, and rollback. |

## Remaining owner question

- Are there production identity constraints (existing user IDs, password-reset expectations, Google OAuth callback URLs, or account-linking rules) that the staging auth design must preserve exactly?

## Stage transition rule

No production data import, writes, route cutover, or DNS/hosting change is authorized by this document. These require staging verification, a separately approved runbook, final owner-controlled backups, and an explicit go/no-go.
