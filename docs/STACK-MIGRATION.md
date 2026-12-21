# React + Vite + Supabase migration

## Non-negotiable parity requirements

- Keep every existing public URL, locale URL, admin URL, redirect, query string, and deep link unchanged.
- Keep all visible text, translations, images, image paths, media records, and metadata unchanged.
- Keep every admin screen, tab, field, option, workflow, and saved record unchanged.
- Do not publish or switch the production entry point until parity checks pass.
- Preserve a recoverable pre-migration copy of the live content and the tracked deploy snapshot.

## Baseline and backups

Backups were copied before migration work began. These files are local, ignored by Git, and must not be overwritten during migration: The machine-readable audit is `docs/migration-backup-manifest.json`. The manifest records hashes/counts and only whether remote credentials were configured; it never records secret values.

| Source | Backup | SHA-256 |
| --- | --- | --- |
| `data/content.json` | `data/content.pre-vite-supabase.json` | `b5986ae021a8a20ecfa49a473fdf585ab61c8394a798e09b4b1c9503f4a712f0` |
| `deploy/content.json` | `data/deploy-content.pre-vite-supabase.json` | `8a787081652cbe89cb8619f8930225e36b63fe99dc11f80313fd23d01f11a808` |

The live content and deploy snapshot are **not byte-identical** (120 KB vs 102 KB; six vs five banner records). They are separate sources of truth and must not be blindly copied over each other. The original media files under `public/` are also to remain in place unless a byte-for-byte verified migration is necessary.

## Architecture inventory

