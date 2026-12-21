# Migration access and release gates

This checklist records prerequisites for the remaining work. It contains no credentials. Keep secret values in the approved secret manager or an ignored local environment file; never place them in Git, browser code, URLs, or chat.

## Work that can continue locally

- Run the Vite and Next checks, route/content contract tests, isolated preview smoke tests, and staging-tool mock tests.
- Improve shared route/page parity only when it preserves Next production behavior and keeps the Vite preview on the sanitized local snapshot.
- Keep API, auth, enrollment, private-media, admin, and live-event actions disabled in Vite until their staging implementations pass parity and security checks.
- In a clean checkout without the ignored owner-controlled pre-migration JSON backups, local migration tests verify the tracked deploy-content slice only. They do not establish parity with the missing live-content backup; provide both backups in the local workspace to run the complete inventory comparison.
- The server-side Supabase content adapter now fails closed when its `content` row is absent. It does not seed from Redis/local files on a read; staging data must be inserted through the explicit staging-only importer and then verified before the app is pointed at it.

## External prerequisites

| Work | Required access / decision | Safe completion condition |
| --- | --- | --- |
| Browser visual and interaction parity | A browser runtime that can load this app, plus approval to inspect the local preview at desktop/mobile breakpoints. Current headless Chromium cannot start because `libnspr4.so`, `libnss3.so`, and `libnssutil3.so` are missing. | Compare route screenshots, image crops, navigation, keyboard/focus flows, and reduced motion against Next. Record differences and rerun after fixes. HTTP checks alone do not satisfy this gate. |
| Supabase staging schema and content parity | A dedicated staging project has been created. Both `rosie_admin_state` SQL migrations were applied. The tracked `deploy/content.json` snapshot was inserted into the `content` state row via GitHub Actions run `50836993165`; exact JSONB and ETag parity passed. Read-only Next runtime smoke runs `50838247903` and `50849441836` passed. Read-only staging parity verification passed on the current branch in run `50849593281`. The concurrent ETag/CAS probe passed and cleaned up its temporary row in run `50839255953`. Staging URL and service-role key are held in the GitHub `staging` environment; no credential values are committed. | Continue API-by-API staging authorization and behavior parity. These verification/smoke runs did not write content or touch production data. |
| API compatibility layer and backend behavior | Staging deployment targets and test identities for each existing API contract; provider sandboxes/configuration for mail, Google OAuth, payments/enrollment if applicable, and any protected-media services. | Keep Next as production frontend; exercise API contracts and authorization in staging before Vite consumes any same-origin compatibility API. Vite preview remains API-blocked throughout. |
| Auth and identity migration | Owner decision on existing user IDs, password-reset expectations, Google OAuth callback URLs, account linking, admin/MFA rules, and rollback. Staging OAuth callback/domain configuration is also required. | Demonstrate login/logout/callback/deep-link, role enforcement, expiry, account mapping, and rollback without changing production identities. |
| Private media and uploads | Read-only inventory/export access to the actual object store and CDN, plus a non-production bucket/provider for upload, range-streaming, authorization, and restore tests. | Preserve public asset URLs; verify protected assets remain private and entitlement-gated. Local scans cover checked-in assets only; production CDN/object storage has not been inspected. |
| Durable live-event signaling | A staging signaling deployment, multiple app instances, authorized broadcaster/attendee test accounts, and short-lived TURN credentials. Decide whether an SFU or existing media transport remains in use. | Verify reconnects, moderation, provider failure, and multi-instance room state. Supabase Realtime may carry signaling/state, never WebRTC media. |
| Same-origin gateway and SSR/SEO parity | A staging host/gateway where URL rewrites, cookies, CSRF, cache behavior, range responses, and rollback to Next can be tested. | Keep Next SSR in production until crawler-visible initial HTML, metadata, JSON-LD, sitemap, redirects, and 404s have equivalent Vite SSR or proven prerender/revalidation behavior. |
| Final backup and production cutover | Owner-controlled, secure export access immediately before final sync: production Redis/content, external object storage, and CDN/source inventory; plus an explicit release go/no-go and rollback window. | Hash and count each backup, prove restore, compare content/assets/routes, then cut over only through the same-origin gateway. Until then, Next and the current production data remain authoritative. |

## Current boundary

The repository contains independent local content backups and a checked-in public-asset manifest. These are not a production Redis/object-store backup. The dedicated staging project now holds the verified tracked deploy snapshot only. No production export, identity migration, gateway cutover, DNS change, or production write has been performed.
