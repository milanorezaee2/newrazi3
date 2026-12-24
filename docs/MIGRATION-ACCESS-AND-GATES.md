# Migration access and release gates

This checklist records prerequisites for the remaining work. It contains no credentials. Keep secret values in the approved secret manager or an ignored local environment file; never place them in Git, browser code, URLs, or chat.

## Work that can continue locally

- Run the Vite and Next checks, route/content contract tests, isolated preview smoke tests, and staging-tool mock tests.
- Improve shared route/page parity only when it preserves Next production behavior and keeps the Vite preview on the sanitized local snapshot.
- Keep API, auth, enrollment, private-media, admin, and live-event actions disabled in Vite until their staging implementations pass parity and security checks.

## External prerequisites

| Work | Required access / decision | Safe completion condition |
| --- | --- | --- |
| Browser visual and interaction parity | A browser runtime that can load this app, plus approval to inspect the local preview at desktop/mobile breakpoints. Current headless Chromium cannot start because `libnspr4.so`, `libnss3.so`, and `libnssutil3.so` are missing. | Compare route screenshots, image crops, navigation, keyboard/focus flows, and reduced motion against Next. Record differences and rerun after fixes. HTTP checks alone do not satisfy this gate. |
| Supabase staging schema and content parity | The owner designated the connected active project as staging. Read-only inspection found 341 Auth users, 193 profiles, 61 public tables, and 7 Storage buckets; the existing `rosie_admin_state` table was empty with RLS enabled, while `site_content_store` was absent. `create_rosie_admin_state` was already recorded in migration history. The additive `restrict_rosie_admin_state_acl` migration has now been applied and verified; only `service_role` has table grants. Secure environment values for `SUPABASE_MIGRATION_TARGET=staging`, `SUPABASE_STAGING_URL`, and `SUPABASE_STAGING_SERVICE_ROLE_KEY` remain required for the local importer; do not use production values. | Preserve existing Auth/profile/Storage data. Select the authoritative local content source before running the insert-only import into `rosie_admin_state` key `content`, then run the read-only verifier and ETag/concurrent-write tests. No production import is authorized. |
| API compatibility layer and backend behavior | Staging deployment targets and test identities for each existing API contract; provider sandboxes/configuration for mail, Google OAuth, payments/enrollment if applicable, and any protected-media services. | Keep Next as production frontend; exercise API contracts and authorization in staging before Vite consumes any same-origin compatibility API. Vite preview remains API-blocked throughout. |
| Auth and identity migration | Owner decision on existing user IDs, password-reset expectations, Google OAuth callback URLs, account linking, admin/MFA rules, and rollback. Staging OAuth callback/domain configuration is also required. | Demonstrate login/logout/callback/deep-link, role enforcement, expiry, account mapping, and rollback without changing production identities. |
| Private media and uploads | Read-only inventory/export access to the actual object store and CDN, plus a non-production bucket/provider for upload, range-streaming, authorization, and restore tests. | Preserve public asset URLs; verify protected assets remain private and entitlement-gated. Local scans cover checked-in assets only; production CDN/object storage has not been inspected. |
| Durable live-event signaling | A staging signaling deployment, multiple app instances, authorized broadcaster/attendee test accounts, and short-lived TURN credentials. Decide whether an SFU or existing media transport remains in use. | Verify reconnects, moderation, provider failure, and multi-instance room state. Supabase Realtime may carry signaling/state, never WebRTC media. |
| Same-origin gateway and SSR/SEO parity | A staging host/gateway where URL rewrites, cookies, CSRF, cache behavior, range responses, and rollback to Next can be tested. | Keep Next SSR in production until crawler-visible initial HTML, metadata, JSON-LD, sitemap, redirects, and 404s have equivalent Vite SSR or proven prerender/revalidation behavior. |
| Final backup and production cutover | Owner-controlled, secure export access immediately before final sync: production Redis/content, external object storage, and CDN/source inventory; plus an explicit release go/no-go and rollback window. | Hash and count each backup, prove restore, compare content/assets/routes, then cut over only through the same-origin gateway. Until then, Next and the current production data remain authoritative. |

## Current boundary

The repository contains independent local content backups and a checked-in public-asset manifest. These are not a production Redis/object-store backup. No staging project, production export, identity decision, gateway cutover, DNS change, or production write has been performed or is implied by this checklist.