- React, TypeScript, and Tailwind CSS are already used by the existing application.
- Vite, its React plugin, Tailwind's Vite plugin, React Router, Framer Motion, and Supabase JS are installed. The Vite shell uses the existing global design system and shared React page components; production remains on Next.js.
- A lazy browser Supabase client reads only the public `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; no service-role secret is available to browser code.
- Current app framework/build system: Next.js 15; production uses a standalone server, dynamic server-rendered pages, middleware, server actions/API route handlers, metadata generation, and image handling.
- There are 29 API route handlers and 94 source files with direct Next.js imports or server-framework integration.
- Important current surfaces include the bilingual public site, portfolio and academy routes, admin login/panel, 29 API endpoints, media delivery/upload, email and Google authentication, enrollment, live webinar streaming, PWA installation, SEO metadata, redirects, sitemap, and robots rules.
- `public/` contains 153 files (~117 MB); preserve filenames and bytes as the default.
- The content documents include portfolio, education, artists, products, media references, page settings, SEO, navigation, banner, and admin-managed content. Preserve the original JSON shape first; normalize to relational tables only where parity and rollback are proven.

## Migration sequence

### Phase 0 — local baseline and contracts completed; production snapshot deliberately deferred
- [x] Capture independent local backups of both content JSON sources; verify bytes and ETags (`scripts/migration/create-backup-manifest.mjs`).
- [x] Record hashes and content-source differences; keep the tracked deploy snapshot distinct from the local content snapshot.
- [x] Hash all 153 checked-in public assets and inventory route/admin contracts.
- [x] Pin redirects, locale-prefix removal, internal locale rewrites, legacy filter-query redirects, admin aliases, and middleware exclusions (`docs/routing-behavior-contract.json`; regenerate with `npm run migration:contracts`).
- [x] Inventory media references from the local content snapshot, its independent deploy snapshot, and tracked deploy content; all 626 recorded references resolve to checked-in public files (`docs/media-reference-inventory.json`). No local runtime upload directories were found.
- [x] Keep the current public app and stored content untouched.

The content/asset inventory is limited to local snapshots and checked-in public files. Production Redis, CDN and external object storage have not been inspected. The user asked to defer the final production-source backup to the end, when they can provide secure access; production import/cutover remains blocked until then.

### Phase 1 — route, data, and architecture foundation
- [x] Extract a machine-readable page/API route contract and pin it with tests (`docs/route-contract.json`, `tests/route-contract.test.mjs`).
- [x] Record accepted migration constraints and owner-approved architecture choices in `docs/MIGRATION-ARCHITECTURE-DECISIONS.md`: same-origin API gateway, keep Next SSR until SEO-equivalent replacement is proven, and preserve WebRTC while migrating signaling/room state. Private storage and auth provider mapping remain staging decisions; production identity constraints still need inventory.
- [x] Extract and pin redirect and locale-rewrite behavior alongside the route contract; the generated behavior inventory is checked by `tests/phase0-contracts.test.mjs`.
- [x] Record every admin navigation item, admin component module, and admin API route/reference in `docs/admin-panel-contract.json`, with parity tests.
- [x] Record all 153 public asset paths, byte sizes, and SHA-256 hashes in `docs/media-contract.json`, with a test that detects any change.
- [x] Inventory media references in all available local content/deploy snapshots and verify their public-path resolution (`scripts/migration/media-reference-inventory.mjs`, `docs/media-reference-inventory.json`); none of the local sources reference external or runtime-uploaded media. Production Redis/object storage/CDN remains explicitly uninspected until the final owner-controlled backup.
- [x] Add an isolated Vite + React + Tailwind smoke entry (`migration/`, `vite.config.mts`) without changing the production entry point; `npm run dev`/`build`/`start` still run Next.js.
- [x] Render the existing Header, Footer, LocaleChrome, and design system in the separate Vite preview using Vite-only adapters for Next Link/navigation/image imports.
- [x] Wire the shared chrome to saved header/footer/contact settings and published category links; render the active top bar, footer banner, page pop-ups, social bar, scroll hint and keyboard skip link. Registration CTAs safely link to event details. `/` internally renders the portfolio without changing the URL, matching the Next middleware rewrite. Vite's HTTP route adapter now implements the actual 307 admin aliases, 308 locale/trailing-slash redirects, 301 retired-page/filter redirects, preserves query strings where required, and keeps the query/hash behavior covered by the browser-route adapters. HTTP smoke returned 200 with image MIME for the saved logos, hero image, and PWA icon; a later HEAD sweep confirmed all 79 unique locally referenced public media paths in the inventory return 200 from the Vite preview. PWA is intentionally not registered in Vite by decision D-12; production PWA support remains a cutover item (`migration/App.tsx`, `migration/route-compat.mjs`, `migration/vite-http-routes.mjs`).
- [x] Reuse the exact `LocaleChrome`, `PageTransition`, global typography, focus-visible, and reduced-motion rules in Vite; React Router only adapts the pathname hook, without changing fonts, assets, links, or motion (`migration/next-navigation.ts`, `tests/vite-layout-parity.test.mjs`).

### Phase 2 — public routes and client behavior
- [x] Extract `/start` presentation into one shared component used by both its existing Next route and the Vite React Router route; preserve the exact copy, CTA URLs, metadata path, and structured data (`src/components/pages/StartPageView.tsx`).
- [x] Extract the complete portfolio listing into `src/components/pages/PortfolioPageView.tsx`; Next continues to resolve live content with `getSite()` and keeps editable metadata, while Vite exposes the existing prefix-free `/portfolio` URL using a build-time, read-only projection of the local backup; the projection includes only public listing/page fields and strips storage credentials, meeting links, and private CMS settings. Section order/visibility, hero controls, banners/popups, intro, works/filter, trust, academy cards, collaboration, and sticky CTA all remain in the shared view.
- [x] Share the portfolio project detail presentation and category-filter route with Vite (`src/components/pages/PortfolioDetailView.tsx`); keep Next's dynamic lookup, 404, CSP nonce, canonical/OG metadata, and live content source. Vite now routes `/portfolio/:slug` and `/portfolio/category/:category` without changing their existing links.
- [x] Extract the Academy landing presentation (`src/components/pages/AcademyPageView.tsx`) and its reusable public page model. Next still computes live reservation/session data on the server; Vite uses the sanitized local snapshot with an empty session and reservation set.
- [x] Share academy course/workshop/webinar detail pages at `/academy/:slug` (`src/components/pages/AcademyDetailView.tsx`); keep Next's dynamic lookup, 404, CSP nonce, canonical/OG metadata, live reservation/session checks and access-gated media state intact.
- [x] Extract live-event access decisions into a shared pure model and route `/academy/:slug/live` through it; Next still mounts `WebinarViewer` only after its current gates pass. Vite renders the same access notices, but substitutes a read-only explanation for an active room.
- [x] Apply the legacy retired-section redirects in the Vite preview using the same targets as Next; preserve query strings and fragments, while unported routes continue to show the migration notice (`migration/route-compat.mjs`).
- [x] Give `/login` and `/signup` explicit read-only preview notices; do not mount auth forms or send credentials to production APIs before auth migration.
- [x] Keep the admin-only `/academy/:slug/broadcast` path as an explicit read-only notice in Vite; do not mount broadcaster controls or call live signaling APIs.
- [x] Keep `/admin` and auth forms read-only by default; mount the existing login, signup, and admin React UI only when the Vite dev server is explicitly configured for the host-verified staging backend. Production builds and ordinary Vite previews remain disabled.
- [x] Add a Vite SSR API runtime for all 29 existing route modules with request-scoped cookies/headers, method dispatch, response/cookie serialization, CSRF and security headers. Local tests resolve all 29 modules and exercise the read-only session route; the restricted health/session staging smoke passed in run `50854995990`. This is not full method-by-method API parity.
- [x] Isolate ordinary Vite previews from production-facing academy/auth APIs: its provider skips session lookup, enrollment forms are read-only, live-status polling is disabled, library access/download links are suppressed, and protected video players are not mounted (`previewOnly`). API requests return a JSON 404 unless the explicitly gated staging API runtime is enabled.
- [ ] Migrate Academy APIs/access checks before enabling enrollment, account-specific access, book delivery, protected video playback, chat, Q&A, or WebRTC/HLS actions in Vite; no production API is proxied in the preview.
- [x] Map every contracted page URL and dynamic public parameter in Vite, including both admin locales, admin login entry paths, auth pages, academy/portfolio detail and category pages, live and broadcast paths, and retired destinations. Protected auth/admin/broadcast actions remain gated or deliberately read-only until their backend parity is complete.
- [x] Make route status reflect published content: unpublished/artist-only portfolio entries, unpublished academy records, and non-event live/broadcast URLs resolve as actual HTTP 404s; live/broadcast URLs accept only published workshops/webinars.
- [x] Reproduce the category-page breadcrumb and `CollectionPage` structured markup while reusing the shared academy/portfolio views. Keep the root URL as an internal portfolio render, not a browser redirect.
- [x] Reuse locale-prefix, admin-alias, trailing-slash, legacy-filter, and retired-page redirects with real HTTP status/location responses. Preserve ordinary query strings, drop filter parameters after producing canonical category paths, and keep invalid content URLs on the branded 404 response (`migration/route-status.mjs`, `migration/vite-http-routes.mjs`).
- [x] Prerender stable protected-entry pages for `/admin/fa`, `/admin/en`, and both admin-login locale paths, so the required `/admin` 307 redirect lands on an actual Vite page even when staging APIs are disabled.
- [x] Resolve route-specific title, description, canonical, Open Graph, and Twitter metadata from the local sanitized snapshot while preserving preview `noindex, nofollow` (`migration/preview-metadata.ts`).
- [x] Prerender the Vite preview shell and all known public content routes from a sanitized content projection; put route metadata in the initial HTML, hydrate the server-rendered markup, retain a dedicated branded 404 shell, and remove stale generated paths on subsequent builds (`scripts/migration/prerender-vite.mjs`). This improves crawler-visible output for the preview but does not yet establish production SEO parity or replace Next SSR.
- [x] Add an opt-in build-time, read-only staging content source for Vite. It verifies the exact staging Supabase host, reads only the `content` row, strips private fields before browser embedding, and refuses production/mismatched hosts (`scripts/migration/read-staging-preview-content.mjs`).
- [x] Run the `vite-smoke` GitHub Actions operation on this branch. Earlier run `50851812388` built 44 routes; after route parity work, run `50857682556` successfully built and smoke-tested 48 routes from the exact staging `content` row, including the redirect and admin entry paths, kept `noindex`, and confirmed the API blocker. These are ephemeral CI smoke servers; no writes or production calls occurred, and a persistent Vite staging deployment/gateway is still unconfigured.
- [x] Reuse the existing native public asset paths and shared page components, preserving the current motion behavior without introducing timing changes.
- [x] Keep PWA registration disabled in Vite by decision D-12; verify production PWA behavior only at the final-domain cutover.
- [ ] Complete browser-level visual and interaction comparison for every route, responsive breakpoint, image crop, focus flow, and reduced-motion setting; HTTP smoke checks are not a substitute.

### Phase 3 — Supabase data, auth, and server capabilities
- [x] Reuse the existing server-side `rosie_admin_state` JSONB/CAS table as the single store for content, users, and reservations; the staging import and parity tools target the `content` state key rather than creating a second content table.
- [x] Add an explicit-source, staging-only importer that defaults to dry-run and uses insert-only semantics; GitHub Actions performs the approved staging insert only when the manual `import` operation is selected.
- [x] Add a read-only staging parity verifier for exact JSONB/ETag comparison; validate it against a local mock server and use it immediately after the staging import (`npm run migration:verify:staging -- --source=deploy/content.json`).
- [x] Provision a dedicated Supabase staging project and store its URL, project ref, and service-role key in the GitHub `staging` environment; no credentials are committed.
- [x] Apply the SQL migrations, import `deploy/content.json` insert-only, and verify exact JSONB/ETag parity in GitHub Actions run `50836993165`.
- [x] Test concurrent ETag writes in staging using a unique temporary row; exactly one of two same-ETag writers won and the row was cleaned up in run `50839255953` (`cas-smoke`).
- [x] Prove the Next server reads public content through the staging adapter using the read-only `next-smoke` operation; runs `50838247903` and `50849441836` passed. The health endpoint reports Supabase as persistent.
- [x] Make Supabase reads of users and reservations fail closed when their state key is absent; only explicit mutations may initialize an empty row via CAS. The local backend tests cover no legacy-file/Redis import, explicit initialization, and CAS conflict retries (`tests/supabase-backend.test.mjs`).
- [x] Run the `vite-api-smoke` GitHub Actions operation against the exact staging project (run `50854995990`): health, anonymous session, and admin-session GET checks passed using an ephemeral synthetic identity scoped to a loopback-only smoke server. No writes or production access occurred. The initial attempt (`50854674553`) failed before ephemeral auth was provided; it was rerun successfully.
- [ ] Verify the existing API handlers' Supabase users/reservations writes, admin authorization, uploads/storage, email/Google auth, enrollments, media access, live sessions, and other protected operations against staging equivalents; several production integrations are intentionally stripped in the Vite staging API mode, and any needed staging replacements require their own isolation/security tests.
- [ ] Keep public asset URLs and private-media access semantics stable; use compatibility redirects/proxies where necessary.
- [ ] Test backup restore and rollback from the staging database.

### Phase 4 — final backup and cutover gate
- [ ] With the owner's access, back up the production Redis document and any external object storage immediately before final sync; verify hashes/counts and retain the backups for rollback.
- [ ] Run the existing automated suite plus route, link, media-hash, text/content, admin workflow, and security parity tests.
- [ ] Review the full old/new URL map and ensure no URL is lost or silently changed.
- [ ] Verify the current live data and deploy snapshot are available as rollback sources.
- [ ] Cut over only after all backups and parity checks pass and the Supabase environment is configured; otherwise keep the existing app live.

## Remaining access and release gates

See [`MIGRATION-ACCESS-AND-GATES.md`](./MIGRATION-ACCESS-AND-GATES.md) for the exact prerequisites for browser parity, staging, auth/identity, private media, WebRTC, same-origin gateway testing, final backup, and cutover.

## Important constraint

This is a full-stack framework and backend migration, not a package-only swap. Replacing Next.js in one pass would risk breaking server-rendered content, the admin panel, authentication, media, and existing links. The migration is therefore staged and gated. The Vite preview is noindex and is not the production entry point: it renders the existing shared chrome, `/start`, the Academy landing and detail pages, and portfolio listing/category/detail pages; Academy preview is presentation-only for account-specific/API-backed actions, and portfolio/academy content uses a sanitized local backup projection, while other unported routes still show a migration notice. Next remains the production entry point and continues to load live content. No production route, saved content, or existing production behavior has been switched.
